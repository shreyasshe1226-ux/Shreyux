import { useEffect, useRef, useState } from 'react';
import { DrDoomEngine } from './game/engine';
import type { Difficulty, FpsMode, HudSnapshot } from './game/types';
import { GameOverModal } from './game/ui/GameOverModal';
import { HudOverlay } from './game/ui/HudOverlay';
import { PauseModal } from './game/ui/PauseModal';
import { TitleOverlay } from './game/ui/TitleOverlay';
import { TouchControls } from './game/ui/TouchControls';

const INITIAL_HUD: HudSnapshot = {
  state: 'TITLE',
  score: 0,
  bestScore: 0,
  wave: 1,
  defeated: 0,
  combo: 0,
  bestCombo: 0,
  hp: 110,
  maxHp: 110,
  energy: 100,
  isFlying: false,
  blastReadyRatio: 1,
  earthReadyRatio: 1,
  activeHeroes: [],
  fpsMode: 60,
  measuredFps: 60,
  difficulty: 'heroic',
  muted: false,
  elapsedSec: 0,
  isNewBest: false,
  showTouchHint: true,
  doomDefeatStats: { thor: 0, steve: 0, tony: 0, hulk: 0 },
};

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<DrDoomEngine | null>(null);
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const engine = new DrDoomEngine(canvas, (snapshot) => setHud(snapshot));
    engineRef.current = engine;
    return () => {
      engine.destroy();
      engineRef.current = null;
    };
  }, []);

  const handleStart = () => engineRef.current?.startGame();
  const handlePause = () => engineRef.current?.togglePause();
  const handleTitle = () => engineRef.current?.returnToTitle();
  const handleMute = () => engineRef.current?.toggleMute();
  const handleFps = (mode: FpsMode) => engineRef.current?.setFpsMode(mode);
  const handleDiff = (diff: Difficulty) => engineRef.current?.setDifficulty(diff);
  const handleFly = () => engineRef.current?.toggleFly();
  const handleEarth = () => engineRef.current?.triggerEarthSlam();
  const handleBlastStart = () => engineRef.current?.setFireHeld(true);
  const handleBlastEnd = () => engineRef.current?.setFireHeld(false);

  return (
    <main className="relative h-full w-full overflow-hidden bg-[#b5b8aa] select-none">
      <canvas ref={canvasRef} className="game-canvas" />

      {hud.state === 'TITLE' && (
        <TitleOverlay
          difficulty={hud.difficulty}
          fpsMode={hud.fpsMode}
          bestScore={hud.bestScore}
          muted={hud.muted}
          onStart={handleStart}
          onDifficulty={handleDiff}
          onFpsMode={handleFps}
          onToggleMute={handleMute}
        />
      )}

      {(hud.state === 'PLAYING' || hud.state === 'PAUSED') && (
        <HudOverlay hud={hud} onPause={handlePause} onToggleMute={handleMute} />
      )}

      {hud.state === 'PLAYING' && (
        <TouchControls
          hud={hud}
          onBlastStart={handleBlastStart}
          onBlastEnd={handleBlastEnd}
          onEarthSlam={handleEarth}
          onToggleFly={handleFly}
        />
      )}

      {hud.state === 'PAUSED' && (
        <PauseModal
          hud={hud}
          onResume={handlePause}
          onRestart={handleStart}
          onTitle={handleTitle}
          onFpsMode={handleFps}
          onToggleMute={handleMute}
        />
      )}

      {hud.state === 'GAME_OVER' && (
        <GameOverModal hud={hud} onRestart={handleStart} onTitle={handleTitle} />
      )}
    </main>
  );
}
