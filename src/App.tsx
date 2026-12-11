import { useCallback, useEffect, useRef, useState } from 'react';
import { GameHUD } from './components/GameHUD';
import { GameOverlays } from './components/GameOverlays';
import { GameEngine } from './game/GameEngine';
import {
  AttachmentKind,
  DEFAULT_GAME_SETTINGS,
  GameHudState,
  GameMode,
  GameSettings,
  RadarSnapshot,
  WeaponLevel,
} from './game/types';

const INITIAL_HUD: GameHudState = {
  phase: 'menu',
  gameMode: 'time_attack',
  craftingEnabled: false,
  weaponSlots: [
    {
      id: 'init-slot-0',
      level: 1,
      loadedDarts: 1,
      ammoHolder: 'none',
      holderDarts: 0,
      mouthpieceLevel: 0,
    },
    null,
  ],
  activeSlotIndex: 0,
  weaponLevel: 1,
  ammoHolder: 'none',
  holderDarts: 0,
  holderCapacity: 0,
  mouthpieceLevel: 0,
  loadedDarts: 1,
  chamberCapacity: 1,
  reserveDarts: 0,
  reserveMax: 5,
  bagLevel: 0,
  stamina: 100,
  staminaExhausted: false,
  isSprinting: false,
  isSliding: false,
  slideProgress: 0,
  paperSheets: 0,
  paperSheetsMax: 5,
  paperStrips: 0,
  paperStripsMax: 12,
  craftingStage: 'idle',
  craftingProgress: 0,
  ammoPulseId: 0,
  posture: 'idle',
  reloadSource: 'bag',
  aimProgress: 0,
  reloadProgress: 0,
  holderRefillProgress: 0,
  activeBoosts: [],
  settings: { ...DEFAULT_GAME_SETTINGS },
  score: 0,
  targetsRemaining: 15,
  targetsTotal: 15,
  targetsDestroyedCount: 0,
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

  const handleStart = useCallback((mode: GameMode) => {
    engineRef.current?.startGame(mode);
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

  const handleSelectWeaponSlot = useCallback((slotIndex: 0 | 1) => {
    engineRef.current?.selectWeaponSlot(slotIndex);
  }, []);

  const handleOpenInventory = useCallback(() => {
    engineRef.current?.openInventory();
  }, []);

  const handleCloseInventory = useCallback(() => {
    engineRef.current?.closeInventory(false);
  }, []);

  const handleTransferAttachment = useCallback(
    (fromSlot: 0 | 1, toSlot: 0 | 1, kind: AttachmentKind) => {
      engineRef.current?.transferAttachment(fromSlot, toSlot, kind);
    },
    [],
  );

  const handleSelectMenuWeapon = useCallback((level: WeaponLevel) => {
    engineRef.current?.setMenuShowcaseWeapon(level);
  }, []);

  const handleChangeSensitivity = useCallback((val: number) => {
    engineRef.current?.setMouseSensitivity(val);
  }, []);

  const handleUpdateSettings = useCallback((partial: Partial<GameSettings>) => {
    engineRef.current?.updateSettings(partial);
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
        onSelectWeaponSlot={handleSelectWeaponSlot}
        onOpenInventory={handleOpenInventory}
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
        onUpdateSettings={handleUpdateSettings}
        onCloseInventory={handleCloseInventory}
        onSelectWeaponSlot={handleSelectWeaponSlot}
        onTransferAttachment={handleTransferAttachment}
      />
    </main>
  );
}
