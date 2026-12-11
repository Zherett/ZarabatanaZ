import React, { useState } from 'react';
import {
  BookOpen,
  Home,
  Lock,
  RotateCcw,
  Settings,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { GameHudState, WeaponLevel } from '../game/types';
import { DartTargetEmblem, PaperDartDiagonalIcon } from './WeaponIcons';

interface GameOverlaysProps {
  hud: GameHudState;
  onStart: () => void;
  onResume: () => void;
  onRestart: () => void;
  onReturnToMenu: () => void;
  onToggleMute: () => void;
  onSelectMenuWeapon: (level: WeaponLevel) => void;
  onChangeSensitivity: (val: number) => void;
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
        viewBox="0 0 380 116"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="relative w-full h-auto drop-shadow-[0_6px_12px_rgba(0,0,0,0.65)]"
        aria-label="Zarabatana de PVC"
      >
        <text
          x="186"
          y="47"
          textAnchor="middle"
          fill="#f8f6f2"
          stroke="#141414"
          strokeWidth="6"
          paintOrder="stroke"
          fontFamily="var(--font-display, Impact, sans-serif)"
          fontWeight="900"
          fontSize="43"
          letterSpacing="1.5"
          transform="rotate(-2 186 47)"
        >
          ZARABATANA
        </text>

        {/* Horizontal matte brown PVC pipe with right upward elbow */}
        <rect
          x="12"
          y="72"
          width="326"
          height="19"
          rx="4"
          fill="#9b5f3d"
          stroke="#1c1410"
          strokeWidth="3.5"
        />
        <rect x="15" y="75" width="320" height="5" fill="#b4754f" opacity="0.55" />
        <path
          d="M326 91 H342 C350 91 355 86 355 78 V48 H336 V72 H326 Z"
          fill="#9b5f3d"
          stroke="#1c1410"
          strokeWidth="3.5"
        />
        <rect
          x="333"
          y="44"
          width="25"
          height="9"
          rx="2"
          fill="#875032"
          stroke="#1c1410"
          strokeWidth="3"
        />

        {/* Left black electrical tape X strap */}
        <g transform="translate(58 81)">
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

        {/* Right black electrical tape X strap */}
        <g transform="translate(298 81)">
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
          y="98"
          textAnchor="middle"
          fill="#f8f6f2"
          stroke="#141414"
          strokeWidth="6.5"
          paintOrder="stroke"
          fontFamily="var(--font-display, Impact, sans-serif)"
          fontWeight="900"
          fontSize="45"
          letterSpacing="2"
          transform="rotate(-1.5 182 98)"
        >
          DE PVC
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
const BottomControlsBar: React.FC = () => (
  <div className="w-full bg-[rgba(10,12,14,0.88)] border-t border-white/15 px-6 py-2.5 flex flex-wrap items-center justify-between gap-4">
    <div className="text-[11px] font-display tracking-[0.08em] text-white/80">
      <span className="text-white/55 mr-1.5">CONTROLES:</span>
      <span>[WASD] MOVER</span>
      <span className="mx-2 text-white/35">•</span>
      <span>[ESPAÇO] PULAR</span>
      <span className="mx-2 text-white/35">•</span>
      <span>[BOTÃO DIREITO] MIRAR (LEVAR À BOCA)</span>
      <span className="mx-2 text-white/35">•</span>
      <span>[BOTÃO ESQUERDO] SOPRAR</span>
      <span className="mx-2 text-white/35">•</span>
      <span>[R] RECARREGAR</span>
      <span className="mx-2 text-white/35">•</span>
      <span>[E] INTERAGIR</span>
    </div>

    <div className="flex items-center gap-3 text-white/80">
      <DartTargetEmblem className="w-16 h-7 text-white/90" />
      <span className="font-mono-num text-[11px] tracking-widest text-white/65">
        PROTÓTIPO V1.0
      </span>
    </div>
  </div>
);

export const GameOverlays: React.FC<GameOverlaysProps> = ({
  hud,
  onStart,
  onResume,
  onRestart,
  onReturnToMenu,
  onToggleMute,
  onChangeSensitivity,
}) => {
  const [howToPlayOpen, setHowToPlayOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);

  if (hud.phase === 'playing' || hud.phase === 'crafting') return null;

  const accuracy =
    hud.shotsFired > 0 ? Math.round((hud.shotsHit / hud.shotsFired) * 100) : 0;

  const isMenu = hud.phase === 'menu';
  const isPaused = hud.phase === 'paused';

  if (isMenu || isPaused) {
    return (
      <div className="fixed inset-0 z-20 pointer-events-none flex flex-col justify-between select-none">
        {/* Left-side dark gradient scrim keeping the live 3D labyrinth visible on the right */}
        <div
          className="absolute inset-0 -z-10"
          style={{
            background: isPaused
              ? 'linear-gradient(96deg, rgba(10,12,14,0.9) 0%, rgba(10,12,14,0.68) 42%, rgba(10,12,14,0.34) 76%, rgba(10,12,14,0.44) 100%)'
              : 'linear-gradient(96deg, rgba(10,12,14,0.82) 0%, rgba(10,12,14,0.48) 38%, rgba(10,12,14,0.08) 70%, rgba(10,12,14,0.28) 100%)',
          }}
        />

        {/* TOP-RIGHT ICON BUTTONS: Audio Toggle + Settings Gear (Single authoritative Settings access!) */}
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

          <button
            type="button"
            onClick={() => {
              setSettingsOpen((prev) => !prev);
              setHowToPlayOpen(false);
            }}
            aria-label="Configurações"
            title="Configurações"
            className={`w-11 h-11 border flex items-center justify-center rounded-sm transition-colors cursor-pointer ${
              settingsOpen
                ? 'bg-[#c86637] border-amber-300 text-white'
                : 'bg-[rgba(18,20,22,0.84)] hover:bg-[rgba(32,36,40,0.94)] border-white/25 text-white/90 hover:text-white'
            }`}
          >
            <Settings className="w-5 h-5" />
          </button>
        </div>

        {/* SETTINGS POPOVER (Anchored cleanly under top-right gear icon) */}
        {settingsOpen && (
          <div className="absolute top-20 right-6 z-30 pointer-events-auto w-[310px] bg-[rgba(14,17,20,0.95)] border border-white/25 p-5 text-white shadow-2xl">
            <div className="flex items-center justify-between mb-4">
              <div className="font-display text-sm font-bold tracking-[0.14em] text-amber-300">
                CONFIGURAÇÕES
              </div>
              <button
                type="button"
                onClick={() => setSettingsOpen(false)}
                className="p-1 text-white/65 hover:text-white cursor-pointer"
                aria-label="Fechar configurações"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <div className="flex items-center justify-between text-xs mb-1.5">
                  <span className="text-white/80">Sensibilidade da mira</span>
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

              <div className="pt-3 border-t border-white/12 flex items-center justify-between">
                <span className="text-xs text-white/80">Efeitos sonoros</span>
                <button
                  type="button"
                  onClick={onToggleMute}
                  className="px-3 py-1.5 bg-white/10 hover:bg-white/18 border border-white/20 text-xs font-medium flex items-center gap-1.5 cursor-pointer"
                >
                  {hud.muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
                  <span>{hud.muted ? 'Mudo' : 'Ativado'}</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* MAIN LEFT COLUMN: Shared Handcrafted Logo + Stacked Taped Menu Buttons */}
        <div className="flex-1 flex items-center px-6 md:px-12 py-6">
          <div className="w-full max-w-[395px] flex flex-col">
            <BrandLogo
              subtitle={isPaused ? 'JOGO PAUSADO' : 'LABIRINTO DE DARDOS'}
              ribbon={
                isPaused
                  ? `ALVOS ${hud.targetsTotal - hud.targetsRemaining}/${hud.targetsTotal} • PONTOS ${hud.score} • ${formatTime(hud.elapsedSeconds)}`
                  : 'DARDOS DE PAPEL • FPS DE ZARABATANA'
              }
            />

            {isMenu ? (
              /* MAIN MENU STACKED TAPED BUTTONS */
              <div className="pointer-events-auto flex flex-col gap-3.5 pl-4">
                <div className="relative flex items-center">
                  <span
                    aria-hidden="true"
                    className="absolute -left-5 text-amber-400 text-lg leading-none drop-shadow-[0_0_8px_rgba(251,191,36,0.7)]"
                  >
                    ▸
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setHowToPlayOpen(false);
                      setSettingsOpen(false);
                      onStart();
                    }}
                    className="group relative w-full text-left px-5 py-3.5 bg-[rgba(48,36,18,0.84)] hover:bg-[rgba(68,49,22,0.92)] border-2 border-amber-400/95 shadow-[0_0_24px_rgba(251,191,36,0.34)] rounded-sm transition-all cursor-pointer flex items-center justify-between gap-3"
                  >
                    <TapeStrip className="-top-1.5 right-3 rotate-[30deg]" />
                    <div>
                      <div className="font-display text-lg font-extrabold tracking-[0.08em] text-amber-300 group-hover:text-amber-200">
                        [ JOGAR ]
                      </div>
                      <div className="text-[11px] font-semibold tracking-[0.12em] text-amber-100/80 mt-0.5">
                        INICIAR JOGO
                      </div>
                    </div>
                    <PaperDartDiagonalIcon className="w-7 h-7 text-white shrink-0 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform" />
                  </button>
                </div>

                <button
                  type="button"
                  disabled
                  aria-disabled="true"
                  className="relative w-full text-left px-5 py-3.5 bg-[rgba(16,18,20,0.74)] border border-white/22 rounded-sm opacity-60 cursor-not-allowed flex items-center justify-between gap-3"
                >
                  <div>
                    <div className="font-display text-base font-bold tracking-[0.08em] text-white/80">
                      [ ARSENAL &amp; OFICINA ]
                    </div>
                    <div className="text-[11px] tracking-[0.1em] text-white/55 mt-0.5">
                      UPGRADES E EVOLUÇÃO DO CANO
                    </div>
                  </div>
                  <span className="flex items-center gap-1 text-[10px] font-display font-bold tracking-widest text-white/55 border border-white/20 px-2 py-0.5 shrink-0">
                    <Lock className="w-3 h-3" />
                    <span>EM BREVE</span>
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setHowToPlayOpen(true);
                    setSettingsOpen(false);
                  }}
                  className="group relative w-full text-left px-5 py-3.5 bg-[rgba(16,18,20,0.8)] hover:bg-[rgba(28,32,36,0.9)] border border-white/30 hover:border-white/55 rounded-sm transition-colors cursor-pointer flex items-center justify-between gap-3"
                >
                  <TapeStrip className="-top-1.5 right-4 rotate-[26deg]" />
                  <div>
                    <div className="font-display text-base font-bold tracking-[0.08em] text-white">
                      [ COMO JOGAR ]
                    </div>
                    <div className="text-[11px] tracking-[0.1em] text-white/65 mt-0.5">
                      REGRAS E CONTROLES DE SOPRO
                    </div>
                  </div>
                  <BookOpen className="w-5 h-5 text-white/60 group-hover:text-white transition-colors shrink-0" />
                </button>
              </div>
            ) : (
              /* PAUSE MENU STACKED TAPED BUTTONS (Exact same handcrafted visual language as Main Menu!) */
              <div className="pointer-events-auto flex flex-col gap-3.5 pl-4">
                <div className="relative flex items-center">
                  <span
                    aria-hidden="true"
                    className="absolute -left-5 text-amber-400 text-lg leading-none drop-shadow-[0_0_8px_rgba(251,191,36,0.7)]"
                  >
                    ▸
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setHowToPlayOpen(false);
                      setSettingsOpen(false);
                      onResume();
                    }}
                    className="group relative w-full text-left px-5 py-3.5 bg-[rgba(48,36,18,0.84)] hover:bg-[rgba(68,49,22,0.92)] border-2 border-amber-400/95 shadow-[0_0_24px_rgba(251,191,36,0.34)] rounded-sm transition-all cursor-pointer flex items-center justify-between gap-3"
                  >
                    <TapeStrip className="-top-1.5 right-3 rotate-[30deg]" />
                    <div>
                      <div className="font-display text-lg font-extrabold tracking-[0.08em] text-amber-300 group-hover:text-amber-200">
                        [ CONTINUAR ]
                      </div>
                      <div className="text-[11px] font-semibold tracking-[0.12em] text-amber-100/80 mt-0.5">
                        VOLTAR AO LABIRINTO [ESC]
                      </div>
                    </div>
                    <PaperDartDiagonalIcon className="w-7 h-7 text-white shrink-0 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform" />
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setHowToPlayOpen(false);
                    setSettingsOpen(false);
                    onRestart();
                  }}
                  className="group relative w-full text-left px-5 py-3.5 bg-[rgba(16,18,20,0.8)] hover:bg-[rgba(28,32,36,0.9)] border border-white/30 hover:border-white/55 rounded-sm transition-colors cursor-pointer flex items-center justify-between gap-3"
                >
                  <TapeStrip className="-top-1.5 right-4 rotate-[26deg]" />
                  <div>
                    <div className="font-display text-base font-bold tracking-[0.08em] text-white">
                      [ REINICIAR LABIRINTO ]
                    </div>
                    <div className="text-[11px] tracking-[0.1em] text-white/65 mt-0.5">
                      COMEÇAR PARTIDA DO ZERO
                    </div>
                  </div>
                  <RotateCcw className="w-5 h-5 text-white/60 group-hover:text-white transition-colors shrink-0" />
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setHowToPlayOpen(true);
                    setSettingsOpen(false);
                  }}
                  className="group relative w-full text-left px-5 py-3.5 bg-[rgba(16,18,20,0.8)] hover:bg-[rgba(28,32,36,0.9)] border border-white/30 hover:border-white/55 rounded-sm transition-colors cursor-pointer flex items-center justify-between gap-3"
                >
                  <div>
                    <div className="font-display text-base font-bold tracking-[0.08em] text-white">
                      [ COMO JOGAR ]
                    </div>
                    <div className="text-[11px] tracking-[0.1em] text-white/65 mt-0.5">
                      REGRAS E CONTROLES DE SOPRO
                    </div>
                  </div>
                  <BookOpen className="w-5 h-5 text-white/60 group-hover:text-white transition-colors shrink-0" />
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setHowToPlayOpen(false);
                    setSettingsOpen(false);
                    onReturnToMenu();
                  }}
                  className="group relative w-full text-left px-5 py-3.5 bg-[rgba(16,18,20,0.8)] hover:bg-[rgba(28,32,36,0.9)] border border-white/30 hover:border-white/55 rounded-sm transition-colors cursor-pointer flex items-center justify-between gap-3"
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
            )}
          </div>
        </div>

        {/* HOW TO PLAY MODAL (Shared by Main Menu & Pause Menu) */}
        {howToPlayOpen && (
          <div className="fixed inset-0 z-40 pointer-events-auto flex items-center justify-center bg-[rgba(6,8,10,0.78)] p-6">
            <div className="relative w-full max-w-xl bg-[rgba(14,17,20,0.96)] border border-white/25 p-7 text-white shadow-2xl">
              <TapeStrip className="-top-1.5 right-6 rotate-[24deg]" />
              <div className="flex items-center justify-between mb-4">
                <div>
                  <div className="text-[11px] font-display font-bold tracking-[0.18em] text-amber-300">
                    MANUAL DO LABIRINTO
                  </div>
                  <h2 className="font-display text-2xl font-bold text-white mt-0.5">
                    COMO JOGAR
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
                  <strong className="text-amber-300">Postura de Sopro:</strong> Segure o{' '}
                  <strong className="text-white">Botão Direito</strong> (ou aperte{' '}
                  <strong className="text-white">F</strong>) para levar o cano de PVC à boca e mirar.
                  Clique com o <strong className="text-white">Botão Esquerdo</strong> para soprar o
                  dardo branco. Pule obstáculos com <strong className="text-white">ESPAÇO</strong>.
                </p>
                <p>
                  <strong className="text-amber-300">Armas &amp; Mods Ocultos:</strong> Apenas os
                  alvos aparecem no radar. Explore o labirinto para trocar armas com{' '}
                  <strong className="text-white">E</strong> (seta verde = melhor, vermelha = pior),
                  encaixar o <strong className="text-white">Porta-Dardos (+5 slots)</strong> e
                  encontrar os 3 níveis de <strong className="text-white">Bocal</strong> que aumentam
                  a força do sopro e diminuem a queda do dardo.
                </p>
                <p>
                  <strong className="text-amber-300">Craft nos Caixotes:</strong> Você começa com
                  apenas 1 dardo no cano e pode carregar até 5 na reserva (10 com Porta-Dardos).
                  Recolha folhas de papel escondidas no chão, aproxime-se de um caixote e pressione{' '}
                  <strong className="text-white">E</strong> para recortar a folha em 4 tiras e dobrar
                  novos dardos brancos.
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

        <BottomControlsBar />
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
            ? 'Excelente pontaria com a zarabatana de PVC! Você limpou toda a Área 1 do labirinto.'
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
            onClick={onRestart}
            className="w-full py-3.5 px-5 bg-[rgba(48,36,18,0.88)] hover:bg-[rgba(68,49,22,0.95)] border-2 border-amber-400 text-amber-300 font-display font-extrabold text-base tracking-[0.1em] transition-colors flex items-center justify-center gap-2.5 cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            <span>{isVictory ? '[ JOGAR NOVAMENTE ]' : '[ TENTAR NOVAMENTE ]'}</span>
          </button>
          <button
            type="button"
            onClick={onReturnToMenu}
            className="w-full py-3 px-5 bg-[rgba(20,24,28,0.84)] hover:bg-[rgba(32,36,42,0.94)] border border-white/25 text-white/90 font-display font-bold text-sm tracking-[0.08em] transition-colors flex items-center justify-center gap-2 cursor-pointer"
          >
            <Home className="w-4 h-4" />
            <span>[ MENU PRINCIPAL ]</span>
          </button>
        </div>
      </div>
    </div>
  );
};
