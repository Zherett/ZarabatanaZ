import React, { useEffect, useState } from 'react';
import {
  Clock,
  Compass,
  Crosshair,
  Play,
  ShieldAlert,
  Swords,
  Volume2,
  X,
} from 'lucide-react';
import { GameMode, ROBOT_DIFFICULTY_SPECS, RobotDifficulty } from '../game/types';
import {
  DartTargetEmblem,
  KarambitSilhouette,
  PaperDartDiagonalIcon,
  PaperSheetIcon,
  WeaponSilhouette,
} from './WeaponIcons';

const SKIP_BRIEFING_PREFIX = 'zarabatanaz_skip_briefing_v1_';

export function isModeBriefingSkipped(mode: GameMode): boolean {
  try {
    return window.localStorage.getItem(`${SKIP_BRIEFING_PREFIX}${mode}`) === '1';
  } catch {
    return false;
  }
}

export function setModeBriefingSkipped(mode: GameMode, skip: boolean): void {
  try {
    if (skip) {
      window.localStorage.setItem(`${SKIP_BRIEFING_PREFIX}${mode}`, '1');
    } else {
      window.localStorage.removeItem(`${SKIP_BRIEFING_PREFIX}${mode}`);
    }
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}

interface BriefingItemCard {
  name: string;
  note: string;
  renderVisual: () => React.ReactNode;
}

interface ModeBriefingConfig {
  title: string;
  badge: string;
  scheduleTag: string;
  accentText: string;
  accentBorder: string;
  accentBgSoft: string;
  accentBtn: string;
  accentGlow: string;
  icon: React.ReactNode;
  rules: string[];
  loot: string[];
  items: BriefingItemCard[];
}

const baseUrl =
  (import.meta as unknown as { env?: { BASE_URL?: string } }).env?.BASE_URL ?? '/';
const normalizedBase = baseUrl.endsWith('/') ? baseUrl : `${baseUrl}/`;

/** Compact stylized SVG icons for key in-game items without needing extra raster files */
const ChestSvgIcon: React.FC = () => (
  <svg viewBox="0 0 44 36" className="w-9 h-8" fill="none" aria-hidden="true">
    <rect x="4" y="12" width="36" height="20" rx="2.5" fill="#8b5630" stroke="#f59e0b" strokeWidth="1.8" />
    <path d="M4 13 C4 7, 10 5, 22 5 C34 5, 40 7, 40 13 Z" fill="#6f4222" stroke="#f59e0b" strokeWidth="1.8" />
    <rect x="4" y="13" width="36" height="3.2" fill="#3b2210" />
    <rect x="18.5" y="11" width="7" height="8" rx="1.2" fill="#fbbf24" stroke="#451a03" strokeWidth="1.2" />
    <circle cx="22" cy="15.5" r="1.3" fill="#451a03" />
  </svg>
);

const CraftTableSvgIcon: React.FC = () => (
  <svg viewBox="0 0 44 36" className="w-9 h-8" fill="none" aria-hidden="true">
    <rect x="4" y="9" width="36" height="5.5" rx="1.2" fill="#d6b478" stroke="#fef08a" strokeWidth="1.4" />
    <rect x="8" y="14.5" width="3.5" height="17" rx="0.8" fill="#a8864e" />
    <rect x="32.5" y="14.5" width="3.5" height="17" rx="0.8" fill="#a8864e" />
    <rect x="11.5" y="21" width="21" height="2.4" fill="#8a6b3b" />
    <path d="M16 5 L28 5 L25 9 L19 9 Z" fill="#f8fafc" opacity="0.9" />
  </svg>
);

const VantBalloonSvgIcon: React.FC = () => (
  <svg viewBox="0 0 36 40" className="w-8 h-9" fill="none" aria-hidden="true">
    <ellipse cx="18" cy="15" rx="11.5" ry="13" fill="#22c55e" stroke="#bbf7d0" strokeWidth="1.6" />
    <circle cx="13.5" cy="13" r="3.4" fill="#ffffff" stroke="#052e16" strokeWidth="1.2" />
    <circle cx="13.5" cy="13" r="1.2" fill="#dc2626" />
    <circle cx="22.5" cy="12.5" r="2.5" fill="#ffffff" stroke="#052e16" strokeWidth="1.2" />
    <circle cx="23" cy="12" r="1" fill="#052e16" />
    <path d="M11.5 19 Q18 25 24.5 19" stroke="#052e16" strokeWidth="1.8" strokeLinecap="round" fill="none" />
    <path d="M18 28 Q16 33 19.5 38" stroke="#dcfce7" strokeWidth="1.4" strokeLinecap="round" />
  </svg>
);

const ChocolateSvgIcon: React.FC = () => (
  <svg viewBox="0 0 44 32" className="w-9 h-7" fill="none" aria-hidden="true">
    <rect x="3" y="6" width="38" height="20" rx="3" fill="#7c2d12" stroke="#f59e0b" strokeWidth="1.6" />
    <rect x="9" y="10" width="26" height="12" rx="1.5" fill="#451a03" />
    <path d="M13 16 H31" stroke="#fbbf24" strokeWidth="2.4" strokeLinecap="round" />
    <path d="M19 12.5 V19.5 M25 12.5 V19.5" stroke="#ef4444" strokeWidth="1.5" opacity="0.8" />
  </svg>
);

const RobotHeadSvgIcon: React.FC = () => (
  <svg viewBox="0 0 40 40" className="w-8 h-8" fill="none" aria-hidden="true">
    {/* Bullseye target on top of head */}
    <circle cx="20" cy="8.5" r="6" fill="#f8fafc" stroke="#ef4444" strokeWidth="2" />
    <circle cx="20" cy="8.5" r="2.2" fill="#ef4444" />
    {/* Cardboard robot head */}
    <rect x="7" y="15" width="26" height="20" rx="2.5" fill="#c59660" stroke="#78350f" strokeWidth="1.8" />
    <rect x="11.5" y="21" width="5.5" height="4" rx="1" fill="#ef4444" />
    <rect x="23" y="21" width="5.5" height="4" rx="1" fill="#ef4444" />
    <rect x="13" y="29" width="14" height="2.4" rx="1" fill="#451a03" />
  </svg>
);

const MouthpieceSvgIcon: React.FC = () => (
  <svg viewBox="0 0 42 32" className="w-9 h-7" fill="none" aria-hidden="true">
    <path d="M6 9 L19 12 L19 20 L6 23 Z" fill="#38bdf8" stroke="#e0f2fe" strokeWidth="1.5" />
    <rect x="19" y="11.5" width="16" height="9" rx="1.5" fill="#937059" stroke="#e7d5c5" strokeWidth="1.3" />
    <rect x="18" y="10.5" width="4" height="11" rx="0.8" fill="#1e293b" />
  </svg>
);

const MODE_BRIEFINGS: Record<GameMode, ModeBriefingConfig> = {
  time_attack: {
    title: 'MODO TEMPO',
    badge: '15 ALVOS',
    scheduleTag: 'MANHÃ',
    accentText: 'text-amber-300',
    accentBorder: 'border-amber-400/90',
    accentBgSoft: 'bg-amber-400/15',
    accentBtn: 'bg-amber-400 hover:bg-amber-300 text-stone-950',
    accentGlow: 'shadow-[0_0_32px_rgba(251,191,36,0.28)]',
    icon: <Clock className="w-5 h-5 text-amber-300 shrink-0" />,
    rules: [
      'Destrua os 15 alvos no menor tempo possível.',
      'Sem mesa de craft — gerencie sua munição em movimento.',
      '30% de chance de recuperar dardos ao acertar alvos.',
      'Alvos aparecem no minimapa para guiar sua rota.',
    ],
    loot: [
      '6 baús únicos nos nichos (não reaparecem).',
      'Armas, bocais, bolsas e dardos avulsos espalhados pelo chão.',
    ],
    items: [
      {
        name: 'Zarabatana + Tambor',
        note: 'Armas Nv.1 a 7 no mapa',
        renderVisual: () => <WeaponSilhouette level={3} ammoHolder="drum" className="w-16 h-6 text-amber-200" />,
      },
      {
        name: 'Dardos Avulsos',
        note: '+3 dardos pelo chão',
        renderVisual: () => <PaperDartDiagonalIcon className="w-7 h-7 text-white" />,
      },
      {
        name: 'Baú Único',
        note: 'Armas, munição e upgrades',
        renderVisual: () => <ChestSvgIcon />,
      },
      {
        name: 'Bocal (Nv.1–3)',
        note: 'Menos queda do dardo',
        renderVisual: () => <MouthpieceSvgIcon />,
      },
    ],
  },
  free_play: {
    title: 'MODO LIVRE',
    badge: 'INFINITO',
    scheduleTag: 'CICLO MANHÃ → NOITE (3 MIN)',
    accentText: 'text-emerald-300',
    accentBorder: 'border-emerald-400/90',
    accentBgSoft: 'bg-emerald-400/15',
    accentBtn: 'bg-emerald-400 hover:bg-emerald-300 text-stone-950',
    accentGlow: 'shadow-[0_0_32px_rgba(16,185,129,0.26)]',
    icon: <Compass className="w-5 h-5 text-emerald-300 shrink-0" />,
    rules: [
      'Exploração livre no Pátio de Tijolos com muros baixos escaláveis.',
      'Alvos fixos, flutuantes, drones e balões reaparecem continuamente.',
      'Ciclo dinâmico de iluminação: Manhã → Meio-dia → Pôr do Sol → Noite.',
    ],
    loot: [
      'Baús com respawn (em nichos e sobre muretas) + armas e tesouras no chão.',
      'Colete folhas de papel para fabricar novos dardos nas mesas.',
    ],
    items: [
      {
        name: 'Cano Quíntuplo',
        note: 'Até Nv.7 + acessórios',
        renderVisual: () => <WeaponSilhouette level={7} className="w-16 h-6 text-emerald-200" />,
      },
      {
        name: 'Folhas & Craft',
        note: 'Crie dardos nas mesas [E]',
        renderVisual: () => (
          <div className="flex items-center gap-1">
            <PaperSheetIcon className="w-6 h-6 text-white" />
            <CraftTableSvgIcon />
          </div>
        ),
      },
      {
        name: 'Balão VANT',
        note: 'Revela radar por 10s',
        renderVisual: () => <VantBalloonSvgIcon />,
      },
      {
        name: 'Karambit [1]',
        note: 'Corrida rápida e corte',
        renderVisual: () => <KarambitSilhouette className="w-12 h-7 text-emerald-200" />,
      },
    ],
  },
  can_range: {
    title: 'MODO SNIPER',
    badge: '25 LATAS · 120M',
    scheduleTag: 'MEIO-DIA',
    accentText: 'text-cyan-300',
    accentBorder: 'border-cyan-400/90',
    accentBgSoft: 'bg-cyan-400/15',
    accentBtn: 'bg-cyan-400 hover:bg-cyan-300 text-stone-950',
    accentGlow: 'shadow-[0_0_32px_rgba(34,211,238,0.28)]',
    icon: <Crosshair className="w-5 h-5 text-cyan-300 shrink-0" />,
    rules: [
      'Derrube todas as 25 latas empilhadas no menor tempo possível.',
      'Alvos posicionados entre média e longa distância (até 120 m).',
      'Compense a queda do dardo usando o telêmetro da luneta.',
    ],
    loot: [
      'Sem loot espalhado — foco 100% em precisão e balística.',
      'Munição ilimitada disponível direto na baia de disparo.',
    ],
    items: [
      {
        name: 'Cano Sniper (70cm)',
        note: 'Luneta com zoom e telêmetro',
        renderVisual: () => <WeaponSilhouette level={6} className="w-16 h-6 text-cyan-200" />,
      },
      {
        name: 'Latas Alvo (×25)',
        note: 'Empilhadas até 120m',
        renderVisual: () => (
          <img
            src={`${normalizedBase}assets/can-label.jpg`}
            alt="Lata alvo"
            className="w-12 h-8 object-cover rounded-[2px] border border-cyan-300/45"
          />
        ),
      },
      {
        name: 'Munição Ilimitada',
        note: 'Recarga rápida na baia',
        renderVisual: () => <PaperDartDiagonalIcon className="w-7 h-7 text-cyan-100" />,
      },
      {
        name: 'Bocal de Precisão',
        note: 'Trajetória mais reta',
        renderVisual: () => <MouthpieceSvgIcon />,
      },
    ],
  },
  gallery_range: {
    title: 'GALERIA DE TIRO',
    badge: '30M · TRILHOS MÓVEIS',
    scheduleTag: 'MEIO-DIA',
    accentText: 'text-amber-300',
    accentBorder: 'border-amber-400/90',
    accentBgSoft: 'bg-amber-400/15',
    accentBtn: 'bg-amber-400 hover:bg-amber-300 text-stone-950',
    accentGlow: 'shadow-[0_0_32px_rgba(251,191,36,0.26)]',
    icon: <Crosshair className="w-5 h-5 text-amber-300 shrink-0" />,
    rules: [
      'Treine em 5 trilhos motorizados de 5 m a 30 m com alvos articulados.',
      'Use o notebook na bancada para alternar entre Livre e Desafio 60s.',
      'Munição ilimitada e troca livre de equipamento na parede.',
    ],
    loot: [
      'Parede de Arsenal completa: teste qualquer arma, bocal e tambor.',
      'Bancada de consumíveis e buffs temporários (1 min).',
    ],
    items: [
      {
        name: 'Arsenal Completo',
        note: 'Todos os canos e acessórios',
        renderVisual: () => <WeaponSilhouette level={5} ammoHolder="quiver" className="w-16 h-6 text-amber-200" />,
      },
      {
        name: 'Alvos & Garrafas',
        note: 'Alvos móveis, garrafas e capivaras',
        renderVisual: () => (
          <div className="flex items-center gap-1.5">
            <img
              src={`${normalizedBase}assets/bottle-label.jpg`}
              alt="Garrafa alvo"
              className="w-7 h-8 object-cover rounded-[2px] border border-amber-300/45"
            />
            <DartTargetEmblem className="w-11 h-6 text-amber-200" />
          </div>
        ),
      },
      {
        name: 'Brown Capy [5]',
        note: 'Buff de estamina na bancada',
        renderVisual: () => (
          <img
            src={`${normalizedBase}assets/brown-capy-label.jpg`}
            alt="Energético Brown Capy"
            className="w-12 h-8 object-cover rounded-[2px] border border-amber-300/45"
          />
        ),
      },
      {
        name: 'Karambit [1]',
        note: 'Teste de movimentação',
        renderVisual: () => <KarambitSilhouette className="w-12 h-7 text-amber-200" />,
      },
    ],
  },
  robot_invasion: {
    title: 'INVASÃO ROBÓTICA',
    badge: '100 HP · CHEFE FINAL',
    scheduleTag: 'PÔR DO SOL → NOITE (4 MIN)',
    accentText: 'text-red-300',
    accentBorder: 'border-red-400/90',
    accentBgSoft: 'bg-red-500/20',
    accentBtn: 'bg-red-500 hover:bg-red-400 text-white',
    accentGlow: 'shadow-[0_0_32px_rgba(239,68,68,0.3)]',
    icon: <Swords className="w-5 h-5 text-red-300 shrink-0" />,
    rules: [
      'Sobreviva com 100 HP e acerte o alvo no topo da cabeça dos robôs.',
      'Derrote as ondas de tanks e aranhas para enfrentar o Chefe (10 vidas).',
      'Furtividade: seu barulho gera ondas no radar — aliados a 10 m flanqueiam!',
      'Agache [C] atrás de muretas e escute os passos/esteiras dos robôs.',
    ],
    loot: [
      'Baús com respawn, folhas para craft e drops fixos dos robôs derrotados.',
      'Consumíveis de cura [4] e estamina [5] dentro dos baús.',
    ],
    items: [
      {
        name: 'Alvo na Cabeça',
        note: 'Ponto fraco de robôs e Chefe',
        renderVisual: () => <RobotHeadSvgIcon />,
      },
      {
        name: 'POBRICKERS [4]',
        note: 'Recupera vida (+HP)',
        renderVisual: () => <ChocolateSvgIcon />,
      },
      {
        name: 'Brown Capy [5]',
        note: 'Recupera estamina rápida',
        renderVisual: () => (
          <img
            src={`${normalizedBase}assets/brown-capy-label.jpg`}
            alt="Energético Brown Capy"
            className="w-12 h-8 object-cover rounded-[2px] border border-red-300/45"
          />
        ),
      },
      {
        name: 'Balão VANT',
        note: 'Revela robôs no radar (10s)',
        renderVisual: () => <VantBalloonSvgIcon />,
      },
    ],
  },
};

interface ModeBriefingModalProps {
  mode: GameMode;
  onBack: () => void;
  onStartMode: (mode: GameMode, robotDifficulty?: RobotDifficulty) => void;
}

export const ModeBriefingModal: React.FC<ModeBriefingModalProps> = ({
  mode,
  onBack,
  onStartMode,
}) => {
  const cfg = MODE_BRIEFINGS[mode];
  const [dontShowAgain, setDontShowAgain] = useState<boolean>(() => isModeBriefingSkipped(mode));
  const [robotDifficulty, setRobotDifficulty] = useState<RobotDifficulty>('normal');
  const isRobotMode = mode === 'robot_invasion';
  const diffSpec = ROBOT_DIFFICULTY_SPECS[robotDifficulty];

  useEffect(() => {
    setDontShowAgain(isModeBriefingSkipped(mode));
    if (mode === 'robot_invasion') setRobotDifficulty('normal');
  }, [mode]);

  const handleConfirm = () => {
    if (!isRobotMode) setModeBriefingSkipped(mode, dontShowAgain);
    onStartMode(mode, isRobotMode ? robotDifficulty : undefined);
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onBack();
      } else if (e.code === 'Enter' || e.code === 'NumpadEnter') {
        e.preventDefault();
        e.stopPropagation();
        if (!isRobotMode) setModeBriefingSkipped(mode, dontShowAgain);
        onStartMode(mode, isRobotMode ? robotDifficulty : undefined);
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [mode, dontShowAgain, isRobotMode, robotDifficulty, onBack, onStartMode]);

  return (
    <div
      className="fixed inset-0 z-40 pointer-events-auto flex items-center justify-center bg-[rgba(5,9,14,0.74)] backdrop-blur-sm p-3"
      role="dialog"
      aria-modal="true"
      aria-label={`Briefing ${cfg.title}`}
    >
      {/* Standardized fixed-size modal container identical across all 5 modes */}
      <div
        className={`relative w-[min(780px,94vw)] h-[min(560px,88vh)] flex flex-col bg-[rgba(11,15,21,0.97)] border-2 ${cfg.accentBorder} ${cfg.accentGlow} rounded-sm overflow-hidden`}
      >
        {/* Decorative top corner tape */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-[4px] -right-[16px] w-14 h-3.5 rotate-45 bg-[#d6c29f]/35 border-y border-[#efe0c4]/30"
        />

        {/* Fixed Header */}
        <div className="shrink-0 flex items-center justify-between gap-3 px-6 py-4 border-b border-white/12 bg-white/[0.025]">
          <div className="flex items-center gap-3 min-w-0">
            <div className={`p-2 rounded-sm border ${cfg.accentBorder} ${cfg.accentBgSoft}`}>
              {cfg.icon}
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className={`font-display text-xl font-extrabold tracking-[0.09em] ${cfg.accentText}`}>
                  {cfg.title}
                </h2>
                <span
                  className={`font-mono-num text-[10px] font-bold px-2 py-0.5 border ${cfg.accentBorder} ${cfg.accentBgSoft} ${cfg.accentText}`}
                >
                  {cfg.badge}
                </span>
              </div>
              <div className="mt-0.5 font-mono-num text-[10px] tracking-[0.14em] text-white/55 uppercase">
                AMBIENTE: {cfg.scheduleTag}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onBack}
            aria-label="Fechar briefing"
            className="p-1.5 text-white/60 hover:text-white hover:bg-white/10 rounded-sm transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Standardized 2-Column Body */}
        <div className="flex-1 min-h-0 overflow-y-auto px-6 py-4 flex flex-col gap-4">
          {isRobotMode && (
            <div className="p-3 rounded-sm bg-black/40 border border-red-400/35">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                <span className="font-display text-[11px] font-extrabold tracking-[0.16em] text-red-300 uppercase">
                  DIFICULDADE DA INVASÃO
                </span>
                <span className="font-mono-num text-[10px] font-bold text-amber-200/90">
                  {diffSpec.badge}
                </span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {(['easy', 'normal', 'advanced', 'hard'] as RobotDifficulty[]).map((id) => {
                  const s = ROBOT_DIFFICULTY_SPECS[id];
                  const active = robotDifficulty === id;
                  const activeClass =
                    id === 'easy'
                      ? 'bg-emerald-500/25 border-emerald-400 text-emerald-200 shadow-[0_0_12px_rgba(52,211,153,0.28)]'
                      : id === 'normal'
                        ? 'bg-amber-500/25 border-amber-400 text-amber-200 shadow-[0_0_12px_rgba(251,191,36,0.28)]'
                        : id === 'advanced'
                          ? 'bg-orange-500/25 border-orange-400 text-orange-200 shadow-[0_0_12px_rgba(251,146,60,0.3)]'
                          : 'bg-red-600/30 border-red-400 text-red-100 shadow-[0_0_14px_rgba(248,113,113,0.35)]';
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setRobotDifficulty(id)}
                      className={`px-3 py-2 rounded-sm border text-center font-display text-xs font-extrabold tracking-[0.14em] transition-all cursor-pointer ${
                        active
                          ? activeClass
                          : 'bg-white/[0.04] border-white/15 text-white/65 hover:text-white hover:border-white/35'
                      }`}
                    >
                      {s.name}
                    </button>
                  );
                })}
              </div>
              <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-white/75 font-mono-num">
                <span>Inimigos: {diffSpec.enemiesBeforeBoss} + Chefe</span>
                <span>Máx. ativos: {diffSpec.maxActiveRobots}</span>
                <span>Chefe: {diffSpec.bossIsSpider ? `Aranha Escura (${diffSpec.bossHp} HP)` : `Tanque (${diffSpec.bossHp} HP)`}</span>
                <span>Cura: ≤{diffSpec.healDropMaxHp} HP</span>
                <span>Som: {diffSpec.soundDetectMult}×</span>
              </div>
            </div>
          )}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-5">
          {/* Left Column: Rules & Loot */}
          <div className="md:col-span-7 flex flex-col justify-between gap-4">
            <section>
              <div className="flex items-center gap-2 mb-2.5">
                <ShieldAlert className={`w-4 h-4 ${cfg.accentText}`} />
                <h3 className="font-display text-xs font-extrabold tracking-[0.16em] text-white/90 uppercase">
                  COMO FUNCIONA &amp; REGRAS
                </h3>
              </div>
              <ul className="space-y-2">
                {cfg.rules.map((rule, idx) => (
                  <li key={idx} className="flex items-start gap-2.5 text-[12.5px] leading-snug text-slate-200/92">
                    <span className={`mt-1.5 w-1.5 h-1.5 rounded-full shrink-0 ${cfg.accentBgSoft} border ${cfg.accentBorder}`} />
                    <span>{rule}</span>
                  </li>
                ))}
              </ul>
            </section>

            <section className="p-3.5 rounded-sm bg-white/[0.035] border border-white/10">
              <div className="flex items-center gap-2 mb-2">
                <Volume2 className={`w-4 h-4 ${cfg.accentText}`} />
                <h3 className="font-display text-xs font-extrabold tracking-[0.16em] text-white/90 uppercase">
                  LOOT &amp; RECURSOS
                </h3>
              </div>
              <ul className="space-y-1.5">
                {cfg.loot.map((line, idx) => (
                  <li key={idx} className="text-[12px] leading-snug text-slate-300/90">
                    • {line}
                  </li>
                ))}
              </ul>
            </section>
          </div>

          {/* Right Column: Visual Key Items Grid */}
          <div className="md:col-span-5 flex flex-col">
            <h3 className="font-display text-xs font-extrabold tracking-[0.16em] text-white/90 uppercase mb-2.5">
              ITENS QUE VOCÊ PODE USAR
            </h3>
            <div className="grid grid-cols-2 gap-2.5 flex-1 content-start">
              {cfg.items.map((item, idx) => (
                <div
                  key={idx}
                  className="flex flex-col items-center text-center p-3 rounded-sm bg-white/[0.04] border border-white/10"
                >
                  <div className="h-11 flex items-center justify-center mb-1.5">
                    {item.renderVisual()}
                  </div>
                  <div className="font-display text-[11px] font-bold tracking-wide text-white leading-tight">
                    {item.name}
                  </div>
                  <div className="mt-0.5 text-[10px] leading-tight text-white/60">
                    {item.note}
                  </div>
                </div>
              ))}
            </div>
          </div>
          </div>
        </div>

        {/* Fixed Bottom Footer with "Não mostrar novamente", VOLTAR & INICIAR */}
        <div className="shrink-0 flex flex-wrap items-center justify-between gap-3 px-6 py-3.5 border-t border-white/12 bg-black/35">
          {!isRobotMode ? (
            <label className="flex items-center gap-2 text-[11.5px] text-white/70 hover:text-white/90 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={dontShowAgain}
                onChange={(e) => setDontShowAgain(e.target.checked)}
                className="w-3.5 h-3.5 accent-amber-400 cursor-pointer"
              />
              <span>Não mostrar novamente neste modo</span>
            </label>
          ) : (
            <span className="text-[11px] text-white/50">
              Escolha a dificuldade antes de iniciar a Invasão Robótica
            </span>
          )}

          <div className="flex items-center gap-3 ml-auto">
            <button
              type="button"
              onClick={onBack}
              className="px-4 py-2 text-xs font-display font-bold tracking-[0.14em] text-white/75 hover:text-white bg-white/5 hover:bg-white/10 border border-white/15 rounded-sm transition-colors cursor-pointer"
            >
              VOLTAR
            </button>
            <button
              type="button"
              onClick={handleConfirm}
              className={`flex items-center gap-2 px-7 py-2.5 text-sm font-display font-extrabold tracking-[0.16em] ${cfg.accentBtn} rounded-sm shadow-lg transition-all cursor-pointer`}
            >
              <Play className="w-4 h-4 fill-current" />
              INICIAR
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
