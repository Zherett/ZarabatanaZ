import React, { useEffect, useRef, useState } from 'react';
import {
  Backpack,
  ChevronLeft,
  Crosshair,
  Home,
  Layers,
  Scissors,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import {
  ActiveSlotNumber,
  AMMO_HOLDER_SPECS,
  BAG_SPECS,
  BOOST_SPECS,
  formatKeyCodeLabel,
  GameHudState,
  GamepadNavAction,
  MOUTHPIECE_SPECS,
  RadarSnapshot,
  SCISSORS_SPECS,
  TIER_AURA_SPECS,
  WEAPON_SPECS,
} from '../game/types';
import { FullArenaMapOverlay, RadarMinimap } from './RadarMinimap';
import { GamepadActionIcon, GamepadButtonIcon } from './GamepadIcons';
import {
  KarambitSilhouette,
  PaperDartDiagonalIcon,
  PaperDartIcon,
  PaperSheetIcon,
  PaperStripIcon,
  WeaponSilhouette,
} from './WeaponIcons';

interface GameHUDProps {
  hud: GameHudState;
  onRegisterRadarDraw: (drawFn: ((snapshot: RadarSnapshot) => void) | null) => void;
  onRegisterFullMapDraw: (drawFn: ((snapshot: RadarSnapshot) => void) | null) => void;
  onRegisterSniperScopeFrame: (
    fn: ((frame: { opacity: number; swayX: number; swayY: number; kick: number }) => void) | null,
  ) => void;
  onToggleMute: () => void;
  onReturnToMenu: () => void;
  onSelectSlot: (slot: ActiveSlotNumber) => void;
  onOpenInventory: () => void;
  onCraftCutSheet: () => void;
  onCraftDartFromStrip: () => void;
  onExitCrafting: () => void;
  subscribeGamepadNav: (listener: (action: GamepadNavAction) => void) => () => void;
  onPlayMenuNavSound: (isConfirm?: boolean) => void;
}

function formatTimer(totalSeconds: number): string {
  const mins = Math.floor(totalSeconds / 60);
  const secs = Math.floor(totalSeconds % 60);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

/** Feature flag for the experimental first-person sliding leg sprite */
const ENABLE_SLIDE_LEG_TEST = true;

/** Decorative angled duct tape corner patch matching the handcrafted crafting HUD */
const TapePatch: React.FC<{ className?: string }> = ({ className = '' }) => (
  <span
    aria-hidden="true"
    className={`pointer-events-none absolute block w-11 h-3 bg-[#9ca3af]/65 border-y border-white/25 ${className}`}
  />
);

/** Experimental first-person sliding leg sprite extending forward along the bottom-left */
const SlidingLegTestSprite: React.FC<{ progress: number }> = ({ progress }) => {
  const clamped = Math.max(0, Math.min(1, progress));
  const ease = clamped * clamped * (3 - 2 * clamped);
  const translateY = (1 - ease) * 115;
  const translateX = (1 - ease) * -35;
  const rot = -6 + ease * 4;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute bottom-0 left-[22%] w-[360px] max-w-[46vw] origin-bottom-left"
      style={{
        opacity: Math.min(1, clamped * 1.6),
        transform: `translate3d(${translateX}px, ${translateY}%, 0) rotate(${rot}deg)`,
      }}
    >
      <svg
        viewBox="0 0 360 220"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="w-full h-auto drop-shadow-[0_10px_18px_rgba(0,0,0,0.65)]"
      >
        {/* Subtle motion/friction streaks trailing behind shoe */}
        <path
          d="M150 96 L218 68 M174 114 L248 84 M134 118 L192 94"
          stroke="#e5e7eb"
          strokeOpacity="0.32"
          strokeWidth="3"
          strokeLinecap="round"
        />

        {/* Lower leg / cargo pants extending forward in first-person foreshortening */}
        <path
          d="M12 220 L86 112 C102 88 128 74 166 64 L224 88 C212 118 192 152 162 220 Z"
          fill="#2d3833"
          stroke="#141a17"
          strokeWidth="4"
          strokeLinejoin="round"
        />
        {/* Pants knee highlight & fold crease */}
        <path
          d="M66 218 L122 126 C135 104 152 90 176 78"
          stroke="#43544c"
          strokeWidth="8"
          strokeLinecap="round"
          opacity="0.55"
        />
        <path
          d="M94 148 L156 132 M116 122 L176 108"
          stroke="#18201d"
          strokeWidth="3"
          strokeLinecap="round"
          opacity="0.6"
        />
        {/* Cargo side pocket detail */}
        <path
          d="M52 174 L94 156 L112 186 L68 206 Z"
          fill="#242e29"
          stroke="#151b18"
          strokeWidth="2.5"
        />

        {/* Ankle cuff & sock */}
        <path
          d="M164 64 L224 88 L236 74 L178 52 Z"
          fill="#1f2724"
          stroke="#111513"
          strokeWidth="3"
        />

        {/* Extended sneaker / boot angled slightly sideways as player slides */}
        <path
          d="M174 54 C188 30 212 18 242 20 C268 22 288 38 294 58 C298 71 290 84 274 90 L226 86 L174 54 Z"
          fill="#22262b"
          stroke="#0f1114"
          strokeWidth="4"
          strokeLinejoin="round"
        />
        {/* Sneaker upper accent stripe & laces */}
        <path
          d="M214 34 L252 42 M206 44 L244 52 M198 54 L234 62"
          stroke="#d1d5db"
          strokeWidth="3"
          strokeLinecap="round"
          opacity="0.82"
        />
        <path
          d="M244 26 C264 30 278 44 282 62"
          stroke="#f59e0b"
          strokeWidth="4"
          strokeLinecap="round"
          opacity="0.75"
        />
        {/* Light rubber sneaker sole catching floor friction */}
        <path
          d="M226 86 L274 90 C289 86 297 74 295 61 L287 64 C288 73 282 79 271 81 L228 77 Z"
          fill="#e2e8f0"
          stroke="#181b1f"
          strokeWidth="2.5"
        />
      </svg>
    </div>
  );
};

export const GameHUD: React.FC<GameHUDProps> = React.memo(({
  hud,
  onRegisterRadarDraw,
  onRegisterFullMapDraw,
  onRegisterSniperScopeFrame,
  onToggleMute,
  onReturnToMenu,
  onSelectSlot,
  onOpenInventory,
  onCraftCutSheet,
  onCraftDartFromStrip,
  onExitCrafting,
  subscribeGamepadNav,
  onPlayMenuNavSound,
}) => {
  const [materialsOpen, setMaterialsOpen] = useState(false);
  const [craftFocusIdx, setCraftFocusIdx] = useState<0 | 1 | 2>(0);
  const sniperScopeRef = useRef<HTMLDivElement | null>(null);

  // Smooth 60 FPS imperative DOM updates for Sniper Scope (zero React re-renders, zero 10Hz stutter!)
  useEffect(() => {
    onRegisterSniperScopeFrame((frame) => {
      const el = sniperScopeRef.current;
      if (!el) return;
      if (frame.opacity <= 0.01) {
        if (el.style.display !== 'none') {
          el.style.display = 'none';
          el.style.opacity = '0';
        }
        return;
      }
      if (el.style.display !== 'block') {
        el.style.display = 'block';
      }
      el.style.opacity = frame.opacity.toFixed(3);
      el.style.transform = `scale(${(1 + frame.kick * 0.045).toFixed(4)}) translate3d(${frame.swayX.toFixed(1)}px, ${(frame.swayY - frame.kick * 10).toFixed(1)}px, 0)`;
    });
    return () => onRegisterSniperScopeFrame(null);
  }, [onRegisterSniperScopeFrame]);

  // Automatically expand materials panel on crafting bench; collapse if crafting is disabled (Modo Tempo)
  useEffect(() => {
    if (!hud.craftingEnabled) {
      setMaterialsOpen(false);
    } else if (hud.phase === 'crafting') {
      setMaterialsOpen(true);
      setCraftFocusIdx(hud.paperStrips > 0 ? 1 : 0);
    }
  }, [hud.phase, hud.craftingEnabled]);

  // Gamepad navigation on the Crafting Workbench (Left/Right/Up/Down + A Confirm + B/Start Back)
  useEffect(() => {
    if (hud.phase !== 'crafting') return;
    return subscribeGamepadNav((action) => {
      if (action === 'back' || action === 'menu') {
        onPlayMenuNavSound(false);
        onExitCrafting();
        return;
      }
      if (action === 'left' || action === 'up') {
        onPlayMenuNavSound(false);
        setCraftFocusIdx((prev) => (prev === 0 ? 2 : ((prev - 1) as 0 | 1 | 2)));
        return;
      }
      if (action === 'right' || action === 'down') {
        onPlayMenuNavSound(false);
        setCraftFocusIdx((prev) => ((prev + 1) % 3) as 0 | 1 | 2);
        return;
      }
      if (action === 'confirm') {
        onPlayMenuNavSound(true);
        if (craftFocusIdx === 0) onCraftCutSheet();
        else if (craftFocusIdx === 1) onCraftDartFromStrip();
        else onExitCrafting();
      }
    });
  }, [
    hud.phase,
    craftFocusIdx,
    subscribeGamepadNav,
    onPlayMenuNavSound,
    onCraftCutSheet,
    onCraftDartFromStrip,
    onExitCrafting,
  ]);

  if (hud.phase !== 'playing' && hud.phase !== 'crafting' && hud.phase !== 'countdown') return null;

  const isCrafting = hud.phase === 'crafting';
  const isCountdown = hud.phase === 'countdown';
  const isMelee = hud.isMeleeActive;
  const spec = WEAPON_SPECS[hud.weaponLevel];
  const bocalSpec = MOUTHPIECE_SPECS[hud.mouthpieceLevel];
  const holderSpec = AMMO_HOLDER_SPECS[hud.ammoHolder];
  const bagSpec = BAG_SPECS[hud.bagLevel];
  const isAiming = !isCrafting && !isCountdown && !isMelee && hud.aimProgress > 0.35;
  const sniperScopeOpacity =
    !isCrafting && !isCountdown && !isMelee && spec.hasScope
      ? Math.min(1, Math.max(0, (hud.aimProgress - 0.62) / 0.26))
      : 0;
  const isSniperScoped = sniperScopeOpacity > 0.02;
  const showScreenCrosshair = !isMelee && hud.settings.aimStyle === 'crosshair';
  const crosshairOpacity = Math.min(1, Math.max(0, (hud.aimProgress - 0.3) / 0.5));
  const dartSpaceAvailable = Math.max(0, hud.reserveMax - hud.reserveDarts);
  const reserveFull = dartSpaceAvailable <= 0;
  const stripsNeedSpace = hud.paperStrips + 4 > hud.paperStripsMax;

  const canCutSheet =
    hud.scissorsLevel > 0 &&
    hud.paperSheets > 0 &&
    !stripsNeedSpace &&
    hud.craftingStage === 'idle';
  const scissorsAura = hud.scissorsLevel !== 0 ? TIER_AURA_SPECS[hud.scissorsLevel] : null;
  const canMakeDart = hud.paperStrips > 0 && hud.craftingStage === 'idle' && !reserveFull;
  const totalReloadAvailable = hud.holderDarts + hud.reserveDarts;
  const staminaPct = Math.round(Math.max(0, Math.min(100, hud.stamina)));
  const interactKeyLbl = formatKeyCodeLabel(hud.settings.interactKey);
  const inventoryKeyLbl = formatKeyCodeLabel(hud.settings.inventoryKey);
  const inspectKeyLbl = formatKeyCodeLabel(hud.settings.inspectKey);
  const hasStaminaBoost = hud.activeBoosts.some((b) => b.kind === 'stamina');
  const hasCraftBoost = hud.activeBoosts.some((b) => b.kind === 'craft');

  return (
    <div className="fixed inset-0 pointer-events-none z-10 overflow-hidden select-none">
      {/* MULTIPLAYER ARENA RESPAWN OVERLAY */}
      {hud.multiplayerMode === 'arena' && hud.mpRespawnSeconds > 0 && (
        <div className="absolute inset-0 z-30 flex flex-col items-center justify-center bg-[rgba(24,6,8,0.62)] text-center px-6">
          <div className="font-display text-xs font-extrabold tracking-[0.22em] text-red-300 mb-1">
            ELIMINADO NA ARENA
          </div>
          {hud.mpEliminatedBy && (
            <div className="font-display text-2xl font-bold text-white mb-2">
              Eliminado por <span className="text-amber-300">{hud.mpEliminatedBy}</span>
            </div>
          )}
          <div className="font-mono-num text-5xl font-black text-white tabular-nums">
            {Math.max(1, Math.ceil(hud.mpRespawnSeconds))}s
          </div>
          <div className="mt-1.5 text-xs text-white/70">Renascendo em um ponto seguro...</div>
        </div>
      )}

      {/* MULTIPLAYER TOP-RIGHT KILL FEED & LIVE SCOREBOARD */}
      {!isCrafting && hud.multiplayerMode !== null && (
        <div className="absolute top-16 right-6 z-20 flex flex-col items-end gap-2 max-w-xs">
          {/* Match Winner Banner (Arena 15 kills) */}
          {hud.mpMatchWinner && (
            <div className="px-3.5 py-2 bg-[rgba(48,36,12,0.92)] border-2 border-amber-400 text-amber-200 font-display text-xs font-extrabold tracking-wider shadow-lg">
              ★ {hud.mpMatchWinner}
            </div>
          )}

          {/* Compact Live Scoreboard */}
          <div className="w-60 px-3 py-2 bg-[rgba(10,14,18,0.78)] border border-white/15 text-xs">
            <div className="flex items-center justify-between font-display text-[10px] font-extrabold tracking-[0.14em] text-cyan-300 pb-1.5 mb-1.5 border-b border-white/12">
              <span>
                {hud.multiplayerMode === 'arena' ? 'ARENA · PLACAR (15 KILLS)' : 'CO-OP · EQUIPE'}
              </span>
              {hud.multiplayerRoomCode && (
                <span className="font-mono-num text-white/60">#{hud.multiplayerRoomCode}</span>
              )}
            </div>
            {hud.multiplayerMode === 'coop' && (
              <div className="flex items-center justify-between text-[11px] font-mono-num text-emerald-300 mb-1.5">
                <span>PONTOS DA EQUIPE</span>
                <strong>{hud.mpTeamScore}</strong>
              </div>
            )}
            <div className="space-y-1">
              {hud.mpScoreboard.slice(0, 5).map((entry) => (
                <div
                  key={entry.id}
                  className="flex items-center justify-between gap-2 text-[11px] font-mono-num"
                >
                  <span className="flex items-center gap-1.5 truncate text-white/90">
                    <span
                      className="inline-block w-2 h-2 rounded-full shrink-0"
                      style={{ backgroundColor: entry.color }}
                    />
                    <span className="truncate">{entry.nickname}</span>
                  </span>
                  <span className="text-amber-300 shrink-0">
                    {hud.multiplayerMode === 'arena'
                      ? `${entry.kills}K / ${entry.deaths}D`
                      : `${entry.score} pts`}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Kill Feed / Team Feed */}
          {hud.mpKillFeed.length > 0 && (
            <div className="flex flex-col items-end gap-1">
              {hud.mpKillFeed.map((item) => (
                <div
                  key={item.id}
                  className={`px-2.5 py-1 text-[10px] font-display font-bold tracking-wide bg-[rgba(10,14,18,0.82)] border ${
                    item.accent === 'gold'
                      ? 'border-amber-400/70 text-amber-200'
                      : item.accent === 'cyan'
                        ? 'border-cyan-400/60 text-cyan-200'
                        : 'border-red-400/70 text-red-200'
                  }`}
                >
                  {item.text}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* RED DAMAGE VIGNETTE FLASH (Invasão Robótica / Health modes) */}
      {hud.damageFlash > 0.02 && (
        <div
          className="absolute inset-0 pointer-events-none z-30"
          style={{
            opacity: Math.min(0.85, hud.damageFlash * 0.78),
            background:
              'radial-gradient(circle at center, transparent 42%, rgba(220, 38, 38, 0.52) 78%, rgba(127, 29, 29, 0.88) 100%)',
          }}
        />
      )}

      {/* TOP-CENTER CIRCULAR ROBOT / BOSS STATUS RING (Invasão Robótica) */}
      {!isCrafting && hud.gameMode === 'robot_invasion' && (
        <div className="absolute top-4 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center">
          {(() => {
            const radius = 27;
            const circ = 2 * Math.PI * radius;
            const isBossActive = hud.bossPhase === 'active';
            const isBossCountdown = hud.bossPhase === 'countdown';
            const ringPct = isBossActive
              ? Math.max(0, Math.min(1, hud.bossHitsRemaining / Math.max(1, hud.bossHitsMax)))
              : isBossCountdown
                ? Math.max(0, Math.min(1, hud.nextRobotSpawnProgress))
                : hud.robotsActive >= 3 || hud.robotsDefeated + hud.robotsActive >= 9
                  ? 1
                  : Math.max(0, Math.min(1, hud.nextRobotSpawnProgress));
            const dashOffset = circ * (1 - ringPct);
            const ringColor = isBossActive
              ? '#ef4444'
              : isBossCountdown
                ? '#f97316'
                : hud.robotsActive >= 3
                  ? '#f59e0b'
                  : '#38bdf8';

            return (
              <>
                <div
                  className={`relative w-16 h-16 rounded-full bg-[rgba(10,14,18,0.82)] flex items-center justify-center shadow-[0_4px_20px_rgba(0,0,0,0.65)] ${
                    isBossActive || isBossCountdown ? 'ring-2 ring-red-500/45' : ''
                  }`}
                >
                  <svg className="absolute inset-0 w-full h-full -rotate-90" viewBox="0 0 64 64">
                    <circle
                      cx="32"
                      cy="32"
                      r={radius}
                      fill="none"
                      stroke="rgba(255,255,255,0.14)"
                      strokeWidth="4.5"
                    />
                    <circle
                      cx="32"
                      cy="32"
                      r={radius}
                      fill="none"
                      stroke={ringColor}
                      strokeWidth="4.5"
                      strokeLinecap="round"
                      strokeDasharray={circ}
                      strokeDashoffset={dashOffset}
                    />
                  </svg>

                  {isBossActive ? (
                    <div className="flex flex-col items-center justify-center leading-none">
                      {/* Stylized Boss Cardboard Robot Icon */}
                      <svg viewBox="0 0 28 28" className="w-6 h-6 text-red-400" fill="none">
                        <rect
                          x="5"
                          y="7"
                          width="18"
                          height="15"
                          rx="2"
                          stroke="currentColor"
                          strokeWidth="2.2"
                          fill="rgba(239,68,68,0.18)"
                        />
                        <circle cx="14" cy="3.5" r="2.2" fill="#facc15" />
                        <line x1="14" y1="5.5" x2="14" y2="7" stroke="currentColor" strokeWidth="2" />
                        <path
                          d="M9 12.5 L12.5 16 M12.5 12.5 L9 16 M15.5 12.5 L19 16 M19 12.5 L15.5 16"
                          stroke="currentColor"
                          strokeWidth="2"
                          strokeLinecap="round"
                        />
                      </svg>
                      <span className="font-mono-num text-[10px] font-black text-red-200 mt-0.5">
                        {hud.bossHitsRemaining}/{hud.bossHitsMax}
                      </span>
                    </div>
                  ) : isBossCountdown ? (
                    <div className="flex flex-col items-center justify-center leading-none">
                      <span className="font-display text-[9px] font-black tracking-wider text-orange-300">
                        CHEFE
                      </span>
                      <span className="font-mono-num text-sm font-black text-white mt-0.5">
                        {Math.ceil(hud.nextRobotSpawnSeconds)}s
                      </span>
                    </div>
                  ) : (
                    <div className="flex flex-col items-center justify-center leading-none">
                      <span className="font-mono-num text-xl font-black text-white">
                        {hud.robotsActive}
                      </span>
                      <span className="font-display text-[8px] font-bold tracking-wider text-white/65">
                        ATIVOS
                      </span>
                    </div>
                  )}
                </div>

                <div className="mt-1 px-2.5 py-0.5 bg-[rgba(10,14,18,0.78)] border border-white/15 font-mono-num text-[10px] text-white/85 flex items-center gap-2">
                  {isBossActive ? (
                    <span className="font-display font-bold tracking-wider text-red-300">
                      ROBÔ CHEFE · ACERTE O ALVO ({hud.bossHitsRemaining} RESTANTES)
                    </span>
                  ) : isBossCountdown ? (
                    <span className="font-display font-bold tracking-wider text-orange-300">
                      ROBÔ CHEFE EM {formatTimer(hud.nextRobotSpawnSeconds)}
                    </span>
                  ) : (
                    <>
                      <span>
                        DERROTADOS{' '}
                        <strong className="text-amber-300">
                          {hud.robotsDefeated}/{hud.robotsTotal}
                        </strong>
                      </span>
                      {hud.robotsActive < 3 && hud.robotsDefeated + hud.robotsActive < 9 && (
                        <>
                          <span className="text-white/30">·</span>
                          <span className="text-cyan-200">
                            PRÓX. {Math.ceil(hud.nextRobotSpawnSeconds)}s
                          </span>
                        </>
                      )}
                    </>
                  )}
                </div>
              </>
            );
          })()}
        </div>
      )}

      {/* EXPERIMENTAL FIRST-PERSON SLIDING LEG SPRITE */}
      {!isCrafting && ENABLE_SLIDE_LEG_TEST && hud.slideProgress > 0.02 && (
        <SlidingLegTestSprite progress={hud.slideProgress} />
      )}

      {/* MATCH START COUNTDOWN OVERLAY (5s with scoring tips in Time Attack / 3s clean in Free Play) */}
      {isCountdown && (
        <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-[rgba(6,10,14,0.42)] px-6 text-center">
          <div className="font-display text-xs font-extrabold tracking-[0.22em] text-amber-300 mb-2">
            {hud.gameMode === 'robot_invasion'
              ? 'INVASÃO ROBÓTICA · PREPARE-SE'
              : hud.gameMode === 'can_range'
                ? 'ESTANDE DE TIRO · MODO SNIPER'
                : hud.gameMode === 'time_attack'
                  ? 'MODO TEMPO · PREPARE-SE'
                  : 'MODO LIVRE · PREPARE-SE'}
          </div>
          <div className="font-display text-8xl md:text-9xl font-black text-white drop-shadow-[0_6px_28px_rgba(0,0,0,0.85)] leading-none tabular-nums">
            {Math.max(1, Math.ceil(hud.countdownSeconds))}
          </div>

          {hud.gameMode === 'time_attack' && (
            <div className="mt-6 max-w-lg px-5 py-4 bg-[rgba(10,14,18,0.88)] border border-amber-400/55 shadow-2xl text-left space-y-2">
              <div className="font-display text-xs font-extrabold tracking-[0.16em] text-amber-300">
                SISTEMA DE PONTUAÇÃO DINÂMICA
              </div>
              <ul className="space-y-1.5 text-xs text-white/85 leading-relaxed">
                <li>
                  • <strong className="text-white">3 Tamanhos de Alvo:</strong> Grande (
                  <span className="text-white/75 font-mono-num">1.0x</span>), Médio (
                  <span className="text-cyan-300 font-mono-num">1.45x</span>) e Pequeno (
                  <span className="text-amber-300 font-mono-num">2.0x</span>).
                </li>
                <li>
                  • <strong className="text-white">Bônus por Distância:</strong> quanto{' '}
                  <strong className="text-emerald-300">mais longe</strong> o disparo, maior a
                  pontuação (até <span className="font-mono-num text-emerald-300">3.0x</span>).
                  Tiros muito de perto rendem menos pontos.
                </li>
                <li>
                  • <strong className="text-white">No Centro (Bullseye):</strong> combine acerto
                  central com distância e alvos menores para pontuações máximas!
                </li>
              </ul>
            </div>
          )}
        </div>
      )}

      {/* SNIPER OPTICAL SCOPE OVERLAY — 60 FPS imperative DOM ref + oversized opaque outer mask (zero edge leaks!) */}
      {!isCrafting && !isCountdown && !isMelee && spec.hasScope && (
        <div
          ref={sniperScopeRef}
          className="absolute inset-[-25vmax] will-change-transform"
          style={{
            display: isSniperScoped ? 'block' : 'none',
            opacity: sniperScopeOpacity,
            transform: `scale(${1 + hud.sniperKick * 0.045}) translate3d(${hud.sniperSwayX.toFixed(1)}px, ${(hud.sniperSwayY - hud.sniperKick * 10).toFixed(1)}px, 0)`,
            background:
              'radial-gradient(circle at center, transparent 0%, transparent 33.2vmin, rgba(4, 7, 10, 0.94) 34.4vmin, rgb(0, 0, 0) 36.2vmin, rgb(0, 0, 0) 100%)',
          }}
        >
          <div className="absolute inset-0 flex items-center justify-center">
            <div className="relative w-[68vmin] h-[68vmin] rounded-full border border-white/40">
              <div className="absolute left-0 right-0 top-1/2 h-[1px] bg-white/50 -translate-y-1/2" />
              <div className="absolute top-0 bottom-0 left-1/2 w-[1px] bg-white/50 -translate-x-1/2" />
              {[-22, -14, -7, 7, 14, 22].map((pct) => (
                <React.Fragment key={pct}>
                  <div
                    className="absolute top-1/2 w-[1px] h-2.5 bg-white/65 -translate-y-1/2"
                    style={{ left: `${50 + pct}%` }}
                  />
                  <div
                    className="absolute left-1/2 h-[1px] w-2.5 bg-white/65 -translate-x-1/2"
                    style={{ top: `${50 + pct}%` }}
                  />
                </React.Fragment>
              ))}
              <div className="absolute top-1/2 left-1/2 w-1.5 h-1.5 rounded-full bg-red-500 -translate-x-1/2 -translate-y-1/2 shadow-[0_0_6px_rgba(239,68,68,0.9)]" />

              {/* Live Sniper Rangefinder + Hold Breath [SHIFT] Status */}
              <div className="absolute bottom-[11%] left-1/2 -translate-x-1/2 flex flex-col items-center gap-1">
                <div className="px-2.5 py-0.5 bg-black/55 border border-white/20 font-mono-num text-[11px] tracking-widest text-cyan-200/95">
                  {hud.sniperRangeMeters !== null
                    ? `DIST ${hud.sniperRangeMeters.toFixed(1)} M`
                    : 'DIST ---'}
                </div>
                <div
                  className={`px-2 py-0.5 font-display text-[9px] font-bold tracking-[0.14em] border ${
                    hud.isHoldingBreath
                      ? 'bg-emerald-500/25 border-emerald-400/70 text-emerald-200'
                      : 'bg-black/45 border-white/15 text-white/65'
                  }`}
                >
                  {hud.isHoldingBreath ? (
                    'PRENDENDO RESPIRAÇÃO (ESTÁVEL)'
                  ) : hud.settings.inputDisplayMode === 'gamepad' ? (
                    <span className="inline-flex items-center gap-1">
                      SEGURE <GamepadActionIcon action="sprint" settings={hud.settings} size="xs" /> P/ PRENDER RESPIRAÇÃO
                    </span>
                  ) : (
                    'SEGURE [SHIFT] P/ PRENDER RESPIRAÇÃO'
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* FULL ARENA TACTICAL MAP OVERLAY (Toggled on [M]) */}
      {!isCrafting && hud.mapOpen && (
        <FullArenaMapOverlay
          onRegisterDraw={onRegisterFullMapDraw}
          areaLabel={
            hud.gameMode === 'robot_invasion'
              ? 'PÁTIO DE TIJOLOS · INVASÃO ROBÓTICA'
              : hud.gameMode === 'can_range'
                ? 'ESTANDE DE TIRO · SNIPER'
                : hud.gameMode === 'free_play'
                  ? 'PÁTIO DE TIJOLOS · MODO LIVRE'
                  : 'LABIRINTO · MODO TEMPO'
          }
        />
      )}

      {/* CENTER CROSSHAIR — Shown ONLY when Aim Style = Padrão (hidden in Mira da Arma / Iron Sights) */}
      {isAiming && !isSniperScoped && showScreenCrosshair && (
        <div
          className="absolute inset-0 flex items-center justify-center"
          style={{ opacity: crosshairOpacity }}
        >
          <div
            className="relative flex items-center justify-center"
            style={{
              width: `${spec.crosshairSpread * 2 + 12}px`,
              height: `${spec.crosshairSpread * 2 + 12}px`,
            }}
          >
            <div
              className="rounded-full border border-white/75"
              style={{
                width: `${spec.crosshairSpread * 2}px`,
                height: `${spec.crosshairSpread * 2}px`,
              }}
            />
            <div className="absolute top-0 left-1/2 w-[1.5px] h-2 bg-white/85 -translate-x-1/2" />
            <div className="absolute bottom-0 left-1/2 w-[1.5px] h-2 bg-white/85 -translate-x-1/2" />
            <div className="absolute left-0 top-1/2 h-[1.5px] w-2 bg-white/85 -translate-y-1/2" />
            <div className="absolute right-0 top-1/2 h-[1.5px] w-2 bg-white/85 -translate-y-1/2" />
            <div
              className={`absolute w-1 h-1 rounded-full ${
                hud.loadedDarts > 0 ? 'bg-white/95' : 'bg-red-400/90'
              }`}
            />
          </div>
        </div>
      )}

      {/* HIT MARKER TICK FLASH */}
      {!isCrafting && hud.hitMarker !== 'none' && (
        <div className="absolute inset-0 flex items-center justify-center">
          <svg
            viewBox="0 0 36 36"
            className={`w-9 h-9 ${
              hud.hitMarker === 'bullseye' ? 'text-amber-300' : 'text-white'
            }`}
            aria-hidden="true"
          >
            <line x1="6" y1="6" x2="13" y2="13" stroke="currentColor" strokeWidth="2.4" />
            <line x1="30" y1="6" x2="23" y2="13" stroke="currentColor" strokeWidth="2.4" />
            <line x1="6" y1="30" x2="13" y2="23" stroke="currentColor" strokeWidth="2.4" />
            <line x1="30" y1="30" x2="23" y2="23" stroke="currentColor" strokeWidth="2.4" />
          </svg>
        </div>
      )}

      {/* TOP-LEFT BAR: Mode-aware Match Readout OR Crafting Bench Header */}
      <div className="absolute top-5 left-6 flex items-center gap-3.5 text-sm text-white/90">
        {isCrafting ? (
          <>
            <button
              type="button"
              onClick={onExitCrafting}
              onMouseEnter={() => setCraftFocusIdx(2)}
              className={`pointer-events-auto relative px-4 py-2.5 bg-[rgba(16,18,20,0.84)] hover:bg-[rgba(30,34,38,0.94)] border rounded-sm text-amber-300 hover:text-amber-200 font-display text-sm font-extrabold tracking-[0.1em] flex items-center gap-1.5 transition-colors cursor-pointer ${
                hud.gamepadConnected && craftFocusIdx === 2
                  ? 'border-amber-400 ring-2 ring-amber-400/70'
                  : 'border-white/30'
              }`}
            >
              <TapePatch className="-top-1.5 -left-2 -rotate-[32deg]" />
              <ChevronLeft className="w-4 h-4 text-white/80" />
              <span>[ VOLTAR ]</span>
            </button>

            <div className="drop-shadow-[0_2px_6px_rgba(0,0,0,0.85)]">
              <div className="font-display text-2xl font-extrabold tracking-wider text-white leading-none">
                BANCADA DE CRAFT
              </div>
              <div className="mt-1 font-display text-[11px] font-semibold tracking-[0.14em] text-white/75">
                PRODUÇÃO DE DARDOS DE PAPEL
              </div>
            </div>
          </>
        ) : (
          <>
            <div className="px-3.5 py-1.5 bg-[rgba(10,14,18,0.64)] border border-white/15 flex items-center gap-3 font-mono-num">
              {hud.gameMode === 'robot_invasion' ? (
                <>
                  <span className="font-display text-xs font-bold tracking-wider text-red-300">
                    INVASÃO ROBÓTICA
                  </span>
                  <span className="text-white/35" aria-hidden="true">
                    ·
                  </span>
                  <span>
                    ROBÔS{' '}
                    <strong className="text-white">
                      {hud.robotsDefeated}/{hud.robotsTotal}
                    </strong>
                  </span>
                  <span className="text-white/35" aria-hidden="true">
                    ·
                  </span>
                  <span>
                    PONTOS <strong className="text-amber-300">{hud.score}</strong>
                  </span>
                </>
              ) : hud.gameMode === 'free_play' ? (
                <>
                  <span className="font-display text-xs font-bold tracking-wider text-emerald-300">
                    MODO LIVRE
                  </span>
                  <span className="text-white/35" aria-hidden="true">
                    ·
                  </span>
                  <span>
                    ACERTOS <strong className="text-white">{hud.targetsDestroyedCount}</strong>
                  </span>
                  <span className="text-white/35" aria-hidden="true">
                    ·
                  </span>
                  <span>
                    PONTOS <strong className="text-amber-300">{hud.score}</strong>
                  </span>
                </>
              ) : (
                <>
                  <span>
                    {hud.gameMode === 'can_range' ? 'LATAS' : 'ALVOS'}{' '}
                    <strong className="text-white">
                      {hud.targetsTotal - hud.targetsRemaining}/{hud.targetsTotal}
                    </strong>
                  </span>
                  <span className="text-white/35" aria-hidden="true">
                    ·
                  </span>
                  <span>
                    TEMPO <strong className="text-cyan-200">{formatTimer(hud.elapsedSeconds)}</strong>
                  </span>
                  <span className="text-white/35" aria-hidden="true">
                    ·
                  </span>
                  <span>
                    PONTOS <strong className="text-amber-300">{hud.score}</strong>
                  </span>
                </>
              )}
            </div>

            <button
              type="button"
              tabIndex={-1}
              onMouseDown={(e) => e.preventDefault()}
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleMute();
              }}
              className="pointer-events-auto p-2 bg-[rgba(10,14,18,0.62)] border border-white/15 text-white/80 hover:text-white transition-colors cursor-pointer"
              aria-label={hud.muted ? 'Ativar áudio' : 'Silenciar áudio'}
              title={hud.muted ? 'Ativar áudio' : 'Silenciar áudio'}
            >
              {hud.muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>

            <button
              type="button"
              tabIndex={-1}
              onMouseDown={(e) => e.preventDefault()}
              onClick={(e) => {
                e.currentTarget.blur();
                if (!hud.pointerLocked) onReturnToMenu();
              }}
              className="pointer-events-auto px-2.5 py-2 bg-[rgba(10,14,18,0.62)] border border-white/15 text-white/80 hover:text-white transition-colors flex items-center gap-1.5 text-xs font-medium cursor-pointer"
              title="Voltar ao Menu Principal"
            >
              <Home className="w-3.5 h-3.5" />
              <span>Menu</span>
            </button>
          </>
        )}
      </div>

      {/* TOP-RIGHT HUD: Active Weapon Readout (Separate Weapon Ammo vs Personal Inventory) + Crafting Materials */}
      <div className="absolute top-5 right-6 flex flex-col items-end gap-2">
        {isCrafting ? (
          <div className="pointer-events-auto flex flex-col items-end">
            {materialsOpen ? (
              <button
                type="button"
                onClick={() => setMaterialsOpen(false)}
                title="Clique para recolher materiais"
                key={`craft-res-${hud.ammoPulseId}`}
                className={`relative w-[224px] px-5 py-4 bg-[rgba(16,18,20,0.84)] hover:bg-[rgba(24,28,32,0.9)] border rounded-sm text-left transition-colors cursor-pointer ${
                  hud.craftingStage === 'flying_to_hud'
                    ? 'border-amber-300 shadow-[0_0_20px_rgba(251,191,36,0.38)]'
                    : 'border-white/30'
                }`}
              >
                <TapePatch className="-top-1.5 -right-2 rotate-[35deg]" />
                <TapePatch className="-bottom-1.5 -left-2 rotate-[35deg]" />

                <div className="space-y-3 font-display text-base font-bold tracking-wider text-white">
                  <div className="flex items-center gap-3.5">
                    <PaperSheetIcon className="w-5 h-5 text-white shrink-0" />
                    <span>
                      FOLHAS:{' '}
                      <strong className="font-mono-num text-white">{hud.paperSheets}</strong>
                      <span className="text-xs text-white/50 font-mono-num ml-0.5">
                        /{hud.paperSheetsMax}
                      </span>
                    </span>
                  </div>
                  <div className="flex items-center gap-3.5">
                    <PaperStripIcon className="w-5 h-5 text-white shrink-0" />
                    <span>
                      TIRAS:{' '}
                      <strong className="font-mono-num text-amber-200">{hud.paperStrips}</strong>
                      <span className="text-xs text-white/50 font-mono-num ml-0.5">
                        /{hud.paperStripsMax}
                      </span>
                    </span>
                  </div>
                  <div className="flex items-center gap-3.5">
                    <PaperDartDiagonalIcon className="w-5 h-5 text-white shrink-0" />
                    <span>
                      DARDO:{' '}
                      <strong
                        className={`font-mono-num ${
                          hud.ammoPulseId > 0 ? 'text-emerald-300' : 'text-white'
                        }`}
                      >
                        {hud.reserveDarts}
                      </strong>
                      <span className="text-xs text-white/50 font-mono-num ml-0.5">
                        /{hud.reserveMax}
                      </span>
                    </span>
                  </div>
                  <div className="pt-2 border-t border-white/12 flex items-center gap-2.5 text-xs">
                    <Scissors
                      className={`w-4 h-4 shrink-0 ${
                        scissorsAura ? scissorsAura.textClass : 'text-red-400'
                      }`}
                    />
                    <span
                      className={`font-display font-bold tracking-wider ${
                        scissorsAura ? scissorsAura.textClass : 'text-red-300'
                      }`}
                    >
                      {SCISSORS_SPECS[hud.scissorsLevel].shortName}
                    </span>
                  </div>
                </div>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setMaterialsOpen(true)}
                className="relative px-3.5 py-2.5 bg-[rgba(16,18,20,0.84)] hover:bg-[rgba(28,32,36,0.92)] border border-white/30 rounded-sm text-white flex items-center gap-2.5 font-display text-xs font-bold tracking-wider cursor-pointer"
              >
                <Layers className="w-4 h-4 text-amber-300" />
                <span>
                  MATERIAIS ({hud.paperSheets} · {hud.paperStrips} · {hud.reserveDarts})
                </span>
              </button>
            )}
          </div>
        ) : (
          <>
            <div
              onClick={() => {
                if (hud.craftingEnabled) setMaterialsOpen((prev) => !prev);
              }}
              role={hud.craftingEnabled ? 'button' : undefined}
              tabIndex={hud.craftingEnabled ? 0 : undefined}
              onKeyDown={(e) => {
                if (hud.craftingEnabled && (e.key === 'Enter' || e.key === ' ')) {
                  setMaterialsOpen((prev) => !prev);
                }
              }}
              title={
                hud.craftingEnabled
                  ? 'Clique para mostrar/ocultar Folhas, Tiras e Dardos'
                  : undefined
              }
              className={`pointer-events-auto w-[284px] px-4 py-3 bg-[rgba(8,10,12,0.72)] border border-white/18 text-white/90 text-left transition-colors ${
                hud.craftingEnabled ? 'hover:bg-[rgba(14,18,22,0.82)] hover:border-white/35 cursor-pointer' : ''
              }`}
            >
              {/* Weapon vector silhouette & active slot badge */}
              <div className="flex items-center justify-between gap-2">
                {isMelee ? (
                  <KarambitSilhouette className="w-36 h-11 text-amber-200" />
                ) : (
                  <WeaponSilhouette
                    level={hud.weaponLevel}
                    ammoHolder={hud.ammoHolder}
                    className="w-44 h-11 text-white/90"
                  />
                )}
                <div className="flex flex-col items-end">
                  <span className="font-mono-num text-[11px] font-bold text-amber-300">
                    SLOT {hud.activeSlot}
                  </span>
                  <span className="font-mono-num text-[10px] text-white/55">
                    {isMelee ? 'CORPO A CORPO' : `NV.${hud.weaponLevel}`}
                  </span>
                </div>
              </div>

              {/* Weapon Name */}
              <div className="mt-1 font-display text-xs font-semibold tracking-wider text-white/95 truncate">
                {isMelee ? 'KARAMBIT DE PAPELÃO' : spec.name}
              </div>

              <div className="my-2 h-[1px] bg-white/15" />

              {isMelee ? (
                <div className="flex items-center justify-between gap-2 text-[11px]">
                  <span className="font-display font-bold tracking-wider text-emerald-300">
                    +14% VELOCIDADE
                  </span>
                  <span className="font-mono-num text-amber-200/90">
                    [{inspectKeyLbl}] GIRAR
                  </span>
                </div>
              ) : (
                <>
                  {/* DISTINCT AMMO DISPLAY: Weapon Chamber, Weapon Holder (if mounted) & Personal Bag */}
                  <div
                    className={`grid gap-2 items-center ${
                      hud.holderCapacity > 0 ? 'grid-cols-3' : 'grid-cols-2'
                    }`}
                  >
                    {/* Chambered in THIS weapon */}
                    <div className="flex flex-col">
                      <span className="text-[9px] font-display tracking-[0.12em] text-white/55">
                        NO CANO
                      </span>
                      <div className="mt-0.5 flex items-center gap-1.5">
                        <PaperDartIcon className="w-6 h-3 text-white shrink-0" />
                        <div className="font-mono-num text-lg font-bold tracking-tight leading-none">
                          <span className={hud.loadedDarts === 0 ? 'text-red-400' : 'text-white'}>
                            {hud.loadedDarts}
                          </span>
                          <span className="mx-0.5 text-white/40 text-sm">/</span>
                          <span className="text-white/75 text-sm">{hud.chamberCapacity}</span>
                        </div>
                      </div>
                    </div>

                    {/* Individual weapon ammo holder (Porta-Dardos +3 or Tambor +6) */}
                    {hud.holderCapacity > 0 && (
                      <div className="flex flex-col items-center border-l border-white/12 pl-2">
                        <span
                          className={`text-[9px] font-display tracking-[0.12em] ${
                            hud.ammoHolder === 'drum' ? 'text-amber-300/85' : 'text-emerald-300/85'
                          }`}
                        >
                          {hud.ammoHolder === 'drum' ? 'TAMBOR' : 'PORTA'}
                        </span>
                        <div className="mt-0.5 font-mono-num text-lg font-bold tracking-tight leading-none">
                          <span
                            className={
                              hud.holderDarts === 0
                                ? 'text-white/45'
                                : hud.ammoHolder === 'drum'
                                  ? 'text-amber-300'
                                  : 'text-emerald-300'
                            }
                          >
                            {hud.holderDarts}
                          </span>
                          <span className="mx-0.5 text-white/35 text-xs">/</span>
                          <span className="text-white/60 text-xs">{hud.holderCapacity}</span>
                        </div>
                      </div>
                    )}

                    {/* Personal bag loose darts */}
                    <div className="flex flex-col items-end border-l border-white/12 pl-2">
                      <span className="text-[9px] font-display tracking-[0.12em] text-cyan-200/75">
                        {hud.bagLevel > 0 ? `BOLSA NV.${hud.bagLevel}` : 'BOLSO'}
                      </span>
                      <div className="mt-0.5 font-mono-num text-lg font-bold tracking-tight leading-none">
                        <span className={hud.reserveDarts === 0 ? 'text-white/50' : 'text-cyan-200'}>
                          {hud.reserveDarts}
                        </span>
                        <span className="mx-0.5 text-white/35 text-xs">/</span>
                        <span className="text-white/60 text-xs">{hud.reserveMax}</span>
                      </div>
                    </div>
                  </div>
                </>
              )}

              {/* Active weapon's own Bocal + Porta-Dardos/Tambor badges */}
              <div className="mt-2 pt-1.5 border-t border-white/12 flex items-center justify-between gap-2 text-[10px] font-display tracking-wider">
                <div className="flex items-center gap-1.5 truncate">
                  {isMelee ? (
                    <span className="text-white/60">PAPELÃO &amp; FITA ISOLANTE</span>
                  ) : !spec.supportsAttachments ? (
                    <span className="text-amber-300/80 font-bold">SEM ACESSÓRIOS (5 CANOS)</span>
                  ) : (
                    <>
                      {hud.mouthpieceLevel > 0 ? (
                        <span className="text-amber-300 font-bold">{bocalSpec.shortName}</span>
                      ) : (
                        <span className="text-white/45">SEM BOCAL</span>
                      )}
                      <span className="text-white/25">·</span>
                      {hud.ammoHolder === 'quiver' ? (
                        <span className="text-emerald-300 font-bold">{holderSpec.shortName}</span>
                      ) : hud.ammoHolder === 'drum' ? (
                        <span className="text-amber-300 font-bold">{holderSpec.shortName}</span>
                      ) : (
                        <span className="text-white/40">SEM PORTA</span>
                      )}
                    </>
                  )}
                </div>
                {hud.craftingEnabled && (
                  <span className="text-cyan-200/85 shrink-0">
                    {materialsOpen ? '▲' : '▼ MAT'}
                  </span>
                )}
              </div>
            </div>

            {/* Expandable Materials Panel (Modo Livre only!) */}
            {hud.craftingEnabled && materialsOpen && (
              <div className="pointer-events-auto relative w-[284px] px-4 py-3 bg-[rgba(14,17,20,0.88)] border border-white/25 rounded-sm text-white">
                <TapePatch className="-top-1.5 -right-2 rotate-[32deg]" />
                <div className="mb-2 flex items-center justify-between text-[10px] font-display tracking-wider">
                  <span className="text-white/60">SUPRIMENTOS</span>
                  <span className={hud.bagLevel > 0 ? 'text-lime-300 font-bold' : 'text-white/50'}>
                    {bagSpec.shortName}
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-2 text-center">
                  <div className="flex flex-col items-center gap-1 py-1 bg-white/5 border border-white/10">
                    <PaperSheetIcon className="w-4 h-4 text-white" />
                    <span className="text-[10px] font-display tracking-wider text-white/65">
                      FOLHAS
                    </span>
                    <span className="font-mono-num text-sm font-bold text-white">
                      {hud.paperSheets}/{hud.paperSheetsMax}
                    </span>
                  </div>
                  <div className="flex flex-col items-center gap-1 py-1 bg-white/5 border border-white/10">
                    <PaperStripIcon className="w-4 h-4 text-white" />
                    <span className="text-[10px] font-display tracking-wider text-white/65">
                      TIRAS
                    </span>
                    <span className="font-mono-num text-sm font-bold text-amber-200">
                      {hud.paperStrips}/{hud.paperStripsMax}
                    </span>
                  </div>
                  <div className="flex flex-col items-center gap-1 py-1 bg-white/5 border border-white/10">
                    <PaperDartDiagonalIcon className="w-4 h-4 text-white" />
                    <span className="text-[10px] font-display tracking-wider text-white/65">
                      DARDO
                    </span>
                    <span className="font-mono-num text-sm font-bold text-cyan-200">
                      {hud.reserveDarts}/{hud.reserveMax}
                    </span>
                  </div>
                </div>
              </div>
            )}

            {/* Reload progress indicator, Hold-R holder refill bar, or quick cues */}
            {hud.posture === 'reloading' ? (
              <div className="w-[284px] px-3 py-1.5 bg-[rgba(8,10,12,0.78)] border border-white/15">
                <div className="flex items-center justify-between text-[11px] text-white/85 mb-1">
                  <span>
                    {hud.reloadSource === 'quiver'
                      ? 'Puxando do Porta-Dardos...'
                      : hud.reloadSource === 'drum'
                        ? 'Puxando do Tambor...'
                        : 'Pegando dardo da Bolsa...'}
                  </span>
                  <span className="font-mono-num">{Math.round(hud.reloadProgress * 100)}%</span>
                </div>
                <div className="w-full h-1 bg-white/15 overflow-hidden">
                  <div
                    className={`h-full ${
                      hud.reloadSource === 'quiver'
                        ? 'bg-emerald-300'
                        : hud.reloadSource === 'drum'
                          ? 'bg-amber-300'
                          : 'bg-white/85'
                    }`}
                    style={{ width: `${Math.round(hud.reloadProgress * 100)}%` }}
                  />
                </div>
              </div>
            ) : hud.posture === 'refilling_holder' ? (
              <div className="w-[284px] px-3 py-1.5 bg-[rgba(12,18,16,0.86)] border border-amber-300/55">
                <div className="flex items-center justify-between text-[11px] text-amber-200 mb-1">
                  <span>
                    Abastecendo {holderSpec.shortName} ({hud.holderDarts}/{hud.holderCapacity})...
                  </span>
                  <span className="font-mono-num">
                    {Math.round(hud.holderRefillProgress * 100)}%
                  </span>
                </div>
                <div className="w-full h-1.5 bg-white/15 overflow-hidden">
                  <div
                    className="h-full bg-amber-300"
                    style={{ width: `${Math.round(hud.holderRefillProgress * 100)}%` }}
                  />
                </div>
              </div>
            ) : hud.loadedDarts === 0 && totalReloadAvailable > 0 ? (
              <div className="px-3 py-1 bg-[rgba(8,10,12,0.72)] border border-amber-400/45 text-xs text-amber-200 font-medium">
                Pressione [R] para carregar esta arma
              </div>
            ) : hud.ammoHolder !== 'none' &&
              hud.holderDarts < hud.holderCapacity &&
              hud.reserveDarts > 0 ? (
              <div className="px-3 py-1 bg-[rgba(8,10,12,0.68)] border border-white/15 text-[11px] text-white/75">
                Segure [R] para abastecer {holderSpec.shortName} ({hud.holderDarts}/
                {hud.holderCapacity})
              </div>
            ) : null}
          </>
        )}
      </div>

      {/* TOP-CENTER STACK: Active Chest Boosts + Toast Notification (automatically offset below Telemetry bar if enabled!) */}
      <div
        className={`absolute left-1/2 -translate-x-1/2 flex flex-col items-center gap-1.5 ${
          hud.settings.showTelemetry ? 'top-11' : 'top-4'
        }`}
      >
        {hud.activeBoosts.length > 0 && (
          <div className="flex items-center gap-2">
            {hud.activeBoosts.map((b) => {
              const bSpec = BOOST_SPECS[b.kind];
              const colorClasses =
                b.kind === 'stamina'
                  ? 'border-emerald-400/75 text-emerald-300 bg-[rgba(10,24,16,0.86)]'
                  : b.kind === 'combat'
                    ? 'border-cyan-400/75 text-cyan-300 bg-[rgba(10,20,28,0.86)]'
                    : 'border-amber-400/80 text-amber-300 bg-[rgba(28,22,10,0.88)]';
              return (
                <div
                  key={b.kind}
                  className={`px-2.5 py-1 border flex items-center gap-1.5 text-xs font-display font-bold tracking-wider shadow-lg ${colorClasses}`}
                >
                  {b.kind === 'stamina' ? (
                    <Zap className="w-3.5 h-3.5 shrink-0" />
                  ) : b.kind === 'combat' ? (
                    <Crosshair className="w-3.5 h-3.5 shrink-0" />
                  ) : (
                    <Scissors className="w-3.5 h-3.5 shrink-0" />
                  )}
                  <span className="text-[10px]">{bSpec.shortName}</span>
                  <span className="font-mono-num text-[11px] text-white/95">
                    {formatTimer(b.remainingSeconds)}
                  </span>
                </div>
              );
            })}
          </div>
        )}

        {hud.toast && (
          <div
            key={hud.toast.id}
            className="px-4 py-2 bg-[rgba(8,12,16,0.88)] border border-white/20 text-sm font-medium tracking-wide max-w-[560px] text-center"
          >
            <span
              className={
                hud.toast.accent === 'gold'
                  ? 'text-amber-300'
                  : hud.toast.accent === 'cyan'
                    ? 'text-cyan-300'
                    : hud.toast.accent === 'red'
                      ? 'text-red-300'
                      : 'text-white/95'
              }
            >
              {hud.toast.text}
            </span>
          </div>
        )}
      </div>

      {/* CRAFTING WORKBENCH CONTROLS */}
      {isCrafting && (
        <>
          {(hud.craftingStage === 'slicing' || hud.craftingStage === 'folding') && (
            <div className="absolute top-20 left-1/2 -translate-x-1/2 w-[310px] px-4 py-2.5 bg-[rgba(10,13,16,0.88)] border border-white/25 text-white">
              <div className="flex items-center justify-between text-xs mb-1.5">
                <span className="font-medium">
                  {hud.craftingStage === 'slicing'
                    ? hasCraftBoost
                      ? 'Boost Tesoura: dobrando e cortando rápido...'
                      : 'Cortando folha em 4 tiras horizontais...'
                    : hud.craftingProgress < 0.55
                      ? hasCraftBoost
                        ? 'Boost Tesoura: palma e torção rápida!'
                        : 'Dobrando tira em dardo branco...'
                      : 'Selando o dardo de papel...'}
                </span>
                <span className="font-mono-num text-amber-300">
                  {Math.round(hud.craftingProgress * 100)}%
                </span>
              </div>
              <div className="w-full h-1.5 bg-white/15 overflow-hidden">
                <div
                  className="h-full bg-amber-300 transition-[width] duration-75"
                  style={{ width: `${Math.round(hud.craftingProgress * 100)}%` }}
                />
              </div>
            </div>
          )}

          <div className="absolute bottom-6 left-1/2 -translate-x-1/2 pointer-events-auto flex flex-col items-center gap-2.5">
            <div className="flex items-stretch gap-5">
              <button
                type="button"
                disabled={!canCutSheet}
                onClick={onCraftCutSheet}
                onMouseEnter={() => setCraftFocusIdx(0)}
                className={`relative min-w-[235px] px-5 py-3.5 rounded-sm border-2 flex items-center gap-3.5 text-left transition-all ${
                  canCutSheet
                    ? 'bg-[rgba(52,38,18,0.88)] hover:bg-[rgba(70,50,22,0.95)] border-amber-400 shadow-[0_0_24px_rgba(251,191,36,0.36)] text-white cursor-pointer'
                    : 'bg-[rgba(18,20,22,0.78)] border-white/22 text-white/40 cursor-not-allowed'
                } ${hud.gamepadConnected && craftFocusIdx === 0 ? 'ring-2 ring-amber-300 scale-[1.02]' : ''}`}
              >
                <TapePatch className="-bottom-1.5 -left-2 rotate-[34deg]" />
                <Scissors
                  className={`w-6 h-6 shrink-0 ${canCutSheet ? 'text-white' : 'text-white/35'}`}
                />
                <div>
                  <div
                    className={`font-display text-base font-extrabold tracking-[0.08em] leading-tight ${
                      canCutSheet ? 'text-amber-300' : 'text-white/45'
                    }`}
                  >
                    [ CORTAR FOLHA ]
                  </div>
                  <div className="text-[11px] font-semibold tracking-[0.1em] text-white/75 mt-0.5">
                    {hud.scissorsLevel === 0
                      ? 'PRECISA DE TESOURA (NV.1–3)'
                      : hud.paperSheets <= 0
                        ? 'SEM FOLHAS NO BOLSO'
                        : stripsNeedSpace
                          ? `TIRAS CHEIAS (${hud.paperStrips}/${hud.paperStripsMax})`
                          : 'DIVIDIR EM 4 PARTES'}
                  </div>
                </div>
              </button>

              <button
                type="button"
                disabled={!canMakeDart}
                onClick={onCraftDartFromStrip}
                onMouseEnter={() => setCraftFocusIdx(1)}
                className={`relative min-w-[235px] px-5 py-3.5 rounded-sm border-2 flex items-center gap-3.5 text-left transition-all ${
                  canMakeDart
                    ? 'bg-[rgba(22,26,30,0.88)] hover:bg-[rgba(36,42,48,0.95)] border-white/75 hover:border-amber-300 shadow-[0_0_18px_rgba(255,255,255,0.16)] text-white cursor-pointer'
                    : 'bg-[rgba(18,20,22,0.78)] border-white/22 text-white/40 cursor-not-allowed'
                } ${hud.gamepadConnected && craftFocusIdx === 1 ? 'ring-2 ring-amber-300 scale-[1.02]' : ''}`}
              >
                <TapePatch className="-top-1.5 -right-2 rotate-[34deg]" />
                <PaperDartDiagonalIcon
                  className={`w-6 h-6 shrink-0 ${canMakeDart ? 'text-white' : 'text-white/35'}`}
                />
                <div>
                  <div
                    className={`font-display text-base font-extrabold tracking-[0.08em] leading-tight ${
                      canMakeDart ? 'text-white' : 'text-white/45'
                    }`}
                  >
                    [ FAZER DARDO ]
                  </div>
                  <div className="text-[11px] font-semibold tracking-[0.1em] text-white/75 mt-0.5">
                    {reserveFull
                      ? `BOLSA CHEIA (${hud.reserveDarts}/${hud.reserveMax})`
                      : hud.paperStrips > 0
                        ? `CRIAR 1 DARDO (${hud.paperStrips}/${hud.paperStripsMax})`
                        : 'CRIAR 1 DARDO'}
                  </div>
                </div>
              </button>
            </div>

            <div className="px-3 py-1 bg-[rgba(10,12,14,0.72)] text-[11px] text-white/75 tracking-wide">
              {hud.paperStrips > 0
                ? 'Clique na pilha de tiras à direita ou em [ FAZER DARDO ] · Tiras restantes ficam guardadas ao sair'
                : 'Encontre folhas escondidas no chão do pátio para recortar 4 tiras neste caixote'}
            </div>
          </div>
        </>
      )}

      {/* CONTEXTUAL PROMPTS + GREEN STAMINA BAR (Bottom-Center — playing only) */}
      {!isCrafting && (
        <div className="absolute bottom-5 left-1/2 -translate-x-1/2 flex flex-col items-center gap-2">
          {hud.nearbyPrompt && (
            <div
              className={`px-4 py-2 bg-[rgba(8,12,16,0.88)] border text-sm font-medium ${
                hud.nearbyPromptTone === 'better'
                  ? 'border-emerald-400/75 text-emerald-200'
                  : hud.nearbyPromptTone === 'worse'
                    ? 'border-red-400/75 text-red-200'
                    : hud.nearbyPromptTone === 'crate'
                      ? 'border-amber-400/80 text-amber-200'
                      : 'border-cyan-300/45 text-cyan-100'
              }`}
            >
              {hud.nearbyPrompt}
            </div>
          )}

          {hud.hintText && (
            <div className="px-4 py-1.5 bg-[rgba(8,12,16,0.78)] border border-white/20 text-xs text-white/90">
              {hud.hintText}
            </div>
          )}

          {/* PLAYER HEALTH BAR (100/100) — Shown ONLY in modes with Health mechanic! */}
          {hud.hasHealthMechanic && (
            <div className="w-[238px] px-2.5 py-1.5 bg-[rgba(18,8,10,0.78)] border border-red-400/55 shadow-[0_0_12px_rgba(239,68,68,0.22)]">
              <div className="flex items-center justify-between text-[10px] font-display tracking-[0.12em] mb-1">
                <span className="text-red-300 font-bold">♥ VIDA</span>
                <span className="font-mono-num text-[11px] font-bold text-white">
                  {hud.playerHealth} / {hud.playerMaxHealth}
                </span>
              </div>
              <div className="w-full h-2.5 bg-black/60 border border-white/10 overflow-hidden">
                <div
                  className={`h-full transition-[width] duration-150 ${
                    hud.playerHealth <= 30
                      ? 'bg-red-500 animate-pulse'
                      : hud.playerHealth <= 60
                        ? 'bg-amber-400'
                        : 'bg-red-500'
                  }`}
                  style={{
                    width: `${Math.max(0, Math.min(100, (hud.playerHealth / Math.max(1, hud.playerMaxHealth)) * 100))}%`,
                  }}
                />
              </div>
            </div>
          )}

          {/* CROUCH INDICATOR BADGE */}
          {hud.isCrouching && !hud.isSliding && (
            <div className="px-2.5 py-0.5 bg-[rgba(8,14,20,0.78)] border border-cyan-400/50 text-[10px] font-display font-bold tracking-[0.14em] text-cyan-200 inline-flex items-center gap-1.5">
              {hud.settings.inputDisplayMode === 'gamepad' ? (
                <>
                  AGACHADO <GamepadActionIcon action="slide" settings={hud.settings} size="xs" /> · COBERTURA BAIXA
                </>
              ) : (
                'AGACHADO [C] · COBERTURA BAIXA'
              )}
            </div>
          )}

          {/* GREEN STAMINA BAR (Hidden in single-player Modo Livre unless scoped with Sniper for breath hold) */}
          {(hud.gameMode !== 'free_play' || hud.multiplayerMode !== null || isSniperScoped) && (
            <div
              className={`w-[238px] px-2.5 py-1.5 bg-[rgba(8,12,14,0.72)] border ${
                hasStaminaBoost ? 'border-emerald-400/75 shadow-[0_0_12px_rgba(34,197,94,0.28)]' : 'border-white/15'
              }`}
            >
              <div className="flex items-center justify-between text-[10px] font-display tracking-[0.12em] mb-1">
                <span
                  className={
                    hud.staminaExhausted
                      ? 'text-amber-300 font-bold'
                      : hud.isHoldingBreath
                        ? 'text-cyan-300 font-bold'
                        : hud.isSliding
                          ? 'text-cyan-300 font-bold'
                          : hud.isSprinting
                            ? 'text-emerald-300 font-bold'
                            : 'text-emerald-200/85 font-semibold'
                  }
                >
                  {hud.gameMode === 'free_play' && hud.multiplayerMode === null
                    ? hud.staminaExhausted
                      ? 'RESPIRAÇÃO · RECUPERANDO'
                      : hud.isHoldingBreath
                        ? 'RESPIRAÇÃO · ESTÁVEL'
                        : 'RESPIRAÇÃO · SNIPER'
                    : hud.staminaExhausted
                      ? 'ESTAMINA · RECUPERANDO'
                      : hud.isSliding
                        ? 'DESLIZANDO'
                        : hasStaminaBoost
                          ? 'ESTAMINA · BOOST'
                          : 'ESTAMINA'}
                </span>
                <span className="font-mono-num text-[10px] text-white/65 inline-flex items-center gap-1">
                  {hud.settings.inputDisplayMode === 'gamepad' ? (
                    <>
                      <GamepadActionIcon
                        action={hud.isSliding ? 'slide' : 'sprint'}
                        settings={hud.settings}
                        size="xs"
                      />
                      <span>· {staminaPct}%</span>
                    </>
                  ) : (
                    <>
                      {hud.gameMode === 'free_play' && hud.multiplayerMode === null
                        ? '[SHIFT]'
                        : hud.isSliding
                          ? '[SLIDE]'
                          : hud.isSprinting
                            ? 'CORRENDO [C]'
                            : '[SHIFT]'}{' '}
                      · {staminaPct}%
                    </>
                  )}
                </span>
              </div>
              <div className="w-full h-2 bg-black/55 border border-white/10 overflow-hidden">
                <div
                  className={`h-full transition-[width] duration-75 ${
                    hud.staminaExhausted
                      ? 'bg-emerald-700/80'
                      : hud.isHoldingBreath || hud.isSliding
                        ? 'bg-cyan-400'
                        : hud.isSprinting
                          ? 'bg-emerald-400'
                          : 'bg-emerald-500'
                  }`}
                  style={{ width: `${staminaPct}%` }}
                />
              </div>
            </div>
          )}

          {!hud.nearbyPrompt && !hud.hintText && (
            <div className="px-3 py-1 bg-[rgba(8,12,16,0.56)] text-[11px] text-white/75 tracking-wide flex flex-wrap items-center justify-center gap-1.5">
              {hud.settings.inputDisplayMode === 'gamepad' ? (
                isAiming ? (
                  hud.loadedDarts > 0 ? (
                    <>
                      <GamepadActionIcon action="fire" settings={hud.settings} size="xs" /> Soprar
                      <span className="text-white/35">·</span>
                      <GamepadActionIcon action="jump" settings={hud.settings} size="xs" /> Pular
                      <span className="text-white/35">·</span>
                      Solte <GamepadActionIcon action="aim" settings={hud.settings} size="xs" /> para baixar
                    </>
                  ) : (
                    <>
                      Cano vazio · Pressione{' '}
                      <GamepadActionIcon action="reload" settings={hud.settings} size="xs" /> para recarregar
                    </>
                  )
                ) : (
                  <>
                    <GamepadActionIcon action="aim" settings={hud.settings} size="xs" /> Mirar
                    <span className="text-white/35">·</span>
                    <GamepadActionIcon action="fire" settings={hud.settings} size="xs" /> Soprar
                    <span className="text-white/35">·</span>
                    <GamepadActionIcon action="sprint" settings={hud.settings} size="xs" /> Correr
                    <span className="text-white/35">·</span>
                    <GamepadActionIcon action="slide" settings={hud.settings} size="xs" /> Agachar/Slide
                    <span className="text-white/35">·</span>
                    <GamepadActionIcon action="interact" settings={hud.settings} size="xs" /> Interagir
                    <span className="text-white/35">·</span>
                    <GamepadActionIcon action="reload" settings={hud.settings} size="xs" /> Recarregar
                    <span className="text-white/35">·</span>
                    <GamepadActionIcon action="swapWeapon" settings={hud.settings} size="xs" /> Armas
                    <span className="text-white/35">·</span>
                    <GamepadActionIcon action="inventory" settings={hud.settings} size="xs" /> Inventário
                    <span className="text-white/35">·</span>
                    <GamepadButtonIcon buttonIndex={9} style={hud.settings.gamepadIconStyle} size="xs" /> Pausa
                  </>
                )
              ) : isMelee ? (
                `Shift: Correr (+14%) · Shift+C: Deslizar · ${inspectKeyLbl} / Botão Direito: Girar Karambit · [2/3]: Zarabatanas`
              ) : isAiming ? (
                hud.loadedDarts > 0 ? (
                  'Botão Esquerdo: Soprar · Espaço: Pular · Solte Botão Direito para baixar'
                ) : (
                  'Cano vazio · Pressione R para recarregar'
                )
              ) : (
                `Shift: Correr · C: Agachar · Shift+C: Deslizar · M: Mapa · ${inspectKeyLbl}: Inspecionar · ${interactKeyLbl}: Interagir · ${inventoryKeyLbl}: Inventário · R: Recarregar`
              )}
            </div>
          )}
        </div>
      )}

      {/* BOTTOM-LEFT CIRCULAR RADAR MINIMAP (High-FPS Direct Canvas Renderer!) */}
      {!isCrafting && (
        <div className="absolute bottom-5 left-6">
          <RadarMinimap
            onRegisterDraw={onRegisterRadarDraw}
            initialLabel={
              hud.gameMode === 'robot_invasion'
                ? 'PÁTIO DE TIJOLOS · INVASÃO'
                : hud.gameMode === 'can_range'
                  ? 'ESTANDE DE TIRO · SNIPER'
                  : hud.gameMode === 'free_play'
                    ? 'PÁTIO DE TIJOLOS · LIVRE'
                    : 'LABIRINTO · MODO TEMPO'
            }
          />
        </div>
      )}

      {/* BOTTOM-RIGHT: 3-SLOT WEAPON SWITCHER ([1] KARAMBIT / [2] PRIMÁRIA / [3] SECUNDÁRIA) + [I] INVENTÁRIO */}
      {!isCrafting && (
        <div className="absolute bottom-5 right-6 flex items-stretch gap-2 pointer-events-auto">
          {/* SLOT [1]: CARDBOARD KARAMBIT MELEE */}
          <button
            type="button"
            onClick={() => onSelectSlot(1)}
            title="Slot [1]: Karambit de Papelão (Corpo a Corpo · +14% velocidade)"
            className={`min-w-[104px] px-2.5 py-2 border text-left transition-colors cursor-pointer ${
              hud.activeSlot === 1
                ? 'bg-[rgba(48,36,18,0.88)] border-amber-400 text-white'
                : 'bg-[rgba(10,13,16,0.72)] border-white/25 hover:border-white/55 text-white/85'
            }`}
          >
            <div className="flex items-center justify-between gap-2 text-[10px] font-mono-num">
              <span className={`font-bold ${hud.activeSlot === 1 ? 'text-amber-300' : 'text-white/55'}`}>
                [1]
              </span>
              <span className="text-[9px] font-bold text-emerald-300">+14% VEL</span>
            </div>
            <div className="mt-0.5 font-display text-[11px] font-bold tracking-wider truncate">
              KARAMBIT
            </div>
            <div className="mt-1 text-[9px] font-mono-num text-white/50">CORPO A CORPO</div>
          </button>

          {/* SLOTS [2] PRIMARY & [3] SECONDARY BLOWGUNS */}
          {([0, 1] as const).map((slotIdx) => {
            const slotNum: ActiveSlotNumber = slotIdx === 0 ? 2 : 3;
            const item = hud.weaponSlots[slotIdx];
            const isActive = hud.activeSlot === slotNum;
            const slotSpec = item ? WEAPON_SPECS[item.level] : null;
            return (
              <button
                key={slotNum}
                type="button"
                disabled={!item}
                onClick={() => onSelectSlot(slotNum)}
                title={
                  item && slotSpec
                    ? `Slot [${slotNum}]: ${slotSpec.name} (${item.loadedDarts}/${slotSpec.capacity})`
                    : `Slot [${slotNum}]: Vazio — pegue outra arma no mapa`
                }
                className={`min-w-[112px] px-2.5 py-2 border text-left transition-colors ${
                  isActive && item
                    ? 'bg-[rgba(48,36,18,0.88)] border-amber-400 text-white'
                    : item
                      ? 'bg-[rgba(10,13,16,0.72)] border-white/25 hover:border-white/55 text-white/85 cursor-pointer'
                      : 'bg-[rgba(10,13,16,0.46)] border-white/12 text-white/35 cursor-default'
                }`}
              >
                <div className="flex items-center justify-between gap-2 text-[10px] font-mono-num">
                  <span
                    className={`font-bold ${
                      isActive && item ? 'text-amber-300' : 'text-white/55'
                    }`}
                  >
                    [{slotNum}]
                  </span>
                  {item && slotSpec ? (
                    <span
                      className={`font-bold ${
                        item.loadedDarts === 0 ? 'text-red-400' : 'text-white/95'
                      }`}
                    >
                      {item.loadedDarts}/{slotSpec.capacity}
                    </span>
                  ) : (
                    <span className="text-[9px]">VAZIO</span>
                  )}
                </div>

                <div className="mt-0.5 font-display text-[11px] font-bold tracking-wider truncate">
                  {slotSpec ? slotSpec.shortName : 'SEM ARMA'}
                </div>

                <div className="mt-1 flex items-center gap-1.5 text-[9px] font-mono-num">
                  {item ? (
                    <>
                      <span
                        className={
                          item.mouthpieceLevel > 0 ? 'text-amber-300 font-bold' : 'text-white/35'
                        }
                      >
                        {item.mouthpieceLevel > 0 ? `B${item.mouthpieceLevel}` : 'B0'}
                      </span>
                      <span className="text-white/20">·</span>
                      <span
                        className={
                          item.ammoHolder === 'drum'
                            ? 'text-amber-300 font-bold'
                            : item.ammoHolder === 'quiver'
                              ? 'text-emerald-300 font-bold'
                              : 'text-white/35'
                        }
                      >
                        {item.ammoHolder === 'drum'
                          ? `T ${item.holderDarts}/6`
                          : item.ammoHolder === 'quiver'
                            ? `P ${item.holderDarts}/3`
                            : '—'}
                      </span>
                    </>
                  ) : (
                    <span className="text-white/25">Slot livre</span>
                  )}
                </div>
              </button>
            );
          })}

          <button
            type="button"
            onClick={onOpenInventory}
            title={`Abrir Inventário de Armas e Acessórios [${inventoryKeyLbl}]`}
            className="px-3 py-2 bg-[rgba(12,16,20,0.8)] hover:bg-[rgba(26,32,38,0.92)] border border-white/28 hover:border-amber-300/80 text-white/90 hover:text-amber-200 flex flex-col items-center justify-center gap-1 transition-colors cursor-pointer"
          >
            <Backpack className="w-4 h-4 text-amber-300" />
            <span className="font-display text-[10px] font-bold tracking-wider">
              [{inventoryKeyLbl}]
            </span>
          </button>
        </div>
      )}
    </div>
  );
});
