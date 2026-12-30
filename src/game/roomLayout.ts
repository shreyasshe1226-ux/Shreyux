import type { Pillar, Rect } from './types';

export const WORLD_W = 1040;
export const WORLD_H = 660;

export const ARENA_RECT: Rect = {
  x: 68,
  y: 78,
  w: 904,
  h: 504,
};

export const PLAYER_RADIUS = 20;
export const PLAYER_SPAWN = { x: WORLD_W / 2, y: WORLD_H / 2 };

// Four stone courtyard pillars: block ground walking, but Dr. Doom & Tony can FLY right over them!
export const PILLARS: Pillar[] = [
  { id: 0, x: 288, y: 218, r: 28 },
  { id: 1, x: 752, y: 218, r: 28 },
  { id: 2, x: 288, y: 442, r: 28 },
  { id: 3, x: 752, y: 442, r: 28 },
];

export const HERO_SPAWN_POINTS: Array<{ x: number; y: number }> = [
  { x: 132, y: 146 },
  { x: 908, y: 146 },
  { x: 132, y: 514 },
  { x: 908, y: 514 },
  { x: 520, y: 120 },
  { x: 520, y: 540 },
];
