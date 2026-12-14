import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, RotateCcw, Sparkles } from 'lucide-react';
import { ArsenalWeaponId, GamepadNavAction, WEAPON_SPECS, WeaponLevel } from '../game/types';

export type { ArsenalWeaponId };

interface ArsenalItem {
  id: ArsenalWeaponId;
  badge: string;
  title: string;
  subtitle: string;
  description: string;
  reachPct: number;
  stabilityPct: number;
  precisionPct: number;
  reloadPct: number;
  capacityLabel: string;
  supportsAttachments: boolean;
}

function buildArsenalItems(): ArsenalItem[] {
  const levels: WeaponLevel[] = [1, 2, 3, 4, 5, 6, 7];
  const blowguns: ArsenalItem[] = levels.map((lvl) => {
    const s = WEAPON_SPECS[lvl];
    const reachPct = Math.round(Math.min(100, Math.max(25, ((s.dartSpeed - 14) / 68) * 100)));
    const stabilityPct = Math.round(
      Math.min(100, Math.max(25, (1 - (s.swayAmount - 0.002) / 0.017) * 100)),
    );
    const precisionPct = Math.round(
      Math.min(100, Math.max(30, (1 - (s.crosshairSpread - 3) / 23) * 100)),
    );
    const reloadPct = Math.round(
      Math.min(100, Math.max(25, (1 - (s.reloadTime - 0.6) / 1.35) * 100)),
    );
    const capacityLabel =
      s.capacity === 1
        ? '1 DARDO (+3/+6 COM ACESSÓRIO)'
        : s.supportsAttachments
          ? `${s.capacity} DARDOS (+3/+6 COM ACESSÓRIO)`
          : `${s.capacity} DARDOS (SEM ACESSÓRIOS)`;

    return {
      id: lvl,
      badge: `NÍVEL ${lvl}`,
      title: `NÍVEL ${lvl}: ${s.name}`,
      subtitle: `ZARABATANA DE PVC · ${s.lengthCm} CM`,
      description: s.description,
      reachPct,
      stabilityPct,
      precisionPct,
      reloadPct,
      capacityLabel,
      supportsAttachments: s.supportsAttachments,
    };
  });

  const karambit: ArsenalItem = {
    id: 'karambit',
    badge: 'CORPO A CORPO [1]',
    title: 'KARAMBIT DE PAPELÃO',
    subtitle: 'FACA ARTESANAL · +14% VELOCIDADE',
    description:
      'Lâmina curva feita de papelão ondulado e fita isolante preta. Gira no dedo ao sacar ou apertar [J].',
    reachPct: 20,
    stabilityPct: 100,
    precisionPct: 95,
    reloadPct: 100,
    capacityLabel: 'CORPO A CORPO (INFINITA)',
    supportsAttachments: false,
  };

  return [karambit, ...blowguns];
}

const ARSENAL_ITEMS = buildArsenalItems();

const SegmentedBar: React.FC<{ label: string; pct: number }> = ({ label, pct }) => {
  const filledCount = Math.max(1, Math.min(10, Math.round(pct / 10)));
  return (
    <div className="flex items-center justify-between gap-3 text-[11px]">
      <span className="font-display font-bold tracking-[0.12em] text-white/75 w-28 shrink-0">
        {label}
      </span>
      <div className="flex items-center gap-1 flex-1">
        {Array.from({ length: 10 }).map((_, idx) => (
          <span
            key={idx}
            className={`h-2 flex-1 rounded-[1px] transition-colors ${
              idx < filledCount
                ? 'bg-amber-300 shadow-[0_0_6px_rgba(252,211,77,0.4)]'
                : 'bg-white/15'
            }`}
          />
        ))}
      </div>
      <span className="font-mono-num font-bold text-amber-200 w-9 text-right shrink-0">
        {pct}%
      </span>
    </div>
  );
};

export interface ArsenalStageControls {
  onSelectWeapon: (id: ArsenalWeaponId, slideDir?: -1 | 0 | 1) => void;
  onSetDragging: (dragging: boolean) => void;
  onRotate: (dx: number, dy: number) => void;
  onResetRotation: () => void;
}

interface ArsenalCarouselModalProps {
  initialWeapon: WeaponLevel;
  onClose: () => void;
  onSelectMenuWeapon: (level: WeaponLevel) => void;
  subscribeGamepadNav: (listener: (action: GamepadNavAction) => void) => () => void;
  onPlayMenuNavSound: (isConfirm?: boolean) => void;
  stageControls: ArsenalStageControls;
}

export const ArsenalCarouselModal: React.FC<ArsenalCarouselModalProps> = ({
  initialWeapon,
  onClose,
  onSelectMenuWeapon,
  subscribeGamepadNav,
  onPlayMenuNavSound,
  stageControls,
}) => {
  const initialIdx = Math.max(
    0,
    ARSENAL_ITEMS.findIndex((item) => item.id === initialWeapon),
  );
  const [selectedIdx, setSelectedIdx] = useState(initialIdx);
  const [equippedMenuWeapon, setEquippedMenuWeapon] = useState<WeaponLevel>(initialWeapon);

  const selectedIdxRef = useRef(selectedIdx);
  selectedIdxRef.current = selectedIdx;

  const dragRef = useRef({ dragging: false, lastX: 0, lastY: 0 });

  const currentItem = ARSENAL_ITEMS[selectedIdx];
  const prevItem = ARSENAL_ITEMS[(selectedIdx - 1 + ARSENAL_ITEMS.length) % ARSENAL_ITEMS.length];
  const nextItem = ARSENAL_ITEMS[(selectedIdx + 1) % ARSENAL_ITEMS.length];

  // Ensure initial weapon is synced to the shared GameEngine Arsenal stage on mount
  useEffect(() => {
    stageControls.onSelectWeapon(ARSENAL_ITEMS[initialIdx].id, 0);
  }, [initialIdx, stageControls]);

  const stepCarousel = useCallback(
    (delta: -1 | 1) => {
      onPlayMenuNavSound(false);
      const nextIdx = (selectedIdxRef.current + delta + ARSENAL_ITEMS.length) % ARSENAL_ITEMS.length;
      setSelectedIdx(nextIdx);
      stageControls.onSelectWeapon(ARSENAL_ITEMS[nextIdx].id, delta);
    },
    [onPlayMenuNavSound, stageControls],
  );

  // Keyboard & Gamepad navigation inside Arsenal
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Escape') {
        e.preventDefault();
        onPlayMenuNavSound(false);
        onClose();
      } else if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
        e.preventDefault();
        stepCarousel(-1);
      } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
        e.preventDefault();
        stepCarousel(1);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose, onPlayMenuNavSound, stepCarousel]);

  useEffect(() => {
    return subscribeGamepadNav((action) => {
      if (action === 'back' || action === 'menu') {
        onPlayMenuNavSound(false);
        onClose();
      } else if (action === 'left') {
        stepCarousel(-1);
      } else if (action === 'right') {
        stepCarousel(1);
      } else if (action === 'confirm') {
        const item = ARSENAL_ITEMS[selectedIdxRef.current];
        if (typeof item.id === 'number') {
          onPlayMenuNavSound(true);
          setEquippedMenuWeapon(item.id);
          onSelectMenuWeapon(item.id);
        }
      }
    });
  }, [subscribeGamepadNav, onClose, onSelectMenuWeapon, onPlayMenuNavSound, stepCarousel]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    dragRef.current.dragging = true;
    dragRef.current.lastX = e.clientX;
    dragRef.current.lastY = e.clientY;
    stageControls.onSetDragging(true);
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current.dragging) return;
    const dx = e.clientX - dragRef.current.lastX;
    const dy = e.clientY - dragRef.current.lastY;
    dragRef.current.lastX = e.clientX;
    dragRef.current.lastY = e.clientY;
    stageControls.onRotate(dx, dy);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    dragRef.current.dragging = false;
    stageControls.onSetDragging(false);
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // ignore
    }
  };

  const isBlowgun = typeof currentItem.id === 'number';
  const isEquippedInMenu = isBlowgun && currentItem.id === equippedMenuWeapon;

  return (
    <div className="fixed inset-0 z-30 pointer-events-auto flex flex-col justify-between select-none">
      {/* Lightweight vignette + interactive drag surface over the shared GameEngine WebGL canvas */}
      <div
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        className="absolute inset-0 cursor-grab active:cursor-grabbing bg-[radial-gradient(circle_at_50%_40%,rgba(251,191,36,0.06)_0%,rgba(8,10,14,0.22)_58%,rgba(5,7,10,0.68)_100%)]"
      />

      {/* TOP HEADER BAR */}
      <div className="relative z-10 pointer-events-none flex items-center justify-between gap-4 px-6 md:px-10 pt-8">
        <div className="pointer-events-auto flex items-center gap-4">
          <button
            type="button"
            onClick={() => {
              onPlayMenuNavSound(false);
              onClose();
            }}
            className="px-4 py-2 bg-black/75 hover:bg-black/90 border border-white/30 hover:border-amber-400/70 text-white font-display text-xs font-bold tracking-[0.14em] rounded-sm cursor-pointer flex items-center gap-1.5 transition-colors"
          >
            <ChevronLeft className="w-4 h-4" />
            <span>VOLTAR</span>
          </button>
          <div>
            <h2 className="font-display text-lg md:text-xl font-extrabold tracking-[0.12em] text-white leading-tight">
              ARSENAL
            </h2>
            <p className="text-[10px] tracking-[0.12em] text-white/65">
              INSPECIONE TODAS AS ARMAS DO JOGO EM 3D
            </p>
          </div>
        </div>

        <div className="pointer-events-auto flex items-center gap-2.5">
          <button
            type="button"
            onClick={stageControls.onResetRotation}
            title="Centralizar ângulo 3D"
            className="px-3 py-1.5 bg-black/65 hover:bg-black/85 border border-white/20 text-white/80 hover:text-amber-300 text-[11px] font-display font-bold tracking-wider rounded-sm cursor-pointer flex items-center gap-1.5"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">RECENTRAR 3D</span>
          </button>
          <div className="px-3.5 py-1.5 bg-black/75 border border-amber-400/35 rounded-sm font-mono-num text-xs font-bold text-amber-300">
            {selectedIdx + 1} / {ARSENAL_ITEMS.length}
          </div>
        </div>
      </div>

      {/* CENTER-TOP WEAPON TITLE BANNER */}
      <div className="relative z-10 pointer-events-none flex flex-col items-center mt-1 px-4">
        <div className="px-6 py-2 bg-[rgba(14,16,20,0.88)] border border-white/25 shadow-xl rounded-sm text-center">
          <div className="font-display text-base md:text-xl font-extrabold tracking-[0.08em] text-white">
            {currentItem.title}
          </div>
          <div className="text-[11px] font-display tracking-[0.16em] text-amber-300/90 mt-0.5">
            {currentItem.subtitle}
          </div>
        </div>
      </div>

      {/* LEFT / RIGHT CAROUSEL ARROWS + SIDE WEAPON LABELS */}
      <div className="relative z-10 pointer-events-none flex-1 flex items-center justify-between px-4 md:px-10">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => stepCarousel(-1)}
            aria-label="Arma anterior"
            className="pointer-events-auto w-12 h-14 bg-black/75 hover:bg-amber-400/20 border border-white/30 hover:border-amber-400 text-white hover:text-amber-300 rounded-sm cursor-pointer flex items-center justify-center transition-all shadow-lg"
          >
            <ChevronLeft className="w-7 h-7" />
          </button>
          <div className="hidden md:block px-2.5 py-1 bg-black/70 border border-white/15 rounded-sm text-[10px] font-display font-bold tracking-wider text-white/75">
            {prevItem.badge}: {prevItem.id === 'karambit' ? 'KARAMBIT' : WEAPON_SPECS[prevItem.id].shortName}
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="hidden md:block px-2.5 py-1 bg-black/70 border border-white/15 rounded-sm text-[10px] font-display font-bold tracking-wider text-white/75">
            {nextItem.badge}: {nextItem.id === 'karambit' ? 'KARAMBIT' : WEAPON_SPECS[nextItem.id].shortName}
          </div>
          <button
            type="button"
            onClick={() => stepCarousel(1)}
            aria-label="Próxima arma"
            className="pointer-events-auto w-12 h-14 bg-black/75 hover:bg-amber-400/20 border border-white/30 hover:border-amber-400 text-white hover:text-amber-300 rounded-sm cursor-pointer flex items-center justify-center transition-all shadow-lg"
          >
            <ChevronRight className="w-7 h-7" />
          </button>
        </div>
      </div>

      {/* BOTTOM ATTRIBUTES PANEL + EQUIP / CAROUSEL DOTS */}
      <div className="relative z-10 pointer-events-none flex flex-col items-center px-4 pb-4 gap-2">
        <div className="pointer-events-auto w-full max-w-md bg-[rgba(12,15,19,0.92)] border border-white/25 rounded-sm p-3.5 shadow-2xl space-y-2">
          <div className="flex items-center justify-between border-b border-white/12 pb-1">
            <span className="font-display text-xs font-extrabold tracking-[0.16em] text-white">
              ATRIBUTOS
            </span>
            <span className="text-[10px] text-white/55">Arraste na tela para girar em 3D</span>
          </div>

          <div className="space-y-1.5">
            <SegmentedBar label="ALCANCE" pct={currentItem.reachPct} />
            <SegmentedBar label="ESTABILIDADE" pct={currentItem.stabilityPct} />
            <SegmentedBar label="PRECISÃO" pct={currentItem.precisionPct} />
            <SegmentedBar label="RECARGA" pct={currentItem.reloadPct} />
          </div>

          <div className="pt-1 flex items-center justify-between text-[11px] border-t border-white/10">
            <span className="font-display font-bold tracking-[0.12em] text-white/70">
              CAPACIDADE
            </span>
            <span className="font-mono-num font-bold text-amber-200">
              {currentItem.capacityLabel}
            </span>
          </div>

          <p className="text-[11px] leading-snug text-white/70">{currentItem.description}</p>

          <div className="pt-0.5 flex items-center justify-center gap-2.5">
            {isBlowgun ? (
              <button
                type="button"
                onClick={() => {
                  onPlayMenuNavSound(true);
                  const lvl = currentItem.id as WeaponLevel;
                  setEquippedMenuWeapon(lvl);
                  onSelectMenuWeapon(lvl);
                }}
                className={`px-5 py-1.5 font-display text-xs font-extrabold tracking-[0.12em] rounded-sm cursor-pointer transition-colors flex items-center gap-1.5 ${
                  isEquippedInMenu
                    ? 'bg-emerald-500/25 border border-emerald-400 text-emerald-200'
                    : 'bg-amber-400 hover:bg-amber-300 text-[#12100c]'
                }`}
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>{isEquippedInMenu ? 'EXIBIDA NO MENU' : 'EXIBIR NO MENU'}</span>
              </button>
            ) : (
              <span className="px-4 py-1.5 bg-white/10 border border-white/20 text-[10px] font-display font-bold tracking-[0.12em] text-white/75 rounded-sm">
                EQUIPADA NO SLOT [1]
              </span>
            )}
          </div>
        </div>

        {/* Quick-jump dots for all 8 weapons */}
        <div className="pointer-events-auto flex items-center gap-1.5 px-3 py-1.5 bg-black/75 border border-white/15 rounded-full">
          {ARSENAL_ITEMS.map((item, idx) => (
            <button
              key={String(item.id)}
              type="button"
              onClick={() => {
                onPlayMenuNavSound(false);
                const dir = idx > selectedIdxRef.current ? 1 : idx < selectedIdxRef.current ? -1 : 0;
                setSelectedIdx(idx);
                stageControls.onSelectWeapon(item.id, dir);
              }}
              title={item.title}
              className={`h-2 rounded-full transition-all cursor-pointer ${
                idx === selectedIdx ? 'w-6 bg-amber-400' : 'w-2 bg-white/30 hover:bg-white/60'
              }`}
            />
          ))}
        </div>
      </div>
    </div>
  );
};
