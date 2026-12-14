import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeftRight,
  Backpack,
  BookOpen,
  Check,
  ChevronLeft,
  Clock,
  Compass,
  Copy,
  Crosshair,
  Gamepad2,
  GripVertical,
  Home,
  Lock,
  Play,
  RotateCcw,
  Scissors,
  Settings,
  Swords,
  Users,
  Volume2,
  VolumeX,
  Wifi,
  WifiOff,
  X,
  Zap,
} from 'lucide-react';
import {
  AMMO_HOLDER_SPECS,
  AttachmentKind,
  BAG_SPECS,
  BOOST_SPECS,
  DEFAULT_GAME_SETTINGS,
  DEFAULT_GAMEPAD_BINDINGS,
  formatGamepadButtonLabel,
  formatKeyCodeLabel,
  GameHudState,
  GameMode,
  GamepadAction,
  GamepadNavAction,
  GameSettings,
  MOUTHPIECE_SPECS,
  MULTIPLAYER_ENABLED,
  MULTIPLAYER_MODE_SPECS,
  MultiplayerMode,
  SCISSORS_SPECS,
  TIER_AURA_SPECS,
  WEAPON_SPECS,
  WeaponLevel,
  WeaponSlotItem,
} from '../game/types';
const ArsenalCarouselModal = React.lazy(() =>
  import('./ArsenalCarouselModal').then((m) => ({ default: m.ArsenalCarouselModal })),
);
import { MultiplayerSnapshot } from '../game/multiplayer';
import {
  DartTargetEmblem,
  PaperDartDiagonalIcon,
  PaperDartIcon,
  PaperSheetIcon,
  PaperStripIcon,
  WeaponSilhouette,
} from './WeaponIcons';

interface GameOverlaysProps {
  hud: GameHudState;
  mpSnapshot: MultiplayerSnapshot;
  onCreateMpRoom: (mode: MultiplayerMode, nickname: string, serverUrl?: string) => void;
  onJoinMpRoom: (code: string, nickname: string, serverUrl?: string) => void;
  onLeaveMpRoom: () => void;
  onStartMpMatch: () => void;
  onStart: (mode: GameMode) => void;
  onResume: () => void;
  onRestart: () => void;
  onReturnToMenu: () => void;
  onToggleMute: () => void;
  onSelectMenuWeapon: (level: WeaponLevel) => void;
  onChangeSensitivity: (val: number) => void;
  onUpdateSettings: (partial: Partial<GameSettings>) => void;
  onCloseInventory: () => void;
  onSelectWeaponSlot: (slotIndex: 0 | 1) => void;
  onTransferAttachment: (fromSlot: 0 | 1, toSlot: 0 | 1, kind: AttachmentKind) => void;
  subscribeGamepadNav: (listener: (action: GamepadNavAction) => void) => () => void;
  onSuspendGamepadNav: (suspended: boolean) => void;
  onPlayMenuNavSound: (isConfirm?: boolean) => void;
  onArsenalOpenChange: (open: boolean) => void;
}

function formatTime(totalSeconds: number): string {
  const mins = Math.floor(totalSeconds / 60);
  const secs = Math.floor(totalSeconds % 60);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

/** Decorative duct-tape corner patch matching the handcrafted PVC aesthetic */
const TapeStrip: React.FC<{ className?: string }> = ({ className = '' }) => (
  <span
    aria-hidden="true"
    className={`pointer-events-none absolute block w-12 h-3.5 bg-[#9ca3af]/65 border-y border-white/25 shadow-sm ${className}`}
  />
);

/** Shared handcrafted duct-tape + matte brown PVC pipe logo used on both Main Menu & Pause Menu */
const BrandLogo: React.FC<{ subtitle: string; ribbon: string }> = ({ subtitle, ribbon }) => (
  <div className="mb-7 -ml-1">
    <div className="relative inline-block w-full max-w-[365px]">
      <div
        aria-hidden="true"
        className="absolute -inset-x-2 top-1 bottom-2 bg-[#b7bcc2]/85 -rotate-2 border border-black/35 shadow-lg"
      />
      <div
        aria-hidden="true"
        className="absolute right-3 -top-2 w-14 h-5 bg-[#7a8086]/80 rotate-[26deg] border border-black/30"
      />

      <svg
        viewBox="0 0 380 104"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="relative w-full h-auto drop-shadow-[0_6px_12px_rgba(0,0,0,0.65)]"
        aria-label="ZarabatanaZ"
      >
        <rect
          x="12"
          y="64"
          width="326"
          height="19"
          rx="4"
          fill="#9b5f3d"
          stroke="#1c1410"
          strokeWidth="3.5"
        />
        <rect x="15" y="67" width="320" height="5" fill="#b4754f" opacity="0.55" />
        <path
          d="M326 83 H342 C350 83 355 78 355 70 V40 H336 V64 H326 Z"
          fill="#9b5f3d"
          stroke="#1c1410"
          strokeWidth="3.5"
        />
        <rect
          x="333"
          y="36"
          width="25"
          height="9"
          rx="2"
          fill="#875032"
          stroke="#1c1410"
          strokeWidth="3"
        />

        <g transform="translate(58 73)">
          <rect
            x="-22"
            y="-7"
            width="44"
            height="14"
            fill="#18191b"
            stroke="#0a0a0b"
            strokeWidth="1.5"
            transform="rotate(42)"
          />
          <rect
            x="-22"
            y="-7"
            width="44"
            height="14"
            fill="#202226"
            stroke="#0a0a0b"
            strokeWidth="1.5"
            transform="rotate(-42)"
          />
        </g>

        <g transform="translate(298 73)">
          <rect
            x="-22"
            y="-7"
            width="44"
            height="14"
            fill="#18191b"
            stroke="#0a0a0b"
            strokeWidth="1.5"
            transform="rotate(42)"
          />
          <rect
            x="-22"
            y="-7"
            width="44"
            height="14"
            fill="#202226"
            stroke="#0a0a0b"
            strokeWidth="1.5"
            transform="rotate(-42)"
          />
        </g>

        <text
          x="182"
          y="58"
          textAnchor="middle"
          fill="#f8f6f2"
          stroke="#141414"
          strokeWidth="6.5"
          paintOrder="stroke"
          fontFamily="var(--font-display, Impact, sans-serif)"
          fontWeight="900"
          fontSize="42"
          letterSpacing="1.2"
          transform="rotate(-2 182 58)"
        >
          Zarabatana
          <tspan fill="#fbbf24" fontSize="50" dx="1">
            Z
          </tspan>
        </text>
      </svg>
    </div>

    <div className="mt-2 pl-2">
      <div className="font-display text-2xl md:text-[26px] font-extrabold tracking-wider text-white drop-shadow-[0_3px_6px_rgba(0,0,0,0.85)] -rotate-1">
        {subtitle}
      </div>
      <div className="mt-1.5 inline-block bg-[#ece9e2] text-[#1a1a1a] px-3.5 py-1 text-[11px] font-display font-bold tracking-[0.14em] shadow-md -rotate-1 border border-black/25">
        {ribbon}
      </div>
    </div>
  </div>
);

/** Shared bottom full-width controls legend bar */
const BottomControlsBar: React.FC<{ settings: GameSettings; gamepadConnected?: boolean }> = ({
  settings,
  gamepadConnected = false,
}) => {
  const interactLbl = formatKeyCodeLabel(settings.interactKey);
  const invLbl = formatKeyCodeLabel(settings.inventoryKey);
  const inspLbl = formatKeyCodeLabel(settings.inspectKey);
  return (
    <div className="w-full bg-[rgba(10,12,14,0.88)] border-t border-white/15 px-6 py-2.5 flex flex-wrap items-center justify-between gap-4">
      <div className="text-[11px] font-display tracking-[0.08em] text-white/80">
        {gamepadConnected ? (
          <span className="text-amber-300 font-bold">
            CONTROLE: [D-PAD / ANALÓGICO] NAVEGAR · [↔] AJUSTAR · [A/✕] CONFIRMAR · [B/◯] VOLTAR · [START] MENU
          </span>
        ) : (
          <>
            <span className="text-white/55 mr-1.5">CONTROLES:</span>
            <span>[WASD] ANDAR</span>
            <span className="mx-1.5 text-white/35">•</span>
            <span>[SHIFT] CORRER</span>
            <span className="mx-1.5 text-white/35">•</span>
            <span>[C] DESLIZAR</span>
            <span className="mx-1.5 text-white/35">•</span>
            <span>[ESPAÇO] PULAR</span>
            <span className="mx-1.5 text-white/35">•</span>
            <span>[1/2/3] ARMAS</span>
            <span className="mx-1.5 text-white/35">•</span>
            <span>[{inspLbl}] INSPECIONAR</span>
            <span className="mx-1.5 text-white/35">•</span>
            <span>[M] MAPA</span>
            <span className="mx-1.5 text-white/35">•</span>
            <span>[{interactLbl}] INTERAGIR</span>
            <span className="mx-1.5 text-white/35">•</span>
            <span>[{invLbl}] INVENTÁRIO</span>
          </>
        )}
      </div>

      <div className="flex items-center gap-3 text-white/80">
        <DartTargetEmblem className="w-16 h-7 text-white/90" />
        <span className="font-mono-num text-[11px] tracking-widest text-white/65">
          ZARABATANAZ
        </span>
      </div>
    </div>
  );
};

interface DragPayload {
  fromSlot: 0 | 1;
  kind: AttachmentKind;
}

/** Interactive I-key Loadout & Drag-and-Drop Attachments Overlay */
const InventoryModal: React.FC<{
  hud: GameHudState;
  onClose: () => void;
  onSelectWeaponSlot: (slotIndex: 0 | 1) => void;
  onTransferAttachment: (fromSlot: 0 | 1, toSlot: 0 | 1, kind: AttachmentKind) => void;
  subscribeGamepadNav: (listener: (action: GamepadNavAction) => void) => () => void;
  onPlayMenuNavSound: (isConfirm?: boolean) => void;
}> = ({
  hud,
  onClose,
  onSelectWeaponSlot,
  onTransferAttachment,
  subscribeGamepadNav,
  onPlayMenuNavSound,
}) => {
  const [dragging, setDragging] = useState<DragPayload | null>(null);
  const [hoverTarget, setHoverTarget] = useState<{ slot: 0 | 1; kind: AttachmentKind } | null>(
    null,
  );
  const modalRef = useRef<HTMLDivElement | null>(null);
  const [gpFocusIdx, setGpFocusIdx] = useState(0);

  useEffect(() => {
    const syncFocusVisual = (nextIdx: number) => {
      const container = modalRef.current;
      if (!container) return;
      const items = Array.from(container.querySelectorAll<HTMLButtonElement>('button:not(:disabled)'));
      items.forEach((el, i) => {
        if (hud.gamepadConnected && i === nextIdx) {
          el.classList.add('ring-2', 'ring-amber-400');
          el.scrollIntoView({ block: 'nearest' });
        } else {
          el.classList.remove('ring-2', 'ring-amber-400');
        }
      });
    };
    syncFocusVisual(gpFocusIdx);
  }, [gpFocusIdx, hud.gamepadConnected, hud.weaponSlots, hud.activeSlot]);

  useEffect(() => {
    return subscribeGamepadNav((action) => {
      if (action === 'back' || action === 'menu') {
        onPlayMenuNavSound(false);
        onClose();
        return;
      }
      const container = modalRef.current;
      if (!container) return;
      const items = Array.from(container.querySelectorAll<HTMLButtonElement>('button:not(:disabled)'));
      if (items.length === 0) return;

      if (action === 'up' || action === 'left') {
        onPlayMenuNavSound(false);
        setGpFocusIdx((prev) => (prev - 1 + items.length) % items.length);
      } else if (action === 'down' || action === 'right') {
        onPlayMenuNavSound(false);
        setGpFocusIdx((prev) => (prev + 1) % items.length);
      } else if (action === 'confirm') {
        onPlayMenuNavSound(true);
        const btn = items[Math.min(gpFocusIdx, items.length - 1)];
        btn?.click();
      }
    });
  }, [subscribeGamepadNav, onPlayMenuNavSound, onClose, gpFocusIdx]);

  const hasBothWeapons = hud.weaponSlots[0] !== null && hud.weaponSlots[1] !== null;

  const handleDragStart = (
    e: React.DragEvent,
    fromSlot: 0 | 1,
    kind: AttachmentKind,
  ) => {
    const payload: DragPayload = { fromSlot, kind };
    setDragging(payload);
    e.dataTransfer.setData('application/json', JSON.stringify(payload));
    e.dataTransfer.effectAllowed = 'move';
  };

  const handleDragOver = (
    e: React.DragEvent,
    toSlot: 0 | 1,
    kind: AttachmentKind,
  ) => {
    if (!dragging || dragging.kind !== kind || dragging.fromSlot === toSlot) return;
    if (!hud.weaponSlots[toSlot]) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    setHoverTarget({ slot: toSlot, kind });
  };

  const handleDrop = (
    e: React.DragEvent,
    toSlot: 0 | 1,
    kind: AttachmentKind,
  ) => {
    e.preventDefault();
    let payload: DragPayload | null = dragging;
    if (!payload) {
      try {
        payload = JSON.parse(e.dataTransfer.getData('application/json')) as DragPayload;
      } catch {
        payload = null;
      }
    }
    setDragging(null);
    setHoverTarget(null);
    if (!payload || payload.kind !== kind || payload.fromSlot === toSlot) return;
    if (!hud.weaponSlots[toSlot]) return;
    onTransferAttachment(payload.fromSlot, toSlot, kind);
  };

  const renderWeaponCard = (slotIndex: 0 | 1, weapon: WeaponSlotItem | null) => {
    const otherSlot: 0 | 1 = slotIndex === 0 ? 1 : 0;
    const displaySlotNum = slotIndex === 0 ? 2 : 3;
    const isActive = hud.activeSlot === displaySlotNum;

    if (!weapon) {
      return (
        <div
          key={slotIndex}
          className="border border-dashed border-white/20 bg-[rgba(12,15,18,0.58)] p-5 flex flex-col items-center justify-center text-center min-h-[330px]"
        >
          <div className="font-mono-num text-xs text-white/40 mb-1">SLOT [{displaySlotNum}]</div>
          <div className="font-display text-lg font-bold tracking-wider text-white/55">
            SLOT VAZIO
          </div>
          <p className="mt-2 text-xs text-white/45 max-w-[230px] leading-relaxed">
            Encontre outra zarabatana no chão ou dentro de baús e pressione{' '}
            <strong className="text-white/75">E</strong> para carregar uma segunda arma.
          </p>
        </div>
      );
    }

    const spec = WEAPON_SPECS[weapon.level];
    const bocalSpec = MOUTHPIECE_SPECS[weapon.mouthpieceLevel];
    const holderSpec = AMMO_HOLDER_SPECS[weapon.ammoHolder];
    const effectiveReload = (spec.reloadTime * holderSpec.reloadTimeMult).toFixed(2);
    const isDropBocal =
      hoverTarget?.slot === slotIndex && hoverTarget.kind === 'mouthpiece';
    const isDropHolder =
      hoverTarget?.slot === slotIndex && hoverTarget.kind === 'ammoHolder';
    const canAcceptBocal =
      spec.supportsAttachments &&
      dragging !== null &&
      dragging.kind === 'mouthpiece' &&
      dragging.fromSlot !== slotIndex;
    const canAcceptHolder =
      spec.supportsAttachments &&
      dragging !== null &&
      dragging.kind === 'ammoHolder' &&
      dragging.fromSlot !== slotIndex;

    return (
      <div
        key={slotIndex}
        className={`relative border p-5 flex flex-col justify-between transition-colors ${
          isActive
            ? 'bg-[rgba(30,24,15,0.92)] border-amber-400/85'
            : 'bg-[rgba(16,19,23,0.9)] border-white/22'
        }`}
      >
        <TapeStrip
          className={
            slotIndex === 0
              ? '-top-1.5 -left-2 -rotate-[24deg]'
              : '-top-1.5 -right-2 rotate-[24deg]'
          }
        />

        {/* Header: Slot Number + Active Badge / Equip Button */}
        <div>
          <div className="flex items-center justify-between gap-2 mb-3">
            <div className="flex items-center gap-2">
              <span className="px-2 py-0.5 bg-white/10 border border-white/20 font-mono-num text-xs font-bold text-amber-300">
                [{displaySlotNum}]
              </span>
              <span className="font-display text-xs font-bold tracking-[0.14em] text-white/75">
                {slotIndex === 0 ? 'PRIMÁRIA' : 'SECUNDÁRIA'} · NV.{weapon.level}
              </span>
            </div>

            {isActive ? (
              <span className="px-2.5 py-0.5 bg-amber-400 text-[#12100c] font-display text-[10px] font-extrabold tracking-widest">
                NA MÃO
              </span>
            ) : (
              <button
                type="button"
                onClick={() => onSelectWeaponSlot(slotIndex)}
                className="px-2.5 py-0.5 bg-white/10 hover:bg-amber-400/25 border border-white/25 hover:border-amber-300 text-white/85 hover:text-amber-200 font-display text-[10px] font-bold tracking-widest cursor-pointer transition-colors"
              >
                EQUIPAR
              </button>
            )}
          </div>

          {/* Silhouette + Name + Independent Chamber Ammo */}
          <div className="p-3 bg-black/35 border border-white/10 flex items-center justify-between gap-3">
            <WeaponSilhouette
              level={weapon.level}
              ammoHolder={weapon.ammoHolder}
              className="w-40 h-11 text-white/90 shrink-0"
            />
            <div className="text-right">
              <div className="text-[9px] font-display tracking-[0.14em] text-white/50">
                MUNIÇÃO NO CANO
              </div>
              <div className="mt-0.5 flex items-center justify-end gap-1.5">
                <PaperDartIcon className="w-6 h-3 text-white" />
                <span className="font-mono-num text-lg font-bold">
                  <span className={weapon.loadedDarts === 0 ? 'text-red-400' : 'text-white'}>
                    {weapon.loadedDarts}
                  </span>
                  <span className="text-white/40 mx-0.5">/</span>
                  <span className="text-white/75">{spec.capacity}</span>
                </span>
              </div>
            </div>
          </div>

          <div className="mt-2.5 flex items-center justify-between gap-2">
            <div className="font-display text-sm font-bold tracking-wider text-white">
              {spec.name}
            </div>
            <div className="font-mono-num text-[10px] text-white/65 shrink-0">
              RECARGA <strong className="text-white/90">{effectiveReload}s</strong>
            </div>
          </div>
          <div className="mt-0.5 text-[11px] text-white/60 leading-snug">{spec.description}</div>
        </div>

        {/* ATTACHMENT SLOTS UNDERNEATH WEAPON (Drag & Drop between Weapon 1 and Weapon 2!) */}
        <div className="mt-4 pt-3.5 border-t border-white/15">
          <div className="flex items-center justify-between mb-2">
            <span className="font-display text-[10px] font-bold tracking-[0.15em] text-amber-300/90">
              SLOTS DE ACESSÓRIOS
            </span>
            {hasBothWeapons && (
              <span className="text-[10px] text-white/45">Arraste para a outra arma</span>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {!spec.supportsAttachments ? (
              <div className="sm:col-span-2 p-3 bg-black/35 border border-amber-400/25 text-center text-[11px] text-amber-200/80">
                <strong className="font-display tracking-wider">INCOMPATÍVEL COM ACESSÓRIOS</strong>
                <div className="text-[10px] text-white/55 mt-0.5">
                  A Cano Quíntuplo (5 Canos) não aceita bocais nem suportes de munição.
                </div>
              </div>
            ) : (
              <>
            {/* Slot A: BOCAL (Mouthpiece — colored by tier: Nv.1 Blue, Nv.2 Yellow, Nv.3 Lilac) */}
            {(() => {
              const bocalTier = weapon.mouthpieceLevel !== 0 ? TIER_AURA_SPECS[weapon.mouthpieceLevel] : null;
              return (
            <div
              draggable={weapon.mouthpieceLevel > 0 && hasBothWeapons}
              onDragStart={(e) => handleDragStart(e, slotIndex, 'mouthpiece')}
              onDragEnd={() => {
                setDragging(null);
                setHoverTarget(null);
              }}
              onDragOver={(e) => handleDragOver(e, slotIndex, 'mouthpiece')}
              onDragLeave={() => setHoverTarget(null)}
              onDrop={(e) => handleDrop(e, slotIndex, 'mouthpiece')}
              className={`p-2.5 border transition-all ${
                isDropBocal
                  ? 'bg-amber-400/25 border-amber-300 ring-2 ring-amber-300/50'
                  : canAcceptBocal
                    ? 'bg-amber-400/10 border-amber-400/60 border-dashed'
                    : bocalTier
                      ? `${bocalTier.bgClass} ${bocalTier.borderClass} cursor-grab active:cursor-grabbing`
                      : 'bg-black/30 border-white/15'
              }`}
            >
              <div className="flex items-center justify-between gap-1 text-[10px] font-display tracking-wider text-white/60">
                <span>BOCAL</span>
                <div className="flex items-center gap-1">
                  {bocalTier && (
                    <span className={`font-mono-num text-[9px] font-bold px-1 border ${bocalTier.borderClass} ${bocalTier.textClass}`}>
                      {bocalTier.badgeLabel}
                    </span>
                  )}
                  {weapon.mouthpieceLevel > 0 && hasBothWeapons && (
                    <GripVertical className={`w-3.5 h-3.5 ${bocalTier?.textClass ?? 'text-amber-300/80'}`} />
                  )}
                </div>
              </div>
              <div
                className={`mt-1 font-display text-xs font-bold tracking-wide ${
                  bocalTier ? bocalTier.textClass : 'text-white/40'
                }`}
              >
                {bocalSpec.shortName}
              </div>
              <div className="mt-0.5 text-[10px] text-white/55">
                {weapon.mouthpieceLevel > 0
                  ? `-${Math.round((1 - bocalSpec.gravityMult) * 100)}% queda`
                  : 'Slot vazio'}
              </div>

              {weapon.mouthpieceLevel > 0 && hasBothWeapons && (
                <button
                  type="button"
                  onClick={() => onTransferAttachment(slotIndex, otherSlot, 'mouthpiece')}
                  className="mt-2 w-full py-1 px-2 bg-white/10 hover:bg-amber-400/25 border border-white/15 text-[10px] font-display font-bold tracking-wider text-white/85 flex items-center justify-center gap-1 cursor-pointer transition-colors"
                >
                  <ArrowLeftRight className="w-3 h-3" />
                  <span>MOVER P/ ARMA {otherSlot + 1}</span>
                </button>
              )}
            </div>
              );
            })()}

            {/* Slot B: MUNIÇÃO EXTRA (Porta-Dardos +3 ou Tambor Improvisado +6) */}
            <div
              draggable={weapon.ammoHolder !== 'none' && hasBothWeapons}
              onDragStart={(e) => handleDragStart(e, slotIndex, 'ammoHolder')}
              onDragEnd={() => {
                setDragging(null);
                setHoverTarget(null);
              }}
              onDragOver={(e) => handleDragOver(e, slotIndex, 'ammoHolder')}
              onDragLeave={() => setHoverTarget(null)}
              onDrop={(e) => handleDrop(e, slotIndex, 'ammoHolder')}
              className={`p-2.5 border transition-all ${
                isDropHolder
                  ? 'bg-emerald-400/25 border-emerald-300 ring-2 ring-emerald-300/50'
                  : canAcceptHolder
                    ? 'bg-emerald-400/10 border-emerald-400/60 border-dashed'
                    : weapon.ammoHolder === 'drum'
                      ? 'bg-[rgba(245,158,11,0.14)] border-amber-400/60 cursor-grab active:cursor-grabbing'
                      : weapon.ammoHolder === 'quiver'
                        ? 'bg-[rgba(16,185,129,0.14)] border-emerald-400/55 cursor-grab active:cursor-grabbing'
                        : 'bg-black/30 border-white/15'
              }`}
            >
              <div className="flex items-center justify-between gap-1 text-[10px] font-display tracking-wider text-white/60">
                <span>MUNIÇÃO EXTRA</span>
                {weapon.ammoHolder !== 'none' && hasBothWeapons && (
                  <GripVertical
                    className={`w-3.5 h-3.5 ${
                      weapon.ammoHolder === 'drum' ? 'text-amber-300/80' : 'text-emerald-300/80'
                    }`}
                  />
                )}
              </div>
              <div
                className={`mt-1 font-display text-xs font-bold tracking-wide flex items-center justify-between gap-1 ${
                  weapon.ammoHolder === 'drum'
                    ? 'text-amber-300'
                    : weapon.ammoHolder === 'quiver'
                      ? 'text-emerald-300'
                      : 'text-white/40'
                }`}
              >
                <span>{weapon.ammoHolder !== 'none' ? holderSpec.shortName : 'VAZIO'}</span>
                {weapon.ammoHolder !== 'none' && (
                  <span className="font-mono-num text-[11px] text-white/90">
                    {weapon.holderDarts}/{holderSpec.capacity}
                  </span>
                )}
              </div>
              <div className="mt-0.5 text-[10px] text-white/60">
                {weapon.ammoHolder === 'quiver'
                  ? '+20% vel. recarga'
                  : weapon.ammoHolder === 'drum'
                    ? '+6 dardos · -25% vel. mira'
                    : 'Slot vazio'}
              </div>

              {weapon.ammoHolder !== 'none' && hasBothWeapons && (
                <button
                  type="button"
                  onClick={() => onTransferAttachment(slotIndex, otherSlot, 'ammoHolder')}
                  className="mt-2 w-full py-1 px-2 bg-white/10 hover:bg-emerald-400/25 border border-white/15 text-[10px] font-display font-bold tracking-wider text-white/85 flex items-center justify-center gap-1 cursor-pointer transition-colors"
                >
                  <ArrowLeftRight className="w-3 h-3" />
                  <span>MOVER P/ ARMA {otherSlot + 1}</span>
                </button>
              )}
            </div>
              </>
            )}
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-[rgba(6,8,10,0.82)] p-4 md:p-6 select-none">
      <div
        ref={modalRef}
        className="relative w-full max-w-4xl bg-[rgba(12,15,18,0.97)] border border-white/25 p-5 md:p-7 text-white shadow-2xl max-h-[92vh] overflow-y-auto"
      >
        <TapeStrip className="-top-1.5 left-8 -rotate-[20deg]" />
        <TapeStrip className="-bottom-1.5 right-8 rotate-[20deg]" />

        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-white/15">
          <div>
            <div className="font-display text-[11px] font-bold tracking-[0.18em] text-amber-300">
              INVENTÁRIO &amp; ACESSÓRIOS
            </div>
            <h2 className="font-display text-2xl md:text-3xl font-extrabold tracking-wider text-white">
              SUAS ZARABATANAS
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 bg-[rgba(48,36,18,0.88)] hover:bg-[rgba(68,49,22,0.96)] border border-amber-400 text-amber-300 font-display text-xs font-extrabold tracking-[0.12em] flex items-center gap-2 cursor-pointer transition-colors"
          >
            <span>
              [ VOLTAR AO JOGO · {formatKeyCodeLabel(hud.settings.inventoryKey)} / ESC ]
            </span>
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Personal Bag, Scissors & Supplies Summary Strip (Always visible with tier colors!) */}
        {(() => {
          const bagTier = hud.bagLevel !== 0 ? TIER_AURA_SPECS[hud.bagLevel] : null;
          const scisTier = hud.scissorsLevel !== 0 ? TIER_AURA_SPECS[hud.scissorsLevel] : null;
          return (
        <div className="my-4 p-4 bg-white/5 border border-white/12 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <Backpack
                className={`w-5 h-5 shrink-0 ${
                  bagTier ? bagTier.textClass : 'text-white/45'
                }`}
              />
              <div>
                <div className="font-display text-[10px] font-bold tracking-[0.14em] text-white/55">
                  CAPACIDADE DE CARGA
                </div>
                <div
                  className={`font-display text-sm font-extrabold tracking-wider flex items-center gap-2 ${
                    bagTier ? bagTier.textClass : 'text-white/85'
                  }`}
                >
                  <span>{BAG_SPECS[hud.bagLevel].name}</span>
                  {bagTier && (
                    <span className={`font-mono-num text-[10px] px-1.5 py-0.5 border ${bagTier.borderClass} ${bagTier.bgClass}`}>
                      {bagTier.badgeLabel}
                    </span>
                  )}
                </div>
              </div>
            </div>

            <div className="text-[11px] text-white/55">
              {hud.bagLevel < 3
                ? 'Encontre Bolsas no mapa ou em baús para evoluir os limites.'
                : 'Bolsa no nível máximo (Nv.3)!'}
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            {/* Personal Bag Darts */}
            <div className="px-3 py-2 bg-black/35 border border-white/10 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <PaperDartDiagonalIcon className="w-4 h-4 text-cyan-300 shrink-0" />
                <span className="font-display text-[11px] font-bold tracking-wider text-cyan-200/85">
                  DARDOS
                </span>
              </div>
              <span className="font-mono-num text-sm font-bold text-white">
                {hud.reserveDarts}
                <span className="text-white/45">/{hud.reserveMax}</span>
              </span>
            </div>

            {/* Whole Paper Sheets */}
            <div className="px-3 py-2 bg-black/35 border border-white/10 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <PaperSheetIcon className="w-4 h-4 text-white shrink-0" />
                <span className="font-display text-[11px] font-bold tracking-wider text-white/80">
                  FOLHAS
                </span>
              </div>
              <span className="font-mono-num text-sm font-bold text-white">
                {hud.paperSheets}
                <span className="text-white/45">/{hud.paperSheetsMax}</span>
              </span>
            </div>

            {/* Cut Paper Strips */}
            <div className="px-3 py-2 bg-black/35 border border-white/10 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <PaperStripIcon className="w-4 h-4 text-amber-200 shrink-0" />
                <span className="font-display text-[11px] font-bold tracking-wider text-amber-200/90">
                  TIRAS
                </span>
              </div>
              <span className="font-mono-num text-sm font-bold text-amber-200">
                {hud.paperStrips}
                <span className="text-white/45">/{hud.paperStripsMax}</span>
              </span>
            </div>

            {/* Scissors Tier Card */}
            <div
              className={`px-3 py-2 border flex items-center justify-between gap-2 ${
                scisTier ? `${scisTier.bgClass} ${scisTier.borderClass}` : 'bg-black/35 border-white/10'
              }`}
            >
              <div className="flex items-center gap-2 min-w-0">
                <Scissors
                  className={`w-4 h-4 shrink-0 ${scisTier ? scisTier.textClass : 'text-white/35'}`}
                />
                <span
                  className={`font-display text-[11px] font-bold tracking-wider truncate ${
                    scisTier ? scisTier.textClass : 'text-white/45'
                  }`}
                >
                  {hud.scissorsLevel > 0 ? `TESOURA ${scisTier?.badgeLabel}` : 'SEM TESOURA'}
                </span>
              </div>
            </div>
          </div>
        </div>
          );
        })()}

        {/* Two-Weapon Loadout Cards Side by Side */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {renderWeaponCard(0, hud.weaponSlots[0])}
          {renderWeaponCard(1, hud.weaponSlots[1])}
        </div>

        <div className="mt-4 text-center text-[11px] text-white/55">
          Arraste o <strong className="text-amber-300">Bocal</strong>, o{' '}
          <strong className="text-emerald-300">Porta-Dardos (+3)</strong> ou o{' '}
          <strong className="text-amber-300">Tambor (+6)</strong> entre suas duas armas (cada arma
          mantém seus próprios acessórios e dardos).
        </div>
      </div>
    </div>
  );
};

export const GameOverlays: React.FC<GameOverlaysProps> = ({
  hud,
  mpSnapshot,
  onCreateMpRoom,
  onJoinMpRoom,
  onLeaveMpRoom,
  onStartMpMatch,
  onStart,
  onResume,
  onRestart,
  onReturnToMenu,
  onToggleMute,
  onSelectMenuWeapon,
  onChangeSensitivity,
  onUpdateSettings,
  onCloseInventory,
  onSelectWeaponSlot,
  onTransferAttachment,
  subscribeGamepadNav,
  onSuspendGamepadNav,
  onPlayMenuNavSound,
  onArsenalOpenChange,
}) => {
  const [modeSelectOpen, setModeSelectOpen] = useState(false);
  const [arsenalOpen, setArsenalOpen] = useState(false);
  const [multiplayerOpen, setMultiplayerOpen] = useState(false);
  const [mpSelectedMode, setMpSelectedMode] = useState<MultiplayerMode>('coop');
  const [mpNickname, setMpNickname] = useState<string>(() => {
    try {
      return localStorage.getItem('zarabatanaz_nickname') || 'Jogador';
    } catch {
      return 'Jogador';
    }
  });
  const [mpJoinCode, setMpJoinCode] = useState('');
  const [mpServerUrl, setMpServerUrl] = useState(mpSnapshot.serverUrl);
  const [mpShowServerField, setMpShowServerField] = useState(false);
  const [mpCopied, setMpCopied] = useState(false);
  const [howToPlayOpen, setHowToPlayOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [capturingBind, setCapturingBind] = useState<
    'interactKey' | 'inventoryKey' | 'inspectKey' | 'nextWeaponBind' | 'prevWeaponBind' | null
  >(null);
  const [capturingGamepadBind, setCapturingGamepadBind] = useState<GamepadAction | null>(null);

  const [mainFocusIdx, setMainFocusIdx] = useState(0); // 0: Jogar, 1: Multiplayer, 2: Arsenal, 3: Configurações, 4: Como Jogar
  const [modeFocusIdx, setModeFocusIdx] = useState(0); // 0: Tempo, 1: Livre, 2: Voltar
  const [pauseFocusIdx, setPauseFocusIdx] = useState(0); // 0: Continuar, 1: Reiniciar, 2: Config, 3: Manual, 4: Menu
  const [endFocusIdx, setEndFocusIdx] = useState(0); // 0: Jogar Novamente, 1: Menu Principal
  const [settingsFocusIdx, setSettingsFocusIdx] = useState(0);
  const settingsModalRef = useRef<HTMLDivElement | null>(null);

  // Suspend menu gamepad nav while capturing a controller button remap
  useEffect(() => {
    onSuspendGamepadNav(capturingGamepadBind !== null);
    return () => onSuspendGamepadNav(false);
  }, [capturingGamepadBind, onSuspendGamepadNav]);

  // Pause heavy background 3D scene while Arsenal 3D Carousel is open so the GPU stays 60 FPS
  useEffect(() => {
    onArsenalOpenChange(arsenalOpen && hud.phase === 'menu');
    return () => onArsenalOpenChange(false);
  }, [arsenalOpen, hud.phase, onArsenalOpenChange]);

  // Reset modal focus & close submenus cleanly when phase transitions
  useEffect(() => {
    if (hud.phase === 'paused') {
      setPauseFocusIdx(0);
      setSettingsOpen(false);
      setHowToPlayOpen(false);
    } else if (hud.phase === 'menu') {
      setMainFocusIdx(0);
      setModeFocusIdx(0);
    } else if (hud.phase === 'victory' || hud.phase === 'out_of_ammo') {
      setEndFocusIdx(0);
    }
  }, [hud.phase]);

  // Visual ring highlight & auto-scroll inside centered Settings Modal when navigating with Gamepad
  useEffect(() => {
    if (!settingsOpen) return;
    const container = settingsModalRef.current;
    if (!container) return;
    const items = Array.from(container.querySelectorAll<HTMLElement>('[data-gp-item]'));
    const clamped = Math.max(0, Math.min(settingsFocusIdx, Math.max(0, items.length - 1)));
    items.forEach((el, i) => {
      if (hud.gamepadConnected && i === clamped) {
        el.classList.add('ring-2', 'ring-amber-400', 'bg-amber-400/12');
        el.scrollIntoView({ block: 'nearest' });
      } else {
        el.classList.remove('ring-2', 'ring-amber-400', 'bg-amber-400/12');
      }
    });
  }, [settingsOpen, settingsFocusIdx, hud.gamepadConnected, hud.settings.gamepadEnabled]);

  // Unified Gamepad UI Navigation across Main Menu, Mode Select, Pause, Settings, How To Play, and End Screens
  useEffect(() => {
    if (
      hud.phase === 'playing' ||
      hud.phase === 'crafting' ||
      hud.phase === 'countdown' ||
      hud.phase === 'inventory'
    ) {
      return;
    }

    return subscribeGamepadNav((action) => {
      if (capturingGamepadBind) return;

      // 1. Settings Modal active
      if (settingsOpen) {
        if (action === 'back' || action === 'menu') {
          onPlayMenuNavSound(false);
          setCapturingBind(null);
          setCapturingGamepadBind(null);
          setSettingsOpen(false);
          return;
        }
        const container = settingsModalRef.current;
        if (!container) return;
        const items = Array.from(container.querySelectorAll<HTMLElement>('[data-gp-item]'));
        if (items.length === 0) return;

        if (action === 'up') {
          onPlayMenuNavSound(false);
          setSettingsFocusIdx((prev) => (prev - 1 + items.length) % items.length);
          return;
        }
        if (action === 'down') {
          onPlayMenuNavSound(false);
          setSettingsFocusIdx((prev) => (prev + 1) % items.length);
          return;
        }

        const idx = Math.max(0, Math.min(settingsFocusIdx, items.length - 1));
        const activeEl = items[idx];
        const kind = activeEl?.dataset.gpItem ?? '';

        if (action === 'left' || action === 'right') {
          const delta = action === 'right' ? 1 : -1;
          if (kind === 'mouse-sens') {
            onPlayMenuNavSound(false);
            const next = Math.round(Math.max(0.4, Math.min(2.5, hud.mouseSensitivity + delta * 0.1)) * 10) / 10;
            onChangeSensitivity(next);
          } else if (kind === 'gp-sens') {
            onPlayMenuNavSound(false);
            const next =
              Math.round(
                Math.max(0.4, Math.min(2.5, hud.settings.gamepadSensitivity + delta * 0.1)) * 10,
              ) / 10;
            onUpdateSettings({ gamepadSensitivity: next });
          } else if (kind === 'gp-deadzone') {
            onPlayMenuNavSound(false);
            const next =
              Math.round(
                Math.max(0.05, Math.min(0.35, hud.settings.gamepadDeadzone + delta * 0.02)) * 100,
              ) / 100;
            onUpdateSettings({ gamepadDeadzone: next });
          } else if (kind === 'sprint-mode') {
            onPlayMenuNavSound(true);
            onUpdateSettings({
              sprintMode: hud.settings.sprintMode === 'hold' ? 'toggle' : 'hold',
            });
          } else if (kind === 'aim-style') {
            onPlayMenuNavSound(true);
            onUpdateSettings({
              aimStyle: hud.settings.aimStyle === 'crosshair' ? 'weapon_sight' : 'crosshair',
            });
          } else if (activeEl instanceof HTMLButtonElement) {
            onPlayMenuNavSound(true);
            activeEl.click();
          }
          return;
        }

        if (action === 'confirm') {
          onPlayMenuNavSound(true);
          if (kind === 'sprint-mode') {
            onUpdateSettings({
              sprintMode: hud.settings.sprintMode === 'hold' ? 'toggle' : 'hold',
            });
          } else if (kind === 'aim-style') {
            onUpdateSettings({
              aimStyle: hud.settings.aimStyle === 'crosshair' ? 'weapon_sight' : 'crosshair',
            });
          } else if (activeEl instanceof HTMLButtonElement) {
            activeEl.click();
          }
        }
        return;
      }

      // 2. How To Play Modal active
      if (howToPlayOpen) {
        if (action === 'confirm' || action === 'back' || action === 'menu') {
          onPlayMenuNavSound(false);
          setHowToPlayOpen(false);
        }
        return;
      }

      // 3. Main Menu or Mode Select
      if (hud.phase === 'menu') {
        if (arsenalOpen) return;
        if (multiplayerOpen) {
          if (action === 'back' || action === 'menu') {
            onPlayMenuNavSound(false);
            setMultiplayerOpen(false);
          }
          return;
        }
        if (modeSelectOpen) {
          if (action === 'up' || action === 'left') {
            onPlayMenuNavSound(false);
            setModeFocusIdx((prev) => (prev + 2) % 3);
          } else if (action === 'down' || action === 'right') {
            onPlayMenuNavSound(false);
            setModeFocusIdx((prev) => (prev + 1) % 3);
          } else if (action === 'back') {
            onPlayMenuNavSound(false);
            setModeSelectOpen(false);
          } else if (action === 'confirm' || action === 'menu') {
            onPlayMenuNavSound(true);
            if (modeFocusIdx === 0) {
              setModeSelectOpen(false);
              onStart('time_attack');
            } else if (modeFocusIdx === 1) {
              setModeSelectOpen(false);
              onStart('free_play');
            } else {
              setModeSelectOpen(false);
            }
          }
        } else {
          const stepMainFocus = (dir: -1 | 1) => {
            setMainFocusIdx((prev) => {
              let next = (prev + dir + 5) % 5;
              if (!MULTIPLAYER_ENABLED && next === 1) {
                next = (next + dir + 5) % 5;
              }
              return next;
            });
          };
          if (action === 'up' || action === 'left') {
            onPlayMenuNavSound(false);
            stepMainFocus(-1);
          } else if (action === 'down' || action === 'right') {
            onPlayMenuNavSound(false);
            stepMainFocus(1);
          } else if (action === 'confirm' || action === 'menu') {
            onPlayMenuNavSound(true);
            if (mainFocusIdx === 0) {
              setModeFocusIdx(0);
              setModeSelectOpen(true);
            } else if (mainFocusIdx === 1 && MULTIPLAYER_ENABLED) {
              setHowToPlayOpen(false);
              setSettingsOpen(false);
              setMultiplayerOpen(true);
            } else if (mainFocusIdx === 2) {
              setHowToPlayOpen(false);
              setSettingsOpen(false);
              setArsenalOpen(true);
            } else if (mainFocusIdx === 3) {
              setSettingsFocusIdx(0);
              setSettingsOpen(true);
            } else {
              setHowToPlayOpen(true);
            }
          }
        }
        return;
      }

      // 4. Pause Menu
      if (hud.phase === 'paused') {
        if (action === 'menu' || action === 'back') {
          onPlayMenuNavSound(false);
          onResume();
        } else if (action === 'up' || action === 'left') {
          onPlayMenuNavSound(false);
          setPauseFocusIdx((prev) => (prev + 4) % 5);
        } else if (action === 'down' || action === 'right') {
          onPlayMenuNavSound(false);
          setPauseFocusIdx((prev) => (prev + 1) % 5);
        } else if (action === 'confirm') {
          onPlayMenuNavSound(true);
          if (pauseFocusIdx === 0) onResume();
          else if (pauseFocusIdx === 1) onRestart();
          else if (pauseFocusIdx === 2) {
            setSettingsFocusIdx(0);
            setSettingsOpen(true);
          } else if (pauseFocusIdx === 3) {
            setHowToPlayOpen(true);
          } else {
            setModeSelectOpen(false);
            onReturnToMenu();
          }
        }
        return;
      }

      // 5. Victory / Out-of-Ammo End Screen
      if (hud.phase === 'victory' || hud.phase === 'out_of_ammo') {
        if (action === 'up' || action === 'down' || action === 'left' || action === 'right') {
          onPlayMenuNavSound(false);
          setEndFocusIdx((prev) => (prev === 0 ? 1 : 0));
        } else if (action === 'menu') {
          onPlayMenuNavSound(true);
          onRestart();
        } else if (action === 'back') {
          onPlayMenuNavSound(false);
          setModeSelectOpen(false);
          onReturnToMenu();
        } else if (action === 'confirm') {
          onPlayMenuNavSound(true);
          if (endFocusIdx === 0) onRestart();
          else {
            setModeSelectOpen(false);
            onReturnToMenu();
          }
        }
      }
    });
  }, [
    hud.phase,
    hud.mouseSensitivity,
    hud.settings,
    settingsOpen,
    howToPlayOpen,
    modeSelectOpen,
    capturingGamepadBind,
    mainFocusIdx,
    modeFocusIdx,
    pauseFocusIdx,
    endFocusIdx,
    settingsFocusIdx,
    subscribeGamepadNav,
    onPlayMenuNavSound,
    onStart,
    onResume,
    onRestart,
    onReturnToMenu,
    onChangeSensitivity,
    onUpdateSettings,
  ]);

  useEffect(() => {
    if (!capturingBind) return;
    const reserved = new Set([
      'Escape',
      'KeyW',
      'KeyA',
      'KeyS',
      'KeyD',
      'ArrowUp',
      'ArrowDown',
      'ArrowLeft',
      'ArrowRight',
      'Space',
      'ShiftLeft',
      'ShiftRight',
      'KeyR',
      'KeyC',
      'Digit1',
      'Digit2',
      'Digit3',
    ]);
    const isMouseCapable = capturingBind === 'nextWeaponBind' || capturingBind === 'prevWeaponBind';
    const handleCapture = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopPropagation();
      if (e.code === 'Escape') {
        setCapturingBind(null);
        return;
      }
      if (reserved.has(e.code)) return;
      onUpdateSettings({ [capturingBind]: e.code });
      setCapturingBind(null);
    };
    const handleWheelCapture = (e: WheelEvent) => {
      if (!isMouseCapable) return;
      e.preventDefault();
      e.stopPropagation();
      const code = e.deltaY < 0 ? 'WheelUp' : 'WheelDown';
      onUpdateSettings({ [capturingBind]: code });
      setCapturingBind(null);
    };
    const handleMouseCapture = (e: MouseEvent) => {
      if (!isMouseCapable) return;
      // Ignore standard left/right click so user can still click Cancel or another button; capture middle/side mouse buttons!
      if (e.button === 0 || e.button === 2) return;
      e.preventDefault();
      e.stopPropagation();
      onUpdateSettings({ [capturingBind]: `Mouse${e.button}` });
      setCapturingBind(null);
    };
    window.addEventListener('keydown', handleCapture, true);
    if (isMouseCapable) {
      window.addEventListener('wheel', handleWheelCapture, { capture: true, passive: false });
      window.addEventListener('mousedown', handleMouseCapture, true);
    }
    return () => {
      window.removeEventListener('keydown', handleCapture, true);
      if (isMouseCapable) {
        window.removeEventListener('wheel', handleWheelCapture, true);
        window.removeEventListener('mousedown', handleMouseCapture, true);
      }
    };
  }, [capturingBind, onUpdateSettings]);

  // Live Gamepad button capture when user clicks to remap a controller action
  useEffect(() => {
    if (!capturingGamepadBind) return;
    let rafId = 0;
    let armed = false;

    const handleEsc = (e: KeyboardEvent) => {
      if (e.code === 'Escape') {
        e.preventDefault();
        setCapturingGamepadBind(null);
      }
    };
    window.addEventListener('keydown', handleEsc, true);

    const pollCapture = () => {
      const pads = navigator.getGamepads ? navigator.getGamepads() : [];
      let pad: Gamepad | null = null;
      for (const p of pads) {
        if (p && p.connected) {
          pad = p;
          break;
        }
      }
      if (pad) {
        const anyDown = pad.buttons.some((b) => b.pressed || b.value > 0.5);
        if (!armed) {
          if (!anyDown) armed = true;
        } else {
          for (let idx = 0; idx < pad.buttons.length; idx++) {
            const b = pad.buttons[idx];
            if (b && (b.pressed || b.value > 0.5)) {
              onUpdateSettings({
                gamepadBindings: {
                  ...hud.settings.gamepadBindings,
                  [capturingGamepadBind]: idx,
                },
              });
              setCapturingGamepadBind(null);
              return;
            }
          }
        }
      }
      rafId = requestAnimationFrame(pollCapture);
    };

    rafId = requestAnimationFrame(pollCapture);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('keydown', handleEsc, true);
    };
  }, [capturingGamepadBind, hud.settings.gamepadBindings, onUpdateSettings]);

  if (hud.phase === 'playing' || hud.phase === 'crafting' || hud.phase === 'countdown') return null;

  if (hud.phase === 'inventory') {
    return (
      <InventoryModal
        hud={hud}
        onClose={onCloseInventory}
        onSelectWeaponSlot={onSelectWeaponSlot}
        onTransferAttachment={onTransferAttachment}
        subscribeGamepadNav={subscribeGamepadNav}
        onPlayMenuNavSound={onPlayMenuNavSound}
      />
    );
  }

  const accuracy =
    hud.shotsFired > 0 ? Math.round((hud.shotsHit / hud.shotsFired) * 100) : 0;

  const isMenu = hud.phase === 'menu';
  const isPaused = hud.phase === 'paused';

  if (isMenu || isPaused) {
    const pausedRibbon =
      hud.gameMode === 'free_play'
        ? `MODO LIVRE • ACERTOS ${hud.targetsDestroyedCount} • PONTOS ${hud.score}`
        : `MODO TEMPO • ALVOS ${hud.targetsTotal - hud.targetsRemaining}/${hud.targetsTotal} • ${formatTime(hud.elapsedSeconds)}`;

    return (
      <div className="fixed inset-0 z-20 pointer-events-none flex flex-col justify-between select-none">
        {/* Left-side dark gradient scrim keeping the live 3D labyrinth visible on the right */}
        <div
          className="absolute inset-0 -z-10"
          style={{
            background: isPaused
              ? 'linear-gradient(96deg, rgba(10,12,14,0.9) 0%, rgba(10,12,14,0.68) 42%, rgba(10,12,14,0.34) 76%, rgba(10,12,14,0.44) 100%)'
              : 'linear-gradient(96deg, rgba(10,12,14,0.84) 0%, rgba(10,12,14,0.52) 42%, rgba(10,12,14,0.10) 72%, rgba(10,12,14,0.28) 100%)',
          }}
        />

        {/* TOP-RIGHT ICON BUTTON: Audio Toggle ONLY (Settings moved into Menu!) */}
        <div className="absolute top-5 right-6 z-30 pointer-events-auto flex items-center gap-2.5">
          <button
            type="button"
            onClick={onToggleMute}
            aria-label={hud.muted ? 'Ativar áudio' : 'Silenciar áudio'}
            title={hud.muted ? 'Ativar áudio' : 'Silenciar áudio'}
            className="w-11 h-11 bg-[rgba(18,20,22,0.84)] hover:bg-[rgba(32,36,40,0.94)] border border-white/25 text-white/90 hover:text-white flex items-center justify-center rounded-sm transition-colors cursor-pointer"
          >
            {hud.muted ? <VolumeX className="w-5 h-5" /> : <Volume2 className="w-5 h-5" />}
          </button>
        </div>

        {/* CENTERED SETTINGS MODAL (Opened from Main Menu or Pause Menu; 100% Gamepad & Mouse navigable!) */}
        {settingsOpen && (
          <div className="fixed inset-0 z-40 pointer-events-auto flex items-center justify-center bg-[rgba(6,8,10,0.8)] p-4 md:p-6">
            <div
              ref={settingsModalRef}
              className="relative w-full max-w-[460px] max-h-[86vh] overflow-y-auto bg-[rgba(14,17,20,0.98)] border border-white/25 p-5 md:p-6 text-white shadow-2xl"
            >
              <TapeStrip className="-top-1.5 right-6 rotate-[24deg]" />
              <div className="flex items-center justify-between mb-4 pb-3 border-b border-white/15">
                <div>
                  <div className="font-display text-sm font-extrabold tracking-[0.16em] text-amber-300">
                    CONFIGURAÇÕES
                  </div>
                  {hud.gamepadConnected && (
                    <div className="text-[10px] text-white/55 mt-0.5">
                      ↕ Mover · ↔ Ajustar barras · A Confirmar · B Voltar
                    </div>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setCapturingBind(null);
                    setCapturingGamepadBind(null);
                    setSettingsOpen(false);
                  }}
                  className="p-1.5 text-white/65 hover:text-white hover:bg-white/10 cursor-pointer"
                  aria-label="Fechar configurações"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="space-y-4">
                {/* Aim Sensitivity */}
                <div data-gp-item="mouse-sens" className="p-2 -mx-2 rounded-sm transition-all">
                  <div className="flex items-center justify-between text-xs mb-1.5">
                    <span className="text-white/80">Sensibilidade da mira (Mouse)</span>
                    <span className="font-mono-num text-amber-300 font-semibold">
                      {hud.mouseSensitivity.toFixed(1)}x
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0.4}
                    max={2.5}
                    step={0.1}
                    value={hud.mouseSensitivity}
                    onChange={(e) => onChangeSensitivity(parseFloat(e.target.value))}
                    className="w-full accent-amber-400 cursor-pointer"
                  />
                </div>

                {/* Sprint Mode (Hold vs Toggle) */}
                <div className="pt-3 border-t border-white/12">
                  <div data-gp-item="sprint-mode" className="p-2 -mx-2 rounded-sm transition-all">
                    <div className="text-xs text-white/80 mb-2">Modo de corrida ([SHIFT])</div>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => onUpdateSettings({ sprintMode: 'hold' })}
                        className={`py-1.5 px-2 text-xs font-display font-bold tracking-wider border transition-colors cursor-pointer ${
                          hud.settings.sprintMode === 'hold'
                            ? 'bg-amber-400/20 border-amber-400 text-amber-300'
                            : 'bg-white/5 border-white/15 text-white/65 hover:text-white'
                        }`}
                      >
                        SEGURAR
                      </button>
                      <button
                        type="button"
                        onClick={() => onUpdateSettings({ sprintMode: 'toggle' })}
                        className={`py-1.5 px-2 text-xs font-display font-bold tracking-wider border transition-colors cursor-pointer ${
                          hud.settings.sprintMode === 'toggle'
                            ? 'bg-amber-400/20 border-amber-400 text-amber-300'
                            : 'bg-white/5 border-white/15 text-white/65 hover:text-white'
                        }`}
                      >
                        APERTAR (TOGGLE)
                      </button>
                    </div>
                    <div className="mt-1 text-[10px] text-white/45 leading-snug">
                      {hud.settings.sprintMode === 'toggle'
                        ? 'Aperte Shift para correr até acabar estamina, parar ou bater na parede.'
                        : 'Segure Shift enquanto anda para correr.'}
                    </div>
                  </div>

                  {/* Keep sprint after sliding */}
                  <button
                    type="button"
                    data-gp-item="keep-sprint"
                    onClick={() =>
                      onUpdateSettings({ keepSprintAfterSlide: !hud.settings.keepSprintAfterSlide })
                    }
                    className="mt-2 w-full py-1.5 px-2.5 bg-white/5 hover:bg-white/10 border border-white/12 flex items-center justify-between gap-2 text-xs cursor-pointer transition-colors"
                  >
                    <span className="text-white/80 text-left">Manter corrida após deslizar</span>
                    <span
                      className={`px-2 py-0.5 font-display text-[10px] font-bold tracking-wider shrink-0 ${
                        hud.settings.keepSprintAfterSlide
                          ? 'bg-emerald-500/25 border border-emerald-400/60 text-emerald-300'
                          : 'bg-white/10 border border-white/20 text-white/50'
                      }`}
                    >
                      {hud.settings.keepSprintAfterSlide ? 'ON' : 'OFF'}
                    </span>
                  </button>
                </div>

                {/* Aim Style (Standard Crosshair vs Weapon Iron Sights) */}
                <div className="pt-3 border-t border-white/12">
                  <div data-gp-item="aim-style" className="p-2 -mx-2 rounded-sm transition-all">
                    <div className="text-xs text-white/80 mb-2">Estilo de mira</div>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => onUpdateSettings({ aimStyle: 'crosshair' })}
                        className={`py-1.5 px-2 text-xs font-display font-bold tracking-wider border transition-colors cursor-pointer ${
                          hud.settings.aimStyle === 'crosshair'
                            ? 'bg-amber-400/20 border-amber-400 text-amber-300'
                            : 'bg-white/5 border-white/15 text-white/65 hover:text-white'
                        }`}
                      >
                        MIRA PADRÃO
                      </button>
                      <button
                        type="button"
                        onClick={() => onUpdateSettings({ aimStyle: 'weapon_sight' })}
                        className={`py-1.5 px-2 text-xs font-display font-bold tracking-wider border transition-colors cursor-pointer ${
                          hud.settings.aimStyle === 'weapon_sight'
                            ? 'bg-amber-400/20 border-amber-400 text-amber-300'
                            : 'bg-white/5 border-white/15 text-white/65 hover:text-white'
                        }`}
                      >
                        MIRA DA ARMA
                      </button>
                    </div>
                    <div className="mt-1 text-[10px] text-white/45 leading-snug">
                      {hud.settings.aimStyle === 'weapon_sight'
                        ? 'Remove o retículo branco da tela e alinha o cano / alça de mira da própria arma.'
                        : 'Exibe o retículo branco padrão no centro da tela ao mirar.'}
                    </div>
                  </div>
                </div>

                {/* Telemetry Toggle (Off by default) */}
                <div className="pt-3 border-t border-white/12">
                  <button
                    type="button"
                    data-gp-item="telemetry"
                    onClick={() =>
                      onUpdateSettings({ showTelemetry: !hud.settings.showTelemetry })
                    }
                    className="w-full py-1.5 px-2.5 bg-white/5 hover:bg-white/10 border border-white/12 flex items-center justify-between gap-2 text-xs cursor-pointer transition-colors"
                  >
                    <span className="text-white/80 text-left">Telemetria (FPS e Status)</span>
                    <span
                      className={`px-2 py-0.5 font-display text-[10px] font-bold tracking-wider shrink-0 ${
                        hud.settings.showTelemetry
                          ? 'bg-cyan-500/25 border border-cyan-400/60 text-cyan-300'
                          : 'bg-white/10 border border-white/20 text-white/50'
                      }`}
                    >
                      {hud.settings.showTelemetry ? 'ON' : 'OFF'}
                    </span>
                  </button>
                  <div className="mt-1 text-[10px] text-white/45 leading-snug">
                    Exibe FPS, tempo de quadro, velocidade e posição no topo central.
                  </div>
                </div>

                {/* Auto-Loot Options */}
                <div className="pt-3 border-t border-white/12 space-y-2">
                  <div className="text-xs font-display font-bold tracking-wider text-white/85">
                    LOOT AUTOMÁTICO (PASSAR POR CIMA)
                  </div>

                  {(
                    [
                      {
                        key: 'autoLootPaper' as const,
                        label: 'Papéis (Folhas e Tiras)',
                      },
                      {
                        key: 'autoLootAttachments' as const,
                        label: 'Acessórios (Bocais, Suportes e Bolsa)',
                      },
                      {
                        key: 'autoLootDarts' as const,
                        label: 'Dardos avulsos / recuperados',
                      },
                    ] as const
                  ).map((row) => {
                    const enabled = hud.settings[row.key];
                    return (
                      <button
                        key={row.key}
                        type="button"
                        data-gp-item={`loot-${row.key}`}
                        onClick={() => onUpdateSettings({ [row.key]: !enabled })}
                        className="w-full py-1.5 px-2.5 bg-white/5 hover:bg-white/10 border border-white/12 flex items-center justify-between gap-2 text-xs cursor-pointer transition-colors"
                      >
                        <span className="text-white/80 text-left">{row.label}</span>
                        <span
                          className={`px-2 py-0.5 font-display text-[10px] font-bold tracking-wider shrink-0 ${
                            enabled
                              ? 'bg-emerald-500/25 border border-emerald-400/60 text-emerald-300'
                              : 'bg-white/10 border border-white/20 text-white/50'
                          }`}
                        >
                          {enabled ? 'ON' : 'OFF'}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {/* Custom Keybinds */}
                <div className="pt-3 border-t border-white/12 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-display font-bold tracking-wider text-white/85">
                      TECLAS DE PREFERÊNCIA
                    </span>
                    <button
                      type="button"
                      data-gp-item="kb-reset"
                      onClick={() => {
                        setCapturingBind(null);
                        onUpdateSettings({
                          interactKey: DEFAULT_GAME_SETTINGS.interactKey,
                          inventoryKey: DEFAULT_GAME_SETTINGS.inventoryKey,
                          inspectKey: DEFAULT_GAME_SETTINGS.inspectKey,
                          nextWeaponBind: DEFAULT_GAME_SETTINGS.nextWeaponBind,
                          prevWeaponBind: DEFAULT_GAME_SETTINGS.prevWeaponBind,
                        });
                      }}
                      className="text-[10px] text-amber-300/80 hover:text-amber-200 underline cursor-pointer"
                    >
                      Restaurar
                    </button>
                  </div>

                  {(
                    [
                      { field: 'interactKey' as const, label: 'Coletar / Interagir', hint: 'TECLA...' },
                      { field: 'inventoryKey' as const, label: 'Abrir Inventário', hint: 'TECLA...' },
                      { field: 'inspectKey' as const, label: 'Inspecionar / Girar Arma', hint: 'TECLA...' },
                      { field: 'nextWeaponBind' as const, label: 'Próxima Arma', hint: 'SCROLL / BOTÃO...' },
                      { field: 'prevWeaponBind' as const, label: 'Arma Anterior', hint: 'SCROLL / BOTÃO...' },
                    ] as const
                  ).map((kb) => {
                    const listening = capturingBind === kb.field;
                    return (
                      <div
                        key={kb.field}
                        className="flex items-center justify-between gap-2 py-1 px-2.5 bg-white/5 border border-white/12 text-xs"
                      >
                        <span className="text-white/80">{kb.label}</span>
                        <button
                          type="button"
                          data-gp-item={`kb-${kb.field}`}
                          onClick={() => setCapturingBind(listening ? null : kb.field)}
                          className={`min-w-[96px] px-2.5 py-1 font-mono-num text-[11px] font-bold border transition-colors cursor-pointer ${
                            listening
                              ? 'bg-amber-400 text-[#12100c] border-amber-300 animate-pulse'
                              : 'bg-black/45 border-white/25 text-amber-300 hover:border-amber-300'
                          }`}
                        >
                          {listening
                            ? kb.hint
                            : `[ ${formatKeyCodeLabel(hud.settings[kb.field])} ]`}
                        </button>
                      </div>
                    );
                  })}
                </div>

                {/* Gamepad / Controller Settings & Action Remapping */}
                <div className="pt-3 border-t border-white/12 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 text-xs font-display font-bold tracking-wider text-white/85">
                      <Gamepad2 className="w-4 h-4 text-amber-300" />
                      <span>CONTROLE (GAMEPAD)</span>
                    </div>
                    <span
                      className={`px-2 py-0.5 font-mono-num text-[9px] font-bold border ${
                        hud.gamepadConnected
                          ? 'bg-emerald-500/20 border-emerald-400/60 text-emerald-300'
                          : 'bg-white/5 border-white/15 text-white/45'
                      }`}
                    >
                      {hud.gamepadConnected ? 'CONECTADO' : 'DESCONECTADO'}
                    </span>
                  </div>

                  <button
                    type="button"
                    data-gp-item="gp-enabled"
                    onClick={() =>
                      onUpdateSettings({ gamepadEnabled: !hud.settings.gamepadEnabled })
                    }
                    className="w-full py-1.5 px-2.5 bg-white/5 hover:bg-white/10 border border-white/12 flex items-center justify-between gap-2 text-xs cursor-pointer transition-colors"
                  >
                    <span className="text-white/80 text-left">Ativar suporte a controle</span>
                    <span
                      className={`px-2 py-0.5 font-display text-[10px] font-bold tracking-wider shrink-0 ${
                        hud.settings.gamepadEnabled
                          ? 'bg-emerald-500/25 border border-emerald-400/60 text-emerald-300'
                          : 'bg-white/10 border border-white/20 text-white/50'
                      }`}
                    >
                      {hud.settings.gamepadEnabled ? 'ON' : 'OFF'}
                    </span>
                  </button>

                  {hud.settings.gamepadEnabled && (
                    <>
                      <div data-gp-item="gp-sens" className="p-2 -mx-2 rounded-sm transition-all">
                        <div className="flex items-center justify-between text-[11px] mb-1">
                          <span className="text-white/75">Sensibilidade do analógico</span>
                          <span className="font-mono-num text-amber-300 font-semibold">
                            {hud.settings.gamepadSensitivity.toFixed(1)}x
                          </span>
                        </div>
                        <input
                          type="range"
                          min={0.4}
                          max={2.5}
                          step={0.1}
                          value={hud.settings.gamepadSensitivity}
                          onChange={(e) =>
                            onUpdateSettings({ gamepadSensitivity: parseFloat(e.target.value) })
                          }
                          className="w-full accent-amber-400 cursor-pointer"
                        />
                      </div>

                      <div data-gp-item="gp-deadzone" className="p-2 -mx-2 rounded-sm transition-all">
                        <div className="flex items-center justify-between text-[11px] mb-1">
                          <span className="text-white/75">Zona morta (Deadzone)</span>
                          <span className="font-mono-num text-amber-300 font-semibold">
                            {Math.round(hud.settings.gamepadDeadzone * 100)}%
                          </span>
                        </div>
                        <input
                          type="range"
                          min={0.05}
                          max={0.35}
                          step={0.01}
                          value={hud.settings.gamepadDeadzone}
                          onChange={(e) =>
                            onUpdateSettings({ gamepadDeadzone: parseFloat(e.target.value) })
                          }
                          className="w-full accent-amber-400 cursor-pointer"
                        />
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          data-gp-item="gp-invert-y"
                          onClick={() =>
                            onUpdateSettings({ gamepadInvertY: !hud.settings.gamepadInvertY })
                          }
                          className={`py-1.5 px-2 text-[11px] font-display font-bold tracking-wider border transition-colors cursor-pointer ${
                            hud.settings.gamepadInvertY
                              ? 'bg-amber-400/20 border-amber-400 text-amber-300'
                              : 'bg-white/5 border-white/15 text-white/65 hover:text-white'
                          }`}
                        >
                          INVERTER Y: {hud.settings.gamepadInvertY ? 'ON' : 'OFF'}
                        </button>
                        <button
                          type="button"
                          data-gp-item="gp-vib"
                          onClick={() =>
                            onUpdateSettings({ gamepadVibration: !hud.settings.gamepadVibration })
                          }
                          className={`py-1.5 px-2 text-[11px] font-display font-bold tracking-wider border transition-colors cursor-pointer ${
                            hud.settings.gamepadVibration
                              ? 'bg-emerald-500/20 border-emerald-400/60 text-emerald-300'
                              : 'bg-white/5 border-white/15 text-white/65 hover:text-white'
                          }`}
                        >
                          VIBRAÇÃO: {hud.settings.gamepadVibration ? 'ON' : 'OFF'}
                        </button>
                      </div>

                      <div className="pt-1 space-y-1.5">
                        <div className="flex items-center justify-between">
                          <span className="text-[11px] font-display font-bold tracking-wider text-white/75">
                            BOTÕES DE AÇÃO DO CONTROLE
                          </span>
                          <button
                            type="button"
                            data-gp-item="gp-reset"
                            onClick={() => {
                              setCapturingGamepadBind(null);
                              onUpdateSettings({
                                gamepadBindings: { ...DEFAULT_GAMEPAD_BINDINGS },
                              });
                            }}
                            className="text-[10px] text-amber-300/80 hover:text-amber-200 underline cursor-pointer"
                          >
                            Restaurar
                          </button>
                        </div>

                        {(
                          [
                            { action: 'fire' as const, label: 'Soprar / Atirar' },
                            { action: 'aim' as const, label: 'Mirar' },
                            { action: 'jump' as const, label: 'Pular' },
                            { action: 'slide' as const, label: 'Deslizar (Slide)' },
                            { action: 'sprint' as const, label: 'Correr' },
                            { action: 'interact' as const, label: 'Coletar / Interagir' },
                            { action: 'reload' as const, label: 'Recarregar / Abastecer' },
                            { action: 'inspect' as const, label: 'Inspecionar / Girar Arma' },
                            { action: 'swapWeapon' as const, label: 'Trocar Arma (1/2/3)' },
                            { action: 'inventory' as const, label: 'Inventário' },
                            { action: 'pause' as const, label: 'Menu / Pausar' },
                          ] as const
                        ).map((gp) => {
                          const listening = capturingGamepadBind === gp.action;
                          return (
                            <div
                              key={gp.action}
                              className="flex items-center justify-between gap-2 py-1 px-2 bg-white/5 border border-white/10 text-[11px]"
                            >
                              <span className="text-white/80">{gp.label}</span>
                              <button
                                type="button"
                                data-gp-item={`gp-bind-${gp.action}`}
                                onClick={() => {
                                  setCapturingBind(null);
                                  setCapturingGamepadBind(listening ? null : gp.action);
                                }}
                                className={`min-w-[92px] px-2 py-0.5 font-mono-num text-[10px] font-bold border transition-colors cursor-pointer ${
                                  listening
                                    ? 'bg-amber-400 text-[#12100c] border-amber-300 animate-pulse'
                                    : 'bg-black/45 border-white/25 text-cyan-300 hover:border-cyan-300'
                                }`}
                              >
                                {listening
                                  ? 'APERTE...'
                                  : formatGamepadButtonLabel(
                                      hud.settings.gamepadBindings[gp.action],
                                    )}
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    </>
                  )}
                </div>

                {/* Audio */}
                <div className="pt-3 border-t border-white/12 flex items-center justify-between">
                  <span className="text-xs text-white/80">Efeitos sonoros</span>
                  <button
                    type="button"
                    data-gp-item="audio-toggle"
                    onClick={onToggleMute}
                    className="px-3 py-1.5 bg-white/10 hover:bg-white/18 border border-white/20 text-xs font-medium flex items-center gap-1.5 cursor-pointer"
                  >
                    {hud.muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
                    <span>{hud.muted ? 'Mudo' : 'Ativado'}</span>
                  </button>
                </div>

                {/* Close Settings Footer Button */}
                <div className="pt-3 border-t border-white/12 flex justify-end">
                  <button
                    type="button"
                    data-gp-item="close-settings"
                    onClick={() => {
                      setCapturingBind(null);
                      setCapturingGamepadBind(null);
                      setSettingsOpen(false);
                    }}
                    className="px-5 py-2 bg-amber-400 hover:bg-amber-300 text-[#12100c] font-display text-xs font-extrabold tracking-widest cursor-pointer"
                  >
                    FECHAR [B / ESC]
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ARSENAL 3D CAROUSEL MODAL (Lazy-loaded for smaller initial bundle) */}
        {isMenu && arsenalOpen && (
          <React.Suspense fallback={null}>
            <ArsenalCarouselModal
              initialWeapon={hud.menuShowcaseWeapon}
              onClose={() => setArsenalOpen(false)}
              onSelectMenuWeapon={onSelectMenuWeapon}
              subscribeGamepadNav={subscribeGamepadNav}
              onPlayMenuNavSound={onPlayMenuNavSound}
            />
          </React.Suspense>
        )}

        {/* MULTIPLAYER LOBBY MODAL (Co-op & Arena via WebSocket) */}
        {isMenu && multiplayerOpen && (
          <div className="fixed inset-0 z-30 pointer-events-auto flex items-center justify-center bg-black/72 backdrop-blur-sm p-4">
            <div className="relative w-full max-w-2xl bg-[rgba(12,16,20,0.97)] border-2 border-sky-400/70 shadow-[0_0_45px_rgba(56,189,248,0.2)] rounded-sm overflow-hidden flex flex-col">
              <div className="px-6 py-4 border-b border-white/12 flex items-center justify-between gap-4 bg-black/45">
                <div className="flex items-center gap-2.5">
                  <Users className="w-5 h-5 text-sky-300" />
                  <div>
                    <h2 className="font-display text-lg font-extrabold tracking-[0.12em] text-sky-300">
                      MULTIPLAYER (ETAPA 1 — SALA &amp; LOBBY)
                    </h2>
                    <div className="text-[11px] text-white/60">
                      Conecte via servidor local (`npm run dev:mp`) ou GitHub Codespaces
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <span
                    className={`flex items-center gap-1.5 px-2 py-0.5 text-[10px] font-mono-num border rounded-sm ${
                      mpSnapshot.status === 'connected'
                        ? 'text-emerald-300 border-emerald-400/40 bg-emerald-500/10'
                        : mpSnapshot.status === 'connecting'
                          ? 'text-amber-300 border-amber-400/40 bg-amber-500/10'
                          : 'text-white/60 border-white/20 bg-white/5'
                    }`}
                  >
                    {mpSnapshot.status === 'connected' ? (
                      <Wifi className="w-3 h-3" />
                    ) : (
                      <WifiOff className="w-3 h-3" />
                    )}
                    <span>
                      {mpSnapshot.status === 'connected'
                        ? 'CONECTADO'
                        : mpSnapshot.status === 'connecting'
                          ? 'CONECTANDO...'
                          : 'DESCONECTADO'}
                    </span>
                  </span>
                  <button
                    type="button"
                    onClick={() => setMultiplayerOpen(false)}
                    className="p-1.5 text-white/65 hover:text-white cursor-pointer"
                    aria-label="Fechar Multiplayer"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>
              </div>

              <div className="p-6 space-y-5 max-h-[78vh] overflow-y-auto">
                {mpSnapshot.error && (
                  <div className="px-3.5 py-2.5 bg-red-500/15 border border-red-400/50 text-red-200 text-xs rounded-sm">
                    {mpSnapshot.error}
                  </div>
                )}

                {!mpSnapshot.room ? (
                  <>
                    {/* Nickname + Optional Server URL */}
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <label className="text-[11px] font-display font-bold tracking-[0.12em] text-white/80">
                          SEU APELIDO
                        </label>
                        <button
                          type="button"
                          onClick={() => setMpShowServerField((v) => !v)}
                          className="text-[10px] font-mono-num text-sky-300/80 hover:text-sky-200 underline cursor-pointer"
                        >
                          {mpShowServerField ? 'Ocultar endereço do servidor' : 'Alterar servidor WS'}
                        </button>
                      </div>
                      <input
                        type="text"
                        maxLength={16}
                        value={mpNickname}
                        onChange={(e) => {
                          const val = e.target.value;
                          setMpNickname(val);
                          try {
                            localStorage.setItem('zarabatanaz_nickname', val);
                          } catch {
                            // ignore
                          }
                        }}
                        placeholder="Ex.: AtiradorPVC"
                        className="w-full px-3.5 py-2 bg-black/50 border border-white/25 focus:border-sky-400 outline-none text-sm text-white rounded-sm"
                      />
                      {mpShowServerField && (
                        <div className="pt-1">
                          <label className="text-[10px] font-display font-bold tracking-[0.1em] text-white/60 block mb-1">
                            ENDEREÇO DO SERVIDOR (OPCIONAL — ÚTIL SE ABRIR PELO GITHUB PAGES)
                          </label>
                          <input
                            type="text"
                            value={mpServerUrl}
                            onChange={(e) => setMpServerUrl(e.target.value)}
                            placeholder="wss://seu-codespace-3000.app.github.dev/ws"
                            className="w-full px-3 py-1.5 bg-black/50 border border-white/20 focus:border-sky-400 outline-none font-mono-num text-xs text-sky-200 rounded-sm"
                          />
                        </div>
                      )}
                    </div>

                    {/* Choose Mode for Hosting */}
                    <div className="space-y-2">
                      <div className="text-[11px] font-display font-bold tracking-[0.12em] text-white/80">
                        MODO AO CRIAR SALA (HOST)
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {(['coop', 'arena'] as MultiplayerMode[]).map((m) => {
                          const spec = MULTIPLAYER_MODE_SPECS[m];
                          const selected = mpSelectedMode === m;
                          const isArena = m === 'arena';
                          return (
                            <button
                              key={m}
                              type="button"
                              onClick={() => setMpSelectedMode(m)}
                              className={`text-left p-3.5 border-2 rounded-sm transition-all cursor-pointer ${
                                selected
                                  ? isArena
                                    ? 'bg-rose-500/15 border-rose-400 shadow-[0_0_16px_rgba(244,63,94,0.2)]'
                                    : 'bg-emerald-500/15 border-emerald-400 shadow-[0_0_16px_rgba(16,185,129,0.2)]'
                                  : 'bg-black/35 border-white/15 hover:border-white/35'
                              }`}
                            >
                              <div className="flex items-center justify-between gap-2">
                                <div className="flex items-center gap-1.5 font-display text-sm font-extrabold tracking-wider text-white">
                                  {isArena ? (
                                    <Swords className="w-4 h-4 text-rose-300" />
                                  ) : (
                                    <Users className="w-4 h-4 text-emerald-300" />
                                  )}
                                  <span>{spec.name}</span>
                                </div>
                                <span className="text-[9px] font-mono-num px-1.5 py-0.5 bg-black/45 border border-white/15 text-white/75">
                                  {spec.badge}
                                </span>
                              </div>
                              <p className="mt-1.5 text-[11px] leading-relaxed text-white/70">
                                {spec.description}
                              </p>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Create vs Join Actions */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-white/12">
                      <button
                        type="button"
                        disabled={mpSnapshot.status === 'connecting'}
                        onClick={() =>
                          onCreateMpRoom(
                            mpSelectedMode,
                            mpNickname.trim() || 'Jogador',
                            mpShowServerField ? mpServerUrl : undefined,
                          )
                        }
                        className="px-4 py-3 bg-sky-400 hover:bg-sky-300 disabled:opacity-50 text-[#0b1014] font-display text-sm font-extrabold tracking-[0.1em] rounded-sm cursor-pointer flex items-center justify-center gap-2"
                      >
                        <Users className="w-4 h-4" />
                        <span>CRIAR SALA ({MULTIPLAYER_MODE_SPECS[mpSelectedMode].name})</span>
                      </button>

                      <div className="flex items-stretch gap-2">
                        <input
                          type="text"
                          maxLength={6}
                          value={mpJoinCode}
                          onChange={(e) => setMpJoinCode(e.target.value.toUpperCase())}
                          placeholder="CÓDIGO"
                          className="w-28 px-3 py-2 bg-black/55 border border-white/25 focus:border-amber-400 outline-none font-mono-num text-sm font-bold tracking-[0.18em] text-amber-300 text-center uppercase rounded-sm"
                        />
                        <button
                          type="button"
                          disabled={mpSnapshot.status === 'connecting' || mpJoinCode.trim().length < 3}
                          onClick={() =>
                            onJoinMpRoom(
                              mpJoinCode.trim().toUpperCase(),
                              mpNickname.trim() || 'Jogador',
                              mpShowServerField ? mpServerUrl : undefined,
                            )
                          }
                          className="flex-1 px-4 py-2 bg-amber-400 hover:bg-amber-300 disabled:opacity-45 text-[#12100c] font-display text-sm font-extrabold tracking-[0.08em] rounded-sm cursor-pointer"
                        >
                          ENTRAR
                        </button>
                      </div>
                    </div>
                  </>
                ) : (
                  /* ACTIVE ROOM LOBBY */
                  <div className="space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3 p-4 bg-black/45 border border-sky-400/35 rounded-sm">
                      <div>
                        <div className="text-[10px] font-display tracking-[0.14em] text-white/60">
                          CÓDIGO DA SALA · {MULTIPLAYER_MODE_SPECS[mpSnapshot.room.mode].name}
                        </div>
                        <div className="font-mono-num text-3xl font-extrabold tracking-[0.22em] text-amber-300 mt-0.5">
                          {mpSnapshot.room.code}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard?.writeText(mpSnapshot.room?.code || '');
                          setMpCopied(true);
                          window.setTimeout(() => setMpCopied(false), 1800);
                        }}
                        className="px-3.5 py-2 bg-white/10 hover:bg-white/18 border border-white/25 text-xs font-display font-bold tracking-wider text-white rounded-sm cursor-pointer flex items-center gap-1.5"
                      >
                        {mpCopied ? (
                          <>
                            <Check className="w-3.5 h-3.5 text-emerald-300" />
                            <span className="text-emerald-300">COPIADO</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5" />
                            <span>COPIAR CÓDIGO</span>
                          </>
                        )}
                      </button>
                    </div>

                    <div>
                      <div className="text-[11px] font-display font-bold tracking-[0.12em] text-white/75 mb-2">
                        JOGADORES NA SALA ({mpSnapshot.room.players.length}/8)
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {mpSnapshot.room.players.map((p) => (
                          <div
                            key={p.id}
                            className="px-3 py-2 bg-black/40 border border-white/15 rounded-sm flex items-center justify-between gap-2"
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <span
                                className="w-3 h-3 rounded-full shrink-0 border border-white/40"
                                style={{ backgroundColor: p.color }}
                              />
                              <span className="text-sm font-semibold text-white truncate">
                                {p.nickname}
                                {p.id === mpSnapshot.playerId ? ' (Você)' : ''}
                              </span>
                            </div>
                            {p.isHost && (
                              <span className="text-[9px] font-display font-bold tracking-widest px-1.5 py-0.5 bg-amber-400/20 border border-amber-400/50 text-amber-300 shrink-0">
                                HOST
                              </span>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="pt-3 border-t border-white/12 flex flex-wrap items-center justify-between gap-3">
                      <button
                        type="button"
                        onClick={onLeaveMpRoom}
                        className="px-4 py-2 bg-white/8 hover:bg-red-500/20 border border-white/20 hover:border-red-400/50 text-xs font-display font-bold tracking-wider text-white/80 hover:text-red-200 rounded-sm cursor-pointer"
                      >
                        SAIR DA SALA
                      </button>

                      {mpSnapshot.room.hostId === mpSnapshot.playerId ? (
                        <button
                          type="button"
                          onClick={() => {
                            setMultiplayerOpen(false);
                            onStartMpMatch();
                          }}
                          className="px-5 py-2.5 bg-emerald-400 hover:bg-emerald-300 text-[#07140e] font-display text-sm font-extrabold tracking-[0.1em] rounded-sm cursor-pointer flex items-center gap-2"
                        >
                          <Play className="w-4 h-4 fill-current" />
                          <span>INICIAR PARTIDA</span>
                        </button>
                      ) : (
                        <div className="text-xs font-display tracking-wider text-amber-300/90 animate-pulse">
                          Aguardando o Host iniciar a partida...
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* MAIN CONTENT ROW: Left Menu/Pause Stack + Right Active Boosts Info Card (when Paused) */}
        <div className="flex-1 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6 px-6 md:px-12 py-6">
          <div className="w-full max-w-[440px] flex flex-col">
            <BrandLogo
              subtitle={
                isPaused
                  ? 'JOGO PAUSADO'
                  : modeSelectOpen
                    ? 'ESCOLHA O MODO'
                    : 'LABIRINTO DE DARDOS'
              }
              ribbon={
                isPaused
                  ? pausedRibbon
                  : modeSelectOpen
                    ? 'SELECIONE COMO DESEJA JOGAR'
                    : 'DARDOS DE PAPEL • FPS DE ZARABATANA'
              }
            />

            {isMenu ? (
              modeSelectOpen ? (
                /* MODE SELECTION LIST (Shown when clicking [ JOGAR ]) */
                <div className="pointer-events-auto flex flex-col gap-3.5 pl-4">
                  {/* MODE 1: MODO TEMPO */}
                  <div className="relative flex items-center">
                    {modeFocusIdx === 0 && (
                      <span
                        aria-hidden="true"
                        className="absolute -left-5 text-amber-400 text-lg leading-none drop-shadow-[0_0_8px_rgba(251,191,36,0.7)]"
                      >
                        ▸
                      </span>
                    )}
                    <button
                      type="button"
                      onMouseEnter={() => setModeFocusIdx(0)}
                      onClick={() => {
                        setModeSelectOpen(false);
                        setHowToPlayOpen(false);
                        setSettingsOpen(false);
                        onStart('time_attack');
                      }}
                      className={`group relative w-full text-left px-5 py-4 bg-[rgba(48,36,18,0.88)] hover:bg-[rgba(68,49,22,0.95)] border-2 border-amber-400/95 shadow-[0_0_22px_rgba(251,191,36,0.3)] rounded-sm transition-all cursor-pointer ${
                        modeFocusIdx === 0 ? 'ring-2 ring-amber-300/80' : ''
                      }`}
                    >
                      <TapeStrip className="-top-1.5 right-3 rotate-[28deg]" />
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2.5">
                          <Clock className="w-5 h-5 text-amber-300 shrink-0" />
                          <div className="font-display text-lg font-extrabold tracking-[0.08em] text-amber-300 group-hover:text-amber-200">
                            [ MODO TEMPO ]
                          </div>
                        </div>
                        <span className="font-mono-num text-[10px] font-bold px-2 py-0.5 bg-amber-400/20 border border-amber-300/45 text-amber-200">
                          15 ALVOS
                        </span>
                      </div>
                      <p className="mt-1.5 text-[11px] leading-relaxed text-amber-50/85">
                        Destrua todos os alvos no menor tempo! Sem craft — encontre dardos no chão,
                        recolha dos alvos (30%) e abra baús únicos com armas, munição e acessórios.
                      </p>
                    </button>
                  </div>

                  {/* MODE 2: MODO LIVRE */}
                  <div className="relative flex items-center">
                    {modeFocusIdx === 1 && (
                      <span
                        aria-hidden="true"
                        className="absolute -left-5 text-emerald-400 text-lg leading-none drop-shadow-[0_0_8px_rgba(52,211,153,0.7)]"
                      >
                        ▸
                      </span>
                    )}
                    <button
                      type="button"
                      onMouseEnter={() => setModeFocusIdx(1)}
                      onClick={() => {
                        setModeSelectOpen(false);
                        setHowToPlayOpen(false);
                        setSettingsOpen(false);
                        onStart('free_play');
                      }}
                      className={`group relative w-full text-left px-5 py-4 bg-[rgba(18,32,26,0.88)] hover:bg-[rgba(24,48,38,0.95)] border-2 border-emerald-400/85 shadow-[0_0_20px_rgba(16,185,129,0.22)] rounded-sm transition-all cursor-pointer ${
                        modeFocusIdx === 1 ? 'ring-2 ring-emerald-300/80' : ''
                      }`}
                    >
                      <TapeStrip className="-top-1.5 right-3 rotate-[28deg]" />
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2.5">
                          <Compass className="w-5 h-5 text-emerald-300 shrink-0" />
                          <div className="font-display text-lg font-extrabold tracking-[0.08em] text-emerald-300 group-hover:text-emerald-200">
                            [ MODO LIVRE ]
                          </div>
                        </div>
                        <span className="font-mono-num text-[10px] font-bold px-2 py-0.5 bg-emerald-400/20 border border-emerald-300/45 text-emerald-200">
                          INFINITO
                        </span>
                      </div>
                      <p className="mt-1.5 text-[11px] leading-relaxed text-emerald-50/85">
                        Pátio de tijolos vermelhos e cimento com muros altos e baixos escaláveis,
                        alvos na parede e flutuantes, balões móveis com caretas, craft nos caixotes
                        e baús que reaparecem.
                      </p>
                    </button>
                  </div>

                  {/* BACK BUTTON */}
                  <div className="relative flex items-center">
                    {modeFocusIdx === 2 && (
                      <span
                        aria-hidden="true"
                        className="absolute -left-5 text-amber-400 text-lg leading-none"
                      >
                        ▸
                      </span>
                    )}
                    <button
                      type="button"
                      onMouseEnter={() => setModeFocusIdx(2)}
                      onClick={() => setModeSelectOpen(false)}
                      className={`w-full text-left px-4 py-2.5 bg-[rgba(16,18,20,0.82)] hover:bg-[rgba(28,32,36,0.92)] border rounded-sm transition-colors cursor-pointer flex items-center gap-2 text-white/85 ${
                        modeFocusIdx === 2
                          ? 'border-amber-400 ring-2 ring-amber-400/60'
                          : 'border-white/25 hover:border-white/50'
                      }`}
                    >
                      <ChevronLeft className="w-4 h-4" />
                      <span className="font-display text-sm font-bold tracking-[0.1em]">
                        [ VOLTAR ]
                      </span>
                    </button>
                  </div>
                </div>
              ) : (
                /* MAIN MENU STACKED TAPED BUTTONS (Settings now directly inside the menu!) */
                <div className="pointer-events-auto flex flex-col gap-3.5 pl-4">
                  <div className="relative flex items-center">
                    {mainFocusIdx === 0 && (
                      <span
                        aria-hidden="true"
                        className="absolute -left-5 text-amber-400 text-lg leading-none drop-shadow-[0_0_8px_rgba(251,191,36,0.7)]"
                      >
                        ▸
                      </span>
                    )}
                    <button
                      type="button"
                      onMouseEnter={() => setMainFocusIdx(0)}
                      onClick={() => {
                        setHowToPlayOpen(false);
                        setSettingsOpen(false);
                        setModeFocusIdx(0);
                        setModeSelectOpen(true);
                      }}
                      className={`group relative w-full text-left px-5 py-3.5 bg-[rgba(48,36,18,0.84)] hover:bg-[rgba(68,49,22,0.92)] border-2 border-amber-400/95 shadow-[0_0_24px_rgba(251,191,36,0.34)] rounded-sm transition-all cursor-pointer flex items-center justify-between gap-3 ${
                        mainFocusIdx === 0 ? 'ring-2 ring-amber-300/75' : ''
                      }`}
                    >
                      <TapeStrip className="-top-1.5 right-3 rotate-[30deg]" />
                      <div>
                        <div className="font-display text-lg font-extrabold tracking-[0.08em] text-amber-300 group-hover:text-amber-200">
                          [ JOGAR ]
                        </div>
                        <div className="text-[11px] font-semibold tracking-[0.12em] text-amber-100/80 mt-0.5">
                          ESCOLHER MODO DE JOGO
                        </div>
                      </div>
                      <PaperDartDiagonalIcon className="w-7 h-7 text-white shrink-0 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform" />
                    </button>
                  </div>

                  {/* MULTIPLAYER BUTTON (Co-op & Arena Lobby) */}
                  <div className="relative flex items-center">
                    {mainFocusIdx === 1 && MULTIPLAYER_ENABLED && (
                      <span
                        aria-hidden="true"
                        className="absolute -left-5 text-sky-400 text-lg leading-none drop-shadow-[0_0_8px_rgba(56,189,248,0.7)]"
                      >
                        ▸
                      </span>
                    )}
                    <button
                      type="button"
                      disabled={!MULTIPLAYER_ENABLED}
                      aria-disabled={!MULTIPLAYER_ENABLED}
                      onMouseEnter={() => {
                        if (MULTIPLAYER_ENABLED) setMainFocusIdx(1);
                      }}
                      onClick={() => {
                        if (!MULTIPLAYER_ENABLED) return;
                        setHowToPlayOpen(false);
                        setSettingsOpen(false);
                        setMultiplayerOpen(true);
                      }}
                      className={`group relative w-full text-left px-5 py-3 bg-[rgba(14,22,28,0.82)] border rounded-sm transition-all flex flex-col gap-2 ${
                        MULTIPLAYER_ENABLED
                          ? mainFocusIdx === 1
                            ? 'border-sky-400 ring-2 ring-sky-400/60 hover:bg-[rgba(20,34,44,0.92)] cursor-pointer'
                            : 'border-sky-300/40 hover:border-sky-300/80 hover:bg-[rgba(20,34,44,0.92)] cursor-pointer'
                          : 'border-sky-300/25 opacity-65 cursor-not-allowed'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2">
                          <Users className="w-4 h-4 text-sky-300 shrink-0" />
                          <div className="font-display text-base font-bold tracking-[0.08em] text-white">
                            [ MULTIPLAYER ]
                          </div>
                        </div>
                        {MULTIPLAYER_ENABLED ? (
                          <span className="text-[10px] font-display font-bold tracking-widest text-sky-200 border border-sky-300/40 bg-sky-400/15 px-2 py-0.5 shrink-0">
                            LOBBY BETA
                          </span>
                        ) : (
                          <span className="flex items-center gap-1 text-[10px] font-display font-bold tracking-widest text-sky-200/75 border border-sky-300/25 bg-sky-400/10 px-2 py-0.5 shrink-0">
                            <Lock className="w-3 h-3" />
                            <span>EM BREVE</span>
                          </span>
                        )}
                      </div>
                      <div className="grid grid-cols-2 gap-1.5 text-[10px]">
                        <div className="px-2 py-1 bg-black/30 border border-emerald-400/25 rounded-sm">
                          <div className="font-display font-bold tracking-wider text-emerald-300 flex items-center gap-1">
                            <Users className="w-3 h-3 shrink-0" />
                            <span>{MULTIPLAYER_MODE_SPECS.coop.name}</span>
                          </div>
                          <div className="text-white/65 leading-snug mt-0.5">
                            {MULTIPLAYER_MODE_SPECS.coop.shortSummary}
                          </div>
                        </div>
                        <div className="px-2 py-1 bg-black/30 border border-rose-400/25 rounded-sm">
                          <div className="font-display font-bold tracking-wider text-rose-300 flex items-center gap-1">
                            <Swords className="w-3 h-3 shrink-0" />
                            <span>{MULTIPLAYER_MODE_SPECS.arena.name}</span>
                          </div>
                          <div className="text-white/65 leading-snug mt-0.5">
                            {MULTIPLAYER_MODE_SPECS.arena.shortSummary}
                          </div>
                        </div>
                      </div>
                    </button>
                  </div>

                  <div className="relative flex items-center">
                    {mainFocusIdx === 2 && (
                      <span
                        aria-hidden="true"
                        className="absolute -left-5 text-amber-400 text-lg leading-none drop-shadow-[0_0_8px_rgba(251,191,36,0.7)]"
                      >
                        ▸
                      </span>
                    )}
                    <button
                      type="button"
                      onMouseEnter={() => setMainFocusIdx(2)}
                      onClick={() => {
                        setHowToPlayOpen(false);
                        setSettingsOpen(false);
                        setArsenalOpen(true);
                      }}
                      className={`group relative w-full text-left px-5 py-3 bg-[rgba(22,19,16,0.84)] hover:bg-[rgba(36,30,22,0.92)] border rounded-sm transition-colors cursor-pointer flex items-center justify-between gap-3 ${
                        mainFocusIdx === 2
                          ? 'border-amber-400 ring-2 ring-amber-400/60'
                          : 'border-amber-300/35 hover:border-amber-300/75'
                      }`}
                    >
                      <TapeStrip className="-top-1.5 right-4 rotate-[24deg]" />
                      <div>
                        <div className="font-display text-base font-bold tracking-[0.08em] text-amber-200 group-hover:text-amber-100">
                          [ ARSENAL &amp; OFICINA ]
                        </div>
                        <div className="text-[11px] tracking-[0.1em] text-white/65 mt-0.5">
                          CARROSSEL 3D · TODAS AS ARMAS
                        </div>
                      </div>
                      <span className="text-[10px] font-display font-bold tracking-widest text-amber-300 border border-amber-400/40 bg-amber-400/10 px-2 py-0.5 shrink-0">
                        8 ARMAS
                      </span>
                    </button>
                  </div>

                  <div className="relative flex items-center">
                    {mainFocusIdx === 3 && (
                      <span
                        aria-hidden="true"
                        className="absolute -left-5 text-amber-400 text-lg leading-none drop-shadow-[0_0_8px_rgba(251,191,36,0.7)]"
                      >
                        ▸
                      </span>
                    )}
                    <button
                      type="button"
                      onMouseEnter={() => setMainFocusIdx(3)}
                      onClick={() => {
                        setHowToPlayOpen(false);
                        setSettingsFocusIdx(0);
                        setSettingsOpen(true);
                      }}
                      className={`group relative w-full text-left px-5 py-3.5 bg-[rgba(16,18,20,0.8)] hover:bg-[rgba(28,32,36,0.9)] border rounded-sm transition-colors cursor-pointer flex items-center justify-between gap-3 ${
                        mainFocusIdx === 3
                          ? 'border-amber-400 ring-2 ring-amber-400/60'
                          : 'border-white/30 hover:border-white/55'
                      }`}
                    >
                      <TapeStrip className="-top-1.5 right-4 rotate-[26deg]" />
                      <div>
                        <div className="font-display text-base font-bold tracking-[0.08em] text-white">
                          [ CONFIGURAÇÕES ]
                        </div>
                        <div className="text-[11px] tracking-[0.1em] text-white/65 mt-0.5">
                          CONTROLE, TECLAS, MIRA E TELEMETRIA
                        </div>
                      </div>
                      <Settings className="w-5 h-5 text-white/65 group-hover:text-amber-300 transition-colors shrink-0" />
                    </button>
                  </div>

                  <div className="relative flex items-center">
                    {mainFocusIdx === 4 && (
                      <span
                        aria-hidden="true"
                        className="absolute -left-5 text-amber-400 text-lg leading-none drop-shadow-[0_0_8px_rgba(251,191,36,0.7)]"
                      >
                        ▸
                      </span>
                    )}
                    <button
                      type="button"
                      onMouseEnter={() => setMainFocusIdx(4)}
                      onClick={() => {
                        setHowToPlayOpen(true);
                        setSettingsOpen(false);
                      }}
                      className={`group relative w-full text-left px-5 py-3.5 bg-[rgba(16,18,20,0.8)] hover:bg-[rgba(28,32,36,0.9)] border rounded-sm transition-colors cursor-pointer flex items-center justify-between gap-3 ${
                        mainFocusIdx === 4
                          ? 'border-amber-400 ring-2 ring-amber-400/60'
                          : 'border-white/30 hover:border-white/55'
                      }`}
                    >
                      <div>
                        <div className="font-display text-base font-bold tracking-[0.08em] text-white">
                          [ COMO JOGAR ]
                        </div>
                        <div className="text-[11px] tracking-[0.1em] text-white/65 mt-0.5">
                          REGRAS, MODOS E INVENTÁRIO
                        </div>
                      </div>
                      <BookOpen className="w-5 h-5 text-white/60 group-hover:text-white transition-colors shrink-0" />
                    </button>
                  </div>
                </div>
              )
            ) : (
              /* PAUSE MENU STACKED TAPED BUTTONS (Settings included!) */
              <div className="pointer-events-auto flex flex-col gap-3 pl-4">
                <div className="relative flex items-center">
                  {pauseFocusIdx === 0 && (
                    <span
                      aria-hidden="true"
                      className="absolute -left-5 text-amber-400 text-lg leading-none drop-shadow-[0_0_8px_rgba(251,191,36,0.7)]"
                    >
                      ▸
                    </span>
                  )}
                  <button
                    type="button"
                    onMouseEnter={() => setPauseFocusIdx(0)}
                    onClick={() => {
                      setHowToPlayOpen(false);
                      setSettingsOpen(false);
                      onResume();
                    }}
                    className={`group relative w-full text-left px-5 py-3.5 bg-[rgba(48,36,18,0.84)] hover:bg-[rgba(68,49,22,0.92)] border-2 border-amber-400/95 shadow-[0_0_24px_rgba(251,191,36,0.34)] rounded-sm transition-all cursor-pointer flex items-center justify-between gap-3 ${
                      pauseFocusIdx === 0 ? 'ring-2 ring-amber-300/75' : ''
                    }`}
                  >
                    <TapeStrip className="-top-1.5 right-3 rotate-[30deg]" />
                    <div>
                      <div className="font-display text-lg font-extrabold tracking-[0.08em] text-amber-300 group-hover:text-amber-200">
                        [ CONTINUAR ]
                      </div>
                      <div className="text-[11px] font-semibold tracking-[0.12em] text-amber-100/80 mt-0.5">
                        VOLTAR À PARTIDA [ESC / START]
                      </div>
                    </div>
                    <PaperDartDiagonalIcon className="w-7 h-7 text-white shrink-0 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform" />
                  </button>
                </div>

                <div className="relative flex items-center">
                  {pauseFocusIdx === 1 && (
                    <span
                      aria-hidden="true"
                      className="absolute -left-5 text-amber-400 text-lg leading-none drop-shadow-[0_0_8px_rgba(251,191,36,0.7)]"
                    >
                      ▸
                    </span>
                  )}
                  <button
                    type="button"
                    onMouseEnter={() => setPauseFocusIdx(1)}
                    onClick={() => {
                      setHowToPlayOpen(false);
                      setSettingsOpen(false);
                      onRestart();
                    }}
                    className={`group relative w-full text-left px-5 py-3 bg-[rgba(16,18,20,0.8)] hover:bg-[rgba(28,32,36,0.9)] border rounded-sm transition-colors cursor-pointer flex items-center justify-between gap-3 ${
                      pauseFocusIdx === 1
                        ? 'border-amber-400 ring-2 ring-amber-400/60'
                        : 'border-white/30 hover:border-white/55'
                    }`}
                  >
                    <TapeStrip className="-top-1.5 right-4 rotate-[26deg]" />
                    <div>
                      <div className="font-display text-base font-bold tracking-[0.08em] text-white">
                        [ REINICIAR PARTIDA ]
                      </div>
                      <div className="text-[11px] tracking-[0.1em] text-white/65 mt-0.5">
                        COMEÇAR MODO ATUAL DO ZERO
                      </div>
                    </div>
                    <RotateCcw className="w-5 h-5 text-white/60 group-hover:text-white transition-colors shrink-0" />
                  </button>
                </div>

                <div className="relative flex items-center">
                  {pauseFocusIdx === 2 && (
                    <span
                      aria-hidden="true"
                      className="absolute -left-5 text-amber-400 text-lg leading-none drop-shadow-[0_0_8px_rgba(251,191,36,0.7)]"
                    >
                      ▸
                    </span>
                  )}
                  <button
                    type="button"
                    onMouseEnter={() => setPauseFocusIdx(2)}
                    onClick={() => {
                      setHowToPlayOpen(false);
                      setSettingsFocusIdx(0);
                      setSettingsOpen(true);
                    }}
                    className={`group relative w-full text-left px-5 py-3 bg-[rgba(16,18,20,0.8)] hover:bg-[rgba(28,32,36,0.9)] border rounded-sm transition-colors cursor-pointer flex items-center justify-between gap-3 ${
                      pauseFocusIdx === 2
                        ? 'border-amber-400 ring-2 ring-amber-400/60'
                        : 'border-white/30 hover:border-white/55'
                    }`}
                  >
                    <div>
                      <div className="font-display text-base font-bold tracking-[0.08em] text-white">
                        [ CONFIGURAÇÕES ]
                      </div>
                      <div className="text-[11px] tracking-[0.1em] text-white/65 mt-0.5">
                        CONTROLE, TECLAS, MIRA E TELEMETRIA
                      </div>
                    </div>
                    <Settings className="w-5 h-5 text-white/65 group-hover:text-amber-300 transition-colors shrink-0" />
                  </button>
                </div>

                <div className="relative flex items-center">
                  {pauseFocusIdx === 3 && (
                    <span
                      aria-hidden="true"
                      className="absolute -left-5 text-amber-400 text-lg leading-none drop-shadow-[0_0_8px_rgba(251,191,36,0.7)]"
                    >
                      ▸
                    </span>
                  )}
                  <button
                    type="button"
                    onMouseEnter={() => setPauseFocusIdx(3)}
                    onClick={() => {
                      setHowToPlayOpen(true);
                      setSettingsOpen(false);
                    }}
                    className={`group relative w-full text-left px-5 py-3 bg-[rgba(16,18,20,0.8)] hover:bg-[rgba(28,32,36,0.9)] border rounded-sm transition-colors cursor-pointer flex items-center justify-between gap-3 ${
                      pauseFocusIdx === 3
                        ? 'border-amber-400 ring-2 ring-amber-400/60'
                        : 'border-white/30 hover:border-white/55'
                    }`}
                  >
                    <div>
                      <div className="font-display text-base font-bold tracking-[0.08em] text-white">
                        [ COMO JOGAR ]
                      </div>
                      <div className="text-[11px] tracking-[0.1em] text-white/65 mt-0.5">
                        REGRAS, MODOS E INVENTÁRIO
                      </div>
                    </div>
                    <BookOpen className="w-5 h-5 text-white/60 group-hover:text-white transition-colors shrink-0" />
                  </button>
                </div>

                <div className="relative flex items-center">
                  {pauseFocusIdx === 4 && (
                    <span
                      aria-hidden="true"
                      className="absolute -left-5 text-amber-400 text-lg leading-none drop-shadow-[0_0_8px_rgba(251,191,36,0.7)]"
                    >
                      ▸
                    </span>
                  )}
                  <button
                    type="button"
                    onMouseEnter={() => setPauseFocusIdx(4)}
                    onClick={() => {
                      setHowToPlayOpen(false);
                      setSettingsOpen(false);
                      setModeSelectOpen(false);
                      onReturnToMenu();
                    }}
                    className={`group relative w-full text-left px-5 py-3 bg-[rgba(16,18,20,0.8)] hover:bg-[rgba(28,32,36,0.9)] border rounded-sm transition-colors cursor-pointer flex items-center justify-between gap-3 ${
                      pauseFocusIdx === 4
                        ? 'border-amber-400 ring-2 ring-amber-400/60'
                        : 'border-white/30 hover:border-white/55'
                    }`}
                  >
                    <TapeStrip className="-bottom-1.5 left-4 rotate-[28deg]" />
                    <div>
                      <div className="font-display text-base font-bold tracking-[0.08em] text-white">
                        [ MENU PRINCIPAL ]
                      </div>
                      <div className="text-[11px] tracking-[0.1em] text-white/65 mt-0.5">
                        VOLTAR À TELA INICIAL
                      </div>
                    </div>
                    <Home className="w-5 h-5 text-white/60 group-hover:text-white transition-colors shrink-0" />
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* PAUSED RIGHT CARD: Active Chest Boosts & Explanations */}
          {isPaused && (
            <div className="pointer-events-auto w-full max-w-[360px] bg-[rgba(12,15,18,0.88)] border border-white/22 p-5 text-white shadow-xl">
              <div className="font-display text-xs font-extrabold tracking-[0.16em] text-amber-300 mb-3">
                BOOSTS ATIVOS (BAÚS)
              </div>
              {hud.activeBoosts.length === 0 ? (
                <p className="text-xs text-white/60 leading-relaxed">
                  Nenhum boost ativo no momento. Abra <strong className="text-amber-200">Baús</strong>{' '}
                  pelo mapa para encontrar boosts temporários de Estamina (5 min), Mira &amp; Recarga
                  (5 min) e Craft Ágil (3 min).
                </p>
              ) : (
                <div className="space-y-2.5">
                  {hud.activeBoosts.map((b) => {
                    const bSpec = BOOST_SPECS[b.kind];
                    const accent =
                      b.kind === 'stamina'
                        ? 'border-emerald-400/55 bg-emerald-500/10 text-emerald-300'
                        : b.kind === 'combat'
                          ? 'border-cyan-400/55 bg-cyan-500/10 text-cyan-300'
                          : 'border-amber-400/55 bg-amber-500/10 text-amber-300';
                    return (
                      <div key={b.kind} className={`p-3 border ${accent}`}>
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 font-display text-xs font-bold tracking-wider">
                            {b.kind === 'stamina' ? (
                              <Zap className="w-4 h-4 shrink-0" />
                            ) : b.kind === 'combat' ? (
                              <Crosshair className="w-4 h-4 shrink-0" />
                            ) : (
                              <Scissors className="w-4 h-4 shrink-0" />
                            )}
                            <span>{bSpec.name}</span>
                          </div>
                          <span className="font-mono-num text-xs font-bold text-white">
                            {formatTime(b.remainingSeconds)}
                          </span>
                        </div>
                        <p className="mt-1.5 text-[11px] text-white/80 leading-snug">
                          {bSpec.description}
                        </p>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>

        {/* HOW TO PLAY MODAL */}
        {howToPlayOpen && (
          <div className="fixed inset-0 z-40 pointer-events-auto flex items-center justify-center bg-[rgba(6,8,10,0.78)] p-6">
            <div className="relative w-full max-w-xl bg-[rgba(14,17,20,0.96)] border border-white/25 p-7 text-white shadow-2xl">
              <TapeStrip className="-top-1.5 right-6 rotate-[24deg]" />
              <div className="flex items-center justify-between mb-4">
                <div>
                  <div className="text-[11px] font-display font-bold tracking-[0.18em] text-amber-300">
                    MANUAL DO JOGO
                  </div>
                  <h2 className="font-display text-2xl font-bold text-white mt-0.5">
                    COMO JOGAR ZARABATANAZ
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setHowToPlayOpen(false)}
                  className="p-2 text-white/70 hover:text-white hover:bg-white/10 cursor-pointer"
                  aria-label="Fechar manual"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="space-y-3 text-xs md:text-sm text-white/80 leading-relaxed">
                <p>
                  <strong className="text-amber-300">Movimento, Parkour &amp; Sopro:</strong> Ande com{' '}
                  <strong className="text-white">WASD</strong>, corra com{' '}
                  <strong className="text-emerald-300">SHIFT</strong>, deslize com{' '}
                  <strong className="text-cyan-300">C</strong> (inclusive apertando no ar antes de
                  cair!) e pule com <strong className="text-white">ESPAÇO</strong> por cima de
                  caixotes, baús e muros baixos. Segure o{' '}
                  <strong className="text-white">Botão Direito</strong> (ou{' '}
                  <strong className="text-white">F</strong>) para mirar e clique com o{' '}
                  <strong className="text-white">Botão Esquerdo</strong> para soprar.
                </p>
                <p>
                  <strong className="text-amber-300">3 Slots, Karambit &amp; Inspecionar [J]:</strong>{' '}
                  Pressione <strong className="text-white">1</strong> para equipar a{' '}
                  <strong className="text-amber-200">Karambit de Papelão</strong> (+14% velocidade
                  de corrida), <strong className="text-white">2</strong> para sua zarabatana
                  primária e <strong className="text-white">3</strong> para a secundária. Aperte{' '}
                  <strong className="text-white">
                    {formatKeyCodeLabel(hud.settings.inspectKey)}
                  </strong>{' '}
                  para girar a Karambit ou inspecionar sua arma! Pressione{' '}
                  <strong className="text-white">
                    {formatKeyCodeLabel(hud.settings.inventoryKey)}
                  </strong>{' '}
                  para ver seus itens e mover acessórios entre suas zarabatanas.
                </p>
                <p>
                  <strong className="text-amber-300">Dois Modos:</strong> No{' '}
                  <strong className="text-amber-200">Modo Tempo</strong>, destrua os 15 alvos no
                  menor tempo abrindo baús únicos e recolhendo dardos (30% nos alvos, sem craft). No{' '}
                  <strong className="text-emerald-300">Modo Livre</strong>, treine sem limite no
                  pátio de tijolos vermelhos com alvos que reaparecem, balões móveis com caretas,
                  craft nos caixotes e baús que reaparecem.
                </p>
              </div>

              <div className="mt-6 flex justify-end">
                <button
                  type="button"
                  onClick={() => setHowToPlayOpen(false)}
                  className="px-5 py-2.5 bg-amber-400 hover:bg-amber-300 text-[#12100c] font-display text-xs font-extrabold tracking-widest cursor-pointer"
                >
                  ENTENDIDO
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ARSENAL 3D CAROUSEL MODAL (Lazy-loaded for smaller initial bundle) */}
        {isMenu && arsenalOpen && (
          <React.Suspense fallback={null}>
            <ArsenalCarouselModal
              initialWeapon={hud.menuShowcaseWeapon}
              onClose={() => setArsenalOpen(false)}
              onSelectMenuWeapon={onSelectMenuWeapon}
              subscribeGamepadNav={subscribeGamepadNav}
              onPlayMenuNavSound={onPlayMenuNavSound}
            />
          </React.Suspense>
        )}

        {/* MULTIPLAYER LOBBY MODAL (Co-op & Arena via WebSocket) */}
        {isMenu && multiplayerOpen && (
          <div className="fixed inset-0 z-30 pointer-events-auto flex items-center justify-center bg-black/72 backdrop-blur-sm p-4">
            <div className="relative w-full max-w-2xl bg-[rgba(12,16,20,0.97)] border-2 border-sky-400/70 shadow-[0_0_45px_rgba(56,189,248,0.2)] rounded-sm overflow-hidden flex flex-col">
              <div className="px-6 py-4 border-b border-white/12 flex items-center justify-between gap-4 bg-black/45">
                <div className="flex items-center gap-2.5">
                  <Users className="w-5 h-5 text-sky-300" />
                  <div>
                    <h2 className="font-display text-lg font-extrabold tracking-[0.12em] text-sky-300">
                      MULTIPLAYER (ETAPA 1 — SALA &amp; LOBBY)
                    </h2>
                    <div className="text-[11px] text-white/60">
                      Conecte via servidor local (`npm run dev:mp`) ou GitHub Codespaces
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <span
                    className={`flex items-center gap-1.5 px-2 py-0.5 text-[10px] font-mono-num border rounded-sm ${
                      mpSnapshot.status === 'connected'
                        ? 'text-emerald-300 border-emerald-400/40 bg-emerald-500/10'
                        : mpSnapshot.status === 'connecting'
                          ? 'text-amber-300 border-amber-400/40 bg-amber-500/10'
                          : 'text-white/60 border-white/20 bg-white/5'
                    }`}
                  >
                    {mpSnapshot.status === 'connected' ? (
                      <Wifi className="w-3 h-3" />
                    ) : (
                      <WifiOff className="w-3 h-3" />
                    )}
                    <span>
                      {mpSnapshot.status === 'connected'
                        ? 'CONECTADO'
                        : mpSnapshot.status === 'connecting'
                          ? 'CONECTANDO...'
                          : 'DESCONECTADO'}
                    </span>
                  </span>
                  <button
                    type="button"
                    onClick={() => setMultiplayerOpen(false)}
                    className="p-1.5 text-white/65 hover:text-white cursor-pointer"
                    aria-label="Fechar Multiplayer"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>
              </div>

              <div className="p-6 space-y-5 max-h-[78vh] overflow-y-auto">
                {mpSnapshot.error && (
                  <div className="px-3.5 py-2.5 bg-red-500/15 border border-red-400/50 text-red-200 text-xs rounded-sm">
                    {mpSnapshot.error}
                  </div>
                )}

                {!mpSnapshot.room ? (
                  <>
                    {/* Nickname + Optional Server URL */}
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <label className="text-[11px] font-display font-bold tracking-[0.12em] text-white/80">
                          SEU APELIDO
                        </label>
                        <button
                          type="button"
                          onClick={() => setMpShowServerField((v) => !v)}
                          className="text-[10px] font-mono-num text-sky-300/80 hover:text-sky-200 underline cursor-pointer"
                        >
                          {mpShowServerField ? 'Ocultar endereço do servidor' : 'Alterar servidor WS'}
                        </button>
                      </div>
                      <input
                        type="text"
                        maxLength={16}
                        value={mpNickname}
                        onChange={(e) => {
                          const val = e.target.value;
                          setMpNickname(val);
                          try {
                            localStorage.setItem('zarabatanaz_nickname', val);
                          } catch {
                            // ignore
                          }
                        }}
                        placeholder="Ex.: AtiradorPVC"
                        className="w-full px-3.5 py-2 bg-black/50 border border-white/25 focus:border-sky-400 outline-none text-sm text-white rounded-sm"
                      />
                      {mpShowServerField && (
                        <div className="pt-1">
                          <label className="text-[10px] font-display font-bold tracking-[0.1em] text-white/60 block mb-1">
                            ENDEREÇO DO SERVIDOR (OPCIONAL — ÚTIL SE ABRIR PELO GITHUB PAGES)
                          </label>
                          <input
                            type="text"
                            value={mpServerUrl}
                            onChange={(e) => setMpServerUrl(e.target.value)}
                            placeholder="wss://seu-codespace-3000.app.github.dev/ws"
                            className="w-full px-3 py-1.5 bg-black/50 border border-white/20 focus:border-sky-400 outline-none font-mono-num text-xs text-sky-200 rounded-sm"
                          />
                        </div>
                      )}
                    </div>

                    {/* Choose Mode for Hosting */}
                    <div className="space-y-2">
                      <div className="text-[11px] font-display font-bold tracking-[0.12em] text-white/80">
                        MODO AO CRIAR SALA (HOST)
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {(['coop', 'arena'] as MultiplayerMode[]).map((m) => {
                          const spec = MULTIPLAYER_MODE_SPECS[m];
                          const selected = mpSelectedMode === m;
                          const isArena = m === 'arena';
                          return (
                            <button
                              key={m}
                              type="button"
                              onClick={() => setMpSelectedMode(m)}
                              className={`text-left p-3.5 border-2 rounded-sm transition-all cursor-pointer ${
                                selected
                                  ? isArena
                                    ? 'bg-rose-500/15 border-rose-400 shadow-[0_0_16px_rgba(244,63,94,0.2)]'
                                    : 'bg-emerald-500/15 border-emerald-400 shadow-[0_0_16px_rgba(16,185,129,0.2)]'
                                  : 'bg-black/35 border-white/15 hover:border-white/35'
                              }`}
                            >
                              <div className="flex items-center justify-between gap-2">
                                <div className="flex items-center gap-1.5 font-display text-sm font-extrabold tracking-wider text-white">
                                  {isArena ? (
                                    <Swords className="w-4 h-4 text-rose-300" />
                                  ) : (
                                    <Users className="w-4 h-4 text-emerald-300" />
                                  )}
                                  <span>{spec.name}</span>
                                </div>
                                <span className="text-[9px] font-mono-num px-1.5 py-0.5 bg-black/45 border border-white/15 text-white/75">
                                  {spec.badge}
                                </span>
                              </div>
                              <p className="mt-1.5 text-[11px] leading-relaxed text-white/70">
                                {spec.description}
                              </p>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Create vs Join Actions */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-white/12">
                      <button
                        type="button"
                        disabled={mpSnapshot.status === 'connecting'}
                        onClick={() =>
                          onCreateMpRoom(
                            mpSelectedMode,
                            mpNickname.trim() || 'Jogador',
                            mpShowServerField ? mpServerUrl : undefined,
                          )
                        }
                        className="px-4 py-3 bg-sky-400 hover:bg-sky-300 disabled:opacity-50 text-[#0b1014] font-display text-sm font-extrabold tracking-[0.1em] rounded-sm cursor-pointer flex items-center justify-center gap-2"
                      >
                        <Users className="w-4 h-4" />
                        <span>CRIAR SALA ({MULTIPLAYER_MODE_SPECS[mpSelectedMode].name})</span>
                      </button>

                      <div className="flex items-stretch gap-2">
                        <input
                          type="text"
                          maxLength={6}
                          value={mpJoinCode}
                          onChange={(e) => setMpJoinCode(e.target.value.toUpperCase())}
                          placeholder="CÓDIGO"
                          className="w-28 px-3 py-2 bg-black/55 border border-white/25 focus:border-amber-400 outline-none font-mono-num text-sm font-bold tracking-[0.18em] text-amber-300 text-center uppercase rounded-sm"
                        />
                        <button
                          type="button"
                          disabled={mpSnapshot.status === 'connecting' || mpJoinCode.trim().length < 3}
                          onClick={() =>
                            onJoinMpRoom(
                              mpJoinCode.trim().toUpperCase(),
                              mpNickname.trim() || 'Jogador',
                              mpShowServerField ? mpServerUrl : undefined,
                            )
                          }
                          className="flex-1 px-4 py-2 bg-amber-400 hover:bg-amber-300 disabled:opacity-45 text-[#12100c] font-display text-sm font-extrabold tracking-[0.08em] rounded-sm cursor-pointer"
                        >
                          ENTRAR
                        </button>
                      </div>
                    </div>
                  </>
                ) : (
                  /* ACTIVE ROOM LOBBY */
                  <div className="space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3 p-4 bg-black/45 border border-sky-400/35 rounded-sm">
                      <div>
                        <div className="text-[10px] font-display tracking-[0.14em] text-white/60">
                          CÓDIGO DA SALA · {MULTIPLAYER_MODE_SPECS[mpSnapshot.room.mode].name}
                        </div>
                        <div className="font-mono-num text-3xl font-extrabold tracking-[0.22em] text-amber-300 mt-0.5">
                          {mpSnapshot.room.code}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard?.writeText(mpSnapshot.room?.code || '');
                          setMpCopied(true);
                          window.setTimeout(() => setMpCopied(false), 1800);
                        }}
                        className="px-3.5 py-2 bg-white/10 hover:bg-white/18 border border-white/25 text-xs font-display font-bold tracking-wider text-white rounded-sm cursor-pointer flex items-center gap-1.5"
                      >
                        {mpCopied ? (
                          <>
                            <Check className="w-3.5 h-3.5 text-emerald-300" />
                            <span className="text-emerald-300">COPIADO</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5" />
                            <span>COPIAR CÓDIGO</span>
                          </>
                        )}
                      </button>
                    </div>

                    <div>
                      <div className="text-[11px] font-display font-bold tracking-[0.12em] text-white/75 mb-2">
                        JOGADORES NA SALA ({mpSnapshot.room.players.length}/8)
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {mpSnapshot.room.players.map((p) => (
                          <div
                            key={p.id}
                            className="px-3 py-2 bg-black/40 border border-white/15 rounded-sm flex items-center justify-between gap-2"
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <span
                                className="w-3 h-3 rounded-full shrink-0 border border-white/40"
                                style={{ backgroundColor: p.color }}
                              />
                              <span className="text-sm font-semibold text-white truncate">
                                {p.nickname}
                                {p.id === mpSnapshot.playerId ? ' (Você)' : ''}
                              </span>
                            </div>
                            {p.isHost && (
                              <span className="text-[9px] font-display font-bold tracking-widest px-1.5 py-0.5 bg-amber-400/20 border border-amber-400/50 text-amber-300 shrink-0">
                                HOST
                              </span>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="pt-3 border-t border-white/12 flex flex-wrap items-center justify-between gap-3">
                      <button
                        type="button"
                        onClick={onLeaveMpRoom}
                        className="px-4 py-2 bg-white/8 hover:bg-red-500/20 border border-white/20 hover:border-red-400/50 text-xs font-display font-bold tracking-wider text-white/80 hover:text-red-200 rounded-sm cursor-pointer"
                      >
                        SAIR DA SALA
                      </button>

                      {mpSnapshot.room.hostId === mpSnapshot.playerId ? (
                        <button
                          type="button"
                          onClick={() => {
                            setMultiplayerOpen(false);
                            onStartMpMatch();
                          }}
                          className="px-5 py-2.5 bg-emerald-400 hover:bg-emerald-300 text-[#07140e] font-display text-sm font-extrabold tracking-[0.1em] rounded-sm cursor-pointer flex items-center gap-2"
                        >
                          <Play className="w-4 h-4 fill-current" />
                          <span>INICIAR PARTIDA</span>
                        </button>
                      ) : (
                        <div className="text-xs font-display tracking-wider text-amber-300/90 animate-pulse">
                          Aguardando o Host iniciar a partida...
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        <BottomControlsBar settings={hud.settings} gamepadConnected={hud.gamepadConnected} />
      </div>
    );
  }

  const isVictory = hud.phase === 'victory';

  return (
    <div className="fixed inset-0 z-20 flex items-center justify-center bg-[rgba(7,10,12,0.82)] p-6 select-none">
      <div className="relative w-full max-w-lg bg-[rgba(14,17,20,0.96)] border border-white/25 p-8 text-white shadow-2xl">
        <TapeStrip className="-top-1.5 right-5 rotate-[28deg]" />
        <TapeStrip className="-bottom-1.5 left-5 rotate-[28deg]" />

        <div
          className={`text-xs font-display font-semibold tracking-[0.18em] mb-1.5 ${
            isVictory ? 'text-emerald-300' : 'text-red-400'
          }`}
        >
          {isVictory ? 'MISSÃO CONCLUÍDA' : 'FIM DE JOGO'}
        </div>
        <h2 className="font-display text-3xl md:text-4xl font-bold text-white">
          {isVictory ? 'TODOS OS ALVOS DESTRUÍDOS!' : 'SEM MUNIÇÃO'}
        </h2>
        <p className="mt-2 text-sm text-white/75">
          {isVictory
            ? 'Excelente pontaria com a zarabatana de PVC! Você completou o Modo Tempo.'
            : 'Todos os dardos de papel acabaram antes de destruir os alvos restantes.'}
        </p>

        <div className="my-6 py-5 border-y border-white/12 grid grid-cols-2 sm:grid-cols-4 gap-4 text-center">
          <div>
            <div className="text-[11px] text-white/55">PONTUAÇÃO</div>
            <div className="font-mono-num text-xl font-bold text-amber-300 mt-1">
              {hud.score}
            </div>
          </div>
          <div>
            <div className="text-[11px] text-white/55">PRECISÃO</div>
            <div className="font-mono-num text-xl font-bold text-white mt-1">
              {accuracy}%
            </div>
          </div>
          <div>
            <div className="text-[11px] text-white/55">NO CENTRO</div>
            <div className="font-mono-num text-xl font-bold text-cyan-300 mt-1">
              {hud.bullseyes}
            </div>
          </div>
          <div>
            <div className="text-[11px] text-white/55">TEMPO</div>
            <div className="font-mono-num text-xl font-bold text-white mt-1">
              {formatTime(hud.elapsedSeconds)}
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-3">
          <button
            type="button"
            onMouseEnter={() => setEndFocusIdx(0)}
            onClick={onRestart}
            className={`w-full py-3.5 px-5 bg-[rgba(48,36,18,0.88)] hover:bg-[rgba(68,49,22,0.95)] border-2 border-amber-400 text-amber-300 font-display font-extrabold text-base tracking-[0.1em] transition-colors flex items-center justify-center gap-2.5 cursor-pointer ${
              hud.gamepadConnected && endFocusIdx === 0 ? 'ring-2 ring-amber-300' : ''
            }`}
          >
            <RotateCcw className="w-4 h-4" />
            <span>{isVictory ? '[ JOGAR NOVAMENTE ]' : '[ TENTAR NOVAMENTE ]'}</span>
          </button>
          <button
            type="button"
            onMouseEnter={() => setEndFocusIdx(1)}
            onClick={() => {
              setModeSelectOpen(false);
              onReturnToMenu();
            }}
            className={`w-full py-3 px-5 bg-[rgba(20,24,28,0.84)] hover:bg-[rgba(32,36,42,0.94)] border text-white/90 font-display font-bold text-sm tracking-[0.08em] transition-colors flex items-center justify-center gap-2 cursor-pointer ${
              hud.gamepadConnected && endFocusIdx === 1
                ? 'border-amber-400 ring-2 ring-amber-400/75'
                : 'border-white/25'
            }`}
          >
            <Home className="w-4 h-4" />
            <span>[ MENU PRINCIPAL ]</span>
          </button>
        </div>
      </div>
    </div>
  );
};
