import { Pause, Volume2, VolumeX } from 'lucide-react';
import type { HudSnapshot } from '../types';

interface HudOverlayProps {
  hud: HudSnapshot;
  onPause: () => void;
  onToggleMute: () => void;
}

export function HudOverlay({ hud, onPause, onToggleMute }: HudOverlayProps) {
  const hpPct = Math.max(0, Math.min(100, (hud.hp / hud.maxHp) * 100));
  const energyPct = Math.max(0, Math.min(100, hud.energy));

  return (
    <div className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between gap-2 p-3 pt-[max(0.75rem,var(--safe-top))] pr-[max(0.75rem,var(--safe-right))] pl-[max(0.75rem,var(--safe-left))]">
      {/* Left: Dr. Doom HP + Flight Energy + Wave */}
      <div className="flex flex-col gap-1.5">
        <div className="flex items-center gap-2 rounded-xl border-2 border-[#1a2326] bg-[#f4f1e9]/95 px-2.5 py-1.5 shadow-[0_3px_0_#1a2326]">
          <div className="flex flex-col gap-1">
            <div className="flex items-center justify-between gap-3 text-[11px] font-bold leading-none text-[#1a2326]">
              <span>HP</span>
              <span className="font-mono-tab">
                {hud.hp}/{hud.maxHp}
              </span>
            </div>
            <div className="h-2.5 w-28 overflow-hidden rounded-full border border-[#1a2326] bg-[#d6d2c7] sm:w-36">
              <div
                className="h-full origin-left rounded-full transition-transform duration-150"
                style={{
                  transform: `scaleX(${hpPct / 100})`,
                  backgroundColor: hpPct < 30 ? '#d4453a' : '#1d9a5c',
                }}
              />
            </div>
            <div className="flex items-center justify-between gap-3 text-[10px] font-bold leading-none text-[#4e5c60]">
              <span>{hud.isFlying ? 'Air' : 'Energy'}</span>
              <span className="font-mono-tab">{hud.energy}%</span>
            </div>
            <div className="h-1.5 w-28 overflow-hidden rounded-full bg-[#d6d2c7] sm:w-36">
              <div
                className="h-full origin-left rounded-full transition-transform duration-100"
                style={{
                  transform: `scaleX(${energyPct / 100})`,
                  backgroundColor: hud.isFlying ? '#43e08f' : '#2f8fd4',
                }}
              />
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2 px-1 text-xs font-extrabold text-[#1a2326]">
          <span>Wave {hud.wave}</span>
          <span aria-hidden="true">·</span>
          <span className="font-mono-tab">{hud.score.toLocaleString()}</span>
          {hud.combo >= 2 && (
            <>
              <span aria-hidden="true">·</span>
              <span className="font-mono-tab text-[#12633b]">×{hud.combo}</span>
            </>
          )}
        </div>
      </div>

      {/* Right: FPS text + Mute & Pause buttons */}
      <div className="flex items-center gap-2">
        <span className="font-mono-tab hidden text-xs font-bold text-[#1a2326]/80 sm:inline">
          {hud.measuredFps} FPS
        </span>
        <button
          type="button"
          onClick={onToggleMute}
          aria-label={hud.muted ? 'Unmute audio' : 'Mute audio'}
          className="pointer-events-auto flex h-11 w-11 items-center justify-center rounded-xl border-2 border-[#1a2326] bg-[#f4f1e9]/95 text-[#1a2326] shadow-[0_3px_0_#1a2326] transition-transform active:translate-y-0.5 active:shadow-none"
        >
          {hud.muted ? <VolumeX className="h-5 w-5" /> : <Volume2 className="h-5 w-5" />}
        </button>
        <button
          type="button"
          onClick={onPause}
          aria-label="Pause game"
          className="pointer-events-auto flex h-11 w-11 items-center justify-center rounded-xl border-2 border-[#1a2326] bg-[#f4f1e9]/95 text-[#1a2326] shadow-[0_3px_0_#1a2326] transition-transform active:translate-y-0.5 active:shadow-none"
        >
          <Pause className="h-5 w-5" />
        </button>
      </div>
    </div>
  );
}
