import { ARENA_RECT, PILLARS, WORLD_H, WORLD_W } from './roomLayout';
import type {
  Afterimage,
  CrackDecal,
  FloatingText,
  HeroEnemy,
  Particle,
  Pillar,
  Projectile,
  Shockwave,
} from './types';
import { HERO_META, PALETTE } from './types';

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

export interface RenderState {
  time: number;
  player: {
    x: number;
    y: number;
    z: number; // 0 = ground, 1 = soaring in air
    vx: number;
    vy: number;
    facingX: number;
    facingY: number;
    isFlying: boolean;
    hp: number;
    maxHp: number;
    energy: number;
    invulnTimer: number;
    hitFlash: number;
    squashX: number;
    squashY: number;
    walkCycle: number;
    slamAnim: number;
  };
  heroes: HeroEnemy[];
  projectiles: Projectile[];
  shockwaves: Shockwave[];
  cracks: CrackDecal[];
  particles: Particle[];
  floatingTexts: FloatingText[];
  afterimages: Afterimage[];
  moveTarget: { x: number; y: number } | null;
  joystick: {
    active: boolean;
    originX: number;
    originY: number;
    knobX: number;
    knobY: number;
    radius: number;
  };
  shakeX: number;
  shakeY: number;
  isTitle: boolean;
  cameraX: number;
  cameraY: number;
  cameraScale: number;
}

export class ArenaRenderer {
  private staticCanvas: HTMLCanvasElement;
  private staticBuilt = false;

  constructor() {
    this.staticCanvas = document.createElement('canvas');
    this.staticCanvas.width = WORLD_W;
    this.staticCanvas.height = WORLD_H;
  }

  private ensureStaticLayer(): void {
    if (this.staticBuilt) return;
    this.staticBuilt = true;
    const ctx = this.staticCanvas.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, WORLD_W, WORLD_H);

    // Fortress outer shadow
    ctx.fillStyle = 'rgba(26, 35, 38, 0.24)';
    roundRect(ctx, 40, 56, WORLD_W - 80, WORLD_H - 96, 30);
    ctx.fill();

    // Stone castle parapet outer wall
    ctx.fillStyle = PALETTE.wallOuter;
    roundRect(ctx, 38, 44, WORLD_W - 76, WORLD_H - 88, 28);
    ctx.fill();

    // Beveled parapet top stones
    ctx.strokeStyle = PALETTE.wallTop;
    ctx.lineWidth = 8;
    roundRect(ctx, 48, 54, WORLD_W - 96, WORLD_H - 108, 22);
    ctx.stroke();

    // Battlement crenels along top & bottom edges
    ctx.fillStyle = '#798387';
    for (let x = 90; x < WORLD_W - 110; x += 64) {
      roundRect(ctx, x, 40, 34, 16, 4);
      ctx.fill();
      roundRect(ctx, x, WORLD_H - 56, 34, 16, 4);
      ctx.fill();
    }

    // Main sunlit courtyard floor
    const { x: fx, y: fy, w: fw, h: fh } = ARENA_RECT;
    ctx.save();
    roundRect(ctx, fx, fy, fw, fh, 18);
    ctx.clip();

    const tile = 56;
    for (let ty = fy; ty < fy + fh; ty += tile) {
      const r = Math.floor((ty - fy) / tile);
      for (let tx = fx; tx < fx + fw; tx += tile) {
        const c = Math.floor((tx - fx) / tile);
        ctx.fillStyle = (r + c) % 2 === 0 ? PALETTE.stoneA : PALETTE.stoneB;
        ctx.fillRect(tx, ty, tile + 0.5, tile + 0.5);
        // Subtle weathered speck
        if ((r * 7 + c * 13) % 5 === 0) {
          ctx.fillStyle = 'rgba(26, 35, 38, 0.04)';
          ctx.fillRect(tx + 12, ty + 14, 18, 12);
        }
      }
    }

    // Flagstone grout lines
    ctx.strokeStyle = PALETTE.stoneGrout;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (let tx = fx + tile; tx < fx + fw; tx += tile) {
      ctx.moveTo(tx, fy);
      ctx.lineTo(tx, fy + fh);
    }
    for (let ty = fy + tile; ty < fy + fh; ty += tile) {
      ctx.moveTo(fx, ty);
      ctx.lineTo(fx + fw, ty);
    }
    ctx.stroke();

    // Central carved Latverian Crest Ring
    const cx = WORLD_W / 2;
    const cy = WORLD_H / 2;
    ctx.strokeStyle = 'rgba(29, 154, 92, 0.22)';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(cx, cy, 114, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(26, 35, 38, 0.12)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy, 98, 0, Math.PI * 2);
    ctx.stroke();

    // Subtle geometric "D" / shield emblem compass in stone
    ctx.fillStyle = 'rgba(29, 154, 92, 0.09)';
    ctx.beginPath();
    ctx.moveTo(cx, cy - 82);
    ctx.lineTo(cx + 66, cy);
    ctx.lineTo(cx, cy + 82);
    ctx.lineTo(cx - 66, cy);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = 'rgba(255, 248, 224, 0.25)';
    ctx.beginPath();
    ctx.arc(cx, cy, 34, 0, Math.PI * 2);
    ctx.fill();

    // Warm golden angled sunlight sweeping across courtyard
    const sunGrad = ctx.createLinearGradient(fx, fy, fx + fw * 0.65, fy + fh);
    sunGrad.addColorStop(0, 'rgba(255, 244, 204, 0.26)');
    sunGrad.addColorStop(0.55, 'rgba(255, 244, 204, 0.04)');
    sunGrad.addColorStop(1, 'rgba(26, 35, 38, 0.14)');
    ctx.fillStyle = sunGrad;
    ctx.fillRect(fx, fy, fw, fh);

    // Inner parapet wall drop shadow
    ctx.strokeStyle = 'rgba(26, 35, 38, 0.22)';
    ctx.lineWidth = 14;
    roundRect(ctx, fx - 4, fy - 4, fw + 8, fh + 8, 18);
    ctx.stroke();

    ctx.restore();

    // Crisp dark ink arena edge
    ctx.strokeStyle = PALETTE.ink;
    ctx.lineWidth = 3;
    roundRect(ctx, fx, fy, fw, fh, 18);
    ctx.stroke();

    // Corner green banners
    const bannerPts = [
      { x: 96, y: 58 },
      { x: WORLD_W - 96, y: 58 },
      { x: 96, y: WORLD_H - 58 },
      { x: WORLD_W - 96, y: WORLD_H - 58 },
    ];
    for (const bp of bannerPts) {
      ctx.fillStyle = PALETTE.doomGreen;
      ctx.beginPath();
      ctx.arc(bp.x, bp.y, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = PALETTE.gold;
      ctx.lineWidth = 2.5;
      ctx.stroke();
    }
  }

  private drawPillar(ctx: CanvasRenderingContext2D, p: Pillar): void {
    // Contact shadow offset southeast
    ctx.fillStyle = 'rgba(26, 35, 38, 0.24)';
    ctx.beginPath();
    ctx.ellipse(p.x + 8, p.y + 12, p.r + 3, p.r * 0.88, 0, 0, Math.PI * 2);
    ctx.fill();

    // Pillar shaft
    ctx.fillStyle = '#757f82';
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = PALETTE.ink;
    ctx.lineWidth = 2.8;
    ctx.stroke();

    // Sunlit stone cap elevated slightly
    ctx.fillStyle = '#aeb3ad';
    ctx.beginPath();
    ctx.arc(p.x, p.y - 8, p.r - 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = PALETTE.ink;
    ctx.lineWidth = 2.4;
    ctx.stroke();

    // Emerald brazier emblem in center of pillar cap
    ctx.fillStyle = PALETTE.doomGreen;
    ctx.beginPath();
    ctx.arc(p.x, p.y - 8, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.doomGlow;
    ctx.beginPath();
    ctx.arc(p.x - 1, p.y - 9, 4, 0, Math.PI * 2);
    ctx.fill();
  }

  private drawCrack(ctx: CanvasRenderingContext2D, c: CrackDecal): void {
    const t = Math.min(1, c.life / c.maxLife);
    ctx.save();
    ctx.globalAlpha = t * 0.72;
    ctx.translate(c.x, c.y);
    ctx.strokeStyle = '#3a3026';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI * 2) / 8 + c.seed;
      const len = c.radius * (0.55 + ((i * 37) % 10) * 0.045);
      const midA = a + (i % 2 === 0 ? 0.14 : -0.14);
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * 10, Math.sin(a) * 10);
      ctx.lineTo(Math.cos(midA) * len * 0.55, Math.sin(midA) * len * 0.55);
      ctx.lineTo(Math.cos(a) * len, Math.sin(a) * len);
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawShockwave(ctx: CanvasRenderingContext2D, sw: Shockwave, time: number): void {
    if (sw.telegraph > 0) {
      // Clear warning telegraph ring before Thor lightning / Hulk smash lands
      ctx.save();
      const pulse = 0.5 + 0.5 * Math.sin(time * 24);
      ctx.fillStyle =
        sw.kind === 'lightning'
          ? `rgba(245, 196, 67, ${0.15 + pulse * 0.18})`
          : `rgba(212, 69, 58, ${0.14 + pulse * 0.16})`;
      ctx.beginPath();
      ctx.arc(sw.x, sw.y, sw.maxRadius * 0.72, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = sw.color;
      ctx.lineWidth = 3.5;
      ctx.setLineDash([8, 6]);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
      return;
    }

    const alpha = Math.max(0, sw.life / sw.maxLife);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = sw.color;
    ctx.lineWidth = Math.max(3, 14 * alpha);
    ctx.beginPath();
    ctx.arc(sw.x, sw.y, sw.radius, 0, Math.PI * 2);
    ctx.stroke();

    // Inner bright rim
    ctx.strokeStyle = sw.owner === 'doom' ? PALETTE.doomGlow : '#fff7cf';
    ctx.lineWidth = Math.max(1.5, 4.5 * alpha);
    ctx.beginPath();
    ctx.arc(sw.x, sw.y, Math.max(1, sw.radius - 5), 0, Math.PI * 2);
    ctx.stroke();

    if (sw.kind === 'lightning' && alpha > 0.45) {
      // Stylized thunderbolt column from sky!
      ctx.fillStyle = `rgba(255, 240, 145, ${alpha * 0.65})`;
      ctx.fillRect(sw.x - 16, sw.y - 260, 32, 260);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(sw.x + 8, sw.y - 250);
      ctx.lineTo(sw.x - 12, sw.y - 160);
      ctx.lineTo(sw.x + 10, sw.y - 90);
      ctx.lineTo(sw.x, sw.y);
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawDrDoom(
    ctx: CanvasRenderingContext2D,
    player: RenderState['player'],
    time: number
  ): void {
    const liftPx = player.z * 38;
    const scaleBoost = 1 + player.z * 0.14;

    // Grounded contact shadow (stays on the earth and shrinks as Doom flies higher!)
    ctx.save();
    const shadowScale = 1 - player.z * 0.34;
    ctx.fillStyle = `rgba(26, 35, 38, ${0.28 - player.z * 0.1})`;
    ctx.beginPath();
    ctx.ellipse(player.x, player.y + 15, 22 * shadowScale, 11 * shadowScale, 0, 0, Math.PI * 2);
    ctx.fill();

    // Airborne indicator ring on ground beneath Doom so height feels unmistakably readable
    if (player.z > 0.15) {
      ctx.strokeStyle = `rgba(67, 224, 143, ${0.42 * player.z})`;
      ctx.lineWidth = 2;
      ctx.setLineDash([5, 5]);
      ctx.beginPath();
      ctx.ellipse(player.x, player.y + 15, 25, 13, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.restore();

    ctx.save();
    ctx.translate(player.x, player.y - liftPx);

    if (player.invulnTimer > 0 && Math.floor(time * 20) % 2 === 0) {
      ctx.globalAlpha = 0.6;
    }

    const speed = Math.hypot(player.vx, player.vy);
    const bob =
      player.z > 0.2
        ? Math.sin(time * 7) * 3.5
        : speed > 18
          ? Math.abs(Math.sin(player.walkCycle)) * -3
          : Math.sin(time * 3) * -1;

    ctx.translate(0, bob);
    ctx.scale(player.squashX * scaleBoost, player.squashY * scaleBoost);

    // Emerald jet boot thruster flames when flying!
    if (player.z > 0.12) {
      const flicker = 0.8 + Math.sin(time * 38) * 0.25;
      for (const fx of [-8, 8]) {
        ctx.fillStyle = PALETTE.doomGlow;
        ctx.beginPath();
        ctx.moveTo(fx - 5, 14);
        ctx.lineTo(fx + 5, 14);
        ctx.lineTo(fx, 14 + (16 + player.z * 14) * flicker);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.moveTo(fx - 2.5, 14);
        ctx.lineTo(fx + 2.5, 14);
        ctx.lineTo(fx, 14 + (8 + player.z * 7) * flicker);
        ctx.closePath();
        ctx.fill();
      }
    } else {
      // Stepping armored boots
      const step = speed > 18 ? Math.sin(player.walkCycle) * 5 : 0;
      ctx.fillStyle = '#5f6c72';
      ctx.strokeStyle = PALETTE.ink;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(-7, 14 + step * 0.45, 6, 4.2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(7, 14 - step * 0.45, 6, 4.2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // Billowing emerald cape behind Dr. Doom
    const capeSway = -player.facingX * 8 + Math.sin(time * (player.z > 0.2 ? 12 : 4)) * (player.z > 0.2 ? 6 : 2.5);
    ctx.fillStyle = PALETTE.doomDark;
    ctx.beginPath();
    ctx.moveTo(-16, -8);
    ctx.lineTo(16, -8);
    ctx.quadraticCurveTo(22 + capeSway, 10, 14 + capeSway * 1.2, 22);
    ctx.lineTo(-14 + capeSway * 1.2, 22);
    ctx.quadraticCurveTo(-22 + capeSway, 10, -16, -8);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = PALETTE.ink;
    ctx.lineWidth = 2.4;
    ctx.stroke();

    // Brushed steel armored chest
    ctx.fillStyle = player.hitFlash > 0 ? '#ffffff' : PALETTE.doomArmor;
    ctx.beginPath();
    ctx.ellipse(0, 2, 18, 15, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = PALETTE.ink;
    ctx.lineWidth = 2.6;
    ctx.stroke();

    // Emerald tunic overlay & gold clasp studs
    ctx.fillStyle = PALETTE.doomGreen;
    roundRect(ctx, -11, -7, 22, 19, 5);
    ctx.fill();
    ctx.strokeStyle = PALETTE.ink;
    ctx.lineWidth = 2;
    ctx.stroke();

    // Twin golden cloak clasps on shoulders
    ctx.fillStyle = PALETTE.gold;
    ctx.beginPath();
    ctx.arc(-11, -6, 4.2, 0, Math.PI * 2);
    ctx.arc(11, -6, 4.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = PALETTE.ink;
    ctx.lineWidth = 1.6;
    ctx.stroke();

    // Utility belt
    ctx.fillStyle = '#5c4632';
    roundRect(ctx, -13, 8, 26, 6, 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.gold;
    ctx.fillRect(-4, 7.5, 8, 7);

    // Emerald mystic hood
    ctx.fillStyle = PALETTE.doomGreen;
    ctx.beginPath();
    ctx.arc(0, -11, 16.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = PALETTE.ink;
    ctx.lineWidth = 2.6;
    ctx.stroke();

    // Iron faceplate mask inside hood
    const lookX = player.facingX * 2.5;
    const lookY = player.facingY * 1.6;
    ctx.fillStyle = player.hitFlash > 0 ? '#ffffff' : '#ced8dd';
    roundRect(ctx, -10.5 + lookX * 0.4, -19 + lookY * 0.4, 21, 18, 6);
    ctx.fill();
    ctx.strokeStyle = PALETTE.ink;
    ctx.lineWidth = 2;
    ctx.stroke();

    // Iconic glowing emerald eyes
    ctx.fillStyle = '#192224';
    roundRect(ctx, -8.5 + lookX * 0.6, -13.5 + lookY * 0.5, 7, 4.2, 1.5);
    ctx.fill();
    roundRect(ctx, 1.5 + lookX * 0.6, -13.5 + lookY * 0.5, 7, 4.2, 1.5);
    ctx.fill();
    ctx.fillStyle = PALETTE.doomGlow;
    ctx.fillRect(-7 + lookX * 0.6, -12.4 + lookY * 0.5, 4.2, 2);
    ctx.fillRect(2.8 + lookX * 0.6, -12.4 + lookY * 0.5, 4.2, 2);

    // Mask mouth grille
    ctx.fillStyle = '#738288';
    ctx.fillRect(-6 + lookX * 0.4, -6 + lookY * 0.4, 12, 3.2);

    // Armored hand glowing when firing / slamming
    const handX = player.facingX * 20;
    const handY = -1 + player.facingY * 14;
    ctx.fillStyle = PALETTE.doomGlow;
    ctx.globalAlpha = Math.max(ctx.globalAlpha, 0.35);
    ctx.beginPath();
    ctx.arc(handX, handY, 6 + (player.slamAnim > 0 ? 5 : 0), 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.fillStyle = PALETTE.doomArmor;
    ctx.beginPath();
    ctx.arc(handX, handY, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = PALETTE.ink;
    ctx.lineWidth = 1.6;
    ctx.stroke();

    ctx.restore();
  }

  private drawHero(ctx: CanvasRenderingContext2D, h: HeroEnemy, time: number): void {
    const meta = HERO_META[h.kind];
    const liftPx = h.z * 58;
    const scale = h.spawnAnim * (1 + h.z * 0.12);

    // Grounded contact shadow
    ctx.save();
    const sScale = Math.max(0.55, 1 - h.z * 0.35);
    ctx.fillStyle = 'rgba(26, 35, 38, 0.25)';
    ctx.beginPath();
    ctx.ellipse(h.x, h.y + h.radius * 0.72, h.radius * sScale, h.radius * 0.48 * sScale, 0, 0, Math.PI * 2);
    ctx.fill();

    // Attack windup telegraph circle on the ground!
    if (h.windupTimer > 0) {
      const pulse = 0.5 + 0.5 * Math.sin(time * 28);
      ctx.strokeStyle = h.windupType === 'leap' ? '#d4453a' : meta.accent;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(h.x, h.y, h.radius + 10 + pulse * 6, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();

    ctx.save();
    ctx.translate(h.x, h.y - liftPx);
    ctx.scale(scale, scale);

    // Hulk green roar / Tony flying thrusters
    if (h.kind === 'tony' && h.z > 0.1) {
      ctx.fillStyle = '#36bae0';
      ctx.beginPath();
      ctx.arc(-6, 16, 4.5, 0, Math.PI * 2);
      ctx.arc(6, 16, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }

    const bodyColor = h.hitFlash > 0 ? '#ffffff' : meta.color;
    const r = h.radius;

    // Thor crimson cape
    if (h.kind === 'thor') {
      ctx.fillStyle = '#c83a35';
      ctx.beginPath();
      ctx.moveTo(-15, -6);
      ctx.lineTo(15, -6);
      ctx.lineTo(18 - h.facingX * 6, 20);
      ctx.lineTo(-18 - h.facingX * 6, 20);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = PALETTE.ink;
      ctx.lineWidth = 2.2;
      ctx.stroke();
    }

    // Torso
    ctx.fillStyle = bodyColor;
    ctx.beginPath();
    ctx.ellipse(0, 2, r * 0.88, r * 0.72, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = PALETTE.ink;
    ctx.lineWidth = 2.5;
    ctx.stroke();

    // Kind-specific chest details
    if (h.kind === 'hulk') {
      // Purple shorts belt
      ctx.fillStyle = '#6a4d8f';
      roundRect(ctx, -r * 0.72, 6, r * 1.44, 10, 4);
      ctx.fill();
      ctx.stroke();
    } else if (h.kind === 'steve') {
      // White chest star
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(0, 2, 5.5, 0, Math.PI * 2);
      ctx.fill();
    } else if (h.kind === 'tony') {
      // Glowing cyan arc reactor
      ctx.fillStyle = '#e3f9ff';
      ctx.beginPath();
      ctx.arc(0, 1, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#36bae0';
      ctx.lineWidth = 2.5;
      ctx.stroke();
    } else if (h.kind === 'thor') {
      // Six silver armor discs
      ctx.fillStyle = '#dce4e8';
      ctx.beginPath();
      ctx.arc(-6, -1, 3.2, 0, Math.PI * 2);
      ctx.arc(6, -1, 3.2, 0, Math.PI * 2);
      ctx.arc(-5, 6, 3, 0, Math.PI * 2);
      ctx.arc(5, 6, 3, 0, Math.PI * 2);
      ctx.fill();
    }

    // Head
    const headY = -r * 0.56;
    const headR = h.kind === 'hulk' ? 15.5 : 12.5;
    ctx.fillStyle =
      h.hitFlash > 0
        ? '#ffffff'
        : h.kind === 'hulk'
          ? '#5cb04e'
          : h.kind === 'tony'
            ? '#c8382f'
            : h.kind === 'steve'
              ? '#234b8a'
              : '#f2cba8';
    ctx.beginPath();
    ctx.arc(0, headY, headR, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = PALETTE.ink;
    ctx.lineWidth = 2.4;
    ctx.stroke();

    // Helmet / hair details
    if (h.kind === 'thor') {
      // Blonde hair + silver winged helm
      ctx.fillStyle = '#f5c443';
      ctx.beginPath();
      ctx.arc(0, headY - 2, headR, Math.PI * 0.9, Math.PI * 2.1);
      ctx.fill();
      ctx.fillStyle = '#d8e2e6';
      ctx.beginPath();
      ctx.moveTo(-headR, headY - 3);
      ctx.lineTo(-headR - 7, headY - 12);
      ctx.lineTo(-headR + 3, headY - 8);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(headR, headY - 3);
      ctx.lineTo(headR + 7, headY - 12);
      ctx.lineTo(headR - 3, headY - 8);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Mjolnir hammer at side
      ctx.fillStyle = '#cfd8dc';
      roundRect(ctx, 13, -4, 14, 10, 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#6d4c41';
      ctx.fillRect(18, 6, 4, 11);
    } else if (h.kind === 'steve') {
      // Iconic shield held in front if shieldUp
      if (h.shieldUp) {
        const sx = h.facingX * 16;
        const sy = h.facingY * 12;
        this.drawShield(ctx, sx, sy, 13);
      }
      // Helmet "A" crest
      ctx.fillStyle = '#ffffff';
      ctx.font = '800 9px Outfit, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('A', 0, headY - 4);
    } else if (h.kind === 'tony') {
      // Gold faceplate + glowing eyes
      ctx.fillStyle = '#f2b830';
      roundRect(ctx, -8.5, headY - 6, 17, 13, 4);
      ctx.fill();
      ctx.strokeStyle = PALETTE.ink;
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.fillStyle = '#e0f8ff';
      ctx.fillRect(-6, headY - 2, 4.5, 2.2);
      ctx.fillRect(1.5, headY - 2, 4.5, 2.2);
    } else if (h.kind === 'hulk') {
      // Dark hair + fierce brows
      ctx.fillStyle = '#263822';
      ctx.beginPath();
      ctx.arc(0, headY - 4, headR - 1, Math.PI * 1.0, Math.PI * 2.0);
      ctx.fill();
      ctx.fillStyle = '#1b2428';
      ctx.fillRect(-7, headY - 1, 4, 3);
      ctx.fillRect(3, headY - 1, 4, 3);
    }

    // Stun stars after Earth Slam!
    if (h.stunTimer > 0) {
      for (let i = 0; i < 3; i++) {
        const a = time * 8 + (i * Math.PI * 2) / 3;
        ctx.fillStyle = PALETTE.gold;
        ctx.beginPath();
        ctx.arc(Math.cos(a) * 16, headY - 18 + Math.sin(a) * 5, 3.6, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Clean compact HP bar above hero
    const bw = h.kind === 'hulk' ? 48 : 38;
    const by = headY - headR - 12;
    const ratio = Math.max(0, Math.min(1, h.hp / h.maxHp));
    ctx.fillStyle = 'rgba(26, 35, 38, 0.72)';
    roundRect(ctx, -bw / 2 - 1.5, by - 1.5, bw + 3, 7, 4);
    ctx.fill();
    ctx.fillStyle = ratio < 0.35 ? '#e04f44' : meta.accent;
    roundRect(ctx, -bw / 2, by, bw * ratio, 4, 3);
    ctx.fill();

    ctx.restore();
  }

  private drawShield(ctx: CanvasRenderingContext2D, x: number, y: number, r: number): void {
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = '#d43a3a';
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = PALETTE.ink;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.72, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#d43a3a';
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.48, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#234b8a';
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.12, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  private drawProjectile(ctx: CanvasRenderingContext2D, proj: Projectile): void {
    const lift = proj.z * 32;
    ctx.save();
    ctx.translate(proj.x, proj.y - lift);

    if (proj.kind === 'doom_bolt') {
      const ang = Math.atan2(proj.vy, proj.vx);
      ctx.rotate(ang);
      ctx.fillStyle = 'rgba(67, 224, 143, 0.38)';
      ctx.beginPath();
      ctx.ellipse(-6, 0, 18, 9, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = PALETTE.doomGlow;
      ctx.beginPath();
      ctx.ellipse(2, 0, 11, 6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(4, 0, 3.8, 0, Math.PI * 2);
      ctx.fill();
    } else if (proj.kind === 'mjolnir') {
      ctx.rotate(proj.spin);
      ctx.fillStyle = 'rgba(245, 196, 67, 0.35)';
      ctx.beginPath();
      ctx.arc(0, 0, 18, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#6d4c41';
      ctx.fillRect(-3, 2, 6, 14);
      ctx.fillStyle = '#cfd8dc';
      roundRect(ctx, -12, -10, 24, 15, 3);
      ctx.fill();
      ctx.strokeStyle = PALETTE.ink;
      ctx.lineWidth = 2;
      ctx.stroke();
    } else if (proj.kind === 'shield') {
      this.drawShield(ctx, 0, 0, 13.5);
    } else if (proj.kind === 'repulsor') {
      const ang = Math.atan2(proj.vy, proj.vx);
      ctx.rotate(ang);
      ctx.fillStyle = 'rgba(54, 186, 224, 0.42)';
      ctx.beginPath();
      ctx.ellipse(-4, 0, 15, 7, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#e6fbff';
      ctx.beginPath();
      ctx.ellipse(2, 0, 9, 4.2, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  private drawParticle(ctx: CanvasRenderingContext2D, p: Particle): void {
    const t = Math.max(0, p.life / p.maxLife);
    ctx.save();
    ctx.globalAlpha = t;
    ctx.translate(p.x, p.y);
    ctx.rotate(p.rotation);

    if (p.kind === 'circle') {
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(0, 0, p.size * (0.35 + 0.65 * t), 0, Math.PI * 2);
      ctx.fill();
    } else if (p.kind === 'shard') {
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.moveTo(0, -p.size);
      ctx.lineTo(p.size * 0.7, p.size * 0.7);
      ctx.lineTo(-p.size * 0.7, p.size * 0.5);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = PALETTE.ink;
      ctx.lineWidth = 1.2;
      ctx.stroke();
    } else if (p.kind === 'ring') {
      ctx.strokeStyle = p.color;
      ctx.lineWidth = Math.max(1, 3.5 * t);
      ctx.beginPath();
      ctx.arc(0, 0, p.size * (1 + (1 - t) * 2), 0, Math.PI * 2);
      ctx.stroke();
    } else {
      ctx.fillStyle = p.color;
      ctx.fillRect(-p.size, -p.size * 0.28, p.size * 2, p.size * 0.56);
    }

    ctx.restore();
  }

  public render(
    ctx: CanvasRenderingContext2D,
    viewW: number,
    viewH: number,
    rs: RenderState
  ): void {
    this.ensureStaticLayer();

    // Warm sunlit sky/stone backdrop behind castle walls
    ctx.fillStyle = PALETTE.backdrop;
    ctx.fillRect(0, 0, viewW, viewH);

    ctx.save();
    ctx.translate(viewW / 2 + rs.shakeX, viewH / 2 + rs.shakeY);
    ctx.scale(rs.cameraScale, rs.cameraScale);
    ctx.translate(-rs.cameraX, -rs.cameraY);

    ctx.drawImage(this.staticCanvas, 0, 0);

    // Earth-shatter cracks etched onto courtyard stone
    for (const c of rs.cracks) {
      this.drawCrack(ctx, c);
    }

    // Ground shockwaves & telegraph rings
    for (const sw of rs.shockwaves) {
      this.drawShockwave(ctx, sw, rs.time);
    }

    // Tap-to-move crisp emerald guide marker
    if (rs.moveTarget && !rs.isTitle) {
      const pulse = 1 + Math.sin(rs.time * 10) * 0.14;
      ctx.save();
      ctx.strokeStyle = 'rgba(29, 154, 92, 0.42)';
      ctx.lineWidth = 2.5;
      ctx.setLineDash([6, 6]);
      ctx.beginPath();
      ctx.moveTo(rs.player.x, rs.player.y);
      ctx.lineTo(rs.moveTarget.x, rs.moveTarget.y);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.strokeStyle = PALETTE.doomGlow;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(rs.moveTarget.x, rs.moveTarget.y, 13 * pulse, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Flight/dash afterimages
    for (const img of rs.afterimages) {
      const a = (img.life / img.maxLife) * 0.3;
      ctx.fillStyle = img.color;
      ctx.globalAlpha = a;
      ctx.beginPath();
      ctx.arc(img.x, img.y - img.z * 38, 17, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }

    // Depth-sorted ground layer: pillars + grounded heroes + grounded Doom
    type DrawItem = { y: number; draw: () => void };
    const groundItems: DrawItem[] = [];
    const airItems: DrawItem[] = [];

    for (const pillar of PILLARS) {
      groundItems.push({ y: pillar.y + 8, draw: () => this.drawPillar(ctx, pillar) });
    }
    for (const h of rs.heroes) {
      const target = h.z > 0.25 ? airItems : groundItems;
      target.push({ y: h.y, draw: () => this.drawHero(ctx, h, rs.time) });
    }
    const doomTarget = rs.player.z > 0.25 ? airItems : groundItems;
    doomTarget.push({ y: rs.player.y, draw: () => this.drawDrDoom(ctx, rs.player, rs.time) });

    groundItems.sort((a, b) => a.y - b.y);
    for (const item of groundItems) item.draw();

    // Ground projectiles
    for (const proj of rs.projectiles) {
      if (proj.z <= 0.25) this.drawProjectile(ctx, proj);
    }

    // Airborne heroes, flying Dr. Doom, and high projectiles render cleanly ABOVE pillars!
    airItems.sort((a, b) => a.y - b.y);
    for (const item of airItems) item.draw();
    for (const proj of rs.projectiles) {
      if (proj.z > 0.25) this.drawProjectile(ctx, proj);
    }

    // Particles
    for (const p of rs.particles) {
      if (p.active) this.drawParticle(ctx, p);
    }

    // Crisp comic floating damage & combo callouts
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const ft of rs.floatingTexts) {
      if (!ft.active) continue;
      const t = Math.min(1, (ft.life / ft.maxLife) * 1.4);
      ctx.save();
      ctx.globalAlpha = t;
      ctx.font = `800 ${Math.round(18 * ft.scale)}px Outfit, system-ui, sans-serif`;
      ctx.lineWidth = 4;
      ctx.strokeStyle = PALETTE.ink;
      ctx.strokeText(ft.text, ft.x, ft.y);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);
      ctx.restore();
    }

    ctx.restore();

    // Virtual floating thumbstick rendered in crisp screen coordinates
    if (rs.joystick.active) {
      const { originX, originY, knobX, knobY, radius } = rs.joystick;
      ctx.save();
      ctx.fillStyle = 'rgba(26, 35, 38, 0.22)';
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.65)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(originX, originY, radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Subtle crosshair ticks
      ctx.strokeStyle = 'rgba(255,255,255,0.28)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(originX - 10, originY);
      ctx.lineTo(originX + 10, originY);
      ctx.moveTo(originX, originY - 10);
      ctx.lineTo(originX, originY + 10);
      ctx.stroke();

      // Emerald thumb knob
      ctx.fillStyle = 'rgba(29, 154, 92, 0.88)';
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(knobX, knobY, 24, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  }
}
