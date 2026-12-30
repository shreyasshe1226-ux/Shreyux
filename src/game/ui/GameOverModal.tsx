import { Home, RotateCcw } from 'lucide-react';
import type { HeroKind, HudSnapshot } from '../types';
import { HERO_META } from '../types';

interface GameOverModalProps {
  hud: HudSnapshot;
  onRestart: () => void;
  onTitle: () => void;
}

export function GameOverModal({ hud, onRestart, onTitle }: GameOverModalProps) {
  const heroOrder: HeroKind[] = ['thor', 'steve', 'tony', 'hulk'];

  return (
    <div className="absolute inset-0 flex items-center justify-center bg-[#1a2326]/50 p-4">
      <div className="modal-enter flex w-full max-w-sm flex-col gap-4 rounded-2xl border-2 border-[#1a2326] bg-[#f4f1e9] p-5 shadow-[0_8px_0_#1a2326]">
        <div className="text-center">
          <h2 className="font-display text-3xl font-extrabold text-[#1a2326]">Battle Over</h2>
          <p className="mt-1 text-xs font-bold text-[#4e5c60]">
            {hud.isNewBest ? 'New Best Score' : `Wave ${hud.wave} Reached`}
          </p>
        </div>

        <div className="grid grid-cols-3 gap-2 rounded-xl bg-[#e1ddd2] p-3 text-center">
          <div>
            <div className="text-[11px] font-bold text-[#4e5c60]">Score</div>
            <div className="font-mono-tab text-lg font-extrabold text-[#1a2326]">
              {hud.score.toLocaleString()}
            </div>
          </div>
          <div>
            <div className="text-[11px] font-bold text-[#4e5c60]">KO&apos;d</div>
            <div className="font-mono-tab text-lg font-extrabold text-[#1d9a5c]">
              {hud.defeated}
            </div>
          </div>
          <div>
            <div className="text-[11px] font-bold text-[#4e5c60]">Best</div>
            <div className="font-mono-tab text-lg font-extrabold text-[#1a2326]">
              {hud.bestScore.toLocaleString()}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-4 gap-2 text-center">
          {heroOrder.map((k) => (
            <div key={k} className="rounded-lg bg-white/80 px-1.5 py-2">
              <div className="text-[11px] font-bold" style={{ color: HERO_META[k].color }}>
                {HERO_META[k].name}
              </div>
              <div className="font-mono-tab text-sm font-extrabold text-[#1a2326]">
                {hud.doomDefeatStats[k]}
              </div>
            </div>
          ))}
        </div>

        <div className="flex flex-col gap-2">
          <button
            type="button"
            onClick={onRestart}
            className="flex h-12 items-center justify-center gap-2 rounded-xl border-2 border-[#1a2326] bg-[#1d9a5c] text-sm font-extrabold text-white shadow-[0_3px_0_#12633b] active:translate-y-0.5 active:shadow-none"
          >
            <RotateCcw className="h-4 w-4" />
            <span>Play Again</span>
          </button>
          <button
            type="button"
            onClick={onTitle}
            className="flex h-11 items-center justify-center gap-1.5 rounded-xl border-2 border-[#1a2326] bg-[#e1ddd2] text-sm font-bold text-[#1a2326]"
          >
            <Home className="h-4 w-4" />
            <span>Back to Title</span>
          </button>
        </div>
      </div>
    </div>
  );
}
