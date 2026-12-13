import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { ChevronLeft, ChevronRight, RotateCcw, Sparkles } from 'lucide-react';
import { createProceduralTextures } from '../game/textures';
import { GamepadNavAction, WEAPON_SPECS, WeaponLevel } from '../game/types';
import {
  createCardboardKarambitModel,
  createWeaponMaterials,
  createWeaponModel,
  disposeObject3D,
} from '../game/weapons';

export type ArsenalWeaponId = WeaponLevel | 'karambit';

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

function buildCenteredWeaponGroup(
  id: ArsenalWeaponId,
  mats: ReturnType<typeof createWeaponMaterials>,
): THREE.Group {
  const wrapper = new THREE.Group();
  const raw =
    id === 'karambit'
      ? createCardboardKarambitModel(mats)
      : createWeaponModel(id, 'none', mats, 0, 0);

  // Center the geometry cleanly around (0,0,0) so 360-degree drag rotation pivots around the weapon center
  const box = new THREE.Box3().setFromObject(raw);
  const center = new THREE.Vector3();
  box.getCenter(center);
  raw.position.sub(center);

  // Orient sideways-angled hero view (barrel pointing forward-right)
  wrapper.add(raw);
  if (id === 'karambit') {
    wrapper.scale.setScalar(2.15);
    wrapper.rotation.set(0.15, -0.45, 0.25);
  } else {
    wrapper.scale.setScalar(1.25);
    wrapper.rotation.set(0.06, -Math.PI * 0.34, 0.04);
  }
  return wrapper;
}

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
            className={`h-2.5 flex-1 rounded-[1px] transition-colors ${
              idx < filledCount
                ? 'bg-amber-300 shadow-[0_0_6px_rgba(252,211,77,0.45)]'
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

interface ArsenalCarouselModalProps {
  initialWeapon: WeaponLevel;
  onClose: () => void;
  onSelectMenuWeapon: (level: WeaponLevel) => void;
  subscribeGamepadNav: (listener: (action: GamepadNavAction) => void) => () => void;
  onPlayMenuNavSound: (isConfirm?: boolean) => void;
}

export const ArsenalCarouselModal: React.FC<ArsenalCarouselModalProps> = ({
  initialWeapon,
  onClose,
  onSelectMenuWeapon,
  subscribeGamepadNav,
  onPlayMenuNavSound,
}) => {
  const initialIdx = Math.max(
    0,
    ARSENAL_ITEMS.findIndex((item) => item.id === initialWeapon),
  );
  const [selectedIdx, setSelectedIdx] = useState(initialIdx);
  const [equippedMenuWeapon, setEquippedMenuWeapon] = useState<WeaponLevel>(initialWeapon);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const selectedIdxRef = useRef(selectedIdx);
  selectedIdxRef.current = selectedIdx;

  // Interactive 3D orbit angles for the center weapon
  const dragStateRef = useRef({
    dragging: false,
    lastX: 0,
    lastY: 0,
    yawOffset: 0,
    pitchOffset: 0,
    targetYawOffset: 0,
    targetPitchOffset: 0,
    idleSpin: 0,
    slideDir: 0,
    slideAnim: 0,
  });

  const currentItem = ARSENAL_ITEMS[selectedIdx];
  const prevItem = ARSENAL_ITEMS[(selectedIdx - 1 + ARSENAL_ITEMS.length) % ARSENAL_ITEMS.length];
  const nextItem = ARSENAL_ITEMS[(selectedIdx + 1) % ARSENAL_ITEMS.length];

  const stepCarousel = (delta: -1 | 1) => {
    onPlayMenuNavSound(false);
    setSelectedIdx((prev) => (prev + delta + ARSENAL_ITEMS.length) % ARSENAL_ITEMS.length);
    const d = dragStateRef.current;
    d.targetYawOffset = 0;
    d.targetPitchOffset = 0;
    d.slideDir = delta;
    d.slideAnim = 1.0;
  };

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
  }, [onClose]);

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
  }, [subscribeGamepadNav, onClose, onSelectMenuWeapon, onPlayMenuNavSound]);

  // Dedicated Three.js 3D Carousel Stage
  useEffect(() => {
    const container = stageRef.current;
    if (!container) return;

    const renderer = new THREE.WebGLRenderer({
      antialias: window.devicePixelRatio <= 1.5,
      alpha: true,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.25));
    renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();

    const camera = new THREE.PerspectiveCamera(
      42,
      (container.clientWidth || window.innerWidth) / (container.clientHeight || window.innerHeight),
      0.05,
      30,
    );
    camera.position.set(0, 0.34, 1.92);
    camera.lookAt(0, 0.14, 0);

    const hemi = new THREE.HemisphereLight(0xfff4e0, 0x3b3328, 1.25);
    scene.add(hemi);
    const keyLight = new THREE.DirectionalLight(0xffe9c4, 2.0);
    keyLight.position.set(2.2, 3.4, 2.8);
    scene.add(keyLight);
    const rimLight = new THREE.DirectionalLight(0x7dd3fc, 0.9);
    rimLight.position.set(-2.5, 1.2, -2.0);
    scene.add(rimLight);
    const fillLight = new THREE.DirectionalLight(0xffffff, 0.55);
    fillLight.position.set(0, -1.5, 2.0);
    scene.add(fillLight);

    // Glowing Pedestal Disc + Outer Ring
    const pedestalGroup = new THREE.Group();
    pedestalGroup.position.set(0, -0.22, 0);
    const baseMat = new THREE.MeshStandardMaterial({
      color: 0x1c2026,
      roughness: 0.45,
      metalness: 0.65,
    });
    const baseCyl = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.48, 0.06, 48), baseMat);
    pedestalGroup.add(baseCyl);

    const glowRingMat = new THREE.MeshBasicMaterial({
      color: 0xfbbf24,
      transparent: true,
      opacity: 0.85,
    });
    const glowRing = new THREE.Mesh(new THREE.TorusGeometry(0.41, 0.012, 12, 56), glowRingMat);
    glowRing.rotation.x = Math.PI / 2;
    glowRing.position.y = 0.032;
    pedestalGroup.add(glowRing);

    const innerRingMat = new THREE.MeshBasicMaterial({
      color: 0xfde68a,
      transparent: true,
      opacity: 0.45,
    });
    const innerRing = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.006, 10, 48), innerRingMat);
    innerRing.rotation.x = Math.PI / 2;
    innerRing.position.y = 0.033;
    pedestalGroup.add(innerRing);
    scene.add(pedestalGroup);

    const textures = createProceduralTextures(2);
    const mats = createWeaponMaterials(textures);

    // Pre-build all 8 weapon groups so switching carousel slots is instantaneous with 0 stutter!
    const weaponGroups = ARSENAL_ITEMS.map((item) => {
      const g = buildCenteredWeaponGroup(item.id, mats);
      g.visible = false;
      scene.add(g);
      return g;
    });

    const handleResize = () => {
      if (!container) return;
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', handleResize);

    let rafId = 0;
    let lastTime = performance.now();

    const animate = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      const d = dragStateRef.current;
      if (!d.dragging) {
        d.idleSpin += dt * 0.42;
      }
      d.yawOffset += (d.targetYawOffset - d.yawOffset) * Math.min(1, dt * 10);
      d.pitchOffset += (d.targetPitchOffset - d.pitchOffset) * Math.min(1, dt * 10);
      if (d.slideAnim > 0) {
        d.slideAnim = Math.max(0, d.slideAnim - dt * 4.5);
      }

      const idx = selectedIdxRef.current;
      const total = weaponGroups.length;
      const prevIdx = (idx - 1 + total) % total;
      const nextIdx = (idx + 1) % total;

      const slideOffset = d.slideAnim * d.slideAnim * d.slideDir * 0.55;

      for (let i = 0; i < total; i++) {
        const g = weaponGroups[i];
        if (i === idx) {
          g.visible = true;
          const bob = Math.sin(now * 0.0022) * 0.016;
          g.position.set(slideOffset, 0.14 + bob, 0.08);
          g.scale.setScalar(1.0);
          g.rotation.set(
            d.pitchOffset,
            d.yawOffset + d.idleSpin,
            0,
          );
        } else if (i === prevIdx) {
          g.visible = true;
          g.position.set(-1.02 + slideOffset * 0.5, 0.22, -0.68);
          g.scale.setScalar(0.56);
          g.rotation.set(0.06, 0.35 + Math.sin(now * 0.0012) * 0.08, 0);
        } else if (i === nextIdx) {
          g.visible = true;
          g.position.set(1.02 + slideOffset * 0.5, 0.22, -0.68);
          g.scale.setScalar(0.56);
          g.rotation.set(0.06, -0.35 + Math.sin(now * 0.0012) * 0.08, 0);
        } else {
          g.visible = false;
        }
      }

      glowRingMat.opacity = 0.72 + Math.sin(now * 0.003) * 0.18;
      renderer.render(scene, camera);
      rafId = requestAnimationFrame(animate);
    };

    rafId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', handleResize);
      weaponGroups.forEach((g) => disposeObject3D(g, mats.sharedSet));
      disposeObject3D(pedestalGroup);
      baseMat.dispose();
      glowRingMat.dispose();
      innerRingMat.dispose();
      mats.dispose();
      textures.dispose();
      renderer.dispose();
      if (renderer.domElement.parentElement === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = dragStateRef.current;
    d.dragging = true;
    d.lastX = e.clientX;
    d.lastY = e.clientY;
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = dragStateRef.current;
    if (!d.dragging) return;
    const dx = e.clientX - d.lastX;
    const dy = e.clientY - d.lastY;
    d.lastX = e.clientX;
    d.lastY = e.clientY;
    d.targetYawOffset += dx * 0.011;
    d.targetPitchOffset = Math.max(-0.85, Math.min(0.85, d.targetPitchOffset + dy * 0.009));
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    dragStateRef.current.dragging = false;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // ignore
    }
  };

  const handleResetRotation = () => {
    const d = dragStateRef.current;
    d.targetYawOffset = 0;
    d.targetPitchOffset = 0;
    d.idleSpin = 0;
  };

  const isBlowgun = typeof currentItem.id === 'number';
  const isEquippedInMenu = isBlowgun && currentItem.id === equippedMenuWeapon;

  return (
    <div className="fixed inset-0 z-30 pointer-events-auto flex flex-col justify-between bg-[radial-gradient(circle_at_50%_42%,rgba(34,29,22,0.88)_0%,rgba(12,14,18,0.96)_68%,rgba(8,10,12,0.99)_100%)] backdrop-blur-md select-none">
      {/* Interactive 3D Weapon Carousel Stage (Click & Drag to rotate 3D weapon!) */}
      <div
        ref={stageRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        className="absolute inset-0 cursor-grab active:cursor-grabbing"
      />

      {/* TOP HEADER BAR */}
      <div className="relative z-10 pointer-events-none flex items-center justify-between gap-4 px-6 md:px-10 pt-5">
        <div className="pointer-events-auto flex items-center gap-4">
          <button
            type="button"
            onClick={() => {
              onPlayMenuNavSound(false);
              onClose();
            }}
            className="px-4 py-2 bg-black/65 hover:bg-black/85 border border-white/30 hover:border-amber-400/70 text-white font-display text-xs font-bold tracking-[0.14em] rounded-sm cursor-pointer flex items-center gap-1.5 transition-colors"
          >
            <ChevronLeft className="w-4 h-4" />
            <span>VOLTAR</span>
          </button>
          <div>
            <h2 className="font-display text-xl md:text-2xl font-extrabold tracking-[0.12em] text-white">
              ARSENAL
            </h2>
            <p className="text-[11px] tracking-[0.12em] text-white/65">
              INSPECIONE TODAS AS ARMAS DO JOGO EM 3D
            </p>
          </div>
        </div>

        <div className="pointer-events-auto flex items-center gap-2.5">
          <button
            type="button"
            onClick={handleResetRotation}
            title="Centralizar ângulo 3D"
            className="px-3 py-1.5 bg-black/55 hover:bg-black/80 border border-white/20 text-white/80 hover:text-amber-300 text-[11px] font-display font-bold tracking-wider rounded-sm cursor-pointer flex items-center gap-1.5"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">RECENTRAR 3D</span>
          </button>
          <div className="px-3.5 py-1.5 bg-black/65 border border-amber-400/35 rounded-sm font-mono-num text-xs font-bold text-amber-300">
            {selectedIdx + 1} / {ARSENAL_ITEMS.length}
          </div>
        </div>
      </div>

      {/* CENTER-TOP WEAPON TITLE BANNER */}
      <div className="relative z-10 pointer-events-none flex flex-col items-center mt-2 px-4">
        <div className="px-6 py-2.5 bg-[rgba(14,16,20,0.82)] border border-white/25 shadow-xl rounded-sm text-center backdrop-blur-sm">
          <div className="font-display text-lg md:text-2xl font-extrabold tracking-[0.08em] text-white">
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
            className="pointer-events-auto w-12 h-14 bg-black/65 hover:bg-amber-400/20 border border-white/30 hover:border-amber-400 text-white hover:text-amber-300 rounded-sm cursor-pointer flex items-center justify-center transition-all shadow-lg"
          >
            <ChevronLeft className="w-7 h-7" />
          </button>
          <div className="hidden md:block px-2.5 py-1 bg-black/60 border border-white/15 rounded-sm text-[10px] font-display font-bold tracking-wider text-white/70">
            {prevItem.badge}: {prevItem.id === 'karambit' ? 'KARAMBIT' : WEAPON_SPECS[prevItem.id].shortName}
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="hidden md:block px-2.5 py-1 bg-black/60 border border-white/15 rounded-sm text-[10px] font-display font-bold tracking-wider text-white/70">
            {nextItem.badge}: {nextItem.id === 'karambit' ? 'KARAMBIT' : WEAPON_SPECS[nextItem.id].shortName}
          </div>
          <button
            type="button"
            onClick={() => stepCarousel(1)}
            aria-label="Próxima arma"
            className="pointer-events-auto w-12 h-14 bg-black/65 hover:bg-amber-400/20 border border-white/30 hover:border-amber-400 text-white hover:text-amber-300 rounded-sm cursor-pointer flex items-center justify-center transition-all shadow-lg"
          >
            <ChevronRight className="w-7 h-7" />
          </button>
        </div>
      </div>

      {/* BOTTOM ATTRIBUTES PANEL + EQUIP / CAROUSEL DOTS */}
      <div className="relative z-10 pointer-events-none flex flex-col items-center px-4 pb-5 gap-2.5">
        <div className="pointer-events-auto w-full max-w-md bg-[rgba(12,15,19,0.88)] border border-white/25 rounded-sm p-4 shadow-2xl backdrop-blur-sm space-y-2.5">
          <div className="flex items-center justify-between border-b border-white/12 pb-1.5">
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

          <p className="text-[11px] leading-relaxed text-white/70">{currentItem.description}</p>

          <div className="pt-1 flex items-center justify-center gap-2.5">
            {isBlowgun ? (
              <button
                type="button"
                onClick={() => {
                  onPlayMenuNavSound(true);
                  const lvl = currentItem.id as WeaponLevel;
                  setEquippedMenuWeapon(lvl);
                  onSelectMenuWeapon(lvl);
                }}
                className={`px-5 py-2 font-display text-xs font-extrabold tracking-[0.12em] rounded-sm cursor-pointer transition-colors flex items-center gap-1.5 ${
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
        <div className="pointer-events-auto flex items-center gap-1.5 px-3 py-1.5 bg-black/60 border border-white/15 rounded-full">
          {ARSENAL_ITEMS.map((item, idx) => (
            <button
              key={String(item.id)}
              type="button"
              onClick={() => {
                onPlayMenuNavSound(false);
                setSelectedIdx(idx);
                dragStateRef.current.targetYawOffset = 0;
                dragStateRef.current.targetPitchOffset = 0;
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
