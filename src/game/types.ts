export type GameState = 'TITLE' | 'PLAYING' | 'PAUSED' | 'GAME_OVER';

export type FpsMode = 30 | 60;

export type Difficulty = 'relaxed' | 'heroic' | 'doom';

export type HeroKind = 'thor' | 'steve' | 'tony' | 'hulk';

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface Pillar {
  id: number;
  x: number;
  y: number;
  r: number;
}

export interface HeroEnemy {
  id: number;
  kind: HeroKind;
  name: string;
  x: number;
  y: number;
  z: number; // elevation above ground (Tony flies, Hulk leaps!)
  vx: number;
  vy: number;
  facingX: number;
  facingY: number;
  radius: number;
  hp: number;
  maxHp: number;
  speed: number;
  attackCooldown: number;
  windupTimer: number;
  windupType: 'throw' | 'slam' | 'beam' | 'leap' | 'shield' | null;
  targetX: number;
  targetY: number;
  hitFlash: number;
  stunTimer: number;
  shieldUp: boolean;
  spawnAnim: number;
  walkCycle: number;
  leapStartX: number;
  leapStartY: number;
  leapDuration: number;
  leapElapsed: number;
}

export interface Projectile {
  id: number;
  owner: 'doom' | HeroKind;
  kind: 'doom_bolt' | 'mjolnir' | 'shield' | 'repulsor';
  x: number;
  y: number;
  z: number; // height: ground (0) vs air (1)
  vx: number;
  vy: number;
  radius: number;
  damage: number;
  life: number;
  maxLife: number;
  spin: number;
  bounces: number;
  returningToId?: number;
}

export interface Shockwave {
  id: number;
  owner: 'doom' | 'hulk' | 'thor';
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  speed: number;
  life: number;
  maxLife: number;
  damage: number;
  color: string;
  hitIds: Set<number>;
  hitPlayer: boolean;
  kind: 'earth' | 'lightning';
  telegraph: number; // >0 = warning ring before strike
}

export interface CrackDecal {
  x: number;
  y: number;
  radius: number;
  life: number;
  maxLife: number;
  seed: number;
}

export interface Particle {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
  kind: 'circle' | 'shard' | 'ring' | 'spark' | 'bolt';
  rotation: number;
  rotSpeed: number;
  gravity: number;
}

export interface FloatingText {
  active: boolean;
  x: number;
  y: number;
  vy: number;
  life: number;
  maxLife: number;
  text: string;
  color: string;
  scale: number;
}

export interface Afterimage {
  x: number;
  y: number;
  z: number;
  life: number;
  maxLife: number;
  color: string;
}

export interface HudSnapshot {
  state: GameState;
  score: number;
  bestScore: number;
  wave: number;
  defeated: number;
  combo: number;
  bestCombo: number;
  hp: number;
  maxHp: number;
  energy: number; // 0..100 for flight & powers
  isFlying: boolean;
  blastReadyRatio: number;
  earthReadyRatio: number;
  activeHeroes: Array<{ kind: HeroKind; name: string; hpRatio: number }>;
  fpsMode: FpsMode;
  measuredFps: number;
  difficulty: Difficulty;
  muted: boolean;
  elapsedSec: number;
  isNewBest: boolean;
  showTouchHint: boolean;
  doomDefeatStats: Record<HeroKind, number>;
}

export interface SaveData {
  bestScores: Record<Difficulty, number>;
  totalDefeated: number;
  bestCombo: number;
  fpsMode: FpsMode;
  difficulty: Difficulty;
  muted: boolean;
}

export const DIFFICULTY_CONFIG: Record<
  Difficulty,
  {
    label: string;
    subtitle: string;
    playerHp: number;
    enemyHpMult: number;
    enemyDmgMult: number;
    spawnBase: number;
    scoreMult: number;
  }
> = {
  relaxed: {
    label: 'Relaxed',
    subtitle: 'Easy skirmish',
    playerHp: 140,
    enemyHpMult: 0.85,
    enemyDmgMult: 0.72,
    spawnBase: 4.5,
    scoreMult: 1,
  },
  heroic: {
    label: 'Heroic',
    subtitle: 'Classic battle',
    playerHp: 110,
    enemyHpMult: 1.0,
    enemyDmgMult: 1.0,
    spawnBase: 3.4,
    scoreMult: 1.3,
  },
  doom: {
    label: 'Doom',
    subtitle: 'All-out war',
    playerHp: 95,
    enemyHpMult: 1.25,
    enemyDmgMult: 1.25,
    spawnBase: 2.6,
    scoreMult: 1.75,
  },
};

export const HERO_META: Record<
  HeroKind,
  { name: string; color: string; accent: string; baseHp: number; radius: number; speed: number }
> = {
  thor: {
    name: 'Thor',
    color: '#2d6cc4',
    accent: '#f5c443',
    baseHp: 95,
    radius: 21,
    speed: 122,
  },
  steve: {
    name: 'Steve',
    color: '#234b8a',
    accent: '#d43a3a',
    baseHp: 85,
    radius: 19,
    speed: 148,
  },
  tony: {
    name: 'Tony',
    color: '#c8382f',
    accent: '#f2b830',
    baseHp: 80,
    radius: 19,
    speed: 138,
  },
  hulk: {
    name: 'Hulk',
    color: '#4b9440',
    accent: '#78c968',
    baseHp: 155,
    radius: 29,
    speed: 108,
  },
};

export const PALETTE = {
  backdrop: '#b5b8aa',
  wallOuter: '#424b50',
  wallTop: '#677175',
  stoneA: '#dbd4c6',
  stoneB: '#cfc6b5',
  stoneGrout: '#b9b09f',
  ink: '#1a2326',
  inkMuted: '#4e5c60',
  doomGreen: '#1d9a5c',
  doomDark: '#12633b',
  doomGlow: '#43e08f',
  doomArmor: '#bcc8ce',
  earthGold: '#d89b3c',
  earthBrown: '#805a33',
  coral: '#d4453a',
  amber: '#e09b2c',
  gold: '#f5c443',
  cyan: '#36bae0',
};
