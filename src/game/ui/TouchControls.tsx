import { Mountain, Wind, Zap } from 'lucide-react';
import type { HudSnapshot } from '../types';

interface TouchControlsProps {
  hud: HudSnapshot;
  onBlastStart: () => void;
  onBlastEnd: () => void;
  onEarthSlam: () => void;
  onToggleFly: () => void;
}

export function TouchControls({
  hud,
  onBlastStart,
  onBlastEnd,
  onEarthSlam,
  onToggleFly,
}: TouchControlsProps) {
  const earthReady = hud.earthReadyRatio >= 0.99;
  const ringCircum = 2 * Math.PI * 28;
  const earthOffset = ringCircum * (1 - hud.earthReadyRatio);

  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-end justify-between p-4 pb-[max(1rem,var(--safe-bottom))] pr-[max(1rem,var(--safe-right))] pl-[max(1rem,var(--safe-left))]">
      {/* Left thumb zone subtle fleeting hint */}
      <div className="flex flex-col items-start gap-1">
        {hud.showTouchHint && (
          <div className="rounded-xl border border-[#1a2326]/30 bg-[#f4f1e9]/85 px-3 py-1.5 text-xs font-bold text-[#1a2326]">
            Drag to move · Tap ground
          </div>
        )}
      </div>

      {/* Right thumb ergonomic arc for Android & iOS multi-touch */}
      <div className="pointer-events-auto relative flex items-end gap-3">
        {/* Fly Toggle */}
        <button
          type="button"
          onPointerDown={(e) => {
            e.preventDefault();
            e.stopPropagation();
            onToggleFly();
          }}
          aria-label={hud.isFlying ? 'Land' : 'Fly in air'}
          className={`flex h-16 w-16 flex-col items-center justify-center rounded-full border-2 border-[#1a2326] text-[11px] font-extrabold shadow-[0_4px_0_#1a2326] transition-transform active:translate-y-0.5 active:shadow-none sm:h-[68px] sm:w-[68px] ${
            hud.isFlying
              ? 'bg-[#43e08f] text-[#1a2326]'
              : 'bg-[#f4f1e9]/95 text-[#1a2326]'
          }`}
        >
          <Wind className="h-5 w-5" />
          <span className="leading-tight">{hud.isFlying ? 'Land' : 'Fly'}</span>
        </button>

        {/* Earth Slam with Cooldown Ring */}
        <button
          type="button"
          onPointerDown={(e) => {
            e.preventDefault();
            e.stopPropagation();
            onEarthSlam();
          }}
          aria-label="Earth Slam"
          className={`relative flex h-16 w-16 flex-col items-center justify-center rounded-full border-2 border-[#1a2326] text-[11px] font-extrabold shadow-[0_4px_0_#1a2326] transition-transform active:translate-y-0.5 active:shadow-none sm:h-[68px] sm:w-[68px] ${
            earthReady
              ? 'bg-[#d89b3c] text-white'
              : 'bg-[#d6d2c7]/90 text-[#4e5c60]'
          }`}
        >
          <svg
            viewBox="0 0 64 64"
            className="pointer-events-none absolute inset-0 h-full w-full -rotate-90"
            aria-hidden="true"
          >
            <circle
              cx="32"
              cy="32"
              r="28"
              fill="none"
              stroke={earthReady ? '#fff2cc' : '#8e9694'}
              strokeWidth="3.5"
              strokeDasharray={ringCircum}
              strokeDashoffset={earthOffset}
            />
          </svg>
          <Mountain className="h-5 w-5" />
          <span className="leading-tight">Earth</span>
        </button>

        {/* Primary Hold-to-Fire Arcane Blast */}
        <button
          type="button"
          onPointerDown={(e) => {
            e.preventDefault();
            e.stopPropagation();
            onBlastStart();
          }}
          onPointerUp={(e) => {
            e.preventDefault();
            onBlastEnd();
          }}
          onPointerCancel={onBlastEnd}
          onPointerLeave={onBlastEnd}
          aria-label="Arcane Blast"
          className="flex h-[76px] w-[76px] flex-col items-center justify-center rounded-full border-2 border-[#1a2326] bg-[#1d9a5c] text-xs font-extrabold text-white shadow-[0_5px_0_#12633b] transition-transform active:translate-y-1 active:shadow-[0_1px_0_#12633b] sm:h-[82px] sm:w-[82px]"
        >
          <Zap className="h-6 w-6 fill-current" />
          <span>Blast</span>
        </button>
      </div>
    </div>
  );
}
