import { AudioEngine } from './audio';
import { ArenaRenderer } from './renderer';
import {
  ARENA_RECT,
  HERO_SPAWN_POINTS,
  PILLARS,
  PLAYER_RADIUS,
  PLAYER_SPAWN,
  WORLD_H,
  WORLD_W,
} from './roomLayout';
import { loadSave, persistSave } from './storage';
import type {
  Afterimage,
  CrackDecal,
  Difficulty,
  FloatingText,
  FpsMode,
  GameState,
  HeroEnemy,
  HeroKind,
  HudSnapshot,
  Particle,
  Projectile,
  SaveData,
  Shockwave,
} from './types';
import { DIFFICULTY_CONFIG, HERO_META, PALETTE } from './types';

const FIXED_DT = 1 / 60;
const MAX_PARTICLES = 150;
const MAX_TEXTS = 28;
const GROUND_SPEED = 246;
const FLY_SPEED = 338;
const BLAST_COOLDOWN = 0.24;
const EARTH_COOLDOWN = 2.6;
const JOYSTICK_RADIUS = 58;

export class DrDoomEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private renderer: ArenaRenderer;
  private audio: AudioEngine;
  private save: SaveData;
  private onHud: (hud: HudSnapshot) => void;

  private rafId: number | null = null;
  private lastRafTime = 0;
  private lastRenderTime = 0;
  private accumulator = 0;
  private time = 0;
  private lastHudPush = 0;

  // Measured FPS
  private fpsFrames = 0;
  private fpsWindowStart = 0;
  private measuredFps = 60;

  // Viewport & Camera
  private viewW = 1040;
  private viewH = 660;
  private dpr = 1;
  private cameraX = WORLD_W / 2;
  private cameraY = WORLD_H / 2;
  private cameraScale = 1;

  // Game state
  private state: GameState = 'TITLE';
  private difficulty: Difficulty;
  private fpsMode: FpsMode;
  private score = 0;
  private wave = 1;
  private defeated = 0;
  private combo = 0;
  private bestCombo = 0;
  private elapsedSec = 0;
  private isNewBest = false;
  private waveClearCooldown = 0;
  private doomDefeatStats: Record<HeroKind, number> = { thor: 0, steve: 0, tony: 0, hulk: 0 };

  // Juice
  private hitstopTimer = 0;
  private shakeMag = 0;
  private shakeX = 0;
  private shakeY = 0;
  private nextEntityId = 1;

  // Dr. Doom Player
  private player = {
    x: PLAYER_SPAWN.x,
    y: PLAYER_SPAWN.y,
    z: 0, // 0 = ground, 1 = flying high
    vx: 0,
    vy: 0,
    facingX: 0,
    facingY: 1,
    isFlying: false,
    hp: 110,
    maxHp: 110,
    energy: 100,
    blastCooldown: 0,
    earthCooldown: 0,
    invulnTimer: 0,
    hitFlash: 0,
    squashX: 1,
    squashY: 1,
    walkCycle: 0,
    slamAnim: 0,
    afterimageTimer: 0,
    dustTimer: 0,
  };

  // Entities
  private heroes: HeroEnemy[] = [];
  private projectiles: Projectile[] = [];
  private shockwaves: Shockwave[] = [];
  private cracks: CrackDecal[] = [];
  private particles: Particle[] = [];
  private floatingTexts: FloatingText[] = [];
  private afterimages: Afterimage[] = [];

  // Inputs
  private heldKeys = new Set<string>();
  private fireHeld = false;
  private moveTarget: { x: number; y: number } | null = null;
  private pointerId: number | null = null;
  private pointerDownTime = 0;
  private pointerMoved = false;
  private joystick = {
    active: false,
    originX: 0,
    originY: 0,
    knobX: 0,
    knobY: 0,
    dx: 0,
    dy: 0,
    radius: JOYSTICK_RADIUS,
  };
  private touchHintTimer = 5;

  // Title attract target
  private attractAngle = 0;

  // Bound listeners
  private resizeObserver: ResizeObserver | null = null;
  private onKeyDownBound: (e: KeyboardEvent) => void;
  private onKeyUpBound: (e: KeyboardEvent) => void;
  private onBlurBound: () => void;
  private onPointerDownBound: (e: PointerEvent) => void;
  private onPointerMoveBound: (e: PointerEvent) => void;
  private onPointerUpBound: (e: PointerEvent) => void;
  private onVisibilityBound: () => void;

  constructor(canvas: HTMLCanvasElement, onHud: (hud: HudSnapshot) => void) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) throw new Error('Canvas2D context unavailable');
    this.ctx = ctx;
    this.renderer = new ArenaRenderer();
    this.save = loadSave();
    this.difficulty = this.save.difficulty;
    this.fpsMode = this.save.fpsMode;
    this.audio = new AudioEngine(this.save.muted);
    this.onHud = onHud;

    for (let i = 0; i < MAX_PARTICLES; i++) {
      this.particles.push({
        active: false,
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        life: 0,
        maxLife: 1,
        size: 4,
        color: PALETTE.doomGlow,
        kind: 'circle',
        rotation: 0,
        rotSpeed: 0,
        gravity: 0,
      });
    }
    for (let i = 0; i < MAX_TEXTS; i++) {
      this.floatingTexts.push({
        active: false,
        x: 0,
        y: 0,
        vy: -38,
        life: 0,
        maxLife: 1,
        text: '',
        color: '#ffffff',
        scale: 1,
      });
    }

    this.onKeyDownBound = this.onKeyDown.bind(this);
    this.onKeyUpBound = this.onKeyUp.bind(this);
    this.onBlurBound = this.onBlur.bind(this);
    this.onPointerDownBound = this.onPointerDown.bind(this);
    this.onPointerMoveBound = this.onPointerMove.bind(this);
    this.onPointerUpBound = this.onPointerUp.bind(this);
    this.onVisibilityBound = this.onVisibilityChange.bind(this);

    this.seedTitleShowcase();
    this.updateCanvasSize();
    this.bindEvents();
    this.pushHud(true);

    this.lastRafTime = performance.now();
    this.lastRenderTime = this.lastRafTime;
    this.fpsWindowStart = this.lastRafTime;
    this.loop(this.lastRafTime);
  }

  private bindEvents(): void {
    window.addEventListener('keydown', this.onKeyDownBound, { passive: false });
    window.addEventListener('keyup', this.onKeyUpBound);
    window.addEventListener('blur', this.onBlurBound);
    document.addEventListener('visibilitychange', this.onVisibilityBound);
    this.canvas.addEventListener('pointerdown', this.onPointerDownBound);
    window.addEventListener('pointermove', this.onPointerMoveBound, { passive: false });
    window.addEventListener('pointerup', this.onPointerUpBound);
    window.addEventListener('pointercancel', this.onPointerUpBound);

    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => this.updateCanvasSize());
      this.resizeObserver.observe(this.canvas);
    }
    window.addEventListener('resize', this.onBlurBound);
  }

  public destroy(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    window.removeEventListener('keydown', this.onKeyDownBound);
    window.removeEventListener('keyup', this.onKeyUpBound);
    window.removeEventListener('blur', this.onBlurBound);
    document.removeEventListener('visibilitychange', this.onVisibilityBound);
    this.canvas.removeEventListener('pointerdown', this.onPointerDownBound);
    window.removeEventListener('pointermove', this.onPointerMoveBound);
    window.removeEventListener('pointerup', this.onPointerUpBound);
    window.removeEventListener('pointercancel', this.onPointerUpBound);
    window.removeEventListener('resize', this.onBlurBound);
    this.resizeObserver?.disconnect();
  }

  private updateCanvasSize(): void {
    const rect = this.canvas.getBoundingClientRect();
    const w = Math.max(320, rect.width || window.innerWidth);
    const h = Math.max(240, rect.height || window.innerHeight);
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.viewW = w;
    this.viewH = h;
    this.canvas.width = Math.round(w * this.dpr);
    this.canvas.height = Math.round(h * this.dpr);
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    this.updateCamera(1);
  }

  private updateCamera(lerp: number): void {
    const fitW = this.viewW / (WORLD_W - 12);
    const fitH = this.viewH / (WORLD_H - 12);
    const isPortrait = this.viewH > this.viewW * 1.05;

    let targetScale: number;
    let targetX = WORLD_W / 2;
    let targetY = WORLD_H / 2;

    if (isPortrait) {
      targetScale = Math.max(fitW * 1.42, Math.min(fitH * 0.72, 0.96));
      targetScale = Math.min(targetScale, 1.12);
      const visW = this.viewW / targetScale;
      const visH = this.viewH / targetScale;
      if (visW < WORLD_W) {
        const half = visW / 2;
        targetX = Math.max(half + 12, Math.min(WORLD_W - half - 12, this.player.x));
      }
      if (visH < WORLD_H) {
        const half = visH / 2;
        targetY = Math.max(half, Math.min(WORLD_H - half, this.player.y));
      }
    } else {
      targetScale = Math.max(0.45, Math.min(1.45, Math.min(fitW, fitH)));
    }

    if (this.state === 'TITLE') {
      targetX = WORLD_W / 2 + Math.sin(this.time * 0.25) * 16;
      targetY = WORLD_H / 2;
      if (isPortrait) {
        targetScale = Math.max(fitW, Math.min(fitH * 0.68, 0.8));
      }
    }

    this.cameraScale += (targetScale - this.cameraScale) * lerp;
    this.cameraX += (targetX - this.cameraX) * lerp;
    this.cameraY += (targetY - this.cameraY) * lerp;
  }

  private screenToWorld(clientX: number, clientY: number): { x: number; y: number } {
    const rect = this.canvas.getBoundingClientRect();
    const sx = clientX - rect.left;
    const sy = clientY - rect.top;
    return {
      x: (sx - this.viewW / 2) / this.cameraScale + this.cameraX,
      y: (sy - this.viewH / 2) / this.cameraScale + this.cameraY,
    };
  }

  // Public UI controls
  public startGame(): void {
    this.audio.playStart();
    this.resetRunState();
    this.state = 'PLAYING';
    this.spawnWave(1);
    this.pushHud(true);
  }

  public togglePause(): void {
    if (this.state === 'PLAYING') {
      this.state = 'PAUSED';
      this.clearInputs();
      this.pushHud(true);
    } else if (this.state === 'PAUSED') {
      this.state = 'PLAYING';
      this.lastRafTime = performance.now();
      this.pushHud(true);
    }
  }

  public returnToTitle(): void {
    this.clearInputs();
    this.resetRunState();
    this.state = 'TITLE';
    this.seedTitleShowcase();
    this.pushHud(true);
  }

  public setFpsMode(mode: FpsMode): void {
    this.fpsMode = mode;
    this.save.fpsMode = mode;
    persistSave(this.save);
    this.lastRenderTime = performance.now();
    this.fpsFrames = 0;
    this.fpsWindowStart = this.lastRenderTime;
    this.measuredFps = mode;
    this.pushHud(true);
  }

  public setDifficulty(diff: Difficulty): void {
    this.difficulty = diff;
    this.save.difficulty = diff;
    persistSave(this.save);
    this.pushHud(true);
  }

  public toggleMute(): void {
    this.audio.unlock();
    const next = !this.audio.isMuted();
    this.audio.setMuted(next);
    this.save.muted = next;
    persistSave(this.save);
    this.pushHud(true);
  }

  public toggleFly(): void {
    this.audio.unlock();
    if (this.state !== 'PLAYING') return;
    if (!this.player.isFlying) {
      if (this.player.energy < 14) {
        this.spawnText(this.player.x, this.player.y - 44, 'Low Energy', PALETTE.amber, 0.9);
        return;
      }
      this.player.isFlying = true;
      this.player.squashX = 0.85;
      this.player.squashY = 1.24;
      this.audio.playTakeoff();
      this.spawnBurst(this.player.x, this.player.y + 10, PALETTE.doomGlow, 10, 'ring');
      this.spawnText(this.player.x, this.player.y - 48, 'Sky Flight!', PALETTE.doomGlow, 0.95);
    } else {
      this.player.isFlying = false;
      this.player.squashX = 1.22;
      this.player.squashY = 0.82;
      this.audio.playLand();
      this.spawnBurst(this.player.x, this.player.y + 12, '#cfd6cb', 8, 'circle');
    }
    this.pushHud(true);
  }

  public triggerEarthSlam(): void {
    this.audio.unlock();
    if (this.state !== 'PLAYING') return;
    if (this.player.earthCooldown > 0) return;

    const aerialBonus = this.player.z > 0.35;
    this.player.isFlying = false;
    this.player.z = 0;
    this.player.earthCooldown = EARTH_COOLDOWN;
    this.player.slamAnim = 0.4;
    this.player.squashX = 1.42;
    this.player.squashY = 0.68;

    const maxR = aerialBonus ? 255 : 195;
    const dmg = aerialBonus ? 46 : 30;

    this.audio.playEarthSlam();
    this.hitstopTimer = 0.055;
    this.shakeMag = Math.max(this.shakeMag, aerialBonus ? 13 : 9);

    this.cracks.push({
      x: this.player.x,
      y: this.player.y,
      radius: maxR * 0.56,
      life: 6.5,
      maxLife: 6.5,
      seed: Math.random() * Math.PI,
    });
    if (this.cracks.length > 8) this.cracks.shift();

    this.shockwaves.push({
      id: this.nextEntityId++,
      owner: 'doom',
      x: this.player.x,
      y: this.player.y,
      radius: 20,
      maxRadius: maxR,
      speed: 480,
      life: 0.48,
      maxLife: 0.48,
      damage: dmg,
      color: aerialBonus ? PALETTE.gold : PALETTE.doomGreen,
      hitIds: new Set(),
      hitPlayer: true,
      kind: 'earth',
      telegraph: 0,
    });

    this.spawnBurst(this.player.x, this.player.y, PALETTE.earthBrown, 16, 'shard');
    this.spawnBurst(this.player.x, this.player.y, PALETTE.doomGlow, 12, 'circle');
    this.spawnText(
      this.player.x,
      this.player.y - 44,
      aerialBonus ? 'SKY SLAM!' : 'EARTH SLAM!',
      aerialBonus ? PALETTE.gold : PALETTE.doomGlow,
      aerialBonus ? 1.25 : 1.05
    );
    this.pushHud(true);
  }

  public setFireHeld(held: boolean): void {
    this.audio.unlock();
    this.fireHeld = held;
    if (held && this.state === 'PLAYING') {
      this.tryFireBlast();
    }
  }

  private tryFireBlast(): void {
    const p = this.player;
    if (p.blastCooldown > 0) return;
    p.blastCooldown = BLAST_COOLDOWN;

    // Auto-aim smoothly toward nearest hero for effortless Android/iOS play!
    let dirX = p.facingX;
    let dirY = p.facingY;
    let nearest: HeroEnemy | null = null;
    let bestDist = 490;
    for (const h of this.heroes) {
      const d = Math.hypot(h.x - p.x, h.y - p.y);
      if (d < bestDist) {
        bestDist = d;
        nearest = h;
      }
    }
    if (nearest) {
      const dx = nearest.x - p.x;
      const dy = nearest.y - p.y;
      const d = Math.hypot(dx, dy);
      if (d > 1) {
        dirX = dx / d;
        dirY = dy / d;
        p.facingX = dirX;
        p.facingY = dirY;
      }
    }

    const speed = 560;
    this.projectiles.push({
      id: this.nextEntityId++,
      owner: 'doom',
      kind: 'doom_bolt',
      x: p.x + dirX * 22,
      y: p.y + dirY * 22,
      z: p.z,
      vx: dirX * speed,
      vy: dirY * speed,
      radius: 10,
      damage: p.isFlying ? 20 : 17,
      life: 1.5,
      maxLife: 1.5,
      spin: 0,
      bounces: 0,
    });
    p.squashX = 1.12;
    p.squashY = 0.92;
    this.audio.playBlast();
    this.spawnBurst(p.x + dirX * 24, p.y - p.z * 34 + dirY * 18, PALETTE.doomGlow, 4, 'spark');
  }

  private resetRunState(): void {
    const cfg = DIFFICULTY_CONFIG[this.difficulty];
    this.score = 0;
    this.wave = 1;
    this.defeated = 0;
    this.combo = 0;
    this.bestCombo = 0;
    this.elapsedSec = 0;
    this.isNewBest = false;
    this.waveClearCooldown = 0;
    this.hitstopTimer = 0;
    this.shakeMag = 0;
    this.doomDefeatStats = { thor: 0, steve: 0, tony: 0, hulk: 0 };
    this.touchHintTimer = 5;

    this.heroes = [];
    this.projectiles = [];
    this.shockwaves = [];
    this.cracks = [];
    this.afterimages = [];
    for (const p of this.particles) p.active = false;
    for (const ft of this.floatingTexts) ft.active = false;

    this.player.x = PLAYER_SPAWN.x;
    this.player.y = PLAYER_SPAWN.y;
    this.player.z = 0;
    this.player.vx = 0;
    this.player.vy = 0;
    this.player.facingX = 0;
    this.player.facingY = 1;
    this.player.isFlying = false;
    this.player.hp = cfg.playerHp;
    this.player.maxHp = cfg.playerHp;
    this.player.energy = 100;
    this.player.blastCooldown = 0;
    this.player.earthCooldown = 0;
    this.player.invulnTimer = 0.6;
    this.player.hitFlash = 0;
    this.player.squashX = 1;
    this.player.squashY = 1;
    this.player.slamAnim = 0;
    this.moveTarget = null;
    this.clearInputs();
  }

  private seedTitleShowcase(): void {
    this.heroes = [];
    this.player.x = WORLD_W / 2;
    this.player.y = WORLD_H / 2;
    this.player.z = 0.85;
    this.player.isFlying = true;
    const kinds: HeroKind[] = ['thor', 'steve', 'tony', 'hulk'];
    const pos = [
      { x: 230, y: 185 },
      { x: 810, y: 185 },
      { x: 240, y: 475 },
      { x: 800, y: 475 },
    ];
    kinds.forEach((k, i) => {
      const meta = HERO_META[k];
      this.heroes.push({
        id: this.nextEntityId++,
        kind: k,
        name: meta.name,
        x: pos[i].x,
        y: pos[i].y,
        z: k === 'tony' ? 0.65 : 0,
        vx: 0,
        vy: 0,
        facingX: pos[i].x < WORLD_W / 2 ? 1 : -1,
        facingY: 0,
        radius: meta.radius,
        hp: meta.baseHp,
        maxHp: meta.baseHp,
        speed: meta.speed,
        attackCooldown: 2,
        windupTimer: 0,
        windupType: null,
        targetX: pos[i].x,
        targetY: pos[i].y,
        hitFlash: 0,
        stunTimer: 0,
        shieldUp: k === 'steve',
        spawnAnim: 1,
        walkCycle: i,
        leapStartX: pos[i].x,
        leapStartY: pos[i].y,
        leapDuration: 0.7,
        leapElapsed: 0,
      });
    });
  }

  private spawnWave(waveNum: number): void {
    let roster: HeroKind[];
    if (waveNum === 1) {
      roster = ['thor', 'steve'];
    } else if (waveNum === 2) {
      roster = ['tony', 'hulk', 'steve'];
    } else if (waveNum === 3) {
      roster = ['thor', 'steve', 'tony', 'hulk'];
    } else {
      const pool: HeroKind[] = ['thor', 'steve', 'tony', 'hulk'];
      const count = Math.min(5, 3 + Math.floor(waveNum / 2));
      roster = [];
      for (let i = 0; i < count; i++) {
        roster.push(pool[(i + waveNum) % pool.length]);
      }
    }

    const cfg = DIFFICULTY_CONFIG[this.difficulty];
    roster.forEach((kind, idx) => {
      const sp = HERO_SPAWN_POINTS[(idx + waveNum) % HERO_SPAWN_POINTS.length];
      const meta = HERO_META[kind];
      const maxHp = Math.round(meta.baseHp * cfg.enemyHpMult * (1 + (waveNum - 1) * 0.14));
      this.heroes.push({
        id: this.nextEntityId++,
        kind,
        name: meta.name,
        x: sp.x,
        y: sp.y,
        z: kind === 'tony' ? 0.55 : 0,
        vx: 0,
        vy: 0,
        facingX: 0,
        facingY: 1,
        radius: meta.radius,
        hp: maxHp,
        maxHp,
        speed: meta.speed + Math.min(40, (waveNum - 1) * 6),
        attackCooldown: 1.4 + idx * 0.55,
        windupTimer: 0,
        windupType: null,
        targetX: this.player.x,
        targetY: this.player.y,
        hitFlash: 0,
        stunTimer: 0,
        shieldUp: kind === 'steve',
        spawnAnim: 0.2,
        walkCycle: idx * 1.3,
        leapStartX: sp.x,
        leapStartY: sp.y,
        leapDuration: 0.72,
        leapElapsed: 0,
      });
      this.spawnBurst(sp.x, sp.y, meta.accent, 10, 'ring');
    });

    this.spawnText(WORLD_W / 2, 165, `Wave ${waveNum}`, PALETTE.gold, 1.45);
  }

  private clearInputs(): void {
    this.heldKeys.clear();
    this.fireHeld = false;
    this.pointerId = null;
    this.joystick.active = false;
    this.joystick.dx = 0;
    this.joystick.dy = 0;
  }

  private onBlur(): void {
    this.clearInputs();
    this.updateCanvasSize();
  }

  private onVisibilityChange(): void {
    if (document.hidden && this.state === 'PLAYING') {
      this.togglePause();
    }
  }

  private onKeyDown(e: KeyboardEvent): void {
    const key = e.key.toLowerCase();
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(key)) {
      e.preventDefault();
    }
    if ((key === 'enter' || key === ' ') && this.state === 'TITLE') {
      this.startGame();
      return;
    }
    if (key === 'enter' && this.state === 'GAME_OVER') {
      this.startGame();
      return;
    }
    if (key === 'escape' || key === 'p') {
      if (this.state === 'PLAYING' || this.state === 'PAUSED') this.togglePause();
      return;
    }
    if (key === 'm') {
      this.toggleMute();
      return;
    }
    if (this.state !== 'PLAYING') return;

    this.audio.unlock();
    this.heldKeys.add(key);

    if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(key)) {
      this.moveTarget = null;
    }
    if (key === ' ' || key === 'j') {
      this.fireHeld = true;
      this.tryFireBlast();
    }
    if (key === 'f' || key === 'shift' || key === 'k') {
      this.toggleFly();
    }
    if (key === 'e' || key === 'q' || key === 'l') {
      this.triggerEarthSlam();
    }
  }

  private onKeyUp(e: KeyboardEvent): void {
    const key = e.key.toLowerCase();
    this.heldKeys.delete(key);
    if (key === ' ' || key === 'j') this.fireHeld = false;
  }

  private onPointerDown(e: PointerEvent): void {
    this.audio.unlock();
    if (this.state !== 'PLAYING') return;
    if (this.pointerId !== null) return;

    this.pointerId = e.pointerId;
    this.pointerDownTime = performance.now();
    this.pointerMoved = false;
    this.touchHintTimer = 0;

    const rect = this.canvas.getBoundingClientRect();
    const sx = e.clientX - rect.left;
    const sy = e.clientY - rect.top;

    this.joystick.active = true;
    this.joystick.originX = sx;
    this.joystick.originY = sy;
    this.joystick.knobX = sx;
    this.joystick.knobY = sy;
    this.joystick.dx = 0;
    this.joystick.dy = 0;
  }

  private onPointerMove(e: PointerEvent): void {
    if (!this.joystick.active || e.pointerId !== this.pointerId) return;
    e.preventDefault();

    const rect = this.canvas.getBoundingClientRect();
    const sx = e.clientX - rect.left;
    const sy = e.clientY - rect.top;
    const vx = sx - this.joystick.originX;
    const vy = sy - this.joystick.originY;
    const dist = Math.hypot(vx, vy);

    if (dist > 10) {
      this.pointerMoved = true;
      this.moveTarget = null;
    }

    const clamped = Math.min(dist, this.joystick.radius);
    const nx = dist > 0.001 ? vx / dist : 0;
    const ny = dist > 0.001 ? vy / dist : 0;

    this.joystick.knobX = this.joystick.originX + nx * clamped;
    this.joystick.knobY = this.joystick.originY + ny * clamped;

    const rawMag = clamped / this.joystick.radius;
    if (rawMag < 0.1) {
      this.joystick.dx = 0;
      this.joystick.dy = 0;
    } else {
      const curved = Math.pow((rawMag - 0.1) / 0.9, 1.12);
      this.joystick.dx = nx * curved;
      this.joystick.dy = ny * curved;
    }
  }

  private onPointerUp(e: PointerEvent): void {
    if (e.pointerId !== this.pointerId) return;
    const elapsed = performance.now() - this.pointerDownTime;
    if (!this.pointerMoved && elapsed < 250 && this.state === 'PLAYING') {
      const wp = this.screenToWorld(e.clientX, e.clientY);
      const tx = Math.max(ARENA_RECT.x + 26, Math.min(ARENA_RECT.x + ARENA_RECT.w - 26, wp.x));
      const ty = Math.max(ARENA_RECT.y + 26, Math.min(ARENA_RECT.y + ARENA_RECT.h - 26, wp.y));
      this.moveTarget = { x: tx, y: ty };
      this.spawnBurst(tx, ty, PALETTE.doomGlow, 5, 'ring');
    }
    this.pointerId = null;
    this.joystick.active = false;
    this.joystick.dx = 0;
    this.joystick.dy = 0;
  }

  private loop = (now: number): void => {
    this.rafId = requestAnimationFrame(this.loop);

    const frameInterval = this.fpsMode === 30 ? 1000 / 30 - 1.5 : 1000 / 60 - 1.5;
    if (this.fpsMode === 30 && now - this.lastRenderTime < frameInterval) {
      return;
    }

    const rawDt = (now - this.lastRafTime) / 1000;
    this.lastRafTime = now;
    this.lastRenderTime = now;
    const dt = Math.min(Math.max(rawDt, 0), 0.05);

    this.fpsFrames++;
    if (now - this.fpsWindowStart >= 600) {
      this.measuredFps = Math.round((this.fpsFrames * 1000) / (now - this.fpsWindowStart));
      this.fpsFrames = 0;
      this.fpsWindowStart = now;
    }

    if (this.state !== 'PAUSED') {
      this.accumulator += dt;
      let steps = 0;
      while (this.accumulator >= FIXED_DT && steps < 4) {
        this.step(FIXED_DT);
        this.accumulator -= FIXED_DT;
        steps++;
      }
    }

    this.renderFrame();
    if (now - this.lastHudPush >= 80) {
      this.pushHud(false);
      this.lastHudPush = now;
    }
  };

  private step(dt: number): void {
    this.time += dt;

    if (this.shakeMag > 0.1) {
      this.shakeX = (Math.random() * 2 - 1) * this.shakeMag;
      this.shakeY = (Math.random() * 2 - 1) * this.shakeMag;
      this.shakeMag *= Math.pow(0.001, dt);
    } else {
      this.shakeMag = 0;
      this.shakeX = 0;
      this.shakeY = 0;
    }

    this.updateParticles(dt);
    this.updateFloatingTexts(dt);
    this.updateAfterimages(dt);

    if (this.hitstopTimer > 0) {
      this.hitstopTimer -= dt;
      return;
    }

    if (this.state === 'TITLE') {
      this.attractAngle += dt * 0.65;
      this.player.x = WORLD_W / 2 + Math.cos(this.attractAngle) * 95;
      this.player.y = WORLD_H / 2 + Math.sin(this.attractAngle * 2) * 44;
      this.player.z = 0.72 + Math.sin(this.time * 2.2) * 0.15;
      this.player.facingX = -Math.sin(this.attractAngle);
      this.player.facingY = Math.cos(this.attractAngle * 2);
      this.updateCamera(0.08);
      return;
    }

    if (this.state === 'GAME_OVER') {
      this.updateCamera(0.08);
      return;
    }

    this.elapsedSec += dt;
    if (this.touchHintTimer > 0) this.touchHintTimer -= dt;

    this.stepPlayer(dt);
    this.stepHeroes(dt);
    this.stepProjectiles(dt);
    this.stepShockwaves(dt);

    for (let i = this.cracks.length - 1; i >= 0; i--) {
      this.cracks[i].life -= dt;
      if (this.cracks[i].life <= 0) this.cracks.splice(i, 1);
    }

    // Check wave clear
    if (this.heroes.length === 0) {
      this.waveClearCooldown += dt;
      if (this.waveClearCooldown === dt || this.waveClearCooldown < dt * 1.5) {
        this.audio.playWaveClear();
        // Heal Dr. Doom slightly between waves
        this.player.hp = Math.min(this.player.maxHp, this.player.hp + 20);
        this.spawnText(this.player.x, this.player.y - 52, 'Wave Clear! +20 HP', PALETTE.doomGlow, 1.15);
      }
      if (this.waveClearCooldown >= 1.5) {
        this.waveClearCooldown = 0;
        this.wave += 1;
        this.spawnWave(this.wave);
      }
    }

    this.updateCamera(0.14);
  }

  private stepPlayer(dt: number): void {
    const p = this.player;
    if (p.blastCooldown > 0) p.blastCooldown = Math.max(0, p.blastCooldown - dt);
    if (p.earthCooldown > 0) p.earthCooldown = Math.max(0, p.earthCooldown - dt);
    if (p.invulnTimer > 0) p.invulnTimer = Math.max(0, p.invulnTimer - dt);
    if (p.hitFlash > 0) p.hitFlash = Math.max(0, p.hitFlash - dt);
    if (p.slamAnim > 0) p.slamAnim = Math.max(0, p.slamAnim - dt);

    // Smooth flight energy & altitude interpolation
    if (p.isFlying) {
      p.energy = Math.max(0, p.energy - dt * 18);
      if (p.energy <= 0) {
        p.isFlying = false;
        this.audio.playLand();
        this.spawnText(p.x, p.y - 44, 'Landing', PALETTE.amber, 0.9);
      }
    } else {
      p.energy = Math.min(100, p.energy + dt * 26);
    }

    const targetZ = p.isFlying ? 1 : 0;
    p.z += (targetZ - p.z) * Math.min(1, dt * 10);

    // Continuous auto-fire while Blast button or Space is held
    if (this.fireHeld) this.tryFireBlast();

    // Movement vector (Virtual joystick > Keyboard > Tap-to-move)
    let ix = 0;
    let iy = 0;
    if (this.joystick.active) {
      ix = this.joystick.dx;
      iy = this.joystick.dy;
    } else {
      if (this.heldKeys.has('w') || this.heldKeys.has('arrowup')) iy -= 1;
      if (this.heldKeys.has('s') || this.heldKeys.has('arrowdown')) iy += 1;
      if (this.heldKeys.has('a') || this.heldKeys.has('arrowleft')) ix -= 1;
      if (this.heldKeys.has('d') || this.heldKeys.has('arrowright')) ix += 1;
      const len = Math.hypot(ix, iy);
      if (len > 1) {
        ix /= len;
        iy /= len;
      }
    }

    if (ix === 0 && iy === 0 && this.moveTarget) {
      const dx = this.moveTarget.x - p.x;
      const dy = this.moveTarget.y - p.y;
      const d = Math.hypot(dx, dy);
      if (d < 12) {
        this.moveTarget = null;
      } else {
        ix = dx / d;
        iy = dy / d;
      }
    }

    const maxSpeed = p.isFlying ? FLY_SPEED : GROUND_SPEED;
    const blend = 1 - Math.exp(-(Math.hypot(ix, iy) > 0.05 ? 18 : 15) * dt);
    p.vx += (ix * maxSpeed - p.vx) * blend;
    p.vy += (iy * maxSpeed - p.vy) * blend;

    if (Math.hypot(ix, iy) > 0.08) {
      const l = Math.hypot(ix, iy);
      p.facingX = ix / l;
      p.facingY = iy / l;
    }

    p.x += p.vx * dt;
    p.y += p.vy * dt;

    // Arena walls always bound Doom
    p.x = Math.max(ARENA_RECT.x + PLAYER_RADIUS, Math.min(ARENA_RECT.x + ARENA_RECT.w - PLAYER_RADIUS, p.x));
    p.y = Math.max(ARENA_RECT.y + PLAYER_RADIUS, Math.min(ARENA_RECT.y + ARENA_RECT.h - PLAYER_RADIUS, p.y));

    // Only grounded Doom collides with stone pillars — flying Doom SOARS right over them!
    if (p.z < 0.32) {
      for (const pillar of PILLARS) {
        this.resolveCircleCircle(p, PLAYER_RADIUS, pillar.x, pillar.y, pillar.r);
      }
    }

    const speed = Math.hypot(p.vx, p.vy);
    if (speed > 18 && p.z < 0.2) {
      p.walkCycle += dt * (speed / 20);
      p.dustTimer -= dt;
      if (p.dustTimer <= 0) {
        p.dustTimer = 0.16;
        this.spawnParticle({
          x: p.x + (Math.random() * 10 - 5),
          y: p.y + 14,
          vx: -p.vx * 0.08,
          vy: -12,
          life: 0.28,
          size: 4.5,
          color: 'rgba(130,120,104,0.35)',
          kind: 'circle',
        });
      }
    }

    if (p.isFlying && speed > 40) {
      p.afterimageTimer -= dt;
      if (p.afterimageTimer <= 0) {
        p.afterimageTimer = 0.055;
        this.afterimages.push({
          x: p.x,
          y: p.y,
          z: p.z,
          life: 0.2,
          maxLife: 0.2,
          color: PALETTE.doomGlow,
        });
      }
    }

    p.squashX += (1 - p.squashX) * Math.min(1, dt * 13);
    p.squashY += (1 - p.squashY) * Math.min(1, dt * 13);
  }

  private resolveCircleCircle(
    ent: { x: number; y: number },
    er: number,
    cx: number,
    cy: number,
    cr: number
  ): void {
    const dx = ent.x - cx;
    const dy = ent.y - cy;
    const d = Math.hypot(dx, dy);
    const minD = er + cr;
    if (d < minD) {
      if (d > 0.001) {
        ent.x += (dx / d) * (minD - d);
        ent.y += (dy / d) * (minD - d);
      } else {
        ent.x += minD;
      }
    }
  }

  private stepHeroes(dt: number): void {
    const cfg = DIFFICULTY_CONFIG[this.difficulty];
    const p = this.player;

    for (let i = this.heroes.length - 1; i >= 0; i--) {
      const h = this.heroes[i];
      h.spawnAnim += (1 - h.spawnAnim) * Math.min(1, dt * 10);
      if (h.hitFlash > 0) h.hitFlash = Math.max(0, h.hitFlash - dt);

      if (h.stunTimer > 0) {
        h.stunTimer -= dt;
        h.vx *= 0.88;
        h.vy *= 0.88;
        h.x += h.vx * dt;
        h.y += h.vy * dt;
        this.clampHero(h);
        continue;
      }

      // Active Hulk leap trajectory!
      if (h.kind === 'hulk' && h.windupType === 'leap' && h.windupTimer <= 0) {
        h.leapElapsed += dt;
        const t = Math.min(1, h.leapElapsed / h.leapDuration);
        h.x = h.leapStartX + (h.targetX - h.leapStartX) * t;
        h.y = h.leapStartY + (h.targetY - h.leapStartY) * t;
        h.z = Math.sin(t * Math.PI) * 1.4;
        if (t >= 1) {
          h.z = 0;
          h.windupType = null;
          h.attackCooldown = 3.0;
          this.audio.playEarthSlam();
          this.shakeMag = Math.max(this.shakeMag, 8);
          this.cracks.push({
            x: h.x,
            y: h.y,
            radius: 90,
            life: 4.5,
            maxLife: 4.5,
            seed: Math.random() * Math.PI,
          });
          this.shockwaves.push({
            id: this.nextEntityId++,
            owner: 'hulk',
            x: h.x,
            y: h.y,
            radius: 18,
            maxRadius: 145,
            speed: 320,
            life: 0.48,
            maxLife: 0.48,
            damage: Math.round(18 * cfg.enemyDmgMult),
            color: '#c98c3a',
            hitIds: new Set(),
            hitPlayer: false,
            kind: 'earth',
            telegraph: 0,
          });
          this.spawnBurst(h.x, h.y, '#805a33', 14, 'shard');
        }
        continue;
      }

      const dx = p.x - h.x;
      const dy = p.y - h.y;
      const dist = Math.hypot(dx, dy) || 1;
      h.facingX = dx / dist;
      h.facingY = dy / dist;

      // Tony gently hovers in the air
      if (h.kind === 'tony') {
        h.z = 0.55 + Math.sin(this.time * 4 + h.id) * 0.1;
      }

      // Windup pause before attack
      if (h.windupTimer > 0) {
        h.windupTimer -= dt;
        h.vx *= 0.85;
        h.vy *= 0.85;
        if (h.windupTimer <= 0) {
          this.executeHeroAttack(h, cfg.enemyDmgMult);
        }
      } else {
        // Smart spacing per hero
        const desiredDist = h.kind === 'hulk' ? 95 : h.kind === 'tony' ? 235 : 195;
        const moveDir = dist > desiredDist + 35 ? 1 : dist < desiredDist - 35 ? -0.55 : 0;
        const strafe = Math.sin(this.time * 1.4 + h.id) * 0.45;
        const tx = h.facingX * moveDir - h.facingY * strafe;
        const ty = h.facingY * moveDir + h.facingX * strafe;
        const mLen = Math.hypot(tx, ty) || 1;
        h.vx += ((tx / mLen) * h.speed - h.vx) * Math.min(1, dt * 6);
        h.vy += ((ty / mLen) * h.speed - h.vy) * Math.min(1, dt * 6);

        h.x += h.vx * dt;
        h.y += h.vy * dt;
        this.clampHero(h);

        h.attackCooldown -= dt;
        if (h.attackCooldown <= 0) {
          h.windupTimer = 0.52;
          if (h.kind === 'thor') {
            h.windupType = Math.random() < 0.62 ? 'throw' : 'slam';
          } else if (h.kind === 'steve') {
            h.windupType = 'shield';
          } else if (h.kind === 'tony') {
            h.windupType = 'beam';
          } else {
            h.windupType = 'leap';
            h.leapStartX = h.x;
            h.leapStartY = h.y;
            h.targetX = p.x;
            h.targetY = p.y;
            h.leapElapsed = 0;
          }
        }
      }

      // Solid separation among heroes
      for (let j = i - 1; j >= 0; j--) {
        const o = this.heroes[j];
        this.resolveCircleCircle(h, h.radius, o.x, o.y, o.radius);
      }
    }
  }

  private clampHero(h: HeroEnemy): void {
    h.x = Math.max(ARENA_RECT.x + h.radius, Math.min(ARENA_RECT.x + ARENA_RECT.w - h.radius, h.x));
    h.y = Math.max(ARENA_RECT.y + h.radius, Math.min(ARENA_RECT.y + ARENA_RECT.h - h.radius, h.y));
    if (h.z < 0.3) {
      for (const pillar of PILLARS) {
        this.resolveCircleCircle(h, h.radius, pillar.x, pillar.y, pillar.r);
      }
    }
  }

  private executeHeroAttack(h: HeroEnemy, dmgMult: number): void {
    const p = this.player;
    if (h.kind === 'thor') {
      if (h.windupType === 'throw') {
        const speed = 340;
        this.projectiles.push({
          id: this.nextEntityId++,
          owner: 'thor',
          kind: 'mjolnir',
          x: h.x + h.facingX * 22,
          y: h.y + h.facingY * 22,
          z: 0.45,
          vx: h.facingX * speed,
          vy: h.facingY * speed,
          radius: 14,
          damage: Math.round(14 * dmgMult),
          life: 2.2,
          maxLife: 2.2,
          spin: 0,
          bounces: 1,
          returningToId: h.id,
        });
        this.audio.playThunder();
        h.attackCooldown = 2.6;
      } else {
        // Sky lightning strike at Doom's position (telegraphed!)
        this.shockwaves.push({
          id: this.nextEntityId++,
          owner: 'thor',
          x: p.x,
          y: p.y,
          radius: 14,
          maxRadius: 112,
          speed: 310,
          life: 0.4,
          maxLife: 0.4,
          damage: Math.round(16 * dmgMult),
          color: PALETTE.gold,
          hitIds: new Set(),
          hitPlayer: false,
          kind: 'lightning',
          telegraph: 0.72,
        });
        h.attackCooldown = 3.2;
      }
      h.windupType = null;
    } else if (h.kind === 'steve') {
      const speed = 355;
      h.shieldUp = false;
      this.projectiles.push({
        id: this.nextEntityId++,
        owner: 'steve',
        kind: 'shield',
        x: h.x + h.facingX * 20,
        y: h.y + h.facingY * 20,
        z: 0.1, // Ground-level throw — Doom can FLY right over Steve's shield!
        vx: h.facingX * speed,
        vy: h.facingY * speed,
        radius: 13,
        damage: Math.round(12 * dmgMult),
        life: 2.4,
        maxLife: 2.4,
        spin: 0,
        bounces: 3,
        returningToId: h.id,
      });
      this.audio.playShieldClang();
      h.attackCooldown = 2.4;
      h.windupType = null;
    } else if (h.kind === 'tony') {
      // Twin cyan repulsor bolts at mid/air height!
      const baseAngle = Math.atan2(h.facingY, h.facingX);
      for (const offset of [-0.14, 0.14]) {
        const a = baseAngle + offset;
        this.projectiles.push({
          id: this.nextEntityId++,
          owner: 'tony',
          kind: 'repulsor',
          x: h.x + Math.cos(a) * 20,
          y: h.y + Math.sin(a) * 20,
          z: 0.65,
          vx: Math.cos(a) * 330,
          vy: Math.sin(a) * 330,
          radius: 9,
          damage: Math.round(9 * dmgMult),
          life: 1.8,
          maxLife: 1.8,
          spin: 0,
          bounces: 0,
        });
      }
      this.audio.playBlast();
      h.attackCooldown = 2.1;
      h.windupType = null;
    }
    // Note: Hulk leap is already triggered by windupTimer reaching 0 in stepHeroes!
  }

  private stepProjectiles(dt: number): void {
    const p = this.player;

    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const pr = this.projectiles[i];
      pr.life -= dt;
      pr.spin += dt * 15;
      pr.x += pr.vx * dt;
      pr.y += pr.vy * dt;

      if (pr.life <= 0) {
        if (pr.kind === 'shield' && pr.returningToId) {
          const steve = this.heroes.find((h) => h.id === pr.returningToId);
          if (steve) steve.shieldUp = true;
        }
        this.projectiles.splice(i, 1);
        continue;
      }

      // Bounce off arena walls (Steve's shield!) or despawn
      const minX = ARENA_RECT.x + pr.radius;
      const maxX = ARENA_RECT.x + ARENA_RECT.w - pr.radius;
      const minY = ARENA_RECT.y + pr.radius;
      const maxY = ARENA_RECT.y + ARENA_RECT.h - pr.radius;
      if (pr.x < minX || pr.x > maxX || pr.y < minY || pr.y > maxY) {
        if (pr.bounces > 0) {
          pr.bounces -= 1;
          if (pr.x < minX || pr.x > maxX) pr.vx *= -1;
          if (pr.y < minY || pr.y > maxY) pr.vy *= -1;
          pr.x = Math.max(minX, Math.min(maxX, pr.x));
          pr.y = Math.max(minY, Math.min(maxY, pr.y));
          this.audio.playShieldClang();
          this.spawnBurst(pr.x, pr.y, '#ffffff', 5, 'spark');
        } else {
          if (pr.kind === 'shield' && pr.returningToId) {
            const steve = this.heroes.find((h) => h.id === pr.returningToId);
            if (steve) steve.shieldUp = true;
          }
          this.projectiles.splice(i, 1);
          continue;
        }
      }

      // Low projectiles hit stone pillars (high shots fly over!)
      if (pr.z < 0.35) {
        let hitPillar = false;
        for (const pillar of PILLARS) {
          if (Math.hypot(pr.x - pillar.x, pr.y - pillar.y) < pr.radius + pillar.r) {
            if (pr.kind === 'shield' && pr.bounces > 0) {
              pr.bounces -= 1;
              const nx = (pr.x - pillar.x) / Math.max(1, Math.hypot(pr.x - pillar.x, pr.y - pillar.y));
              const ny = (pr.y - pillar.y) / Math.max(1, Math.hypot(pr.x - pillar.x, pr.y - pillar.y));
              const dot = pr.vx * nx + pr.vy * ny;
              pr.vx -= 2 * dot * nx;
              pr.vy -= 2 * dot * ny;
              this.audio.playShieldClang();
            } else {
              hitPillar = true;
              this.spawnBurst(pr.x, pr.y, PALETTE.doomGlow, 5, 'spark');
            }
            break;
          }
        }
        if (hitPillar) {
          this.projectiles.splice(i, 1);
          continue;
        }
      }

      if (pr.owner === 'doom') {
        let consumed = false;
        for (let j = this.heroes.length - 1; j >= 0; j--) {
          const h = this.heroes[j];
          if (Math.hypot(pr.x - h.x, pr.y - h.y) < pr.radius + h.radius + 4) {
            // Steve's raised shield reduces frontal blast damage slightly!
            let dmg = pr.damage;
            if (h.kind === 'steve' && h.shieldUp && h.stunTimer <= 0 && p.z < 0.4) {
              const dot =
                ((p.x - h.x) / Math.max(1, Math.hypot(p.x - h.x, p.y - h.y))) * h.facingX +
                ((p.y - h.y) / Math.max(1, Math.hypot(p.x - h.x, p.y - h.y))) * h.facingY;
              if (dot > 0.35) {
                dmg = Math.round(dmg * 0.45);
                this.audio.playShieldClang();
                this.spawnText(h.x, h.y - 32, 'Block', '#ffffff', 0.85);
              }
            }
            this.damageHero(h, dmg, pr.vx * 0.14, pr.vy * 0.14);
            consumed = true;
            break;
          }
        }
        if (consumed) this.projectiles.splice(i, 1);
      } else {
        // Enemy projectile vs Dr. Doom (flying avoids ground shield throws!)
        if (pr.kind === 'shield' && p.z > 0.42) continue;
        if (Math.hypot(pr.x - p.x, pr.y - p.y) < pr.radius + PLAYER_RADIUS) {
          if (pr.kind === 'shield' && pr.returningToId) {
            const steve = this.heroes.find((h) => h.id === pr.returningToId);
            if (steve) steve.shieldUp = true;
          }
          this.damagePlayer(pr.damage);
          this.projectiles.splice(i, 1);
        }
      }
    }
  }

  private stepShockwaves(dt: number): void {
    const p = this.player;

    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const sw = this.shockwaves[i];
      if (sw.telegraph > 0) {
        sw.telegraph -= dt;
        if (sw.telegraph <= 0) {
          this.audio.playThunder();
          this.shakeMag = Math.max(this.shakeMag, 6);
          this.spawnBurst(sw.x, sw.y, sw.color, 10, 'spark');
        }
        continue;
      }

      sw.life -= dt;
      sw.radius = Math.min(sw.maxRadius, sw.radius + sw.speed * dt);
      if (sw.life <= 0) {
        this.shockwaves.splice(i, 1);
        continue;
      }

      if (sw.owner === 'doom') {
        for (let j = this.heroes.length - 1; j >= 0; j--) {
          const h = this.heroes[j];
          if (sw.hitIds.has(h.id)) continue;
          const d = Math.hypot(h.x - sw.x, h.y - sw.y);
          if (d <= sw.radius + h.radius) {
            sw.hitIds.add(h.id);
            const nx = (h.x - sw.x) / Math.max(1, d);
            const ny = (h.y - sw.y) / Math.max(1, d);
            h.stunTimer = 1.25;
            h.shieldUp = false; // Earth Slam breaks Steve's shield guard!
            this.damageHero(h, sw.damage, nx * 240, ny * 240);
          }
        }
      } else if (!sw.hitPlayer) {
        const d = Math.hypot(p.x - sw.x, p.y - sw.y);
        // Flying Dr. Doom completely dodges ground EARTH tremors!
        const airDodge = sw.kind === 'earth' && p.z > 0.35;
        if (!airDodge && d <= sw.radius + PLAYER_RADIUS * 0.7) {
          sw.hitPlayer = true;
          this.damagePlayer(sw.damage);
        }
      }
    }
  }

  private damageHero(h: HeroEnemy, dmg: number, kx: number, ky: number): void {
    h.hp -= dmg;
    h.hitFlash = 0.14;
    h.vx += kx;
    h.vy += ky;
    this.spawnBurst(h.x, h.y - h.z * 48, PALETTE.doomGlow, 6, 'spark');

    if (h.hp <= 0) {
      const idx = this.heroes.indexOf(h);
      if (idx !== -1) this.heroes.splice(idx, 1);
      this.defeated += 1;
      this.doomDefeatStats[h.kind] += 1;
      this.combo += 1;
      if (this.combo > this.bestCombo) this.bestCombo = this.combo;

      const base = h.kind === 'hulk' ? 300 : h.kind === 'thor' ? 240 : 200;
      const pts = Math.round((base + Math.min(this.combo - 1, 6) * 40) * DIFFICULTY_CONFIG[this.difficulty].scoreMult);
      this.score += pts;

      this.hitstopTimer = 0.048;
      this.shakeMag = Math.max(this.shakeMag, 8.5);
      this.audio.playHeroDefeat(this.combo);
      this.spawnBurst(h.x, h.y - h.z * 48, HERO_META[h.kind].accent, 16, 'shard');
      this.spawnText(
        h.x,
        h.y - 38,
        `${h.name} KO! +${pts}`,
        PALETTE.gold,
        1.15
      );
      this.pushHud(true);
    } else {
      this.audio.playHit(dmg >= 25);
      this.spawnText(h.x, h.y - 26, `-${dmg}`, '#ffffff', dmg >= 25 ? 1.05 : 0.85);
    }
  }

  private damagePlayer(dmg: number): void {
    const p = this.player;
    if (p.invulnTimer > 0 || this.state !== 'PLAYING') return;
    p.hp = Math.max(0, p.hp - dmg);
    p.invulnTimer = 0.72;
    p.hitFlash = 0.28;
    this.combo = 0;
    this.shakeMag = Math.max(this.shakeMag, 9);
    this.audio.playPlayerHurt();
    this.spawnBurst(p.x, p.y - p.z * 38, PALETTE.coral, 10, 'spark');
    this.spawnText(p.x, p.y - 42, `-${dmg}`, PALETTE.coral, 1.05);

    if (p.hp <= 0) {
      this.state = 'GAME_OVER';
      this.clearInputs();
      this.audio.playGameOver();
      if (this.score > this.save.bestScores[this.difficulty]) {
        this.save.bestScores[this.difficulty] = this.score;
        this.isNewBest = true;
      }
      if (this.bestCombo > this.save.bestCombo) {
        this.save.bestCombo = this.bestCombo;
      }
      this.save.totalDefeated += this.defeated;
      persistSave(this.save);
    }
    this.pushHud(true);
  }

  private spawnParticle(opts: {
    x: number;
    y: number;
    vx: number;
    vy: number;
    life: number;
    size: number;
    color: string;
    kind: Particle['kind'];
    gravity?: number;
  }): void {
    const slot = this.particles.find((pt) => !pt.active);
    if (!slot) return;
    slot.active = true;
    slot.x = opts.x;
    slot.y = opts.y;
    slot.vx = opts.vx;
    slot.vy = opts.vy;
    slot.life = opts.life;
    slot.maxLife = opts.life;
    slot.size = opts.size;
    slot.color = opts.color;
    slot.kind = opts.kind;
    slot.rotation = Math.random() * Math.PI * 2;
    slot.rotSpeed = (Math.random() - 0.5) * 9;
    slot.gravity = opts.gravity ?? 0;
  }

  private spawnBurst(x: number, y: number, color: string, count: number, kind: Particle['kind']): void {
    for (let i = 0; i < count; i++) {
      const a = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.45;
      const sp = 60 + Math.random() * 145;
      this.spawnParticle({
        x,
        y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp - (kind === 'shard' ? 50 : 0),
        life: 0.3 + Math.random() * 0.35,
        size: kind === 'ring' ? 16 : 6 + Math.random() * 5,
        color,
        kind,
        gravity: kind === 'shard' ? 220 : 40,
      });
    }
  }

  private spawnText(x: number, y: number, text: string, color: string, scale = 1): void {
    const slot = this.floatingTexts.find((ft) => !ft.active);
    if (!slot) return;
    slot.active = true;
    slot.x = x;
    slot.y = y;
    slot.vy = -44;
    slot.life = 0.9;
    slot.maxLife = 0.9;
    slot.text = text;
    slot.color = color;
    slot.scale = scale;
  }

  private updateParticles(dt: number): void {
    for (const pt of this.particles) {
      if (!pt.active) continue;
      pt.life -= dt;
      if (pt.life <= 0) {
        pt.active = false;
        continue;
      }
      pt.vy += pt.gravity * dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vx *= 0.95;
      pt.vy *= 0.95;
      pt.rotation += pt.rotSpeed * dt;
    }
  }

  private updateFloatingTexts(dt: number): void {
    for (const ft of this.floatingTexts) {
      if (!ft.active) continue;
      ft.life -= dt;
      if (ft.life <= 0) {
        ft.active = false;
        continue;
      }
      ft.y += ft.vy * dt;
      ft.vy *= 0.94;
    }
  }

  private updateAfterimages(dt: number): void {
    for (let i = this.afterimages.length - 1; i >= 0; i--) {
      this.afterimages[i].life -= dt;
      if (this.afterimages[i].life <= 0) this.afterimages.splice(i, 1);
    }
  }

  private renderFrame(): void {
    this.renderer.render(this.ctx, this.viewW, this.viewH, {
      time: this.time,
      player: this.player,
      heroes: this.heroes,
      projectiles: this.projectiles,
      shockwaves: this.shockwaves,
      cracks: this.cracks,
      particles: this.particles,
      floatingTexts: this.floatingTexts,
      afterimages: this.afterimages,
      moveTarget: this.moveTarget,
      joystick: this.joystick,
      shakeX: this.shakeX,
      shakeY: this.shakeY,
      isTitle: this.state === 'TITLE',
      cameraX: this.cameraX,
      cameraY: this.cameraY,
      cameraScale: this.cameraScale,
    });
  }

  private pushHud(force: boolean): void {
    if (!force && this.state === 'TITLE') return;
    this.onHud({
      state: this.state,
      score: this.score,
      bestScore: Math.max(this.save.bestScores[this.difficulty], this.score),
      wave: this.wave,
      defeated: this.defeated,
      combo: this.combo,
      bestCombo: Math.max(this.bestCombo, this.save.bestCombo),
      hp: Math.ceil(this.player.hp),
      maxHp: this.player.maxHp,
      energy: Math.round(this.player.energy),
      isFlying: this.player.isFlying,
      blastReadyRatio: 1 - Math.min(1, this.player.blastCooldown / BLAST_COOLDOWN),
      earthReadyRatio: 1 - Math.min(1, this.player.earthCooldown / EARTH_COOLDOWN),
      activeHeroes: this.heroes.map((h) => ({
        kind: h.kind,
        name: h.name,
        hpRatio: Math.max(0, h.hp / h.maxHp),
      })),
      fpsMode: this.fpsMode,
      measuredFps: this.measuredFps,
      difficulty: this.difficulty,
      muted: this.audio.isMuted(),
      elapsedSec: Math.floor(this.elapsedSec),
      isNewBest: this.isNewBest,
      showTouchHint: this.touchHintTimer > 0,
      doomDefeatStats: { ...this.doomDefeatStats },
    });
  }
}
