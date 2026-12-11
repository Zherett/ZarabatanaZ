import { useCallback, useEffect, useRef, useState } from 'react';
import { GameHUD } from './components/GameHUD';
import { GameOverlays } from './components/GameOverlays';
import { GameEngine } from './game/GameEngine';
import { GameHudState, RadarSnapshot, WeaponLevel } from './game/types';

const INITIAL_HUD: GameHudState = {
  phase: 'menu',
  weaponLevel: 1,
  unlockedWeapons: [1],
  hasQuiver: false,
  mouthpieceLevel: 0,
  loadedDarts: 1,
  chamberCapacity: 1,
  reserveDarts: 0,
  reserveMax: 5,
  paperSheets: 0,
  paperStrips: 0,
  craftingStage: 'idle',
  craftingProgress: 0,
  ammoPulseId: 0,
  posture: 'idle',
  aimProgress: 0,
  reloadProgress: 0,
  score: 0,
  targetsRemaining: 15,
  targetsTotal: 15,
  shotsFired: 0,
  shotsHit: 0,
  bullseyes: 0,
  elapsedSeconds: 0,
  recoverableDartsCount: 0,
  nearbyPrompt: null,
  nearbyPromptTone: 'default',
  hintText: null,
  hitMarker: 'none',
  toast: null,
  muted: false,
  pointerLocked: false,
  menuShowcaseWeapon: 1,
  mouseSensitivity: 1.0,
};

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);

  const [hud, setHud] = useState<GameHudState>(INITIAL_HUD);
  const [radar, setRadar] = useState<RadarSnapshot | null>(null);

  useEffect(() => {
    const container = canvasMountRef.current;
    if (!container) return;

    const engine = new GameEngine(
      container,
      (nextHud) => setHud(nextHud),
      (nextRadar) => setRadar(nextRadar),
    );
    engineRef.current = engine;

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  const handleStart = useCallback(() => {
    engineRef.current?.startGame();
  }, []);

  const handleResume = useCallback(() => {
    engineRef.current?.resumeGame();
  }, []);

  const handleRestart = useCallback(() => {
    engineRef.current?.restartGame();
  }, []);

  const handleReturnToMenu = useCallback(() => {
    engineRef.current?.returnToMenu();
  }, []);

  const handleToggleMute = useCallback(() => {
    engineRef.current?.toggleMute();
  }, []);

  const handleSelectWeapon = useCallback((level: WeaponLevel) => {
    engineRef.current?.selectWeapon(level);
  }, []);

  const handleSelectMenuWeapon = useCallback((level: WeaponLevel) => {
    engineRef.current?.setMenuShowcaseWeapon(level);
  }, []);

  const handleChangeSensitivity = useCallback((val: number) => {
    engineRef.current?.setMouseSensitivity(val);
  }, []);

  const handleCraftCutSheet = useCallback(() => {
    engineRef.current?.craftCutSheet();
  }, []);

  const handleCraftDartFromStrip = useCallback(() => {
    engineRef.current?.craftDartFromStrip();
  }, []);

  const handleExitCrafting = useCallback(() => {
    engineRef.current?.exitCrafting();
  }, []);

  return (
    <main className="relative w-screen h-screen overflow-hidden bg-[#0d1216]">
      {/* Isolated WebGL canvas mount — never re-rendered by React HUD updates */}
      <div ref={canvasMountRef} className="w-full h-full" />

      <GameHUD
        hud={hud}
        radar={radar}
        onToggleMute={handleToggleMute}
        onReturnToMenu={handleReturnToMenu}
        onSelectWeapon={handleSelectWeapon}
        onCraftCutSheet={handleCraftCutSheet}
        onCraftDartFromStrip={handleCraftDartFromStrip}
        onExitCrafting={handleExitCrafting}
      />

      <GameOverlays
        hud={hud}
        onStart={handleStart}
        onResume={handleResume}
        onRestart={handleRestart}
        onReturnToMenu={handleReturnToMenu}
        onToggleMute={handleToggleMute}
        onSelectMenuWeapon={handleSelectMenuWeapon}
        onChangeSensitivity={handleChangeSensitivity}
      />
    </main>
  );
}
