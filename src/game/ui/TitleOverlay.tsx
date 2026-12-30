import { Play, Volume2, VolumeX } from 'lucide-react';
import type { Difficulty, FpsMode } from '../types';
import { DIFFICULTY_CONFIG } from '../types';

interface TitleOverlayProps {
  difficulty: Difficulty;
  fpsMode: FpsMode;
  bestScore: number;
  muted: boolean;
  onStart: () => void;
  onDifficulty: (d: Difficulty) => void;
  onFpsMode: (f: FpsMode) => void;
  onToggleMute: () => void;
}

export function TitleOverlay({
  difficulty,
  fpsMode,
  bestScore,
  muted,
  onStart,
  onDifficulty,
  onFpsMode,
  onToggleMute,
}: TitleOverlayProps) {
  const diffs: Difficulty[] = ['relaxed', 'heroic', 'doom'];

  return (
    <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-between p-5 pt-[max(1.25rem,var(--safe-top))] pb-[max(1.25rem,var(--safe-bottom))]">
      {/* Top-right mute button */}
      <div className="flex w-full items-center justify-end">
        <button
          type="button"
          onClick={onToggleMute}
          aria-label={muted ? 'Unmute audio' : 'Mute audio'}
          className="pointer-events-auto flex h-11 w-11 items-center justify-center rounded-xl border-2 border-[#1a2326] bg-[#f4f1e9]/95 text-[#1a2326] shadow-[0_3px_0_#1a2326] transition-transform active:translate-y-0.5 active:shadow-none"
        >
          {muted ? <VolumeX className="h-5 w-5" /> : <Volume2 className="h-5 w-5" />}
        </button>
      </div>

      {/* Center Lockup floating cleanly over calm space */}
      <div className="flex flex-col items-center gap-5 text-center">
        {/* Custom SVG Dr. Doom Mask Emblem + Title Lockup */}
        <div className="flex flex-col items-center">
          <svg
            viewBox="0 0 88 88"
            className="mb-2 h-16 w-16 drop-shadow-[0_4px_0_rgba(26,35,38,0.45)] sm:h-20 sm:w-20"
            aria-hidden="true"
          >
            <circle cx="44" cy="44" r="38" fill="#1d9a5c" stroke="#1a2326" strokeWidth="4" />
            <path
              d="M24 32 Q44 12 64 32 L61 63 Q44 74 27 63 Z"
              fill="#12633b"
              stroke="#1a2326"
              strokeWidth="3.5"
            />
            <path
              d="M30 34 Q44 26 58 34 L55 58 Q44 65 33 58 Z"
              fill="#ced8dd"
              stroke="#1a2326"
              strokeWidth="3"
            />
            <rect x="33" y="40" width="9" height="5" rx="2" fill="#192224" />
            <rect x="46" y="40" width="9" height="5" rx="2" fill="#192224" />
            <rect x="35" y="41.4" width="5" height="2.2" rx="1" fill="#43e08f" />
            <rect x="48" y="41.4" width="5" height="2.2" rx="1" fill="#43e08f" />
            <rect x="36" y="51" width="16" height="4" rx="1.5" fill="#6f7e84" />
            <circle cx="25" cy="64" r="5" fill="#f5c443" stroke="#1a2326" strokeWidth="2.5" />
            <circle cx="63" cy="64" r="5" fill="#f5c443" stroke="#1a2326" strokeWidth="2.5" />
          </svg>
          <h1
            className="font-display text-5xl font-extrabold tracking-tight text-[#1a2326] sm:text-6xl"
            style={{
              textShadow: '0 3px 0 #f4f1e9, 0 6px 18px rgba(26,35,38,0.22)',
            }}
          >
            Dr. Doom
          </h1>
          <p className="mt-1 text-sm font-bold text-[#1a2326]/85">
            vs Thor · Steve · Tony · Hulk
          </p>
        </div>

        {/* Interactive Setup Card */}
        <div className="pointer-events-auto flex w-full max-w-sm flex-col gap-3 rounded-2xl border-2 border-[#1a2326] bg-[#f4f1e9]/95 p-4 shadow-[0_6px_0_#1a2326]">
          <div className="flex items-center justify-between gap-2 text-xs font-bold text-[#4e5c60]">
            <span>Difficulty</span>
            <span className="font-mono-tab text-[#1a2326]">Best {bestScore.toLocaleString()}</span>
          </div>
          <div className="grid grid-cols-3 gap-1.5 rounded-xl bg-[#e1ddd2] p-1">
            {diffs.map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => onDifficulty(d)}
                className={`whitespace-nowrap rounded-lg px-2 py-2 text-xs font-bold transition-colors ${
                  difficulty === d
                    ? 'bg-[#1d9a5c] text-white shadow-[0_2px_0_#12633b]'
                    : 'text-[#1a2326] hover:bg-white/60'
                }`}
              >
                {DIFFICULTY_CONFIG[d].label}
              </button>
            ))}
          </div>

          <div className="flex items-center justify-between gap-3 pt-0.5">
            <span className="text-xs font-bold text-[#4e5c60]">Frame Rate</span>
            <div className="flex items-center gap-1 rounded-xl bg-[#e1ddd2] p-1">
              {([30, 60] as FpsMode[]).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => onFpsMode(mode)}
                  className={`font-mono-tab whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-bold transition-colors ${
                    fpsMode === mode
                      ? 'bg-[#1a2326] text-[#43e08f]'
                      : 'text-[#1a2326] hover:bg-white/60'
                  }`}
                >
                  {mode} FPS
                </button>
              ))}
            </div>
          </div>

          <button
            type="button"
            onClick={onStart}
            className="mt-1 flex h-12 w-full items-center justify-center gap-2 rounded-xl border-2 border-[#1a2326] bg-[#1d9a5c] text-base font-extrabold text-white shadow-[0_4px_0_#12633b] transition-transform hover:bg-[#198952] active:translate-y-0.5 active:shadow-[0_1px_0_#12633b]"
          >
            <Play className="h-5 w-5 fill-current" />
            <span>Play Battle</span>
          </button>
        </div>
      </div>

      {/* Single flat control hint line */}
      <p className="text-center text-xs font-bold text-[#1a2326]/85">
        Drag or Tap to Move · Blast · Fly · Earth Slam · Esc Pause
      </p>
    </div>
  );
}
