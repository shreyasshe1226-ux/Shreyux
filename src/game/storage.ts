import type { Difficulty, FpsMode, SaveData } from './types';

const STORAGE_KEY = 'dr_doom_arena_save_v1';

const DEFAULT_SAVE: SaveData = {
  bestScores: {
    relaxed: 0,
    heroic: 0,
    doom: 0,
  },
  totalDefeated: 0,
  bestCombo: 0,
  fpsMode: 60,
  difficulty: 'heroic',
  muted: false,
};

function isDifficulty(val: unknown): val is Difficulty {
  return val === 'relaxed' || val === 'heroic' || val === 'doom';
}

function isFpsMode(val: unknown): val is FpsMode {
  return val === 30 || val === 60;
}

export function loadSave(): SaveData {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_SAVE, bestScores: { ...DEFAULT_SAVE.bestScores } };
    const parsed = JSON.parse(raw) as Partial<SaveData>;
    return {
      bestScores: {
        relaxed: Number(parsed.bestScores?.relaxed) || 0,
        heroic: Number(parsed.bestScores?.heroic) || 0,
        doom: Number(parsed.bestScores?.doom) || 0,
      },
      totalDefeated: Number(parsed.totalDefeated) || 0,
      bestCombo: Number(parsed.bestCombo) || 0,
      fpsMode: isFpsMode(parsed.fpsMode) ? parsed.fpsMode : 60,
      difficulty: isDifficulty(parsed.difficulty) ? parsed.difficulty : 'heroic',
      muted: Boolean(parsed.muted),
    };
  } catch {
    return { ...DEFAULT_SAVE, bestScores: { ...DEFAULT_SAVE.bestScores } };
  }
}

export function persistSave(data: SaveData): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage errors
  }
}
