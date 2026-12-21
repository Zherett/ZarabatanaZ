import * as THREE from 'three';
import { createGlassBottleModel } from './bottleModel';
import { createCanModel } from './canModel';
import { CAN_RANGE_BOOTH, CAN_RANGE_PLAYER_SPAWN } from './canRange';
import {
  createBrownCapyCanModel,
  createPobrickersBarModel,
  getPobrickersWrapperTexture,
} from './consumableModels';
import { createRobotAmmoCrateMesh } from './robotModels';
import { ProceduralTextures } from './textures';
import {
  BoostKind,
  MOUTHPIECE_SPECS,
  MouthpieceLevel,
  WEAPON_SPECS,
  WeaponLevel,
} from './types';
import { createItemShowcaseMesh, createWeaponModel, WeaponMaterials } from './weapons';

/**
 * GALERIA DE TIRO — 30-Meter Motorized Rail Shooting Gallery & Full Arsenal Sandbox
 *
 * Reuses the shooting booth (X: 22.5..31.5, Z: 3.0..9.5) and extends 30m downrange (Z: 9.5..39.5)
 * with 5 horizontal motorized rails carrying hinged pop-down targets (Circle, Cardboard Capybara, Cardboard Robot).
 */

export const GALLERY_RANGE_BOOTH = CAN_RANGE_BOOTH;
export const GALLERY_RANGE_PLAYER_SPAWN = CAN_RANGE_PLAYER_SPAWN;
export const GALLERY_RANGE_AMMO_STATION = {
  x: 24.25,
  y: CAN_RANGE_BOOTH.counterHeight,
  z: CAN_RANGE_BOOTH.maxZ - 0.06,
};
export const GALLERY_RANGE_NOTEBOOK_POS = {
  x: 30.28,
  y: CAN_RANGE_BOOTH.counterHeight,
  z: CAN_RANGE_BOOTH.maxZ - 0.02,
};

export const GALLERY_LANE_MIN_X = 21.4;
export const GALLERY_LANE_MAX_X = 32.6;
export const GALLERY_LANE_END_Z = GALLERY_RANGE_BOOTH.maxZ + 30.0; // Exact 30m downrange (39.5m)

export type GalleryTargetVariant = 'circle' | 'capybara' | 'robot';

export interface GalleryWallInteractable {
  id: string;
  kind: 'weapon' | 'quiver' | 'drum' | 'belt' | 'mouthpiece' | 'boost' | 'consumable' | 'notebook' | 'ammo_station';
  label: string;
  weaponLevel?: WeaponLevel;
  mouthpieceLevel?: Exclude<MouthpieceLevel, 0>;
  boostKind?: Exclude<BoostKind, 'brown_capy' | 'pobrickers' | 'craft'>;
  consumableKind?: 'brown_capy' | 'pobrickers';
  /** World-space center of the interactable display */
  x: number;
  y: number;
  z: number;
  /** Raycast hit radius for crosshair targeting */
  hitRadius: number;
}

export interface GalleryRailTarget {
  id: number;
  variant: GalleryTargetVariant;
  label: string;
  railIndex: number;
  rangeMeters: number;
  /** Rail bounds in world X */
  minX: number;
  maxX: number;
  /** Current X along rail */
  x: number;
  /** World Y of the hinge pivot */
  hingeY: number;
  /** World Z of the rail */
  z: number;
  /** Lateral speed (m/s) & direction (+1 / -1) */
  speed: number;
  dir: number;
  /** Hitbox half-width & height above hingePivot */
  halfW: number;
  stemHeight: number;
  boardHeight: number;
  carriageGroup: THREE.Group;
  hingePivot: THREE.Group;
  state: 'standing' | 'falling' | 'down' | 'rising';
  fallAngle: number;
  fallVel: number;
  downTimer: number;
}

export interface GalleryScoreboardData {
  lastSeconds: number | null;
  bestSeconds: number | null;
  history: number[];
}

export interface GalleryRangeBuildResult {
  group: THREE.Group;
  wallMeshes: THREE.Object3D[];
  interactables: GalleryWallInteractable[];
  railTargets: GalleryRailTarget[];
  notebookHoloGroup: THREE.Group;
  setNotebookMode: (infiniteMode: boolean, keyLabel?: string) => void;
  updateScoreboard: (data: GalleryScoreboardData) => void;
  dispose: () => void;
}

/** Coarse radar grid for RadarMinimap compatibility */
export const GALLERY_RANGE_RADAR_GRID: number[][] = (() => {
  const cols = 15;
  const rows = 14;
  const grid: number[][] = [];
  for (let r = 0; r < rows; r++) {
    const row: number[] = [];
    for (let c = 0; c < cols; c++) {
      const isBorder = r === 0 || r === rows - 1 || c === 0 || c === cols - 1;
      row.push(isBorder ? 1 : 0);
    }
    grid.push(row);
  }
  return grid;
})();

export function resolveGalleryRangePlayerCollision(
  x: number,
  z: number,
  radius: number,
): { x: number; z: number } {
  const pad = radius + 0.24;
  const counterFrontPad = radius + GALLERY_RANGE_BOOTH.counterDepth * 0.5 + 0.22;
  const nx = Math.max(
    GALLERY_RANGE_BOOTH.minX + pad,
    Math.min(GALLERY_RANGE_BOOTH.maxX - pad, x),
  );
  const nz = Math.max(
    GALLERY_RANGE_BOOTH.minZ + pad,
    Math.min(GALLERY_RANGE_BOOTH.maxZ - counterFrontPad, z),
  );
  return { x: nx, z: nz };
}

export function isPointInsideGalleryRangeSolid(x: number, y: number, z: number): boolean {
  if (y < 0) return false;
  const b = GALLERY_RANGE_BOOTH;
  // Backstop wall at 30m
  if (z >= GALLERY_LANE_END_Z + 0.15) return y <= 4.4;
  // Side wooden gallery fences
  if (z >= b.maxZ && (x <= GALLERY_LANE_MIN_X + 0.1 || x >= GALLERY_LANE_MAX_X - 0.1)) {
    return y <= 3.2;
  }
  // Booth front counter parapet (allows shooting cleanly over y > counterHeight)
  if (
    x >= b.minX - 0.3 &&
    x <= b.maxX + 0.3 &&
    z >= b.maxZ - b.counterDepth * 0.5 &&
    z <= b.maxZ + b.counterDepth * 0.5 &&
    y <= b.counterHeight
  ) {
    return true;
  }
  // Booth side & back walls
  if (z >= b.minZ - 0.35 && z <= b.maxZ + 0.35 && y <= b.wallHeight) {
    if (
      (x >= b.minX - 0.35 && x <= b.minX + 0.15) ||
      (x >= b.maxX - 0.15 && x <= b.maxX + 0.35) ||
      (z >= b.minZ - 0.35 && z <= b.minZ + 0.15 && x >= b.minX && x <= b.maxX)
    ) {
      return true;
    }
  }
  return false;
}

function createHeaderSignTexture(title: string, subtitle: string, accent = '#f59e0b'): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 112;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#181c22';
  ctx.fillRect(0, 0, 512, 112);
  ctx.strokeStyle = accent;
  ctx.lineWidth = 6;
  ctx.strokeRect(6, 6, 500, 100);

  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 34px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, 256, 44);

  ctx.fillStyle = accent;
  ctx.font = 'bold 20px monospace';
  ctx.fillText(subtitle, 256, 82);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createSmallTagTexture(text: string, accent = '#fbbf24'): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 64;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#14181e';
  ctx.fillRect(0, 0, 256, 64);
  ctx.strokeStyle = accent;
  ctx.lineWidth = 4;
  ctx.strokeRect(4, 4, 248, 56);

  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 22px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 128, 34);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createDistanceMarkerTexture(label: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#3b2716';
  ctx.fillRect(0, 0, 256, 128);
  ctx.strokeStyle = '#f59e0b';
  ctx.lineWidth = 8;
  ctx.strokeRect(8, 8, 240, 112);

  ctx.fillStyle = '#fef3c7';
  ctx.font = 'bold 62px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, 128, 66);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createFairgroundGrassTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#7c7648';
  ctx.fillRect(0, 0, 512, 512);

  let seed = 4242;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let i = 0; i < 4200; i++) {
    const x = rand() * 512;
    const y = rand() * 512;
    const r = 1.5 + rand() * 5.5;
    const pick = rand();
    ctx.fillStyle =
      pick < 0.35
        ? 'rgba(92, 108, 52, 0.42)'
        : pick < 0.7
          ? 'rgba(138, 116, 74, 0.38)'
          : 'rgba(166, 146, 98, 0.32)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 11);
  tex.needsUpdate = true;
  return tex;
}

function createWoodPlankTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#9c774c';
  ctx.fillRect(0, 0, 512, 512);

  const planks = 8;
  const pw = 512 / planks;
  for (let i = 0; i < planks; i++) {
    const shade = (i % 3) * 8 - 8;
    ctx.fillStyle = `rgb(${158 + shade}, ${120 + shade}, ${76 + shade})`;
    ctx.fillRect(i * pw + 2, 0, pw - 4, 512);
    ctx.fillStyle = '#5c4126';
    ctx.fillRect(i * pw, 0, 3, 512);
    // Grain streaks
    ctx.strokeStyle = 'rgba(72, 48, 26, 0.22)';
    ctx.lineWidth = 2;
    for (let g = 0; g < 6; g++) {
      ctx.beginPath();
      const gx = i * pw + 8 + g * 9;
      ctx.moveTo(gx, 0);
      ctx.bezierCurveTo(gx + 4, 170, gx - 4, 340, gx + 2, 512);
      ctx.stroke();
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 1);
  tex.needsUpdate = true;
  return tex;
}

/** High-contrast circular bullseye target texture */
function createCircleTargetTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  const cx = 256;
  const cy = 256;

  ctx.clearRect(0, 0, 512, 512);
  const rings: Array<[number, string]> = [
    [244, '#1f2937'],
    [232, '#f8fafc'],
    [190, '#111827'],
    [146, '#ef4444'],
    [102, '#f8fafc'],
    [58, '#ef4444'],
    [24, '#facc15'],
  ];
  for (const [r, col] of rings) {
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/** Cardboard cutout texture with hand-drawn cartoon Capybara illustration */
function createCardboardCapybaraTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;

  // Corrugated kraft cardboard backing
  ctx.fillStyle = '#c49a6c';
  ctx.fillRect(0, 0, 512, 512);
  ctx.strokeStyle = 'rgba(102, 70, 38, 0.22)';
  ctx.lineWidth = 3;
  for (let y = 8; y < 512; y += 14) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(512, y);
    ctx.stroke();
  }
  ctx.strokeStyle = '#6b4726';
  ctx.lineWidth = 14;
  ctx.strokeRect(7, 7, 498, 498);

  // Hand-drawn bold marker Capybara silhouette & friendly chill expression!
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Body (plump oval)
  ctx.fillStyle = '#8b5e34';
  ctx.strokeStyle = '#23170e';
  ctx.lineWidth = 12;
  ctx.beginPath();
  ctx.ellipse(235, 320, 150, 96, -0.05, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Legs
  const legs = [132, 182, 290, 340];
  for (const lx of legs) {
    ctx.fillStyle = '#704825';
    ctx.beginPath();
    ctx.roundRect(lx - 18, 378, 36, 78, 12);
    ctx.fill();
    ctx.stroke();
  }

  // Iconic boxy Capybara head
  ctx.fillStyle = '#9c6b3d';
  ctx.beginPath();
  ctx.roundRect(290, 152, 162, 118, 36);
  ctx.fill();
  ctx.stroke();

  // Small rounded ears
  ctx.fillStyle = '#7a4f28';
  ctx.beginPath();
  ctx.ellipse(322, 150, 20, 26, -0.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Dark muzzle snout
  ctx.fillStyle = '#5c3a1e';
  ctx.beginPath();
  ctx.roundRect(386, 178, 64, 72, 20);
  ctx.fill();
  ctx.stroke();

  // Chill half-closed eye
  ctx.fillStyle = '#1c1917';
  ctx.beginPath();
  ctx.arc(360, 196, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#23170e';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(342, 186);
  ctx.lineTo(378, 188);
  ctx.stroke();

  // Nostril & tiny smile
  ctx.fillStyle = '#1c1917';
  ctx.beginPath();
  ctx.arc(430, 204, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(410, 232);
  ctx.quadraticCurveTo(428, 240, 444, 228);
  ctx.stroke();

  // Orange tangerine sitting on its head (classic meme detail!)
  ctx.fillStyle = '#f97316';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.arc(365, 132, 26, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#22c55e';
  ctx.beginPath();
  ctx.ellipse(374, 104, 14, 7, -0.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Subtle bullseye painted on torso for clear aim reference
  ctx.strokeStyle = '#dc2626';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.arc(230, 320, 46, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#dc2626';
  ctx.beginPath();
  ctx.arc(230, 320, 14, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/** Cardboard cutout texture with hand-drawn Cardboard Robot illustration */
function createCardboardRobotTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;

  // Corrugated kraft cardboard backing
  ctx.fillStyle = '#c49a6c';
  ctx.fillRect(0, 0, 512, 512);
  ctx.strokeStyle = 'rgba(102, 70, 38, 0.22)';
  ctx.lineWidth = 3;
  for (let y = 8; y < 512; y += 14) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(512, y);
    ctx.stroke();
  }
  ctx.strokeStyle = '#5c3c1e';
  ctx.lineWidth = 14;
  ctx.strokeRect(7, 7, 498, 498);

  ctx.strokeStyle = '#1f160f';
  ctx.lineWidth = 11;
  ctx.lineJoin = 'round';

  // Antenna
  ctx.beginPath();
  ctx.moveTo(256, 86);
  ctx.lineTo(256, 48);
  ctx.stroke();
  ctx.fillStyle = '#ef4444';
  ctx.beginPath();
  ctx.arc(256, 44, 16, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Square cardboard robot head
  ctx.fillStyle = '#b08250';
  ctx.fillRect(166, 88, 180, 126);
  ctx.strokeRect(166, 88, 180, 126);

  // Glowing red visor eyes
  ctx.fillStyle = '#18181b';
  ctx.fillRect(188, 122, 136, 46);
  ctx.fillStyle = '#ef4444';
  ctx.fillRect(204, 134, 34, 22);
  ctx.fillRect(274, 134, 34, 22);

  // Grin grille
  ctx.fillStyle = '#27272a';
  ctx.fillRect(206, 182, 100, 18);

  // Boxy torso
  ctx.fillStyle = '#9e7040';
  ctx.fillRect(128, 228, 256, 184);
  ctx.strokeRect(128, 228, 256, 184);

  // Side arms
  ctx.fillStyle = '#8b5f34';
  ctx.fillRect(66, 242, 54, 140);
  ctx.strokeRect(66, 242, 54, 140);
  ctx.fillRect(392, 242, 54, 140);
  ctx.strokeRect(392, 242, 54, 140);

  // Treads / legs
  ctx.fillStyle = '#334155';
  ctx.fillRect(156, 412, 72, 66);
  ctx.strokeRect(156, 412, 72, 66);
  ctx.fillRect(284, 412, 72, 66);
  ctx.strokeRect(284, 412, 72, 66);

  // Chest target core
  ctx.fillStyle = '#f8fafc';
  ctx.beginPath();
  ctx.arc(256, 320, 52, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#ef4444';
  ctx.beginPath();
  ctx.arc(256, 320, 26, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function formatGalleryBoardTime(totalSeconds: number): string {
  const clamped = Math.max(0, totalSeconds);
  const mins = Math.floor(clamped / 60);
  const secs = Math.floor(clamped % 60);
  const tenths = Math.floor((clamped * 10) % 10);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${tenths}`;
}

/**
 * Builds the complete 3D "GALERIA DE TIRO" (30m moving-rail gallery + interactive arsenal/accessory/buff booth).
 */
export function buildGalleryRangeGeometry(
  textures: ProceduralTextures,
  weaponMats: WeaponMaterials,
): GalleryRangeBuildResult {
  const group = new THREE.Group();
  const wallMeshes: THREE.Object3D[] = [];
  const interactables: GalleryWallInteractable[] = [];
  const railTargets: GalleryRailTarget[] = [];
  const disposables: { dispose: () => void }[] = [];

  const b = GALLERY_RANGE_BOOTH;
  const boothW = b.maxX - b.minX; // 9.0m
  const boothD = b.maxZ - b.minZ; // 6.5m
  const boothCx = (b.minX + b.maxX) * 0.5; // 27.0m
  const boothCz = (b.minZ + b.maxZ) * 0.5; // 6.25m

  const texLoader = new THREE.TextureLoader();
  const baseUrl =
    (import.meta as unknown as { env?: { BASE_URL?: string } }).env?.BASE_URL ?? '/';
  const normalizedBase = baseUrl.endsWith('/') ? baseUrl : `${baseUrl}/`;

  // Shared PBR concrete, red brick, structural pillar, rebar, and clean stylized wood materials
  const useFloorPbr = Boolean(textures.concreteFloorNormal);
  const floorMap = textures.concreteFloorMap.clone();
  floorMap.repeat.set(22, 22);
  floorMap.needsUpdate = true;
  let floorNormal: THREE.CanvasTexture | undefined;
  let unitConcreteMap: THREE.CanvasTexture | undefined;
  let unitConcreteNormal: THREE.CanvasTexture | undefined;
  if (useFloorPbr) {
    floorNormal = textures.concreteFloorNormal!.clone();
    floorNormal.repeat.set(22, 22);
    floorNormal.needsUpdate = true;
    unitConcreteMap = textures.concreteFloorMap.clone();
    unitConcreteMap.repeat.set(1, 1);
    unitConcreteMap.needsUpdate = true;
    unitConcreteNormal = textures.concreteFloorNormal!.clone();
    unitConcreteNormal.repeat.set(1, 1);
    unitConcreteNormal.needsUpdate = true;
    disposables.push(floorNormal, unitConcreteMap, unitConcreteNormal);
  }
  const cleanWoodMap = textures.woodPlankMap.clone();
  cleanWoodMap.repeat.set(2, 2);
  cleanWoodMap.needsUpdate = true;
  const cleanWoodBump = textures.woodPlankBump.clone();
  cleanWoodBump.repeat.set(2, 2);
  cleanWoodBump.needsUpdate = true;
  disposables.push(floorMap, cleanWoodMap, cleanWoodBump);

  const groundCementMat = new THREE.MeshStandardMaterial({
    map: floorMap,
    ...(useFloorPbr
      ? { normalMap: floorNormal, normalScale: new THREE.Vector2(0.55, 0.55), roughness: 0.9 }
      : { bumpMap: textures.concreteFloorBump, bumpScale: 0.05, roughness: 0.92 }),
    metalness: 0.01,
  });
  const useBrickPbr = Boolean(textures.redBrickNormal);
  const brickWallMat = new THREE.MeshStandardMaterial({
    map: textures.redBrickMap,
    ...(useBrickPbr
      ? { normalMap: textures.redBrickNormal, normalScale: new THREE.Vector2(0.8, 0.8), roughness: 0.88 }
      : { bumpMap: textures.redBrickBump, bumpScale: 0.1, roughness: 0.87 }),
    metalness: 0.02,
  });
  const pillarMat = new THREE.MeshStandardMaterial({
    color: 0xe2e0da,
    map: textures.concretePillarMap,
    bumpMap: textures.concretePillarBump,
    bumpScale: 0.025,
    roughness: 0.91,
    metalness: 0.02,
  });
  const rebarMat = new THREE.MeshStandardMaterial({
    color: 0x735c4e,
    map: textures.rebarMap,
    bumpMap: textures.rebarBump,
    bumpScale: 0.03,
    roughness: 0.72,
    metalness: 0.56,
  });
  const darkWoodMat = new THREE.MeshStandardMaterial({
    map: cleanWoodMap,
    bumpMap: cleanWoodBump,
    bumpScale: 0.03,
    color: 0x9c744c,
    roughness: 0.84,
    metalness: 0.02,
  });
  const pegboardMat = new THREE.MeshStandardMaterial({
    color: 0x262b33,
    roughness: 0.82,
    metalness: 0.14,
  });
  const steelMat = new THREE.MeshStandardMaterial({
    color: 0x3b424c,
    roughness: 0.42,
    metalness: 0.72,
  });
  const motorMat = new THREE.MeshStandardMaterial({
    color: 0x7b8694,
    roughness: 0.36,
    metalness: 0.78,
  });
  const boothWallMat = new THREE.MeshStandardMaterial({
    map: unitConcreteMap ?? textures.concreteFloorMap,
    ...(unitConcreteNormal
      ? { normalMap: unitConcreteNormal, normalScale: new THREE.Vector2(0.45, 0.45) }
      : {}),
    color: 0xd2d0ca,
    roughness: 0.9,
    metalness: 0.02,
  });
  const counterBaseCementMat = new THREE.MeshStandardMaterial({
    map: unitConcreteMap ?? textures.concreteFloorMap,
    ...(unitConcreteNormal
      ? { normalMap: unitConcreteNormal, normalScale: new THREE.Vector2(0.45, 0.45) }
      : {}),
    color: 0xc2c0ba,
    roughness: 0.92,
    metalness: 0.02,
  });
  const counterTopMat = new THREE.MeshStandardMaterial({
    map: cleanWoodMap,
    bumpMap: cleanWoodBump,
    bumpScale: 0.035,
    color: 0xd8be9a,
    roughness: 0.8,
    metalness: 0.02,
  });
  const tapeMat = new THREE.MeshStandardMaterial({
    color: 0xe2cca4,
    roughness: 0.75,
    metalness: 0.02,
  });
  const crateWoodMat = new THREE.MeshStandardMaterial({
    map: textures.crateMap,
    color: 0xb98a58,
    roughness: 0.86,
    metalness: 0.02,
  });
  disposables.push(
    groundCementMat,
    brickWallMat,
    pillarMat,
    rebarMat,
    darkWoodMat,
    pegboardMat,
    steelMat,
    motorMat,
    boothWallMat,
    counterBaseCementMat,
    counterTopMat,
    tapeMat,
    crateWoodMat,
  );

  const createWorldUVBox = (
    bx: number,
    by: number,
    bz: number,
    bw: number,
    bh: number,
    bd: number,
    refW = 3.8,
    refH = 4.2,
    withTangents = false,
  ): THREE.BoxGeometry => {
    const geo = new THREE.BoxGeometry(bw, bh, bd);
    const pos = geo.attributes.position;
    const uv = geo.attributes.uv;
    for (let i = 0; i < pos.count; i++) {
      const face = Math.floor(i / 4);
      const wx = bx + pos.getX(i);
      const wy = by + pos.getY(i);
      const wz = bz + pos.getZ(i);
      if (face === 0 || face === 1) uv.setXY(i, wz / refW, wy / refH);
      else if (face === 4 || face === 5) uv.setXY(i, wx / refW, wy / refH);
      else uv.setXY(i, wx / refW, wz / refW);
    }
    uv.needsUpdate = true;
    if (withTangents) geo.computeTangents();
    disposables.push(geo);
    return geo;
  };

  // 1. Poured Concrete Ground (same PBR cement floor across lane & booth!)
  const groundGeo = new THREE.PlaneGeometry(90, 90);
  groundGeo.rotateX(-Math.PI / 2);
  groundGeo.computeTangents();
  const ground = new THREE.Mesh(groundGeo, groundCementMat);
  ground.position.set(boothCx, 0, 24);
  ground.receiveShadow = true;
  group.add(ground);
  wallMeshes.push(ground);
  disposables.push(groundGeo);

  // 2. Shooting Booth (Cemented walls, cemented floor, cemented lower counter front, clean wood counter top & wood roof!)
  const boothSideGeo = createWorldUVBox(b.minX - 0.16, b.wallHeight / 2, boothCz, 0.32, b.wallHeight, boothD + 0.32, 3.2, 3.2, false);
  const bLeft = new THREE.Mesh(boothSideGeo, boothWallMat);
  bLeft.position.set(b.minX - 0.16, b.wallHeight / 2, boothCz);
  bLeft.receiveShadow = true;
  const boothRightGeo = createWorldUVBox(b.maxX + 0.16, b.wallHeight / 2, boothCz, 0.32, b.wallHeight, boothD + 0.32, 3.2, 3.2, false);
  const bRight = new THREE.Mesh(boothRightGeo, boothWallMat);
  bRight.position.set(b.maxX + 0.16, b.wallHeight / 2, boothCz);
  bRight.receiveShadow = true;

  const boothBackGeo = createWorldUVBox(boothCx, b.wallHeight / 2, b.minZ - 0.16, boothW + 0.64, b.wallHeight, 0.32, 3.2, 3.2, false);
  const bBack = new THREE.Mesh(boothBackGeo, boothWallMat);
  bBack.position.set(boothCx, b.wallHeight / 2, b.minZ - 0.16);
  bBack.receiveShadow = true;

  // Clean stylized wood roof & support beams
  const roofGeo = new THREE.BoxGeometry(boothW + 1.0, 0.22, boothD + 1.0);
  const roof = new THREE.Mesh(roofGeo, darkWoodMat);
  roof.position.set(boothCx, b.wallHeight + 0.11, boothCz + 0.2);
  roof.castShadow = true;
  roof.receiveShadow = true;

  const beamGeo = new THREE.BoxGeometry(0.22, 0.22, boothD + 0.6);
  for (const bx of [b.minX + 0.2, boothCx, b.maxX - 0.2]) {
    const beam = new THREE.Mesh(beamGeo, darkWoodMat);
    beam.position.set(bx, b.wallHeight - 0.08, boothCz + 0.1);
    group.add(beam);
  }
  const frontHeaderGeo = new THREE.BoxGeometry(boothW + 0.4, 0.26, 0.22);
  const frontHeader = new THREE.Mesh(frontHeaderGeo, darkWoodMat);
  frontHeader.position.set(boothCx, b.wallHeight - 0.12, b.maxZ);
  group.add(frontHeader);

  // Front waist-high counter: CEMENTED lower front + clean stylized WOOD bench top!
  const counterBaseGeo = createWorldUVBox(boothCx, (b.counterHeight - 0.08) / 2, b.maxZ, boothW, b.counterHeight - 0.08, b.counterDepth - 0.08, 3.2, 3.2, false);
  const counterBase = new THREE.Mesh(counterBaseGeo, counterBaseCementMat);
  counterBase.position.set(boothCx, (b.counterHeight - 0.08) / 2, b.maxZ);
  counterBase.castShadow = true;
  counterBase.receiveShadow = true;

  const counterTopGeo = new THREE.BoxGeometry(boothW + 0.16, 0.08, b.counterDepth + 0.16);
  const counterTop = new THREE.Mesh(counterTopGeo, counterTopMat);
  counterTop.position.set(boothCx, b.counterHeight - 0.04, b.maxZ);
  counterTop.castShadow = true;
  counterTop.receiveShadow = true;

  group.add(bLeft, bRight, bBack, roof, counterBase, counterTop);
  wallMeshes.push(bLeft, bRight, bBack, counterBase);
  disposables.push(roofGeo, beamGeo, frontHeaderGeo, counterTopGeo);

  // Standard open cardboard dart crate on the opposite side of the counter from the notebook
  const ammoGroup = new THREE.Group();
  ammoGroup.position.set(
    GALLERY_RANGE_AMMO_STATION.x,
    GALLERY_RANGE_AMMO_STATION.y,
    GALLERY_RANGE_AMMO_STATION.z,
  );
  const ammoCrateMesh = createRobotAmmoCrateMesh(textures, { staticSurface: true });
  ammoCrateMesh.scale.setScalar(1.22);
  ammoCrateMesh.rotation.y = Math.PI + 0.08;
  ammoGroup.add(ammoCrateMesh);
  group.add(ammoGroup);

  interactables.push({
    id: 'counter-ammo-station',
    kind: 'ammo_station',
    label: 'CAIXA DE BALAS',
    x: GALLERY_RANGE_AMMO_STATION.x,
    y: GALLERY_RANGE_AMMO_STATION.y + 0.12,
    z: GALLERY_RANGE_AMMO_STATION.z,
    hitRadius: 0.34,
  });

  // 2b. Scribbled Open Spiral Notebook on the counter between the Ammo Box and the Drink Crates!
  const notebookCanvas = document.createElement('canvas');
  notebookCanvas.width = 512;
  notebookCanvas.height = 384;
  const nbCtx = notebookCanvas.getContext('2d')!;
  const notebookTex = new THREE.CanvasTexture(notebookCanvas);
  notebookTex.colorSpace = THREE.SRGBColorSpace;
  disposables.push(notebookTex);

  const drawNotebookPages = (infiniteMode: boolean) => {
    const w = 512;
    const h = 384;
    // Aged cream lined paper
    nbCtx.fillStyle = '#f8f4e8';
    nbCtx.fillRect(0, 0, w, h);

    // Center fold shadow
    const fold = nbCtx.createLinearGradient(w * 0.45, 0, w * 0.55, 0);
    fold.addColorStop(0, 'rgba(0,0,0,0)');
    fold.addColorStop(0.5, 'rgba(55,40,25,0.28)');
    fold.addColorStop(1, 'rgba(0,0,0,0)');
    nbCtx.fillStyle = fold;
    nbCtx.fillRect(w * 0.45, 0, w * 0.1, h);

    // Light blue horizontal notebook lines
    nbCtx.strokeStyle = 'rgba(96, 165, 250, 0.32)';
    nbCtx.lineWidth = 2;
    for (let y = 44; y < h - 18; y += 26) {
      nbCtx.beginPath();
      nbCtx.moveTo(14, y);
      nbCtx.lineTo(w - 14, y);
      nbCtx.stroke();
    }
    // Red margin line on left page
    nbCtx.strokeStyle = 'rgba(239, 68, 68, 0.38)';
    nbCtx.beginPath();
    nbCtx.moveTo(46, 12);
    nbCtx.lineTo(46, h - 12);
    nbCtx.stroke();

    // Left page: Scribbled sketches & notes
    nbCtx.fillStyle = '#1e3a8a';
    nbCtx.font = 'bold italic 22px "Segoe Print", "Comic Sans MS", sans-serif';
    nbCtx.fillText('GALERIA 30m', 58, 42);
    nbCtx.strokeStyle = '#1e3a8a';
    nbCtx.lineWidth = 2.5;
    nbCtx.beginPath();
    nbCtx.moveTo(56, 48);
    nbCtx.lineTo(222, 46);
    nbCtx.stroke();

    // Little scribbled target doodle & capybara notes
    nbCtx.beginPath();
    nbCtx.arc(135, 138, 42, 0, Math.PI * 2);
    nbCtx.stroke();
    nbCtx.beginPath();
    nbCtx.arc(135, 138, 22, 0, Math.PI * 2);
    nbCtx.stroke();
    nbCtx.beginPath();
    nbCtx.arc(135, 138, 6, 0, Math.PI * 2);
    nbCtx.fill();

    nbCtx.font = 'italic 16px "Segoe Print", "Comic Sans MS", sans-serif';
    nbCtx.fillText('- 6m / 12m / 18m', 58, 226);
    nbCtx.fillText('- 24m / 30m', 58, 254);
    nbCtx.fillText('- capivara + robo', 58, 282);
    nbCtx.fillStyle = '#b91c1c';
    nbCtx.fillText('anotacoes de mira!', 58, 330);

    // Right page: Mode Selector checkboxes
    nbCtx.fillStyle = '#1e3a8a';
    nbCtx.font = 'bold italic 21px "Segoe Print", "Comic Sans MS", sans-serif';
    nbCtx.fillText('MODO DOS ALVOS:', 278, 46);

    const drawOption = (y: number, label: string, sub: string, checked: boolean) => {
      nbCtx.strokeStyle = '#1e293b';
      nbCtx.lineWidth = 3.5;
      nbCtx.strokeRect(278, y - 20, 26, 26);
      if (checked) {
        nbCtx.strokeStyle = '#dc2626';
        nbCtx.lineWidth = 4.5;
        nbCtx.beginPath();
        nbCtx.moveTo(281, y - 17);
        nbCtx.lineTo(301, y + 3);
        nbCtx.moveTo(301, y - 17);
        nbCtx.lineTo(281, y + 3);
        nbCtx.stroke();
      }
      nbCtx.fillStyle = checked ? '#b91c1c' : '#334155';
      nbCtx.font = 'bold 21px "Segoe Print", "Comic Sans MS", sans-serif';
      nbCtx.fillText(label, 314, y);
      nbCtx.fillStyle = '#475569';
      nbCtx.font = 'italic 14px "Segoe Print", "Comic Sans MS", sans-serif';
      nbCtx.fillText(sub, 314, y + 22);
    };

    drawOption(124, 'MODO PADRAO', 'alvos ficam caidos', !infiniteMode);
    drawOption(224, 'MODO INFINITO', 'reerguem em 10s', infiniteMode);

    nbCtx.fillStyle = '#0f766e';
    nbCtx.font = 'bold 16px monospace';
    nbCtx.fillText('[E] ALTERNAR MODO', 284, 334);

    notebookTex.needsUpdate = true;
  };
  drawNotebookPages(false);

  const notebookGroup = new THREE.Group();
  notebookGroup.position.set(
    GALLERY_RANGE_NOTEBOOK_POS.x,
    GALLERY_RANGE_NOTEBOOK_POS.y,
    GALLERY_RANGE_NOTEBOOK_POS.z,
  );
  // Rotate so the scribbled pages are readable when the player looks from inside the booth (-Z toward +Z)
  notebookGroup.rotation.y = Math.PI - 0.14;

  const nbCoverGeo = new THREE.BoxGeometry(0.46, 0.012, 0.34);
  const nbCoverMat = new THREE.MeshStandardMaterial({ color: 0x3f2a1d, roughness: 0.85 });
  const nbCover = new THREE.Mesh(nbCoverGeo, nbCoverMat);
  nbCover.position.y = 0.006;

  const nbPagesGeo = new THREE.BoxGeometry(0.43, 0.014, 0.31);
  const nbPageSideMat = new THREE.MeshStandardMaterial({ color: 0xe7e0cf, roughness: 0.9 });
  const nbPageTopMat = new THREE.MeshStandardMaterial({ map: notebookTex, roughness: 0.78 });
  const nbPages = new THREE.Mesh(nbPagesGeo, [
    nbPageSideMat,
    nbPageSideMat,
    nbPageTopMat,
    nbPageSideMat,
    nbPageSideMat,
    nbPageSideMat,
  ]);
  nbPages.position.y = 0.018;

  // Metal spiral rings down the center spine
  const spiralGeo = new THREE.TorusGeometry(0.012, 0.0022, 6, 12);
  spiralGeo.rotateY(Math.PI / 2);
  for (let i = 0; i < 9; i++) {
    const ring = new THREE.Mesh(spiralGeo, steelMat);
    ring.position.set(0, 0.024, -0.128 + i * 0.032);
    notebookGroup.add(ring);
  }

  // Blue ballpoint pen resting diagonally on the corner of the notebook
  const penGeo = new THREE.CylinderGeometry(0.0045, 0.0045, 0.16, 8);
  penGeo.rotateZ(Math.PI / 2);
  const penMat = new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.35, metalness: 0.1 });
  const penMesh = new THREE.Mesh(penGeo, penMat);
  penMesh.position.set(0.14, 0.029, 0.09);
  penMesh.rotation.y = 0.42;

  notebookGroup.add(nbCover, nbPages, penMesh);
  group.add(notebookGroup);
  disposables.push(nbCoverGeo, nbCoverMat, nbPagesGeo, nbPageSideMat, nbPageTopMat, spiralGeo, penGeo, penMat);

  // Interactive 3D Floating Blue Hologram above the notebook (visible when player aims at the notebook!)
  const holoCanvas = document.createElement('canvas');
  holoCanvas.width = 512;
  holoCanvas.height = 300;
  const hCtx = holoCanvas.getContext('2d')!;
  const holoTex = new THREE.CanvasTexture(holoCanvas);
  holoTex.colorSpace = THREE.SRGBColorSpace;
  disposables.push(holoTex);

  const drawNotebookHologram = (infiniteMode: boolean, keyLabel = 'E') => {
    const w = 512;
    const h = 300;
    hCtx.clearRect(0, 0, w, h);

    // Translucent holographic blue backdrop with subtle scanlines
    const bg = hCtx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, 'rgba(8, 36, 62, 0.86)');
    bg.addColorStop(1, 'rgba(6, 22, 42, 0.90)');
    hCtx.fillStyle = bg;
    hCtx.beginPath();
    hCtx.roundRect(10, 10, w - 20, h - 20, 18);
    hCtx.fill();

    // Scanlines
    hCtx.fillStyle = 'rgba(56, 189, 248, 0.06)';
    for (let y = 16; y < h - 16; y += 6) {
      hCtx.fillRect(14, y, w - 28, 2);
    }

    // Glowing cyan border
    hCtx.strokeStyle = 'rgba(56, 189, 248, 0.92)';
    hCtx.lineWidth = 4;
    hCtx.beginPath();
    hCtx.roundRect(10, 10, w - 20, h - 20, 18);
    hCtx.stroke();

    // Header
    hCtx.fillStyle = '#7dd3fc';
    hCtx.font = 'bold 20px monospace';
    hCtx.textAlign = 'center';
    hCtx.fillText('SELETOR DE MODO · GALERIA 30M', w / 2, 46);

    const drawHoloOption = (y: number, title: string, desc: string, active: boolean) => {
      hCtx.fillStyle = active ? 'rgba(56, 189, 248, 0.26)' : 'rgba(15, 23, 42, 0.45)';
      hCtx.strokeStyle = active ? '#38bdf8' : 'rgba(148, 163, 184, 0.35)';
      hCtx.lineWidth = active ? 3.5 : 2;
      hCtx.beginPath();
      hCtx.roundRect(32, y, w - 64, 78, 12);
      hCtx.fill();
      hCtx.stroke();

      // Active dot / ring
      hCtx.beginPath();
      hCtx.arc(64, y + 39, 12, 0, Math.PI * 2);
      hCtx.strokeStyle = active ? '#38bdf8' : 'rgba(148, 163, 184, 0.5)';
      hCtx.lineWidth = 3;
      hCtx.stroke();
      if (active) {
        hCtx.fillStyle = '#7dd3fc';
        hCtx.beginPath();
        hCtx.arc(64, y + 39, 6, 0, Math.PI * 2);
        hCtx.fill();
      }

      hCtx.textAlign = 'left';
      hCtx.fillStyle = active ? '#e0f2fe' : '#94a3b8';
      hCtx.font = 'bold 24px sans-serif';
      hCtx.fillText(title, 92, y + 34);

      hCtx.fillStyle = active ? '#7dd3fc' : '#64748b';
      hCtx.font = '16px sans-serif';
      hCtx.fillText(desc, 92, y + 60);

      if (active) {
        hCtx.textAlign = 'right';
        hCtx.fillStyle = '#38bdf8';
        hCtx.font = 'bold 16px monospace';
        hCtx.fillText('ATIVO', w - 48, y + 44);
      }
    };

    drawHoloOption(68, 'MODO PADRÃO', '15 alvos — ficam caídos ao acertar', !infiniteMode);
    drawHoloOption(158, 'MODO INFINITO', 'Alvos se reerguem após 10 segundos', infiniteMode);

    hCtx.textAlign = 'center';
    hCtx.fillStyle = '#bae6fd';
    hCtx.font = 'bold 18px monospace';
    hCtx.fillText(`[${keyLabel}] ALTERNAR MODO`, w / 2, 272);

    holoTex.needsUpdate = true;
  };
  drawNotebookHologram(false, 'E');

  const notebookHoloGroup = new THREE.Group();
  notebookHoloGroup.position.set(
    GALLERY_RANGE_NOTEBOOK_POS.x,
    GALLERY_RANGE_NOTEBOOK_POS.y + 0.34,
    GALLERY_RANGE_NOTEBOOK_POS.z,
  );
  notebookHoloGroup.visible = false;

  const holoPlaneGeo = new THREE.PlaneGeometry(0.56, 0.33);
  const holoPlaneMat = new THREE.MeshBasicMaterial({
    map: holoTex,
    transparent: true,
    opacity: 0.92,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const holoPlane = new THREE.Mesh(holoPlaneGeo, holoPlaneMat);
  notebookHoloGroup.add(holoPlane);

  // Subtle holographic projection beam under the floating panel
  const holoBeamGeo = new THREE.ConeGeometry(0.18, 0.22, 16, 1, true);
  holoBeamGeo.rotateX(Math.PI);
  const holoBeamMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.16,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const holoBeamMesh = new THREE.Mesh(holoBeamGeo, holoBeamMat);
  holoBeamMesh.position.y = -0.22;
  notebookHoloGroup.add(holoBeamMesh);
  group.add(notebookHoloGroup);
  disposables.push(holoPlaneGeo, holoPlaneMat, holoBeamGeo, holoBeamMat);

  const setNotebookMode = (infiniteMode: boolean, keyLabel = 'E') => {
    drawNotebookPages(infiniteMode);
    drawNotebookHologram(infiniteMode, keyLabel);
  };

  interactables.push({
    id: 'counter-mode-notebook',
    kind: 'notebook',
    label: 'CADERNO DA GALERIA',
    x: GALLERY_RANGE_NOTEBOOK_POS.x,
    y: GALLERY_RANGE_NOTEBOOK_POS.y + 0.04,
    z: GALLERY_RANGE_NOTEBOOK_POS.z,
    hitRadius: 0.28,
  });

  // =========================================================================
  // 3. BACK WALL (Z = 3.04) — COMPRESSED 7-WEAPON ARSENAL + TIMES MURAL
  // =========================================================================
  const arsenalCx = 25.65;
  const wBoardGeo = new THREE.BoxGeometry(5.55, 2.08, 0.08);
  const wBoard = new THREE.Mesh(wBoardGeo, pegboardMat);
  wBoard.position.set(arsenalCx, 1.62, b.minZ + 0.05);
  group.add(wBoard);
  disposables.push(wBoardGeo);

  const wHeaderTex = createHeaderSignTexture('ARSENAL COMPLETO', '[E] TROCAR ARMA NA HORA', '#38bdf8');
  const wHeaderGeo = new THREE.PlaneGeometry(2.5, 0.44);
  const wHeaderMat = new THREE.MeshBasicMaterial({ map: wHeaderTex });
  const wHeader = new THREE.Mesh(wHeaderGeo, wHeaderMat);
  wHeader.position.set(arsenalCx, 2.86, b.minZ + 0.06);
  group.add(wHeader);
  disposables.push(wHeaderTex, wHeaderGeo, wHeaderMat);

  const pegGeo = new THREE.CylinderGeometry(0.012, 0.012, 0.16, 8);
  pegGeo.rotateX(Math.PI / 2);
  const tagGeo = new THREE.PlaneGeometry(0.78, 0.19);
  disposables.push(pegGeo, tagGeo);

  const weaponDisplaySpots: Array<{ level: WeaponLevel; x: number; y: number }> = [
    { level: 1, x: 23.67, y: 2.06 },
    { level: 2, x: 24.99, y: 2.06 },
    { level: 3, x: 26.31, y: 2.06 },
    { level: 4, x: 27.63, y: 2.06 },
    { level: 5, x: 24.13, y: 1.18 },
    { level: 6, x: 25.65, y: 1.18 },
    { level: 7, x: 27.17, y: 1.18 },
  ];

  for (const spot of weaponDisplaySpots) {
    const spec = WEAPON_SPECS[spot.level];
    const wz = b.minZ + 0.18;

    // Metal mounting pegs
    const pegL = new THREE.Mesh(pegGeo, steelMat);
    pegL.position.set(spot.x - 0.21, spot.y - 0.06, b.minZ + 0.12);
    const pegR = new THREE.Mesh(pegGeo, steelMat);
    pegR.position.set(spot.x + 0.21, spot.y - 0.06, b.minZ + 0.12);
    group.add(pegL, pegR);

    // Real 3D weapon model mounted horizontally sideways
    const built = createWeaponModel(spot.level, 'none', weaponMats, 0);
    const wPivot = new THREE.Group();
    const box = new THREE.Box3().setFromObject(built);
    const center = new THREE.Vector3();
    box.getCenter(center);
    built.position.sub(center);
    wPivot.add(built);
    wPivot.rotation.set(0, Math.PI / 2, 0);
    const scale = spot.level === 6 ? 1.22 : 1.38;
    wPivot.scale.setScalar(scale);
    wPivot.position.set(spot.x, spot.y + 0.02, wz);
    group.add(wPivot);

    // Nameplate below weapon
    const tTex = createSmallTagTexture(`NV.${spot.level} ${spec.shortName}`, '#38bdf8');
    const tMat = new THREE.MeshBasicMaterial({ map: tTex });
    const tMesh = new THREE.Mesh(tagGeo, tMat);
    tMesh.position.set(spot.x, spot.y - 0.28, b.minZ + 0.1);
    group.add(tMesh);
    disposables.push(tTex, tMat);

    interactables.push({
      id: `wall-wpn-${spot.level}`,
      kind: 'weapon',
      weaponLevel: spot.level,
      label: spec.name,
      x: spot.x,
      y: spot.y,
      z: wz,
      hitRadius: 0.36,
    });
  }

  // 3b. TIMES MURAL RIGHT NEXT TO THE ARSENAL (X: 28.755 .. 31.005)
  const muralCx = 29.88;
  const muralFrameGeo = new THREE.BoxGeometry(2.25, 2.08, 0.08);
  const muralFrame = new THREE.Mesh(muralFrameGeo, darkWoodMat);
  muralFrame.position.set(muralCx, 1.62, b.minZ + 0.05);
  group.add(muralFrame);
  disposables.push(muralFrameGeo);

  const muralHeaderTex = createHeaderSignTexture('MURAL DE TEMPOS', 'MODO PADRÃO · 15 ALVOS', '#f59e0b');
  const muralHeaderGeo = new THREE.PlaneGeometry(2.15, 0.44);
  const muralHeaderMat = new THREE.MeshBasicMaterial({ map: muralHeaderTex });
  const muralHeader = new THREE.Mesh(muralHeaderGeo, muralHeaderMat);
  muralHeader.position.set(muralCx, 2.86, b.minZ + 0.06);
  group.add(muralHeader);
  disposables.push(muralHeaderTex, muralHeaderGeo, muralHeaderMat);

  const muralCanvas = document.createElement('canvas');
  muralCanvas.width = 512;
  muralCanvas.height = 512;
  const mCtx = muralCanvas.getContext('2d')!;
  const muralTex = new THREE.CanvasTexture(muralCanvas);
  muralTex.colorSpace = THREE.SRGBColorSpace;
  disposables.push(muralTex);

  const drawScoreboardMural = (data: GalleryScoreboardData) => {
    const w = 512;
    const h = 512;
    // Dark chalkboard / scoreboard backdrop
    mCtx.fillStyle = '#141920';
    mCtx.fillRect(0, 0, w, h);

    // Subtle inner border
    mCtx.strokeStyle = 'rgba(245, 158, 11, 0.45)';
    mCtx.lineWidth = 6;
    mCtx.strokeRect(14, 14, w - 28, h - 28);

    // Last run card
    mCtx.fillStyle = 'rgba(30, 41, 59, 0.72)';
    mCtx.strokeStyle = 'rgba(56, 189, 248, 0.55)';
    mCtx.lineWidth = 3;
    mCtx.beginPath();
    mCtx.roundRect(34, 34, w - 68, 146, 12);
    mCtx.fill();
    mCtx.stroke();

    mCtx.textAlign = 'center';
    mCtx.textBaseline = 'middle';
    mCtx.fillStyle = '#94a3b8';
    mCtx.font = 'bold 20px sans-serif';
    mCtx.fillText('ÚLTIMO TEMPO', w / 2, 66);

    mCtx.fillStyle = data.lastSeconds !== null ? '#f8fafc' : '#475569';
    mCtx.font = 'bold 68px monospace';
    mCtx.fillText(
      data.lastSeconds !== null ? formatGalleryBoardTime(data.lastSeconds) : '--:--.-',
      w / 2,
      132,
    );

    // Best time badge
    mCtx.fillStyle = 'rgba(245, 158, 11, 0.14)';
    mCtx.strokeStyle = 'rgba(251, 191, 36, 0.65)';
    mCtx.lineWidth = 2.5;
    mCtx.beginPath();
    mCtx.roundRect(34, 196, w - 68, 66, 10);
    mCtx.fill();
    mCtx.stroke();

    mCtx.fillStyle = '#fbbf24';
    mCtx.font = 'bold 22px monospace';
    const bestLabel =
      data.bestSeconds !== null
        ? `★ RECORDE: ${formatGalleryBoardTime(data.bestSeconds)}`
        : '★ RECORDE: --:--.-';
    mCtx.fillText(bestLabel, w / 2, 229);

    // Recent runs section
    mCtx.fillStyle = '#94a3b8';
    mCtx.font = 'bold 18px sans-serif';
    mCtx.textAlign = 'left';
    mCtx.fillText('ÚLTIMAS RODADAS', 40, 294);

    mCtx.strokeStyle = 'rgba(148, 163, 184, 0.25)';
    mCtx.lineWidth = 2;
    mCtx.beginPath();
    mCtx.moveTo(40, 310);
    mCtx.lineTo(w - 40, 310);
    mCtx.stroke();

    if (data.history.length === 0) {
      mCtx.textAlign = 'center';
      mCtx.fillStyle = '#64748b';
      mCtx.font = 'italic 20px sans-serif';
      mCtx.fillText('Acerte os 15 alvos no Modo Padrão', w / 2, 376);
      mCtx.fillText('para registrar seu tempo aqui!', w / 2, 408);
    } else {
      const recent = data.history.slice(-4).reverse();
      recent.forEach((sec, idx) => {
        const y = 342 + idx * 36;
        const runNumber = data.history.length - idx;
        const isBest = data.bestSeconds !== null && Math.abs(sec - data.bestSeconds) < 0.001;

        mCtx.textAlign = 'left';
        mCtx.fillStyle = isBest ? '#fde68a' : '#cbd5e1';
        mCtx.font = 'bold 22px monospace';
        mCtx.fillText(`#${String(runNumber).padStart(2, '0')}`, 44, y);

        mCtx.textAlign = 'right';
        mCtx.fillStyle = isBest ? '#fbbf24' : '#f1f5f9';
        mCtx.fillText(`${formatGalleryBoardTime(sec)}${isBest ? ' ★' : ''}`, w - 44, y);
      });
    }

    muralTex.needsUpdate = true;
  };
  drawScoreboardMural({ lastSeconds: null, bestSeconds: null, history: [] });

  const muralScreenGeo = new THREE.PlaneGeometry(2.08, 1.92);
  const muralScreenMat = new THREE.MeshBasicMaterial({ map: muralTex });
  const muralScreen = new THREE.Mesh(muralScreenGeo, muralScreenMat);
  muralScreen.position.set(muralCx, 1.62, b.minZ + 0.095);
  group.add(muralScreen);
  disposables.push(muralScreenGeo, muralScreenMat);

  // =========================================================================
  // 4. RIGHT WALL (X = 31.46) — ACCESSORIES BOARD + BUFFS (1 MIN) & CONSUMABLES
  // =========================================================================
  // 4a. Accessories board (Z = 3.75 .. 6.75)
  const accBoardGeo = new THREE.BoxGeometry(0.08, 2.02, 2.95);
  const accBoard = new THREE.Mesh(accBoardGeo, pegboardMat);
  accBoard.position.set(b.maxX - 0.05, 1.62, 5.25);
  group.add(accBoard);
  disposables.push(accBoardGeo);

  const accHeaderTex = createHeaderSignTexture('ACESSÓRIOS', '[E] ANEXAR NA ARMA', '#fbbf24');
  const accHeaderGeo = new THREE.PlaneGeometry(2.3, 0.42);
  const accHeaderMat = new THREE.MeshBasicMaterial({ map: accHeaderTex });
  const accHeader = new THREE.Mesh(accHeaderGeo, accHeaderMat);
  accHeader.position.set(b.maxX - 0.06, 2.84, 5.25);
  accHeader.rotation.y = -Math.PI / 2;
  group.add(accHeader);
  disposables.push(accHeaderTex, accHeaderGeo, accHeaderMat);

  const shelfGeoAcc = new THREE.BoxGeometry(0.28, 0.04, 2.75);
  const accShelfTop = new THREE.Mesh(shelfGeoAcc, darkWoodMat);
  accShelfTop.position.set(b.maxX - 0.16, 1.82, 5.25);
  const accShelfBot = new THREE.Mesh(shelfGeoAcc, darkWoodMat);
  accShelfBot.position.set(b.maxX - 0.16, 1.06, 5.25);
  group.add(accShelfTop, accShelfBot);
  disposables.push(shelfGeoAcc);

  const smallTagRightGeo = new THREE.PlaneGeometry(0.72, 0.17);
  disposables.push(smallTagRightGeo);

  const accessorySpots: Array<{
    id: string;
    kind: 'quiver' | 'drum' | 'belt' | 'mouthpiece';
    mouthpieceLevel?: Exclude<MouthpieceLevel, 0>;
    label: string;
    shortTag: string;
    y: number;
    z: number;
    showcaseKind: 'quiver' | 'drum' | 'belt' | 'mouthpiece';
  }> = [
    {
      id: 'wall-acc-quiver',
      kind: 'quiver',
      label: 'PORTA-DARDOS (+3)',
      shortTag: 'PORTA-DARDOS +3',
      y: 2.02,
      z: 4.28,
      showcaseKind: 'quiver',
    },
    {
      id: 'wall-acc-drum',
      kind: 'drum',
      label: 'TAMBOR IMPROVISADO (+6)',
      shortTag: 'TAMBOR +6',
      y: 2.02,
      z: 5.25,
      showcaseKind: 'drum',
    },
    {
      id: 'wall-acc-belt',
      kind: 'belt',
      label: 'CINTURÃO DE BALAS (+10)',
      shortTag: 'CINTURÃO +10',
      y: 2.02,
      z: 6.22,
      showcaseKind: 'belt',
    },
    {
      id: 'wall-acc-mp1',
      kind: 'mouthpiece',
      mouthpieceLevel: 1,
      label: MOUTHPIECE_SPECS[1].name,
      shortTag: 'BOCAL NV.1',
      y: 1.24,
      z: 4.28,
      showcaseKind: 'mouthpiece',
    },
    {
      id: 'wall-acc-mp2',
      kind: 'mouthpiece',
      mouthpieceLevel: 2,
      label: MOUTHPIECE_SPECS[2].name,
      shortTag: 'BOCAL NV.2',
      y: 1.24,
      z: 5.25,
      showcaseKind: 'mouthpiece',
    },
    {
      id: 'wall-acc-mp3',
      kind: 'mouthpiece',
      mouthpieceLevel: 3,
      label: MOUTHPIECE_SPECS[3].name,
      shortTag: 'BOCAL NV.3',
      y: 1.24,
      z: 6.22,
      showcaseKind: 'mouthpiece',
    },
  ];

  for (const sp of accessorySpots) {
    const mesh = createItemShowcaseMesh(sp.showcaseKind, weaponMats, {
      mouthpieceLevel: sp.mouthpieceLevel,
    });
    mesh.position.set(b.maxX - 0.19, sp.y, sp.z);
    mesh.rotation.y = -Math.PI / 2;
    mesh.scale.setScalar(sp.kind === 'mouthpiece' ? 0.72 : 0.92);
    group.add(mesh);

    const tTex = createSmallTagTexture(sp.shortTag, '#fbbf24');
    const tMat = new THREE.MeshBasicMaterial({ map: tTex });
    const tMesh = new THREE.Mesh(smallTagRightGeo, tMat);
    tMesh.position.set(b.maxX - 0.095, sp.y - 0.27, sp.z);
    tMesh.rotation.y = -Math.PI / 2;
    group.add(tMesh);
    disposables.push(tTex, tMat);

    interactables.push({
      id: sp.id,
      kind: sp.kind,
      mouthpieceLevel: sp.mouthpieceLevel,
      label: sp.label,
      x: b.maxX - 0.19,
      y: sp.y,
      z: sp.z,
      hitRadius: 0.34,
    });
  }

  // 4b. Buffs (1 min, NO heal!) & Consumables shelf right next to accessories (Z = 6.95 .. 9.05)
  const buffBoardGeo = new THREE.BoxGeometry(0.08, 2.02, 2.1);
  const buffBoard = new THREE.Mesh(buffBoardGeo, pegboardMat);
  buffBoard.position.set(b.maxX - 0.05, 1.62, 8.0);
  group.add(buffBoard);
  disposables.push(buffBoardGeo);

  const buffHeaderTex = createHeaderSignTexture('BUFFS & CONSUMÍVEIS', 'BUFFS 1 MIN · BOLSA NV.3', '#34d399');
  const buffHeaderGeo = new THREE.PlaneGeometry(2.05, 0.42);
  const buffHeaderMat = new THREE.MeshBasicMaterial({ map: buffHeaderTex });
  const buffHeader = new THREE.Mesh(buffHeaderGeo, buffHeaderMat);
  buffHeader.position.set(b.maxX - 0.06, 2.84, 8.0);
  buffHeader.rotation.y = -Math.PI / 2;
  group.add(buffHeader);
  disposables.push(buffHeaderTex, buffHeaderGeo, buffHeaderMat);

  const shelfGeoBuff = new THREE.BoxGeometry(0.28, 0.04, 1.95);
  const buffShelfTop = new THREE.Mesh(shelfGeoBuff, darkWoodMat);
  buffShelfTop.position.set(b.maxX - 0.16, 1.82, 8.0);
  const buffShelfBot = new THREE.Mesh(shelfGeoBuff, darkWoodMat);
  buffShelfBot.position.set(b.maxX - 0.16, 1.06, 8.0);
  group.add(buffShelfTop, buffShelfBot);
  disposables.push(shelfGeoBuff);

  const buffSpots: Array<{
    id: string;
    boostKind: Exclude<BoostKind, 'brown_capy' | 'pobrickers' | 'craft'>;
    visual: 'boost_stamina' | 'boost_combat';
    label: string;
    shortTag: string;
    z: number;
  }> = [
    {
      id: 'wall-buff-stamina',
      boostKind: 'stamina',
      visual: 'boost_stamina',
      label: 'BOOST DE ESTAMINA (1 MIN)',
      shortTag: 'ESTAMINA',
      z: 7.6,
    },
    {
      id: 'wall-buff-combat',
      boostKind: 'combat',
      visual: 'boost_combat',
      label: 'BOOST DE COMBATE (1 MIN)',
      shortTag: 'COMBATE',
      z: 8.42,
    },
  ];

  for (const bs of buffSpots) {
    const mesh = createItemShowcaseMesh(bs.visual, weaponMats);
    mesh.position.set(b.maxX - 0.19, 2.04, bs.z);
    mesh.rotation.y = -Math.PI / 2;
    mesh.scale.setScalar(0.86);
    group.add(mesh);

    const tTex = createSmallTagTexture(bs.shortTag, '#34d399');
    const tMat = new THREE.MeshBasicMaterial({ map: tTex });
    const tMesh = new THREE.Mesh(smallTagRightGeo, tMat);
    tMesh.scale.set(0.76, 0.88, 1);
    tMesh.position.set(b.maxX - 0.095, 1.74, bs.z);
    tMesh.rotation.y = -Math.PI / 2;
    group.add(tMesh);
    disposables.push(tTex, tMat);

    interactables.push({
      id: bs.id,
      kind: 'boost',
      boostKind: bs.boostKind,
      label: bs.label,
      x: b.maxX - 0.19,
      y: 2.04,
      z: bs.z,
      hitRadius: 0.3,
    });
  }

  // Consumables on lower right shelf: Brown Capy + POBRICKERS
  const capyMesh = createBrownCapyCanModel();
  capyMesh.scale.setScalar(1.9);
  capyMesh.position.set(b.maxX - 0.19, 1.24, 7.6);
  capyMesh.rotation.y = -Math.PI / 2;
  group.add(capyMesh);

  const capyTagTex = createSmallTagTexture('BROWN CAPY', '#22d3ee');
  const capyTagMat = new THREE.MeshBasicMaterial({ map: capyTagTex });
  const capyTag = new THREE.Mesh(smallTagRightGeo, capyTagMat);
  capyTag.position.set(b.maxX - 0.095, 0.98, 7.6);
  capyTag.rotation.y = -Math.PI / 2;
  group.add(capyTag);
  disposables.push(capyTagTex, capyTagMat);

  interactables.push({
    id: 'wall-cons-brown-capy',
    kind: 'consumable',
    consumableKind: 'brown_capy',
    label: 'BROWN CAPY (ENERGÉTICO)',
    x: b.maxX - 0.19,
    y: 1.24,
    z: 7.6,
    hitRadius: 0.34,
  });

  const chocoMesh = createPobrickersBarModel();
  chocoMesh.scale.setScalar(2.15);
  chocoMesh.position.set(b.maxX - 0.19, 1.24, 8.42);
  chocoMesh.rotation.set(0.32, -Math.PI / 2, 0);
  group.add(chocoMesh);

  const chocoTagTex = createSmallTagTexture('POBRICKERS', '#f59e0b');
  const chocoTagMat = new THREE.MeshBasicMaterial({ map: chocoTagTex });
  const chocoTag = new THREE.Mesh(smallTagRightGeo, chocoTagMat);
  chocoTag.position.set(b.maxX - 0.095, 0.98, 8.42);
  chocoTag.rotation.y = -Math.PI / 2;
  group.add(chocoTag);
  disposables.push(chocoTagTex, chocoTagMat);

  interactables.push({
    id: 'wall-cons-pobrickers',
    kind: 'consumable',
    consumableKind: 'pobrickers',
    label: 'POBRICKERS (CHOCOLATE)',
    x: b.maxX - 0.19,
    y: 1.24,
    z: 8.42,
    hitRadius: 0.34,
  });

  // =========================================================================
  // 5. LEFT WALL (X = 22.54) — 4 TAPED BANNERS (Conserva, Guaraná, Brown Capy, POBRICKERS)
  // =========================================================================
  const loadBannerTex = (filename: string) => {
    const t = texLoader.load(`${normalizedBase}assets/${filename}`);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    disposables.push(t);
    return t;
  };

  const bannerDefs: Array<{ z: number; tex: THREE.Texture; tilt: number }> = [
    { z: 3.92, tex: loadBannerTex('can-label.jpg'), tilt: 0.025 },
    { z: 5.38, tex: loadBannerTex('bottle-label.jpg'), tilt: -0.02 },
    { z: 6.84, tex: loadBannerTex('brown-capy-label.jpg'), tilt: 0.018 },
    { z: 8.3, tex: getPobrickersWrapperTexture(), tilt: -0.022 },
  ];

  const bannerW = 1.26;
  const bannerH = 1.0;
  const bannerGeo = new THREE.PlaneGeometry(bannerW, bannerH);
  const bannerBackGeo = new THREE.BoxGeometry(0.015, bannerH + 0.04, bannerW + 0.04);
  const tapeStripGeo = new THREE.BoxGeometry(0.012, 0.055, 0.22);
  disposables.push(bannerGeo, bannerBackGeo, tapeStripGeo);

  for (const bd of bannerDefs) {
    const bGroup = new THREE.Group();
    bGroup.position.set(b.minX + 0.04, 1.76, bd.z);
    bGroup.rotation.x = bd.tilt;

    const backPlate = new THREE.Mesh(bannerBackGeo, darkWoodMat);
    backPlate.position.x = -0.008;
    bGroup.add(backPlate);

    const bMat = new THREE.MeshStandardMaterial({
      map: bd.tex,
      roughness: 0.52,
      metalness: 0.04,
    });
    disposables.push(bMat);
    const poster = new THREE.Mesh(bannerGeo, bMat);
    poster.rotation.y = Math.PI / 2;
    poster.position.x = 0.004;
    bGroup.add(poster);

    // 4 diagonal masking tape strips holding the banner corners to the wall!
    const corners: Array<[number, number, number]> = [
      [bannerH * 0.48, -bannerW * 0.46, 0.72],
      [bannerH * 0.48, bannerW * 0.46, -0.72],
      [-bannerH * 0.48, -bannerW * 0.46, -0.72],
      [-bannerH * 0.48, bannerW * 0.46, 0.72],
    ];
    for (const [cy, cz, rotX] of corners) {
      const tape = new THREE.Mesh(tapeStripGeo, tapeMat);
      tape.position.set(0.012, cy, cz);
      tape.rotation.x = rotX;
      bGroup.add(tape);
    }
    group.add(bGroup);
  }

  // =========================================================================
  // 6. DECORATIVE CRATES OF SODA, CHOCOLATE, ENERGY DRINKS & CONSERVAS IN CORNERS
  // =========================================================================
  const addOpenCrateWithProps = (
    cx: number,
    cy: number,
    cz: number,
    scale: number,
    kind: 'soda' | 'energy' | 'chocolate' | 'conserva',
    rotY = 0,
  ) => {
    const cg = new THREE.Group();
    cg.position.set(cx, cy, cz);
    cg.rotation.y = rotY;
    cg.scale.setScalar(scale);

    const cw = 0.56;
    const ch = 0.24;
    const cd = 0.42;
    const t = 0.022;
    const bot = new THREE.Mesh(new THREE.BoxGeometry(cw, t, cd), crateWoodMat);
    bot.position.y = t * 0.5;
    const fW = new THREE.Mesh(new THREE.BoxGeometry(cw, ch, t), crateWoodMat);
    fW.position.set(0, ch * 0.5, cd * 0.5 - t * 0.5);
    const bW = new THREE.Mesh(new THREE.BoxGeometry(cw, ch, t), crateWoodMat);
    bW.position.set(0, ch * 0.5, -cd * 0.5 + t * 0.5);
    const lW = new THREE.Mesh(new THREE.BoxGeometry(t, ch, cd - t * 2), crateWoodMat);
    lW.position.set(-cw * 0.5 + t * 0.5, ch * 0.5, 0);
    const rW = new THREE.Mesh(new THREE.BoxGeometry(t, ch, cd - t * 2), crateWoodMat);
    rW.position.set(cw * 0.5 - t * 0.5, ch * 0.5, 0);
    cg.add(bot, fW, bW, lW, rW);

    if (kind === 'soda') {
      const positions: Array<[number, number]> = [
        [-0.16, -0.09],
        [0.0, -0.09],
        [0.16, -0.09],
        [-0.16, 0.09],
        [0.0, 0.09],
        [0.16, 0.09],
      ];
      for (const [px, pz] of positions) {
        const bottle = createGlassBottleModel({ scale: 0.68, castShadow: false });
        bottle.group.position.set(px, t, pz);
        bottle.group.rotation.y = px * 2.1;
        cg.add(bottle.group);
      }
    } else if (kind === 'conserva') {
      const positions: Array<[number, number]> = [
        [-0.14, -0.08],
        [0.08, -0.08],
        [-0.14, 0.08],
        [0.08, 0.08],
      ];
      for (const [px, pz] of positions) {
        const can = createCanModel({ scale: 0.58, castShadow: false });
        can.group.position.set(px, t, pz);
        can.group.rotation.y = Math.PI + px;
        cg.add(can.group);
      }
    } else if (kind === 'energy') {
      for (let r = 0; r < 2; r++) {
        for (let c = 0; c < 4; c++) {
          const can = createBrownCapyCanModel();
          can.scale.setScalar(1.45);
          can.position.set(-0.18 + c * 0.12, t + 0.12, -0.08 + r * 0.16);
          can.rotation.y = (c - 1.5) * 0.4;
          cg.add(can);
        }
      }
    } else {
      for (let i = 0; i < 6; i++) {
        const bar = createPobrickersBarModel();
        bar.scale.setScalar(1.6);
        bar.position.set(
          -0.14 + (i % 3) * 0.14,
          t + 0.06 + Math.floor(i / 3) * 0.055,
          -0.06 + Math.floor(i / 3) * 0.12,
        );
        bar.rotation.set(0.18, 0.35 * (i % 2 ? 1 : -1), 0.12);
        cg.add(bar);
      }
    }

    group.add(cg);
  };

  // Floor corners inside the booth
  addOpenCrateWithProps(b.minX + 0.48, 0.05, b.minZ + 0.52, 1.12, 'soda', 0.18);
  addOpenCrateWithProps(b.minX + 0.48, 0.05, b.maxZ - 0.95, 1.08, 'energy', -0.22);
  addOpenCrateWithProps(b.maxX - 0.52, 0.05, b.minZ + 0.52, 1.1, 'conserva', -0.15);
  addOpenCrateWithProps(b.minX + 1.15, 0.05, b.minZ + 0.46, 1.0, 'chocolate', 0.08);

  // Counter corners (left & far-right next to ammo box)
  addOpenCrateWithProps(b.minX + 0.46, b.counterHeight, b.maxZ - 0.02, 0.68, 'chocolate', 0.14);
  addOpenCrateWithProps(b.minX + 1.02, b.counterHeight, b.maxZ + 0.04, 0.64, 'energy', -0.12);
  addOpenCrateWithProps(b.maxX - 0.44, b.counterHeight, b.maxZ - 0.02, 0.68, 'soda', -0.16);
  addOpenCrateWithProps(b.maxX - 0.44, b.counterHeight + 0.16, b.maxZ + 0.14, 0.56, 'conserva', 0.25);

  // =========================================================================
  // 7. 30-METER BRICK PERIMETER WALLS + CONCRETE PILLARS/REBAR + GLASS SHARDS
  // =========================================================================
  const laneLen = GALLERY_LANE_END_Z - b.maxZ; // 30.0m
  const laneMidZ = (b.maxZ + GALLERY_LANE_END_Z) * 0.5;
  const laneW = GALLERY_LANE_MAX_X - GALLERY_LANE_MIN_X; // 11.2m
  const WALL_H = 3.8;
  const BEAM_H = 0.24;
  const PILLAR_SZ = 0.44;
  const wallSegs = [
    { bx: GALLERY_LANE_MIN_X, bz: laneMidZ, bw: 0.38, bd: laneLen, isHoriz: false },
    { bx: GALLERY_LANE_MAX_X, bz: laneMidZ, bw: 0.38, bd: laneLen, isHoriz: false },
    { bx: boothCx, bz: GALLERY_LANE_END_Z + 0.2, bw: laneW + 0.44, bd: 0.4, isHoriz: true },
  ];
  for (const seg of wallSegs) {
    const wGeo = createWorldUVBox(seg.bx, WALL_H / 2, seg.bz, seg.bw, WALL_H, seg.bd, 3.8, 4.2, true);
    const wMesh = new THREE.Mesh(wGeo, brickWallMat);
    wMesh.position.set(seg.bx, WALL_H / 2, seg.bz);
    wMesh.castShadow = true;
    wMesh.receiveShadow = true;

    const beamY = WALL_H + BEAM_H * 0.5;
    const bGeo = createWorldUVBox(
      seg.bx,
      beamY,
      seg.bz,
      seg.isHoriz ? seg.bw + 0.06 : PILLAR_SZ,
      BEAM_H,
      seg.isHoriz ? PILLAR_SZ : seg.bd + 0.06,
      3.2,
      3.2,
      false,
    );
    const bMesh = new THREE.Mesh(bGeo, pillarMat);
    bMesh.position.set(seg.bx, beamY, seg.bz);
    bMesh.castShadow = true;

    const pGeo = createWorldUVBox(
      seg.bx,
      0.12,
      seg.bz,
      seg.isHoriz ? seg.bw + 0.04 : 0.42,
      0.24,
      seg.isHoriz ? 0.42 : seg.bd + 0.04,
      3.2,
      3.2,
      false,
    );
    const pMesh = new THREE.Mesh(pGeo, counterBaseCementMat);
    pMesh.position.set(seg.bx, 0.12, seg.bz);

    const mY = WALL_H + BEAM_H + 0.03;
    const mGeo = createWorldUVBox(
      seg.bx,
      mY,
      seg.bz,
      seg.isHoriz ? seg.bw : 0.24,
      0.065,
      seg.isHoriz ? 0.24 : seg.bd,
      3.2,
      3.2,
      false,
    );
    const mMesh = new THREE.Mesh(mGeo, counterBaseCementMat);
    mMesh.position.set(seg.bx, mY, seg.bz);

    group.add(wMesh, bMesh, pMesh, mMesh);
    wallMeshes.push(wMesh);
  }

  // Concrete pillars + exposed rebar cages along the brick lane walls & backstop
  const gDummy = new THREE.Object3D();
  const gPillars: Array<{ x: number; z: number; rebarH: number }> = [];
  for (const fx of [GALLERY_LANE_MIN_X, GALLERY_LANE_MAX_X]) {
    for (let pz = b.maxZ + 2.0; pz <= GALLERY_LANE_END_Z + 0.25; pz += 5.5) {
      gPillars.push({ x: fx, z: Math.min(GALLERY_LANE_END_Z + 0.2, pz), rebarH: 0.72 + (Math.round(pz) % 3) * 0.08 });
    }
  }
  for (const bx of [boothCx - 3.6, boothCx, boothCx + 3.6]) {
    gPillars.push({ x: bx, z: GALLERY_LANE_END_Z + 0.2, rebarH: 0.75 + (Math.round(bx) % 3) * 0.08 });
  }
  const gpGeo = new THREE.BoxGeometry(PILLAR_SZ, WALL_H, PILLAR_SZ);
  const gpInst = new THREE.InstancedMesh(gpGeo, pillarMat, gPillars.length);
  gpInst.castShadow = true;
  gpInst.receiveShadow = true;
  const gRods: Array<{ x: number; y: number; z: number; h: number }> = [];
  const gStirrups: Array<{ x: number; y: number; z: number; rotY: number }> = [];
  const rOff = 0.095;
  gPillars.forEach((p, i) => {
    gDummy.position.set(p.x, WALL_H * 0.5, p.z);
    gDummy.rotation.set(0, 0, 0);
    gDummy.scale.set(1, 1, 1);
    gDummy.updateMatrix();
    gpInst.setMatrixAt(i, gDummy.matrix);
    const baseTop = WALL_H + BEAM_H;
    for (const sx of [-rOff, rOff]) {
      for (const sz of [-rOff, rOff]) {
        gRods.push({ x: p.x + sx, y: baseTop + p.rebarH * 0.5 - 0.03, z: p.z + sz, h: p.rebarH });
      }
    }
    for (const ry of [0.18, 0.44]) {
      const sy = baseTop + ry;
      gStirrups.push(
        { x: p.x, y: sy, z: p.z - rOff, rotY: 0 },
        { x: p.x, y: sy, z: p.z + rOff, rotY: 0 },
        { x: p.x - rOff, y: sy, z: p.z, rotY: Math.PI / 2 },
        { x: p.x + rOff, y: sy, z: p.z, rotY: Math.PI / 2 },
      );
    }
  });
  gpInst.instanceMatrix.needsUpdate = true;
  gpInst.computeBoundingSphere();
  group.add(gpInst);
  disposables.push(gpGeo);

  const gRodGeo = new THREE.CylinderGeometry(0.011, 0.011, 1, 6);
  const gRodInst = new THREE.InstancedMesh(gRodGeo, rebarMat, gRods.length);
  gRods.forEach((r, i) => {
    gDummy.position.set(r.x, r.y, r.z);
    gDummy.rotation.set(0, 0, 0);
    gDummy.scale.set(1, r.h, 1);
    gDummy.updateMatrix();
    gRodInst.setMatrixAt(i, gDummy.matrix);
  });
  gRodInst.instanceMatrix.needsUpdate = true;
  gRodInst.computeBoundingSphere();
  group.add(gRodInst);
  disposables.push(gRodGeo);

  const gStGeo = new THREE.BoxGeometry(rOff * 2 + 0.02, 0.012, 0.012);
  const gStInst = new THREE.InstancedMesh(gStGeo, rebarMat, gStirrups.length);
  gStirrups.forEach((s, i) => {
    gDummy.position.set(s.x, s.y, s.z);
    gDummy.rotation.set(0, s.rotY, 0);
    gDummy.scale.set(1, 1, 1);
    gDummy.updateMatrix();
    gStInst.setMatrixAt(i, gDummy.matrix);
  });
  gStInst.instanceMatrix.needsUpdate = true;
  gStInst.computeBoundingSphere();
  group.add(gStInst);
  disposables.push(gStGeo);

  // Colored broken glass shards along top of side & backstop brick walls
  {
    const shardGeo = new THREE.ConeGeometry(0.075, 0.22, 3, 1);
    shardGeo.scale(1.0, 1.0, 0.22);
    const shardMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.12,
      metalness: 0.18,
      transparent: true,
      opacity: 0.86,
      side: THREE.DoubleSide,
    });
    const glassPalette = [0x2e8b38, 0x4caf50, 0xb85c14, 0xd98a1c, 0xcfe8e0, 0x1f6e3a, 0x8a4110];
    let sSeed = 77315;
    const sRand = () => {
      sSeed = (sSeed * 16807) % 2147483647;
      return (sSeed - 1) / 2147483646;
    };
    const shards: Array<{ x: number; y: number; z: number; rx: number; ry: number; rz: number; sx: number; sy: number; col: number }> = [];
    const shardY = WALL_H + BEAM_H + 0.1;
    const addRun = (x0: number, z0: number, x1: number, z1: number) => {
      const dist = Math.hypot(x1 - x0, z1 - z0);
      const count = Math.floor(dist / 0.42);
      const ux = (x1 - x0) / dist;
      const uz = (z1 - z0) / dist;
      for (let i = 1; i < count; i++) {
        const t = (i + (sRand() - 0.5) * 0.65) * 0.42;
        shards.push({
          x: x0 + ux * t + -uz * (sRand() - 0.5) * 0.16,
          y: shardY + (sRand() - 0.35) * 0.035,
          z: z0 + uz * t + ux * (sRand() - 0.5) * 0.16,
          rx: (sRand() - 0.5) * 0.55,
          ry: sRand() * Math.PI * 2,
          rz: (sRand() - 0.5) * 0.55,
          sx: 0.72 + sRand() * 0.85,
          sy: 0.75 + sRand() * 0.95,
          col: glassPalette[Math.floor(sRand() * glassPalette.length)],
        });
      }
    };
    addRun(GALLERY_LANE_MIN_X, b.maxZ, GALLERY_LANE_MIN_X, GALLERY_LANE_END_Z + 0.2);
    addRun(GALLERY_LANE_MAX_X, b.maxZ, GALLERY_LANE_MAX_X, GALLERY_LANE_END_Z + 0.2);
    addRun(GALLERY_LANE_MIN_X, GALLERY_LANE_END_Z + 0.2, GALLERY_LANE_MAX_X, GALLERY_LANE_END_Z + 0.2);

    const shardInst = new THREE.InstancedMesh(shardGeo, shardMat, shards.length);
    const tint = new THREE.Color();
    shards.forEach((s, i) => {
      gDummy.position.set(s.x, s.y, s.z);
      gDummy.rotation.set(s.rx, s.ry, s.rz);
      gDummy.scale.set(s.sx, s.sy, 1);
      gDummy.updateMatrix();
      shardInst.setMatrixAt(i, gDummy.matrix);
      tint.setHex(s.col);
      shardInst.setColorAt(i, tint);
    });
    shardInst.instanceMatrix.needsUpdate = true;
    if (shardInst.instanceColor) shardInst.instanceColor.needsUpdate = true;
    shardInst.computeBoundingSphere();
    group.add(shardInst);
    disposables.push(shardGeo, shardMat);
  }

  // =========================================================================
  // 8. 5 MOTORIZED HORIZONTAL RAILS + 15 HINGED MOVING TARGETS (6m..30m)
  // =========================================================================
  const circleTex = createCircleTargetTexture();
  const capyTex = createCardboardCapybaraTexture();
  const robotTex = createCardboardRobotTexture();
  disposables.push(circleTex, capyTex, robotTex);

  const circleFrontMat = new THREE.MeshStandardMaterial({
    map: circleTex,
    roughness: 0.55,
    transparent: true,
    alphaTest: 0.2,
  });
  const capyFrontMat = new THREE.MeshStandardMaterial({ map: capyTex, roughness: 0.8 });
  const robotFrontMat = new THREE.MeshStandardMaterial({ map: robotTex, roughness: 0.8 });
  const cardboardBackMat = new THREE.MeshStandardMaterial({
    color: 0xa67c52,
    roughness: 0.92,
  });
  disposables.push(circleFrontMat, capyFrontMat, robotFrontMat, cardboardBackMat);

  const railConfigs: Array<{
    distMeters: number;
    railY: number;
    speed: number;
    variants: [GalleryTargetVariant, GalleryTargetVariant, GalleryTargetVariant];
    scale: number;
  }> = [
    { distMeters: 6, railY: 0.96, speed: 0.65, variants: ['circle', 'capybara', 'robot'], scale: 0.88 },
    { distMeters: 12, railY: 1.14, speed: 0.8, variants: ['capybara', 'circle', 'robot'], scale: 0.96 },
    { distMeters: 18, railY: 1.32, speed: 0.95, variants: ['robot', 'capybara', 'circle'], scale: 1.06 },
    { distMeters: 24, railY: 1.52, speed: 1.1, variants: ['circle', 'robot', 'capybara'], scale: 1.16 },
    { distMeters: 29.2, railY: 1.72, speed: 1.25, variants: ['capybara', 'robot', 'circle'], scale: 1.26 },
  ];

  const railSpan = laneW - 0.5;
  const railBarGeo = new THREE.BoxGeometry(railSpan, 0.08, 0.1);
  const chainGeo = new THREE.BoxGeometry(railSpan, 0.025, 0.03);
  const motorBodyGeo = new THREE.CylinderGeometry(0.14, 0.14, 0.34, 14);
  motorBodyGeo.rotateZ(Math.PI / 2);
  const motorBaseGeo = new THREE.BoxGeometry(0.32, 0.24, 0.28);
  const distSignGeo = new THREE.PlaneGeometry(0.92, 0.46);
  const carriageGeo = new THREE.BoxGeometry(0.28, 0.12, 0.18);
  const hingePinGeo = new THREE.CylinderGeometry(0.024, 0.024, 0.22, 10);
  hingePinGeo.rotateZ(Math.PI / 2);
  disposables.push(
    railBarGeo,
    chainGeo,
    motorBodyGeo,
    motorBaseGeo,
    distSignGeo,
    carriageGeo,
    hingePinGeo,
  );

  let nextTargetId = 0;
  railConfigs.forEach((rc, rIdx) => {
    const rz = b.maxZ + rc.distMeters;
    const ry = rc.railY;

    // Main horizontal rail bar + chain + left/right brackets + right electric motor
    const bar = new THREE.Mesh(railBarGeo, steelMat);
    bar.position.set(boothCx, ry, rz);
    bar.castShadow = true;
    const chain = new THREE.Mesh(chainGeo, darkWoodMat);
    chain.position.set(boothCx, ry - 0.08, rz - 0.03);
    const motorBase = new THREE.Mesh(motorBaseGeo, steelMat);
    motorBase.position.set(GALLERY_LANE_MAX_X - 0.36, ry + 0.08, rz);
    const motorCyl = new THREE.Mesh(motorBodyGeo, motorMat);
    motorCyl.position.set(GALLERY_LANE_MAX_X - 0.36, ry + 0.24, rz);
    group.add(bar, chain, motorBase, motorCyl);

    // Distance sign on left fence
    const dTex = createDistanceMarkerTexture(`${Math.round(rc.distMeters)}M`);
    const dMat = new THREE.MeshBasicMaterial({ map: dTex });
    const dSign = new THREE.Mesh(distSignGeo, dMat);
    dSign.position.set(GALLERY_LANE_MIN_X + 0.12, Math.max(1.35, ry + 0.35), rz);
    dSign.rotation.y = Math.PI / 2;
    group.add(dSign);
    disposables.push(dTex, dMat);

    // 3 evenly spaced sliding hinged targets on this rail
    const railMinX = GALLERY_LANE_MIN_X + 1.05;
    const railMaxX = GALLERY_LANE_MAX_X - 1.15;
    const spanX = railMaxX - railMinX;
    const dir = rIdx % 2 === 0 ? 1 : -1;

    rc.variants.forEach((variant, slotIdx) => {
      const startX = railMinX + ((slotIdx + 0.5) / 3) * spanX;
      const carriageGroup = new THREE.Group();
      carriageGroup.position.set(startX, ry + 0.06, rz);

      const carriageMesh = new THREE.Mesh(carriageGeo, steelMat);
      carriageGroup.add(carriageMesh);

      // Hinge pivot at top of carriage (falls backward along +Z when hit!)
      const hingePivot = new THREE.Group();
      hingePivot.position.set(0, 0.06, 0);
      const pin = new THREE.Mesh(hingePinGeo, motorMat);
      hingePivot.add(pin);

      const stemH = 0.24 * rc.scale;
      const stemGeo = new THREE.BoxGeometry(0.045, stemH, 0.035);
      const stemMesh = new THREE.Mesh(stemGeo, steelMat);
      stemMesh.position.y = stemH * 0.5;
      hingePivot.add(stemMesh);
      disposables.push(stemGeo);

      const boardW = (variant === 'circle' ? 0.56 : 0.66) * rc.scale;
      const boardH = (variant === 'circle' ? 0.56 : 0.68) * rc.scale;

      if (variant === 'circle') {
        const discGeo = new THREE.CylinderGeometry(boardW * 0.5, boardW * 0.5, 0.035, 24);
        discGeo.rotateX(Math.PI / 2);
        // Apply circleFrontMat on BOTH caps so the painted rings always face the player cleanly!
        const disc = new THREE.Mesh(discGeo, [cardboardBackMat, circleFrontMat, circleFrontMat]);
        disc.position.y = stemH + boardH * 0.48;
        disc.castShadow = true;
        hingePivot.add(disc);
        disposables.push(discGeo);
      } else {
        const frontMat = variant === 'capybara' ? capyFrontMat : robotFrontMat;
        const boardGeo = new THREE.BoxGeometry(boardW, boardH, 0.035);
        const board = new THREE.Mesh(boardGeo, [
          cardboardBackMat,
          cardboardBackMat,
          cardboardBackMat,
          cardboardBackMat,
          cardboardBackMat, // +Z (away from player)
          frontMat, // -Z (facing player!)
        ]);
        board.position.y = stemH + boardH * 0.48;
        board.castShadow = true;
        hingePivot.add(board);
        disposables.push(boardGeo);
      }

      carriageGroup.add(hingePivot);
      group.add(carriageGroup);

      railTargets.push({
        id: nextTargetId++,
        variant,
        label:
          variant === 'capybara'
            ? 'CAPIVARA DE PAPELÃO'
            : variant === 'robot'
              ? 'ROBÔ DE PAPELÃO'
              : 'ALVO CIRCULAR',
        railIndex: rIdx,
        rangeMeters: Math.round(rc.distMeters),
        minX: railMinX,
        maxX: railMaxX,
        x: startX,
        hingeY: ry + 0.12,
        z: rz,
        speed: rc.speed,
        dir,
        halfW: boardW * 0.52,
        stemHeight: stemH,
        boardHeight: boardH,
        carriageGroup,
        hingePivot,
        state: 'standing',
        fallAngle: 0,
        fallVel: 0,
        downTimer: 0,
      });
    });
  });

  return {
    group,
    wallMeshes,
    interactables,
    railTargets,
    notebookHoloGroup,
    setNotebookMode,
    updateScoreboard: drawScoreboardMural,
    dispose: () => {
      disposables.forEach((d) => d.dispose());
    },
  };
}
