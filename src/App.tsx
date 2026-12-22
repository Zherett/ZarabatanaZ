import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ArsenalStageControls } from './components/ArsenalCarouselModal';
import { GameHUD } from './components/GameHUD';
import { GameOverlays } from './components/GameOverlays';
import { GameEngine } from './game/GameEngine';
import { getDefaultWsUrl, MultiplayerClient, MultiplayerSnapshot } from './game/multiplayer';
import {
  ActiveSlotNumber,
  AttachmentKind,
  DEFAULT_GAME_SETTINGS,
  GameHudState,
  GameMode,
  GamepadNavAction,
  GameSettings,
  MultiplayerMode,
  RadarSnapshot,
  RobotDifficulty,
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
  activeSlot: 2,
  isMeleeActive: false,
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
  scissorsLevel: 0,
  stamina: 100,
  staminaExhausted: false,
  isSprinting: false,
  isSliding: false,
  slideProgress: 0,
  isCrouching: false,
  crouchProgress: 0,
  hasHealthMechanic: false,
  playerHealth: 100,
  playerMaxHealth: 100,
  damageFlash: 0,
  robotsActive: 0,
  robotsDefeated: 0,
  robotsTotal: 10,
  nextRobotSpawnProgress: 0,
  nextRobotSpawnSeconds: 0,
  bossPhase: 'none',
  bossHitsRemaining: 0,
  bossHitsMax: 10,
  paperSheets: 0,
  paperSheetsMax: 5,
  paperStrips: 0,
  paperStripsMax: 12,
  pobrickersCount: 0,
  brownCapyCount: 0,
  consumablesMax: 1,
  consumingKind: null,
  consumingProgress: 0,
  craftingStage: 'idle',
  craftingProgress: 0,
  ammoPulseId: 0,
  posture: 'idle',
  reloadSource: 'bag',
  aimProgress: 0,
  reloadProgress: 0,
  holderRefillProgress: 0,
  stripAttachmentProgress: 0,
  stripAttachmentLabel: null,
  stripAttachmentColor: '#fbbf24',
  countdownSeconds: 0,
  sniperRangeMeters: null,
  sniperKick: 0,
  isHoldingBreath: false,
  sniperSwayX: 0,
  sniperSwayY: 0,
  mapOpen: false,
  telemetry: {
    fps: 60,
    frameMs: 16.7,
    speedMs: 0,
    posX: 0,
    posZ: 0,
    activeDarts: 0,
    activeParticles: 0,
    isSoftwareGl: false,
  },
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
  galleryTimerVisible: false,
  galleryElapsedSeconds: 0,
  galleryTargetsHit: 0,
  galleryAutoResetSeconds: 0,
  recoverableDartsCount: 0,
  nearbyPrompt: null,
  nearbyPromptTone: 'default',
  hintText: null,
  hitMarker: 'none',
  toast: null,
  doubleHitBanner: null,
  muted: false,
  pointerLocked: false,
  gamepadConnected: false,
  menuShowcaseWeapon: 1,
  mouseSensitivity: 1.0,
  multiplayerMode: null,
  multiplayerRoomCode: null,
  multiplayerPlayerCount: 0,
  mpKillFeed: [],
  mpScoreboard: [],
  mpTeamScore: 0,
  mpRespawnSeconds: 0,
  mpEliminatedBy: null,
  mpMatchWinner: null,
};

const INITIAL_MP_SNAPSHOT: MultiplayerSnapshot = {
  status: 'disconnected',
  error: null,
  playerId: null,
  room: null,
  serverUrl: getDefaultWsUrl(),
};

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);
  const mpClientRef = useRef<MultiplayerClient | null>(null);
  const radarDrawRef = useRef<((snapshot: RadarSnapshot) => void) | null>(null);
  const fullMapDrawRef = useRef<((snapshot: RadarSnapshot) => void) | null>(null);
  const sniperScopeFrameRef = useRef<
    ((frame: { opacity: number; swayX: number; swayY: number; kick: number }) => void) | null
  >(null);
  const lastRadarSnapshotRef = useRef<RadarSnapshot | null>(null);
  const gpNavListenersRef = useRef<Set<(action: GamepadNavAction) => void>>(new Set());

  const [hud, setHud] = useState<GameHudState>(INITIAL_HUD);
  const [mpSnapshot, setMpSnapshot] = useState<MultiplayerSnapshot>(INITIAL_MP_SNAPSHOT);

  useEffect(() => {
    const client = new MultiplayerClient({
      onSnapshotChange: (snap) => setMpSnapshot(snap),
      onMatchStarted: (mode, seed, room) => {
        engineRef.current?.startMultiplayerMatch(mode, room.code, room.players.length, seed);
      },
      onRemotePlayersChange: (players) => {
        engineRef.current?.setRemotePlayers(players);
      },
      onDartFired: (dart) => {
        engineRef.current?.spawnRemoteDart(dart);
      },
      onChestOpened: (chestId) => {
        engineRef.current?.applyRemoteChestOpened(chestId);
      },
      onPickupTaken: (pickupId) => {
        engineRef.current?.applyRemotePickupTaken(pickupId);
      },
      onPlayerDamaged: (payload) => {
        engineRef.current?.applyRemotePlayerDamaged(payload);
      },
      onKillFeed: (text, accent) => {
        engineRef.current?.pushKillFeed(text, accent);
      },
      onScoreboardUpdate: (scoreboard, teamScore) => {
        engineRef.current?.setMultiplayerScoreboard(scoreboard, teamScore);
      },
      onCoopEntityHit: (payload) => {
        engineRef.current?.applyRemoteCoopEntityHit(payload);
      },
      onMatchWinner: (winnerName, kills) => {
        engineRef.current?.applyMultiplayerMatchWinner(winnerName, kills);
      },
    });
    mpClientRef.current = client;
    engineRef.current?.setMultiplayerCallbacks({
      onDartFired: (dart) => client.sendDartFired(dart),
      onChestOpened: (chestId) => client.sendChestOpened(chestId),
      onPickupTaken: (pickupId) => client.sendPickupTaken(pickupId),
      onPlayerHit: (targetId, damage, isHeadshot) =>
        client.sendPlayerHit(targetId, damage, isHeadshot),
      onPlayerRespawn: () => client.sendPlayerRespawn(),
      onCoopEntityHit: (entityKind, entityId, points) =>
        client.sendCoopEntityHit(entityKind, entityId, points),
    });
    return () => {
      engineRef.current?.setMultiplayerCallbacks(null);
      client.disconnect(true);
      mpClientRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (!hud.multiplayerMode) return;
    const id = window.setInterval(() => {
      const engine = engineRef.current;
      const client = mpClientRef.current;
      if (!engine || !client) return;
      client.sendLocalPlayerState(engine.getLocalNetworkState());
    }, 50);
    return () => window.clearInterval(id);
  }, [hud.multiplayerMode]);

  useEffect(() => {
    const container = canvasMountRef.current;
    if (!container) return;

    const dispatchRadar = (nextRadar: RadarSnapshot) => {
      lastRadarSnapshotRef.current = nextRadar;
      radarDrawRef.current?.(nextRadar);
      fullMapDrawRef.current?.(nextRadar);
    };

    const engine = new GameEngine(
      container,
      (nextHud) => setHud(nextHud),
      dispatchRadar,
    );
    engineRef.current = engine;
    engine.setGamepadNavCallback((action) => {
      gpNavListenersRef.current.forEach((fn) => fn(action));
    });
    engine.setRadarDrawCallback(dispatchRadar);
    engine.setSniperScopeFrameCallback((frame) => {
      sniperScopeFrameRef.current?.(frame);
    });
    if (mpClientRef.current) {
      const client = mpClientRef.current;
      engine.setMultiplayerCallbacks({
        onDartFired: (dart) => client.sendDartFired(dart),
        onChestOpened: (chestId) => client.sendChestOpened(chestId),
        onPickupTaken: (pickupId) => client.sendPickupTaken(pickupId),
        onPlayerHit: (targetId, damage, isHeadshot) =>
          client.sendPlayerHit(targetId, damage, isHeadshot),
        onPlayerRespawn: () => client.sendPlayerRespawn(),
        onCoopEntityHit: (entityKind, entityId, points) =>
          client.sendCoopEntityHit(entityKind, entityId, points),
      });
    }

    return () => {
      engine.setGamepadNavCallback(null);
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  const handleSubscribeGamepadNav = useCallback(
    (listener: (action: GamepadNavAction) => void) => {
      gpNavListenersRef.current.add(listener);
      return () => {
        gpNavListenersRef.current.delete(listener);
      };
    },
    [],
  );

  const handleSuspendGamepadNav = useCallback((suspended: boolean) => {
    engineRef.current?.setGamepadNavSuspended(suspended);
  }, []);

  const handlePlayMenuNavSound = useCallback((isConfirm = false) => {
    engineRef.current?.playMenuNavSound(isConfirm);
  }, []);

  const handleSetArsenalOpen = useCallback((open: boolean) => {
    engineRef.current?.setArsenalActive(open);
  }, []);

  const arsenalStageControls = useMemo<ArsenalStageControls>(
    () => ({
      onSelectWeapon: (id, slideDir = 0) => {
        engineRef.current?.setArsenalWeapon(id, slideDir);
      },
      onSetDragging: (dragging) => {
        engineRef.current?.setArsenalDragging(dragging);
      },
      onRotate: (dx, dy) => {
        engineRef.current?.rotateArsenalWeapon(dx, dy);
      },
      onResetRotation: () => {
        engineRef.current?.resetArsenalRotation();
      },
    }),
    [],
  );

  const handleRegisterRadarDraw = useCallback(
    (drawFn: ((snapshot: RadarSnapshot) => void) | null) => {
      radarDrawRef.current = drawFn;
      if (drawFn && lastRadarSnapshotRef.current) {
        drawFn(lastRadarSnapshotRef.current);
      }
    },
    [],
  );

  const handleRegisterFullMapDraw = useCallback(
    (drawFn: ((snapshot: RadarSnapshot) => void) | null) => {
      fullMapDrawRef.current = drawFn;
      if (drawFn && lastRadarSnapshotRef.current) {
        drawFn(lastRadarSnapshotRef.current);
      }
    },
    [],
  );

  const handleRegisterSniperScopeFrame = useCallback(
    (
      fn: ((frame: { opacity: number; swayX: number; swayY: number; kick: number }) => void) | null,
    ) => {
      sniperScopeFrameRef.current = fn;
    },
    [],
  );

  const handleStart = useCallback((mode: GameMode, robotDifficulty?: RobotDifficulty) => {
    engineRef.current?.startGame(mode, robotDifficulty);
  }, []);

  const handleResume = useCallback(() => {
    engineRef.current?.resumeGame();
  }, []);

  const handleRestart = useCallback(() => {
    engineRef.current?.restartGame();
  }, []);

  const handleReturnToMenu = useCallback(() => {
    mpClientRef.current?.leaveRoom();
    engineRef.current?.returnToMenu();
  }, []);

  const handleCreateMpRoom = useCallback(
    (mode: MultiplayerMode, nickname: string, serverUrl?: string) => {
      mpClientRef.current?.createRoom(mode, nickname, serverUrl);
    },
    [],
  );

  const handleJoinMpRoom = useCallback(
    (code: string, nickname: string, serverUrl?: string) => {
      mpClientRef.current?.joinRoom(code, nickname, serverUrl);
    },
    [],
  );

  const handleLeaveMpRoom = useCallback(() => {
    mpClientRef.current?.leaveRoom();
  }, []);

  const handleStartMpMatch = useCallback(() => {
    mpClientRef.current?.startMatch();
  }, []);

  const handleToggleMute = useCallback(() => {
    engineRef.current?.toggleMute();
  }, []);

  const handleSelectWeaponSlot = useCallback((slotIndex: 0 | 1) => {
    engineRef.current?.selectWeaponSlot(slotIndex);
  }, []);

  const handleSelectSlot = useCallback((slot: ActiveSlotNumber) => {
    engineRef.current?.selectSlot(slot);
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

  const handleUnequipAttachment = useCallback(
    (slotIndex: 0 | 1, kind: AttachmentKind) => {
      engineRef.current?.unequipAttachment(slotIndex, kind);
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

  const accuracyPct =
    hud.shotsFired > 0 ? Math.round((hud.shotsHit / hud.shotsFired) * 100) : 0;

  return (
    <main className="relative w-screen h-screen overflow-hidden bg-[#0d1216]">
      {/* Isolated WebGL canvas mount — never re-rendered by React HUD updates */}
      <div ref={canvasMountRef} className="w-full h-full" />

      {/* GLOBAL TOP-CENTER TELEMETRY BAR (Off by default; toggled in Settings) */}
      {hud.settings.showTelemetry && (
        <div className="fixed top-2 left-1/2 -translate-x-1/2 z-40 pointer-events-none select-none px-3 py-1 bg-[rgba(6,10,14,0.82)] border border-cyan-400/35 font-mono-num text-[11px] text-white/90 flex items-center gap-2.5 whitespace-nowrap shadow-lg">
          <span>
            FPS{' '}
            <strong
              className={
                hud.telemetry.fps >= 50
                  ? 'text-emerald-300'
                  : hud.telemetry.fps >= 30
                    ? 'text-amber-300'
                    : 'text-red-400'
              }
            >
              {hud.telemetry.fps}
            </strong>
          </span>
          <span className="text-white/25">|</span>
          <span className="text-white/75">{hud.telemetry.frameMs.toFixed(1)}ms</span>
          <span className="text-white/25">|</span>
          <span>
            VEL <strong className="text-cyan-300">{hud.telemetry.speedMs.toFixed(1)}</strong> m/s
          </span>
          <span className="text-white/25">|</span>
          <span className="text-white/75">
            POS ({hud.telemetry.posX.toFixed(0)}, {hud.telemetry.posZ.toFixed(0)})
          </span>
          <span className="text-white/25">|</span>
          <span>
            PREC <strong className="text-amber-300">{accuracyPct}%</strong>
          </span>
          <span className="text-white/25">|</span>
          <span className="text-white/65">
            PROJ {hud.telemetry.activeDarts} · PART {hud.telemetry.activeParticles}
          </span>
          {hud.telemetry.isSoftwareGl && (
            <>
              <span className="text-white/25">|</span>
              <span className="text-amber-300 font-bold">SW-GL</span>
            </>
          )}
        </div>
      )}

      <GameHUD
        hud={hud}
        onRegisterRadarDraw={handleRegisterRadarDraw}
        onRegisterFullMapDraw={handleRegisterFullMapDraw}
        onRegisterSniperScopeFrame={handleRegisterSniperScopeFrame}
        onToggleMute={handleToggleMute}
        onReturnToMenu={handleReturnToMenu}
        onSelectSlot={handleSelectSlot}
        onOpenInventory={handleOpenInventory}
        onCraftCutSheet={handleCraftCutSheet}
        onCraftDartFromStrip={handleCraftDartFromStrip}
        onExitCrafting={handleExitCrafting}
        subscribeGamepadNav={handleSubscribeGamepadNav}
        onPlayMenuNavSound={handlePlayMenuNavSound}
      />

      <GameOverlays
        hud={hud}
        mpSnapshot={mpSnapshot}
        onCreateMpRoom={handleCreateMpRoom}
        onJoinMpRoom={handleJoinMpRoom}
        onLeaveMpRoom={handleLeaveMpRoom}
        onStartMpMatch={handleStartMpMatch}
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
        onUnequipAttachment={handleUnequipAttachment}
        subscribeGamepadNav={handleSubscribeGamepadNav}
        onSuspendGamepadNav={handleSuspendGamepadNav}
        onPlayMenuNavSound={handlePlayMenuNavSound}
        onArsenalOpenChange={handleSetArsenalOpen}
        arsenalStageControls={arsenalStageControls}
      />
    </main>
  );
}
