import { Home, Play, Volume2, VolumeX } from 'lucide-react';
import type { FpsMode, HudSnapshot } from '../types';

interface PauseModalProps {
  hud: HudSnapshot;
  onResume: () => void;
  onRestart: () => void;
  onTitle: () => void;
  onFpsMode: (f: FpsMode) => void;
  onToggleMute: () => void;
}

export function PauseModal({
  hud,
  onResume,
  onRestart,
  onTitle,
  onFpsMode,
  onToggleMute,
}: PauseModalProps) {
  return (
    <div className="absolute inset-0 flex items-center justify-center bg-[#1a2326]/45 p-4">
      <div className="modal-enter flex w-full max-w-xs flex-col gap-4 rounded-2xl border-2 border-[#1a2326] bg-[#f4f1e9] p-5 shadow-[0_8px_0_#1a2326]">
        <div className="text-center">
          <h2 className="font-display text-2xl font-extrabold text-[#1a2326]">Paused</h2>
          <p className="font-mono-tab mt-0.5 text-xs font-bold text-[#4e5c60]">
            Wave {hud.wave} · Score {hud.score.toLocaleString()}
          </p>
        </div>

        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-bold text-[#4e5c60]">Frame Rate</span>
          <div className="flex items-center gap-1 rounded-xl bg-[#e1ddd2] p-1">
            {([30, 60] as FpsMode[]).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => onFpsMode(mode)}
                className={`font-mono-tab rounded-lg px-3 py-1.5 text-xs font-bold ${
                  hud.fpsMode === mode
                    ? 'bg-[#1a2326] text-[#43e08f]'
                    : 'text-[#1a2326]'
                }`}
              >
                {mode} FPS
              </button>
            ))}
          </div>
        </div>

        <button
          type="button"
          onClick={onToggleMute}
          className="flex h-11 items-center justify-center gap-2 rounded-xl border-2 border-[#1a2326] bg-white text-sm font-bold text-[#1a2326]"
        >
          {hud.muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
          <span>{hud.muted ? 'Sound Off' : 'Sound On'}</span>
        </button>

        <div className="flex flex-col gap-2">
          <button
            type="button"
            onClick={onResume}
            className="flex h-12 items-center justify-center gap-2 rounded-xl border-2 border-[#1a2326] bg-[#1d9a5c] text-sm font-extrabold text-white shadow-[0_3px_0_#12633b] active:translate-y-0.5 active:shadow-none"
          >
            <Play className="h-4 w-4 fill-current" />
            <span>Resume</span>
          </button>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={onRestart}
              className="h-11 rounded-xl border-2 border-[#1a2326] bg-[#e1ddd2] text-sm font-bold text-[#1a2326]"
            >
              Restart
            </button>
            <button
              type="button"
              onClick={onTitle}
              className="flex h-11 items-center justify-center gap-1.5 rounded-xl border-2 border-[#1a2326] bg-[#e1ddd2] text-sm font-bold text-[#1a2326]"
            >
              <Home className="h-4 w-4" />
              <span>Title</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
