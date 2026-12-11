import React, { useEffect, useState } from 'react';
import { ChevronLeft, Home, Layers, Scissors, Volume2, VolumeX } from 'lucide-react';
import {
  GameHudState,
  MOUTHPIECE_SPECS,
  RadarSnapshot,
  WEAPON_SPECS,
  WeaponLevel,
} from '../game/types';
import { RadarMinimap } from './RadarMinimap';
import {
  PaperDartDiagonalIcon,
  PaperDartIcon,
  PaperSheetIcon,
  PaperStripIcon,
  WeaponSilhouette,
} from './WeaponIcons';

interface GameHUDProps {
  hud: GameHudState;
  radar: RadarSnapshot | null;
  onToggleMute: () => void;
  onReturnToMenu: () => void;
  onSelectWeapon: (level: WeaponLevel) => void;
  onCraftCutSheet: () => void;
  onCraftDartFromStrip: () => void;
  onExitCrafting: () => void;
}

/** Decorative angled duct tape corner patch matching the reference crafting HUD */
const TapePatch: React.FC<{ className?: string }> = ({ className = '' }) => (
  <span
    aria-hidden="true"
    className={`pointer-events-none absolute block w-11 h-3 bg-[#9ca3af]/65 border-y border-white/25 ${className}`}
  />
);

export const GameHUD: React.FC<GameHUDProps> = ({
  hud,
  radar,
  onToggleMute,
  onReturnToMenu,
  onSelectWeapon,
  onCraftCutSheet,
  onCraftDartFromStrip,
  onExitCrafting,
}) => {
  const [materialsOpen, setMaterialsOpen] = useState(false);

  // Automatically expand the top-right vectorized FOLHAS/TIRAS/DARDOS card when entering the wooden crate bench
  useEffect(() => {
    if (hud.phase === 'crafting') {
      setMaterialsOpen(true);
    }
  }, [hud.phase]);

  if (hud.phase !== 'playing' && hud.phase !== 'crafting') return null;

  const isCrafting = hud.phase === 'crafting';
  const spec = WEAPON_SPECS[hud.weaponLevel];
  const bocalSpec = MOUTHPIECE_SPECS[hud.mouthpieceLevel];
  const isAiming = !isCrafting && hud.aimProgress > 0.35;
  const isSniperScoped = !isCrafting && spec.hasScope && hud.aimProgress > 0.82;
  const crosshairOpacity = Math.min(1, Math.max(0, (hud.aimProgress - 0.3) / 0.5));
  const reserveFull = hud.reserveDarts >= hud.reserveMax;

  const canCutSheet = hud.paperSheets > 0 && hud.craftingStage === 'idle';
  const canMakeDart = hud.paperStrips > 0 && hud.craftingStage === 'idle' && !reserveFull;

  return (
    <div className="fixed inset-0 pointer-events-none z-10 overflow-hidden select-none">
      {/* SNIPER OPTICAL SCOPE OVERLAY (Level 6 at full zoom) */}
      {isSniperScoped && (
        <div
          className="absolute inset-0 transition-opacity duration-100"
          style={{
            background:
              'radial-gradient(circle at center, transparent 0%, transparent 33%, rgba(6, 10, 14, 0.88) 41%, rgba(3, 6, 9, 0.98) 54%)',
          }}
        >
          <div className="absolute inset-0 flex items-center justify-center">
            <div className="relative w-[68vmin] h-[68vmin] rounded-full border border-white/35">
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
              <div className="absolute top-1/2 left-1/2 w-1.5 h-1.5 rounded-full bg-red-500 -translate-x-1/2 -translate-y-1/2" />
            </div>
          </div>
        </div>
      )}

      {/* CENTER CROSSHAIR — Active ONLY when aiming (bringing blowgun to mouth) */}
      {isAiming && !isSniperScoped && (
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

      {/* TOP-LEFT BAR: Match Readout while playing OR Reference "< [ VOLTAR ] BANCADA DE CRAFT" header while crafting */}
      <div className="absolute top-5 left-6 flex items-center gap-4 text-sm text-white/90">
        {isCrafting ? (
          <>
            <button
              type="button"
              onClick={onExitCrafting}
              className="pointer-events-auto relative px-4 py-2.5 bg-[rgba(16,18,20,0.84)] hover:bg-[rgba(30,34,38,0.94)] border border-white/30 rounded-sm text-amber-300 hover:text-amber-200 font-display text-sm font-extrabold tracking-[0.1em] flex items-center gap-1.5 transition-colors cursor-pointer"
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
            <div className="px-3 py-1.5 bg-[rgba(10,14,18,0.58)] border border-white/15 flex items-center gap-3 font-mono-num">
              <span>
                ALVOS{' '}
                <strong className="text-white">
                  {hud.targetsTotal - hud.targetsRemaining}/{hud.targetsTotal}
                </strong>
              </span>
              <span className="text-white/35" aria-hidden="true">
                ·
              </span>
              <span>
                PONTOS <strong className="text-amber-300">{hud.score}</strong>
              </span>
            </div>

            <button
              type="button"
              onClick={onToggleMute}
              className="pointer-events-auto p-2 bg-[rgba(10,14,18,0.58)] border border-white/15 text-white/80 hover:text-white transition-colors cursor-pointer"
              aria-label={hud.muted ? 'Ativar áudio' : 'Silenciar áudio'}
              title={hud.muted ? 'Ativar áudio' : 'Silenciar áudio'}
            >
              {hud.muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>

            <button
              type="button"
              onClick={onReturnToMenu}
              className="pointer-events-auto px-2.5 py-2 bg-[rgba(10,14,18,0.58)] border border-white/15 text-white/80 hover:text-white transition-colors flex items-center gap-1.5 text-xs font-medium cursor-pointer"
              title="Voltar ao Menu Principal"
            >
              <Home className="w-3.5 h-3.5" />
              <span>Menu</span>
            </button>
          </>
        )}
      </div>

      {/* TOP-RIGHT HUD: Clickable Vectorized Resource Card (FOLHAS / TIRAS / DARDOS) + Weapon Readout */}
      <div className="absolute top-5 right-6 flex flex-col items-end gap-2">
        {isCrafting ? (
          /* CRAFTING MODE TOP-RIGHT: Exact taped vectorized card matching the user's reference layout (clickable to toggle!) */
          <div className="pointer-events-auto flex flex-col items-end">
            {materialsOpen ? (
              <button
                type="button"
                onClick={() => setMaterialsOpen(false)}
                title="Clique para recolher materiais"
                key={`craft-res-${hud.ammoPulseId}`}
                className={`relative w-[220px] px-5 py-4 bg-[rgba(16,18,20,0.84)] hover:bg-[rgba(24,28,32,0.9)] border rounded-sm text-left transition-colors cursor-pointer ${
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
                      FOLHAS: <strong className="font-mono-num text-white">{hud.paperSheets}</strong>
                    </span>
                  </div>
                  <div className="flex items-center gap-3.5">
                    <PaperStripIcon className="w-5 h-5 text-white shrink-0" />
                    <span>
                      TIRAS:{' '}
                      <strong className="font-mono-num text-amber-200">
                        {hud.paperStrips <= 4 ? `${hud.paperStrips} / 4` : hud.paperStrips}
                      </strong>
                    </span>
                  </div>
                  <div className="flex items-center gap-3.5">
                    <PaperDartDiagonalIcon className="w-5 h-5 text-white shrink-0" />
                    <span>
                      DARDOS:{' '}
                      <strong
                        className={`font-mono-num ${
                          hud.ammoPulseId > 0 ? 'text-emerald-300' : 'text-white'
                        }`}
                      >
                        {hud.reserveDarts}
                      </strong>
                      <span className="text-xs text-white/50 font-mono-num ml-1">
                        /{hud.reserveMax}
                      </span>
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
                <span>MATERIAIS ({hud.paperSheets} · {hud.paperStrips} · {hud.reserveDarts})</span>
              </button>
            )}
          </div>
        ) : (
          /* PLAYING MODE TOP-RIGHT: Weapon Vector Silhouette + Clickable Toggle for Vectorized FOLHAS / TIRAS / DARDOS */
          <>
            <button
              type="button"
              onClick={() => setMaterialsOpen((prev) => !prev)}
              title="Clique para mostrar/ocultar Folhas, Tiras e Dardos vetorizados"
              className="pointer-events-auto w-[270px] px-4 py-3 bg-[rgba(8,10,12,0.66)] hover:bg-[rgba(14,18,22,0.78)] border border-white/18 hover:border-white/35 text-white/85 text-left transition-colors cursor-pointer"
            >
              {/* Weapon vector silhouette */}
              <div className="flex items-center justify-between gap-2">
                <WeaponSilhouette
                  level={hud.weaponLevel}
                  hasQuiver={hud.hasQuiver}
                  className="w-44 h-11 text-white/85"
                />
                <span className="font-mono-num text-[11px] text-white/55 self-start">
                  NV.{hud.weaponLevel}
                </span>
              </div>

              {/* Weapon Name */}
              <div className="mt-1 font-display text-xs font-semibold tracking-wider text-white/90 truncate">
                {spec.name}
              </div>

              {/* Hairline divider */}
              <div className="my-2 h-[1px] bg-white/15" />

              {/* Pure White Paper Dart Vector Icon + Ammo Counter */}
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <PaperDartIcon className="w-9 h-4 text-white" />
                  <div className="font-mono-num text-xl font-semibold tracking-tight leading-none text-white/90">
                    <span className={hud.loadedDarts === 0 ? 'text-red-400' : 'text-white/95'}>
                      {hud.loadedDarts}
                    </span>
                    <span className="mx-1 text-white/45">/</span>
                    <span className="text-white/85">{hud.reserveDarts}</span>
                  </div>
                </div>

                {hud.hasQuiver ? (
                  <div className="font-mono-num text-[11px] font-semibold text-white/85 tracking-wide">
                    +5 PORTA-DARDOS
                  </div>
                ) : (
                  <div className="font-mono-num text-[11px] text-white/55">
                    MÁX {hud.reserveMax}
                  </div>
                )}
              </div>

              {/* Active Bocal (Mouthpiece) Mod indicator + subtle click-to-expand materials cue */}
              <div className="mt-2 pt-1.5 border-t border-white/12 flex items-center justify-between text-[10px] font-display tracking-wider">
                {hud.mouthpieceLevel > 0 ? (
                  <span className="text-amber-300 font-bold">
                    {bocalSpec.shortName} · -{Math.round((1 - bocalSpec.gravityMult) * 100)}% QUEDA
                  </span>
                ) : (
                  <span className="text-white/45">BOCAL: PADRÃO</span>
                )}
                <span className="text-cyan-200/85">
                  {materialsOpen ? '▲ OCULTAR' : '▼ MATERIAIS'}
                </span>
              </div>
            </button>

            {/* Clickable Expanded Vectorized Resource Panel in Playing Mode */}
            {materialsOpen && (
              <div className="pointer-events-auto relative w-[270px] px-4 py-3 bg-[rgba(14,17,20,0.86)] border border-white/25 rounded-sm text-white">
                <TapePatch className="-top-1.5 -right-2 rotate-[32deg]" />
                <div className="grid grid-cols-3 gap-2 text-center">
                  <div className="flex flex-col items-center gap-1 py-1 bg-white/5 border border-white/10">
                    <PaperSheetIcon className="w-4 h-4 text-white" />
                    <span className="text-[10px] font-display tracking-wider text-white/65">
                      FOLHAS
                    </span>
                    <span className="font-mono-num text-sm font-bold text-white">
                      {hud.paperSheets}
                    </span>
                  </div>
                  <div className="flex flex-col items-center gap-1 py-1 bg-white/5 border border-white/10">
                    <PaperStripIcon className="w-4 h-4 text-white" />
                    <span className="text-[10px] font-display tracking-wider text-white/65">
                      TIRAS
                    </span>
                    <span className="font-mono-num text-sm font-bold text-amber-200">
                      {hud.paperStrips <= 4 ? `${hud.paperStrips}/4` : hud.paperStrips}
                    </span>
                  </div>
                  <div className="flex flex-col items-center gap-1 py-1 bg-white/5 border border-white/10">
                    <PaperDartDiagonalIcon className="w-4 h-4 text-white" />
                    <span className="text-[10px] font-display tracking-wider text-white/65">
                      DARDOS
                    </span>
                    <span className="font-mono-num text-sm font-bold text-white">
                      {hud.reserveDarts}
                    </span>
                  </div>
                </div>
              </div>
            )}

            {/* Reload progress indicator or empty chamber cue */}
            {hud.posture === 'reloading' ? (
              <div className="w-[270px] px-3 py-1.5 bg-[rgba(8,10,12,0.68)] border border-white/15">
                <div className="flex items-center justify-between text-[11px] text-white/85 mb-1">
                  <span>Inserindo dardo de papel...</span>
                  <span className="font-mono-num">{Math.round(hud.reloadProgress * 100)}%</span>
                </div>
                <div className="w-full h-1 bg-white/15 overflow-hidden">
                  <div
                    className="h-full bg-white/85"
                    style={{ width: `${Math.round(hud.reloadProgress * 100)}%` }}
                  />
                </div>
              </div>
            ) : hud.loadedDarts === 0 && hud.reserveDarts > 0 ? (
              <div className="px-3 py-1 bg-[rgba(8,10,12,0.68)] border border-amber-400/45 text-xs text-amber-200 font-medium">
                Pressione [R] para carregar dardo
              </div>
            ) : null}
          </>
        )}
      </div>

      {/* TOAST NOTIFICATION (Top-Center) */}
      {hud.toast && (
        <div
          key={hud.toast.id}
          className="absolute top-6 left-1/2 -translate-x-1/2 px-4 py-2 bg-[rgba(8,12,16,0.86)] border border-white/20 text-sm font-medium tracking-wide"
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

      {/* CRAFTING WORKBENCH CONTROLS (Matches reference layout: side-by-side taped buttons centered at bottom!) */}
      {isCrafting && (
        <>
          {/* Active crafting animation progress indicator — fills strictly ONCE during slicing or dart folding */}
          {(hud.craftingStage === 'slicing' || hud.craftingStage === 'folding') && (
            <div className="absolute top-20 left-1/2 -translate-x-1/2 w-[310px] px-4 py-2.5 bg-[rgba(10,13,16,0.88)] border border-white/25 text-white">
              <div className="flex items-center justify-between text-xs mb-1.5">
                <span className="font-medium">
                  {hud.craftingStage === 'slicing'
                    ? 'Cortando folha em 4 tiras horizontais...'
                    : hud.craftingProgress < 0.58
                      ? 'Dobrando tira em dardo branco...'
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

          {/* BOTTOM-CENTER SIDE-BY-SIDE TAPED CRAFTING BUTTONS */}
          <div className="absolute bottom-6 left-1/2 -translate-x-1/2 pointer-events-auto flex flex-col items-center gap-2.5">
            <div className="flex items-stretch gap-5">
              {/* Button 1: [ CORTAR FOLHA ] / DIVIDIR EM 4 PARTES */}
              <button
                type="button"
                disabled={!canCutSheet}
                onClick={onCraftCutSheet}
                className={`relative min-w-[235px] px-5 py-3.5 rounded-sm border-2 flex items-center gap-3.5 text-left transition-all ${
                  canCutSheet
                    ? 'bg-[rgba(52,38,18,0.88)] hover:bg-[rgba(70,50,22,0.95)] border-amber-400 shadow-[0_0_24px_rgba(251,191,36,0.36)] text-white cursor-pointer'
                    : 'bg-[rgba(18,20,22,0.78)] border-white/22 text-white/40 cursor-not-allowed'
                }`}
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
                    {hud.paperSheets > 0 ? 'DIVIDIR EM 4 PARTES' : 'SEM FOLHAS NO BOLSO'}
                  </div>
                </div>
              </button>

              {/* Button 2: [ FAZER DARDO ] / CRIAR 1 DARDO */}
              <button
                type="button"
                disabled={!canMakeDart}
                onClick={onCraftDartFromStrip}
                className={`relative min-w-[235px] px-5 py-3.5 rounded-sm border-2 flex items-center gap-3.5 text-left transition-all ${
                  canMakeDart
                    ? 'bg-[rgba(22,26,30,0.88)] hover:bg-[rgba(36,42,48,0.95)] border-white/75 hover:border-amber-300 shadow-[0_0_18px_rgba(255,255,255,0.16)] text-white cursor-pointer'
                    : 'bg-[rgba(18,20,22,0.78)] border-white/22 text-white/40 cursor-not-allowed'
                }`}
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
                      ? `RESERVA CHEIA (${hud.reserveMax})`
                      : hud.paperStrips > 0
                        ? `CRIAR 1 DARDO (${hud.paperStrips} ${hud.paperStrips === 1 ? 'tira' : 'tiras'})`
                        : 'CRIAR 1 DARDO'}
                  </div>
                </div>
              </button>
            </div>

            <div className="px-3 py-1 bg-[rgba(10,12,14,0.72)] text-[11px] text-white/75 tracking-wide">
              {hud.paperStrips > 0
                ? 'Clique na pilha de tiras à direita ou em [ FAZER DARDO ] · Tiras restantes ficam guardadas ao sair'
                : 'Encontre folhas escondidas no chão do labirinto para recortar 4 tiras neste caixote'}
            </div>
          </div>
        </>
      )}

      {/* CONTEXTUAL NEARBY PICKUP OR POSTURE HINT (Bottom-Center — playing only) */}
      {!isCrafting && (
        <div className="absolute bottom-7 left-1/2 -translate-x-1/2 flex flex-col items-center gap-2">
          {hud.nearbyPrompt && (
            <div
              className={`px-4 py-2 bg-[rgba(8,12,16,0.86)] border text-sm font-medium ${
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
            <div className="px-4 py-1.5 bg-[rgba(8,12,16,0.76)] border border-white/20 text-xs text-white/90">
              {hud.hintText}
            </div>
          )}

          {!hud.nearbyPrompt && !hud.hintText && (
            <div className="px-3 py-1 bg-[rgba(8,12,16,0.52)] text-[11px] text-white/75 tracking-wide">
              {isAiming
                ? hud.loadedDarts > 0
                  ? 'Botão Esquerdo: Soprar dardo · Espaço: Pular · Solte Botão Direito para baixar'
                  : 'Cano vazio · Pressione R para recarregar'
                : 'Botão Direito (ou F): Levar à boca · Espaço: Pular · E: Interagir / Caixote · R: Recarregar'}
            </div>
          )}
        </div>
      )}

      {/* BOTTOM-LEFT CIRCULAR RADAR MINIMAP ("LABIRINTO - ÁREA 1" — playing only) */}
      {!isCrafting && (
        <div className="absolute bottom-5 left-6">
          <RadarMinimap radar={radar} />
        </div>
      )}

      {/* BOTTOM-RIGHT COMPACT UNLOCKED WEAPON SLOTS (Keys 1-6 — playing only) */}
      {!isCrafting && (
        <div className="absolute bottom-5 right-6 flex items-center gap-1.5 pointer-events-auto">
          {([1, 2, 3, 4, 5, 6] as WeaponLevel[]).map((lvl) => {
            const unlocked = hud.unlockedWeapons.includes(lvl);
            const active = hud.weaponLevel === lvl;
            return (
              <button
                key={lvl}
                type="button"
                disabled={!unlocked}
                onClick={() => onSelectWeapon(lvl)}
                title={unlocked ? WEAPON_SPECS[lvl].name : 'Bloqueado — encontre no labirinto'}
                className={`w-8 h-8 font-mono-num text-xs font-semibold border transition-colors ${
                  active
                    ? 'bg-white/85 text-[#0b0f13] border-white'
                    : unlocked
                      ? 'bg-[rgba(8,10,12,0.58)] text-white/85 border-white/25 hover:border-white/60'
                      : 'bg-[rgba(8,10,12,0.34)] text-white/25 border-white/10 cursor-default'
                }`}
              >
                {lvl}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};
