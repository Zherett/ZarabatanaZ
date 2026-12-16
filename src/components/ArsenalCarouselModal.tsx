import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Heart, RotateCcw, Sparkles } from 'lucide-react';
import {
  AMMO_HOLDER_SPECS,
  ArsenalWeaponId,
  BAG_SPECS,
  BOOST_SPECS,
  GamepadNavAction,
  MOUTHPIECE_SPECS,
  SCISSORS_SPECS,
  WEAPON_SPECS,
  WeaponLevel,
  WorkshopCategory,
  WorkshopItemId,
} from '../game/types';

export type { ArsenalWeaponId, WorkshopCategory, WorkshopItemId };

interface WorkshopDisplayItem {
  id: WorkshopItemId;
  badge: string;
  shortLabel: string;
  title: string;
  subtitle: string;
  description: string;
  /** Weapons only */
  weaponStats?: {
    reachPct: number;
    stabilityPct: number;
    precisionPct: number;
    reloadPct: number;
    capacityLabel: string;
  };
  /** Enemies only */
  enemyHp?: number;
  /** Optional highlight tag for targets/items */
  highlightTag?: string;
}

function buildWeaponItems(): WorkshopDisplayItem[] {
  const levels: WeaponLevel[] = [1, 2, 3, 4, 5, 6, 7];
  const blowguns: WorkshopDisplayItem[] = levels.map((lvl) => {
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
      shortLabel: s.shortName,
      title: `NÍVEL ${lvl}: ${s.name}`,
      subtitle: `ZARABATANA DE PVC · ${s.lengthCm} CM`,
      description: s.description,
      weaponStats: {
        reachPct,
        stabilityPct,
        precisionPct,
        reloadPct,
        capacityLabel,
      },
    };
  });

  const karambit: WorkshopDisplayItem = {
    id: 'karambit',
    badge: 'CORPO A CORPO [1]',
    shortLabel: 'KARAMBIT',
    title: 'KARAMBIT DE PAPELÃO',
    subtitle: 'FACA ARTESANAL · +14% VELOCIDADE',
    description:
      'Lâmina curva feita de papelão ondulado e fita isolante preta. Gira no dedo ao sacar ou apertar [J].',
    weaponStats: {
      reachPct: 20,
      stabilityPct: 100,
      precisionPct: 95,
      reloadPct: 100,
      capacityLabel: 'CORPO A CORPO (INFINITA)',
    },
  };

  return [karambit, ...blowguns];
}

const ENEMY_ITEMS: WorkshopDisplayItem[] = [
  {
    id: 'enemy_single',
    badge: 'INIMIGO · 1 CANO',
    shortLabel: 'ROBÔ 1 CANO',
    title: 'ROBÔ DE PAPELÃO (1 CANO)',
    subtitle: 'INVASÃO ROBÓTICA · PATRULHEIRO',
    description: 'Tanque de papelão patrulheiro equipado com zarabatana simples de 1 disparo.',
    enemyHp: 2,
  },
  {
    id: 'enemy_spider',
    badge: 'INIMIGO · ARANHA',
    shortLabel: 'ROBÔ ARANHA',
    title: 'ROBÔ ARANHA (2 CANOS)',
    subtitle: 'INVASÃO ROBÓTICA · ESCALADOR',
    description: 'Ágil e veloz, escala muretas do pátio e dispara rajadas rápidas de 2 dardos.',
    enemyHp: 2,
  },
  {
    id: 'enemy_five',
    badge: 'INIMIGO · 5 CANOS',
    shortLabel: 'ROBÔ 5 CANOS',
    title: 'ROBÔ PESADO (5 CANOS)',
    subtitle: 'INVASÃO ROBÓTICA · ARTILHARIA',
    description: 'Chassi reforçado armado com feixe de 5 canos para fogo contínuo.',
    enemyHp: 3,
  },
  {
    id: 'enemy_boss',
    badge: 'CHEFE FINAL',
    shortLabel: 'ROBÔ CHEFE',
    title: 'ROBÔ CHEFE',
    subtitle: 'INVASÃO ROBÓTICA · CHEFE FINAL',
    description: 'Papelão kraft escuro blindado, alta velocidade e rajada pesada de 5 canos.',
    enemyHp: 10,
  },
];

const TARGET_ITEMS: WorkshopDisplayItem[] = [
  {
    id: 'target_standard',
    badge: 'ALVO CLÁSSICO',
    shortLabel: 'ALVO PADRÃO',
    title: 'ALVO PADRÃO (CIRCULAR)',
    subtitle: 'MODO TEMPO & MODO LIVRE',
    description:
      'Alvo circular com anéis concêntricos e centro bullseye. Disponível nos tamanhos Grande, Médio e Pequeno.',
    highlightTag: '1 ACERTO · BÔNUS BULLSEYE',
  },
  {
    id: 'target_balloon',
    badge: 'ALVO MÓVEL',
    shortLabel: 'BALÃO',
    title: 'BALÃO COM CARETA',
    subtitle: 'MODO LIVRE & MULTIPLAYER',
    description:
      'Balão flutuante que percorre o pátio; ao estourar, derruba dardos ou tiras de papel.',
    highlightTag: '1 ACERTO · DROPA SUPRIMENTOS',
  },
  {
    id: 'target_can',
    badge: 'ESTANDE DE TIRO',
    shortLabel: 'LATA',
    title: 'LATA "CONSERVAS ESPECIAIS"',
    subtitle: 'ESTANDE DE TIRO · SNIPER',
    description:
      'Lata metálica empilhável com física de queda e tombamento ao impacto do dardo.',
    highlightTag: '1 ACERTO · FÍSICA DE QUEDA',
  },
  {
    id: 'target_bottle',
    badge: 'NOVO ALVO · VIDRO',
    shortLabel: 'GARRAFA',
    title: 'GARRAFA DE VIDRO (J HOME GUARANÁ)',
    subtitle: 'ESTANDE DE TIRO · QUEBRÁVEL',
    description:
      'Garrafa de vidro âmbar vazia e sem tampa. Estilhaça em cacos no gargalo ou no corpo ao ser atingida.',
    highlightTag: '1 ACERTO · QUEBRA EM CACOS',
  },
  {
    id: 'target_drone',
    badge: 'ALVO AÉREO',
    shortLabel: 'DRONE',
    title: 'DRONE DE SUPRIMENTOS',
    subtitle: 'MODO LIVRE & ARENA',
    description:
      'Drone voador que sobrevoa o pátio; derrubá-lo garante pontos extras e queda de suprimentos.',
    highlightTag: '1 ACERTO · ALVO AÉREO',
  },
];

const WORKSHOP_ITEMS: WorkshopDisplayItem[] = [
  {
    id: 'item_bag_1',
    badge: 'BOLSA · NV. 1',
    shortLabel: 'BOLSA NV.1',
    title: BAG_SPECS[1].name,
    subtitle: 'SACOLA DE SUPERMERCADO · INVENTÁRIO NV. 1',
    description: BAG_SPECS[1].description,
    highlightTag: '15 DARDOS · 10 FOLHAS · 20 TIRAS',
  },
  {
    id: 'item_bag_2',
    badge: 'BOLSA · NV. 2',
    shortLabel: 'BOLSA NV.2',
    title: BAG_SPECS[2].name,
    subtitle: 'MOCHILA TRANSVERSAL · INVENTÁRIO NV. 2',
    description: BAG_SPECS[2].description,
    highlightTag: '18 DARDOS · 12 FOLHAS · 24 TIRAS',
  },
  {
    id: 'item_bag_3',
    badge: 'BOLSA · NV. 3',
    shortLabel: 'BOLSA NV.3',
    title: BAG_SPECS[3].name,
    subtitle: 'MOCHILA ESCOLAR · INVENTÁRIO NV. 3',
    description: BAG_SPECS[3].description,
    highlightTag: '21 DARDOS · 14 FOLHAS · 28 TIRAS',
  },
  {
    id: 'item_dart',
    badge: 'MUNIÇÃO',
    shortLabel: 'DARDO',
    title: 'DARDO DE PAPEL',
    subtitle: 'MUNIÇÃO PRINCIPAL DAS ZARABATANAS',
    description:
      'Cone de papel enrolado à mão. Pode ser coletado no chão, em baús ou fabricado na bancada de craft.',
    highlightTag: 'MUNIÇÃO PRINCIPAL',
  },
  {
    id: 'item_ammo_crate',
    badge: 'SUPRIMENTO',
    shortLabel: 'CAIXA +10',
    title: 'CAIXA DE BALAS (+10 DARDOS)',
    subtitle: 'DROP DE ROBÔS E BAÚS',
    description:
      'Caixa de papelão aberta cheia de dardos de papel enrolados, encontrada em robôs derrotados ou baús na Invasão Robótica.',
    highlightTag: '+10 DARDOS NA RESERVA',
  },
  {
    id: 'item_quiver',
    badge: 'ACESSÓRIO',
    shortLabel: 'PORTA +3',
    title: AMMO_HOLDER_SPECS.quiver.name,
    subtitle: 'SUPORTE LATERAL PARA ZARABATANAS',
    description: AMMO_HOLDER_SPECS.quiver.description,
    highlightTag: '+3 DARDOS · RECARGA +20%',
  },
  {
    id: 'item_drum',
    badge: 'ACESSÓRIO',
    shortLabel: 'TAMBOR +6',
    title: AMMO_HOLDER_SPECS.drum.name,
    subtitle: 'SUPORTE CIRCULAR DE 6 CANOS',
    description: AMMO_HOLDER_SPECS.drum.description,
    highlightTag: '+6 DARDOS · MIRA -25%',
  },
  {
    id: 'item_bocal_1',
    badge: 'BOCAL · NV. 1',
    shortLabel: 'BOCAL NV.1',
    title: MOUTHPIECE_SPECS[1].name,
    subtitle: 'ACABAMENTO EM PVC MARROM',
    description: MOUTHPIECE_SPECS[1].description,
    highlightTag: '+10% SOPRO · -17% QUEDA',
  },
  {
    id: 'item_bocal_2',
    badge: 'BOCAL · NV. 2',
    shortLabel: 'BOCAL NV.2',
    title: MOUTHPIECE_SPECS[2].name,
    subtitle: 'PVC MARROM COM BORDA DE FITA PRETA',
    description: MOUTHPIECE_SPECS[2].description,
    highlightTag: '+20% SOPRO · -32% QUEDA',
  },
  {
    id: 'item_bocal_3',
    badge: 'BOCAL · NV. 3',
    shortLabel: 'BOCAL NV.3',
    title: MOUTHPIECE_SPECS[3].name,
    subtitle: '100% REVESTIDO EM FITA ISOLANTE PRETA',
    description: MOUTHPIECE_SPECS[3].description,
    highlightTag: '+30% SOPRO · -44% QUEDA',
  },
  {
    id: 'item_sheet',
    badge: 'CRAFT',
    shortLabel: 'FOLHA A4',
    title: 'FOLHA DE PAPEL (A4)',
    subtitle: 'MATÉRIA-PRIMA DE FABRICAÇÃO',
    description:
      'Encontrada pelo mapa e em baús. Leve até uma mesa de bar (bancada) para cortar em 4 tiras de papel.',
    highlightTag: '1 FOLHA → 4 TIRAS',
  },
  {
    id: 'item_strips',
    badge: 'CRAFT',
    shortLabel: 'TIRAS',
    title: 'TIRAS DE PAPEL',
    subtitle: 'MATERIAL PRONTO PARA ENROLAR',
    description:
      'Obtidas cortando folhas ou estourando balões. Cada tira enrolada na bancada vira 1 dardo de papel.',
    highlightTag: '1 TIRA → 1 DARDO',
  },
  {
    id: 'item_scissors_1',
    badge: 'FERRAMENTA · NV. 1',
    shortLabel: 'TESOURA 1',
    title: SCISSORS_SPECS[1].name,
    subtitle: 'CORTE DE FOLHAS NA BANCADA',
    description: SCISSORS_SPECS[1].description,
    highlightTag: `CORTE: ${SCISSORS_SPECS[1].cutDurationNormal.toFixed(1)}s`,
  },
  {
    id: 'item_scissors_2',
    badge: 'FERRAMENTA · NV. 2',
    shortLabel: 'TESOURA 2',
    title: SCISSORS_SPECS[2].name,
    subtitle: 'CORTE RÁPIDO NA BANCADA',
    description: SCISSORS_SPECS[2].description,
    highlightTag: `CORTE: ${SCISSORS_SPECS[2].cutDurationNormal.toFixed(2)}s`,
  },
  {
    id: 'item_scissors_3',
    badge: 'FERRAMENTA · NV. 3',
    shortLabel: 'TESOURA 3',
    title: SCISSORS_SPECS[3].name,
    subtitle: 'VELOCIDADE MÁXIMA DE CORTE',
    description: SCISSORS_SPECS[3].description,
    highlightTag: `CORTE: ${SCISSORS_SPECS[3].cutDurationNormal.toFixed(1)}s`,
  },
  {
    id: 'item_boost_stamina',
    badge: 'BUFF · 2 MIN',
    shortLabel: 'ESTAMINA',
    title: BOOST_SPECS.stamina.name,
    subtitle: 'ENERGÉTICO DE MOVIMENTAÇÃO',
    description: BOOST_SPECS.stamina.description,
    highlightTag: 'DURAÇÃO: 120 SEGUNDOS',
  },
  {
    id: 'item_boost_combat',
    badge: 'BUFF · 2 MIN',
    shortLabel: 'AGILIDADE',
    title: BOOST_SPECS.combat.name,
    subtitle: 'MELHORIA DE COMBATE',
    description: BOOST_SPECS.combat.description,
    highlightTag: 'DURAÇÃO: 120 SEGUNDOS',
  },
  {
    id: 'item_boost_craft',
    badge: 'BUFF · 2 MIN',
    shortLabel: 'CRAFT ÁGIL',
    title: BOOST_SPECS.craft.name,
    subtitle: 'MELHORIA DE FABRICAÇÃO',
    description: BOOST_SPECS.craft.description,
    highlightTag: 'DURAÇÃO: 120 SEGUNDOS',
  },
  {
    id: 'item_health_pack',
    badge: 'BUFF · CURA',
    shortLabel: 'VIDA +20',
    title: 'BUFF DE VIDA (+20 HP)',
    subtitle: 'DROP DE RECUPERAÇÃO EM COMBATE',
    description:
      'Item vermelho que dropa nos modos com mecânica de vida (Invasão Robótica) e restaura +20 HP imediatamente.',
    highlightTag: '+20 HP INSTANTÂNEO',
  },
  {
    id: 'item_brown_capy',
    badge: 'CONSUMÍVEL · 2 MIN',
    shortLabel: 'BROWN CAPY',
    title: BOOST_SPECS.brown_capy.name,
    subtitle: 'BEBIDA ENERGÉTICA 355 ML · COM TAURINA',
    description: BOOST_SPECS.brown_capy.description,
    highlightTag: 'ESTAMINA CONGELADA · +25% FORÇA/ALCANCE · -30% RECARGA',
  },
  {
    id: 'item_pobrickers',
    badge: 'CONSUMÍVEL · 2 MIN',
    shortLabel: 'POBRICKERS',
    title: BOOST_SPECS.pobrickers.name,
    subtitle: 'BARRA DE CHOCOLATE 45 G · CARAMELO E AMENDOIM',
    description: BOOST_SPECS.pobrickers.description,
    highlightTag: '+25 HP INSTANTÂNEO · +2 HP/S POR 2 MIN',
  },
];

const WEAPON_ITEMS = buildWeaponItems();

const CATEGORY_META: Record<
  WorkshopCategory,
  { title: string; subtitle: string; items: WorkshopDisplayItem[] }
> = {
  weapons: {
    title: 'ARSENAL',
    subtitle: 'INSPECIONE TODAS AS ARMAS DO JOGO EM 3D',
    items: WEAPON_ITEMS,
  },
  enemies: {
    title: 'INIMIGOS',
    subtitle: 'INSPECIONE TODOS OS ROBÔS E SUAS VIDAS EM 3D',
    items: ENEMY_ITEMS,
  },
  targets: {
    title: 'ALVOS',
    subtitle: 'INSPECIONE TODOS OS ALVOS DO JOGO EM 3D',
    items: TARGET_ITEMS,
  },
  items: {
    title: 'ITENS',
    subtitle: 'MOCHILA, DARDOS, ACESSÓRIOS, FERRAMENTAS E BUFFS EM 3D',
    items: WORKSHOP_ITEMS,
  },
};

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
  onSelectWeapon: (id: WorkshopItemId, slideDir?: -1 | 0 | 1) => void;
  onSetDragging: (dragging: boolean) => void;
  onRotate: (dx: number, dy: number) => void;
  onResetRotation: () => void;
}

interface ArsenalCarouselModalProps {
  category?: WorkshopCategory;
  initialWeapon: WeaponLevel;
  onClose: () => void;
  onSelectMenuWeapon: (level: WeaponLevel) => void;
  subscribeGamepadNav: (listener: (action: GamepadNavAction) => void) => () => void;
  onPlayMenuNavSound: (isConfirm?: boolean) => void;
  stageControls: ArsenalStageControls;
}

export const ArsenalCarouselModal: React.FC<ArsenalCarouselModalProps> = ({
  category = 'weapons',
  initialWeapon,
  onClose,
  onSelectMenuWeapon,
  subscribeGamepadNav,
  onPlayMenuNavSound,
  stageControls,
}) => {
  const meta = CATEGORY_META[category];
  const items = meta.items;

  const initialIdx = useMemo(() => {
    if (category === 'weapons') {
      return Math.max(
        0,
        items.findIndex((item) => item.id === initialWeapon),
      );
    }
    return 0;
  }, [category, items, initialWeapon]);

  const [selectedIdx, setSelectedIdx] = useState(initialIdx);
  const [equippedMenuWeapon, setEquippedMenuWeapon] = useState<WeaponLevel>(initialWeapon);

  const selectedIdxRef = useRef(selectedIdx);
  selectedIdxRef.current = selectedIdx;

  const dragRef = useRef({ dragging: false, lastX: 0, lastY: 0 });

  const safeIdx = Math.min(selectedIdx, items.length - 1);
  const currentItem = items[safeIdx];
  const prevItem = items[(safeIdx - 1 + items.length) % items.length];
  const nextItem = items[(safeIdx + 1) % items.length];

  // Reset index and sync 3D stage whenever category changes or component mounts
  useEffect(() => {
    setSelectedIdx(initialIdx);
    stageControls.onSelectWeapon(items[initialIdx].id, 0);
  }, [initialIdx, items, stageControls]);

  const stepCarousel = useCallback(
    (delta: -1 | 1) => {
      onPlayMenuNavSound(false);
      const nextIdx = (selectedIdxRef.current + delta + items.length) % items.length;
      setSelectedIdx(nextIdx);
      stageControls.onSelectWeapon(items[nextIdx].id, delta);
    },
    [items, onPlayMenuNavSound, stageControls],
  );

  // Keyboard & Gamepad navigation inside 3D Workshop Showcase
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
        const item = items[selectedIdxRef.current];
        if (typeof item.id === 'number') {
          onPlayMenuNavSound(true);
          setEquippedMenuWeapon(item.id);
          onSelectMenuWeapon(item.id);
        }
      }
    });
  }, [items, subscribeGamepadNav, onClose, onSelectMenuWeapon, onPlayMenuNavSound, stepCarousel]);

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
              {meta.title}
            </h2>
            <p className="text-[10px] tracking-[0.12em] text-white/65">{meta.subtitle}</p>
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
            {safeIdx + 1} / {items.length}
          </div>
        </div>
      </div>

      {/* CENTER-TOP TITLE BANNER */}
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

      {/* LEFT / RIGHT CAROUSEL ARROWS + SIDE LABELS */}
      <div className="relative z-10 pointer-events-none flex-1 flex items-center justify-between px-4 md:px-10">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => stepCarousel(-1)}
            aria-label="Item anterior"
            className="pointer-events-auto w-12 h-14 bg-black/75 hover:bg-amber-400/20 border border-white/30 hover:border-amber-400 text-white hover:text-amber-300 rounded-sm cursor-pointer flex items-center justify-center transition-all shadow-lg"
          >
            <ChevronLeft className="w-7 h-7" />
          </button>
          <div className="hidden md:block px-2.5 py-1 bg-black/70 border border-white/15 rounded-sm text-[10px] font-display font-bold tracking-wider text-white/75">
            {prevItem.badge}: {prevItem.shortLabel}
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="hidden md:block px-2.5 py-1 bg-black/70 border border-white/15 rounded-sm text-[10px] font-display font-bold tracking-wider text-white/75">
            {nextItem.badge}: {nextItem.shortLabel}
          </div>
          <button
            type="button"
            onClick={() => stepCarousel(1)}
            aria-label="Próximo item"
            className="pointer-events-auto w-12 h-14 bg-black/75 hover:bg-amber-400/20 border border-white/30 hover:border-amber-400 text-white hover:text-amber-300 rounded-sm cursor-pointer flex items-center justify-center transition-all shadow-lg"
          >
            <ChevronRight className="w-7 h-7" />
          </button>
        </div>
      </div>

      {/* BOTTOM DETAILS PANEL + CAROUSEL DOTS */}
      <div className="relative z-10 pointer-events-none flex flex-col items-center px-4 pb-4 gap-2">
        <div className="pointer-events-auto w-full max-w-md bg-[rgba(12,15,19,0.92)] border border-white/25 rounded-sm p-3.5 shadow-2xl space-y-2.5">
          <div className="flex items-center justify-between border-b border-white/12 pb-1">
            <span className="font-display text-xs font-extrabold tracking-[0.16em] text-white">
              {category === 'weapons'
                ? 'ATRIBUTOS'
                : category === 'enemies'
                  ? 'ATRIBUTOS DO INIMIGO'
                  : 'DESCRIÇÃO'}
            </span>
            <span className="text-[10px] text-white/55">Arraste na tela para girar em 3D</span>
          </div>

          {currentItem.weaponStats && (
            <>
              <div className="space-y-1.5">
                <SegmentedBar label="ALCANCE" pct={currentItem.weaponStats.reachPct} />
                <SegmentedBar label="ESTABILIDADE" pct={currentItem.weaponStats.stabilityPct} />
                <SegmentedBar label="PRECISÃO" pct={currentItem.weaponStats.precisionPct} />
                <SegmentedBar label="RECARGA" pct={currentItem.weaponStats.reloadPct} />
              </div>

              <div className="pt-1 flex items-center justify-between text-[11px] border-t border-white/10">
                <span className="font-display font-bold tracking-[0.12em] text-white/70">
                  CAPACIDADE
                </span>
                <span className="font-mono-num font-bold text-amber-200">
                  {currentItem.weaponStats.capacityLabel}
                </span>
              </div>
            </>
          )}

          {currentItem.enemyHp !== undefined && (
            <div className="flex items-center justify-between py-1.5 px-3 bg-red-500/12 border border-red-400/35 rounded-sm">
              <span className="font-display text-xs font-bold tracking-[0.14em] text-red-200 flex items-center gap-1.5">
                <Heart className="w-3.5 h-3.5 text-red-400 fill-red-400/40" />
                <span>QUANTIDADE DE VIDAS</span>
              </span>
              <span className="font-mono-num text-sm font-black text-red-300">
                {currentItem.enemyHp} {currentItem.enemyHp === 1 ? 'VIDA' : 'VIDAS'}
              </span>
            </div>
          )}

          {currentItem.highlightTag && (
            <div className="flex items-center justify-between py-1 px-2.5 bg-amber-400/10 border border-amber-400/30 rounded-sm text-[11px]">
              <span className="font-display font-bold tracking-[0.12em] text-white/70">
                {currentItem.badge}
              </span>
              <span className="font-mono-num font-bold text-amber-300">
                {currentItem.highlightTag}
              </span>
            </div>
          )}

          <p className="text-[11px] leading-relaxed text-white/80">{currentItem.description}</p>

          {category === 'weapons' && (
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
          )}
        </div>

        {/* Quick-jump dots */}
        <div className="pointer-events-auto flex items-center gap-1.5 px-3 py-1.5 bg-black/75 border border-white/15 rounded-full max-w-full overflow-x-auto">
          {items.map((item, idx) => (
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
              className={`h-2 rounded-full transition-all cursor-pointer shrink-0 ${
                idx === safeIdx ? 'w-6 bg-amber-400' : 'w-2 bg-white/30 hover:bg-white/60'
              }`}
            />
          ))}
        </div>
      </div>
    </div>
  );
};
