import * as THREE from 'three';
import { createGlassBottleModel } from './bottleModel';
import { CAN_BASE_HEIGHT, CAN_BASE_RADIUS, createCanModel } from './canModel';
import { ProceduralTextures } from './textures';

/**
 * MODO LATAS — Huge Textured Concrete Sniper Shooting Range
 *
 * Dimensions: 54m wide (X: 0..54) x 136m deep (Z: 0..136), 12m tall concrete walls.
 * Firing Booth ("Quadradinho"): X: 22.5..31.5, Z: 3.0..9.5, facing +Z downrange!
 */

export const CAN_RANGE_WIDTH = 54;
export const CAN_RANGE_DEPTH = 136;
export const CAN_RANGE_WALL_HEIGHT = 12.0;

export const CAN_RANGE_BOOTH = {
  minX: 22.5,
  maxX: 31.5,
  minZ: 3.0,
  maxZ: 9.5, // Front concrete shooting counter sits here (height 1.06m)
  counterHeight: 1.06,
  counterDepth: 0.72,
  wallHeight: 3.3,
};

export const CAN_RANGE_PLAYER_SPAWN = {
  x: 27.0,
  z: 6.2,
  yaw: Math.PI, // Facing +Z straight down the 120m+ range
};

/** Unlimited Ammo Supply Box positioned on the right side of the shooting booth counter */
export const CAN_RANGE_AMMO_STATION = {
  x: 29.9,
  y: CAN_RANGE_BOOTH.counterHeight,
  z: CAN_RANGE_BOOTH.maxZ - 0.36,
};

export interface CanRangeBox {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  minZ: number;
  maxZ: number;
  materialKind: 'concrete' | 'crate' | 'steel' | 'wood';
}

export interface CanTargetSpawnDef {
  id: number;
  x: number;
  /** Exact bottom Y resting on a surface or stacked on another can */
  y: number;
  z: number;
  scale: number;
  /** Yaw rotation so the "CONSERVAS ESPECIAIS" front artwork faces the player (-Z) */
  rotY: number;
  /** Distance from firing line (Z = 9.5) for HUD / scoring */
  rangeMeters: number;
  /** Support surface Y beneath this stack (used if a lower can is shot out) */
  supportSurfaceY: number;
}

/** Static props placed downrange (concrete tables, crates, barriers, elevated sniper pillars/platforms) */
export const CAN_RANGE_PROPS: CanRangeBox[] = [
  // 1. 22m Center-Left: Wooden crate bench (topY = 1.15m)
  { minX: 19.6, maxX: 23.4, minY: 0, maxY: 1.15, minZ: 30.8, maxZ: 32.3, materialKind: 'crate' },
  // 2. 26m Center-Right: Poured concrete table (topY = 1.20m)
  { minX: 31.5, maxX: 35.6, minY: 0, maxY: 1.2, minZ: 34.8, maxZ: 36.2, materialKind: 'concrete' },
  // 3. 36m Center: Low concrete shooting barrier (topY = 1.48m)
  { minX: 24.4, maxX: 29.6, minY: 0, maxY: 1.48, minZ: 44.8, maxZ: 46.2, materialKind: 'concrete' },
  // 4. 44m Left: Elevated concrete & wood platform (topY = 2.40m)
  { minX: 12.6, maxX: 17.4, minY: 0, maxY: 2.4, minZ: 52.6, maxZ: 54.6, materialKind: 'concrete' },
  // 5. 52m Right: Stacked wooden crates (two tiers: 2.15m + 1.15m)
  { minX: 37.2, maxX: 40.4, minY: 0, maxY: 2.15, minZ: 60.6, maxZ: 62.6, materialKind: 'crate' },
  { minX: 40.5, maxX: 42.6, minY: 0, maxY: 1.15, minZ: 60.8, maxZ: 62.4, materialKind: 'crate' },
  // 6. 65m Center-Left: Tall concrete sniper pillar (topY = 3.10m)
  { minX: 19.2, maxX: 22.8, minY: 0, maxY: 3.1, minZ: 73.6, maxZ: 75.6, materialKind: 'concrete' },
  // 7. 74m Center-Right: Concrete bunker wall ledge (topY = 2.25m)
  { minX: 31.8, maxX: 37.2, minY: 0, maxY: 2.25, minZ: 82.6, maxZ: 84.4, materialKind: 'concrete' },
  // 8. 88m Far-Left: High concrete sniper tower block (topY = 3.65m)
  { minX: 14.2, maxX: 18.8, minY: 0, maxY: 3.65, minZ: 96.4, maxZ: 98.8, materialKind: 'concrete' },
  // 9. 102m Far-Right: Concrete elevated shelf block (topY = 2.85m)
  { minX: 34.8, maxX: 40.2, minY: 0, maxY: 2.85, minZ: 110.4, maxZ: 112.8, materialKind: 'concrete' },
  // 10. 116m Back-Center: Grand concrete sniper pedestal (topY = 3.40m)
  { minX: 23.8, maxX: 30.2, minY: 0, maxY: 3.4, minZ: 124.2, maxZ: 126.8, materialKind: 'concrete' },
  // Decorative side concrete buttress cover blocks (adds architectural depth)
  { minX: 1.5, maxX: 6.5, minY: 0, maxY: 2.0, minZ: 38.0, maxZ: 40.5, materialKind: 'concrete' },
  { minX: 47.5, maxX: 52.5, minY: 0, maxY: 2.0, minZ: 70.0, maxZ: 72.5, materialKind: 'concrete' },
  { minX: 1.5, maxX: 6.5, minY: 0, maxY: 2.6, minZ: 104.0, maxZ: 106.5, materialKind: 'concrete' },
];

/** Builds the 25 tin cans across medium (22m–52m), long (65m–88m), and extreme sniper (102m–116m) distances */
export function buildCanTargetSpawns(): CanTargetSpawnDef[] {
  const cans: CanTargetSpawnDef[] = [];
  let nextId = 0;

  const pushCan = (x: number, y: number, z: number, scale: number, supportSurfaceY: number, rotJitter = 0) => {
    cans.push({
      id: nextId++,
      x,
      y,
      z,
      scale,
      // Front artwork faces +Z locally; rotating by Math.PI faces -Z directly toward the firing booth!
      rotY: Math.PI + rotJitter,
      rangeMeters: Math.max(5, z - CAN_RANGE_BOOTH.maxZ),
      supportSurfaceY,
    });
  };

  /** Helper: 3-can pyramid (2 on bottom + 1 centered on top) */
  const addPyramid3 = (cx: number, surfaceY: number, cz: number, scale: number) => {
    const r = CAN_BASE_RADIUS * scale;
    const h = CAN_BASE_HEIGHT * scale;
    const spacing = r * 2.18;
    pushCan(cx - spacing * 0.5, surfaceY, cz, scale, surfaceY, -0.12);
    pushCan(cx + spacing * 0.5, surfaceY, cz, scale, surfaceY, 0.1);
    pushCan(cx, surfaceY + h, cz, scale, surfaceY, 0.02);
  };

  // 1. 22m Center-Left Crate Bench (topY = 1.15m) — 3-can pyramid (scale 1.0)
  addPyramid3(21.5, 1.15, 31.55, 1.0);

  // 2. 26m Center-Right Concrete Table (topY = 1.20m) — 2 cans spaced cleanly (scale 1.0)
  pushCan(32.6, 1.2, 35.5, 1.0, 1.2, -0.08);
  pushCan(34.5, 1.2, 35.5, 1.0, 1.2, 0.14);

  // 3. 36m Center Barrier (topY = 1.48m) — 2-high vertical stack (scale 1.05)
  pushCan(27.0, 1.48, 45.5, 1.05, 1.48, 0.05);
  pushCan(27.0, 1.48 + CAN_BASE_HEIGHT * 1.05, 45.5, 1.05, 1.48, -0.07);

  // 4. 44m Left Elevated Platform (topY = 2.40m) — 3-can pyramid (scale 1.08)
  addPyramid3(15.0, 2.4, 53.6, 1.08);

  // 5. 52m Right Stacked Crates (topY = 2.15m & 1.15m) — 3 cans (2 on upper + 1 on lower, scale 1.12)
  pushCan(38.2, 2.15, 61.6, 1.12, 2.15, -0.1);
  pushCan(39.4, 2.15, 61.6, 1.12, 2.15, 0.09);
  pushCan(41.55, 1.15, 61.6, 1.12, 1.15, -0.04);

  // 6. 65m Center-Left Tall Pillar (topY = 3.10m) — 2 cans (scale 1.16)
  pushCan(20.4, 3.1, 74.6, 1.16, 3.1, 0.06);
  pushCan(21.6, 3.1, 74.6, 1.16, 3.1, -0.11);

  // 7. 74m Center-Right Bunker Ledge (topY = 2.25m) — 3-can pyramid (scale 1.20)
  addPyramid3(34.5, 2.25, 83.5, 1.2);

  // 8. 88m Far-Left Sniper Tower (topY = 3.65m) — 2 cans (scale 1.24)
  pushCan(15.8, 3.65, 97.6, 1.24, 3.65, -0.06);
  pushCan(17.2, 3.65, 97.6, 1.24, 3.65, 0.08);

  // 9. 102m Far-Right Elevated Shelf (topY = 2.85m) — 2 cans (scale 1.28)
  pushCan(36.7, 2.85, 111.6, 1.28, 2.85, 0.05);
  pushCan(38.3, 2.85, 111.6, 1.28, 2.85, -0.08);

  // 10. 116m Back-Center Grand Pedestal (topY = 3.40m) — 3-can sniper pyramid (scale 1.35)
  addPyramid3(27.0, 3.4, 125.5, 1.35);

  return cans;
}

/** Simple coarse grid representation for RadarMinimap compatibility (15 cols x 36 rows @ 3.8m cell) */
export const CAN_RANGE_RADAR_GRID: number[][] = (() => {
  const cols = 15;
  const rows = 36;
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

/** Keeps the player smoothly inside the concrete shooting booth ("quadradinho") */
export function resolveCanRangePlayerCollision(
  x: number,
  z: number,
  radius: number,
): { x: number; z: number } {
  const pad = radius + 0.18;
  const counterFrontPad = radius + CAN_RANGE_BOOTH.counterDepth * 0.5 + 0.22;
  const nx = Math.max(CAN_RANGE_BOOTH.minX + pad, Math.min(CAN_RANGE_BOOTH.maxX - pad, x));
  const nz = Math.max(CAN_RANGE_BOOTH.minZ + pad, Math.min(CAN_RANGE_BOOTH.maxZ - counterFrontPad, z));
  return { x: nx, z: nz };
}

/** Fast solid hit test for flying darts against perimeter concrete walls, booth counter, and downrange props */
export function isPointInsideCanRangeSolid(x: number, y: number, z: number): boolean {
  if (y < 0) return false;
  // Outer perimeter concrete walls
  if (x <= 0.35 || x >= CAN_RANGE_WIDTH - 0.35 || z <= 0.35 || z >= CAN_RANGE_DEPTH - 0.35) {
    return y <= CAN_RANGE_WALL_HEIGHT + 0.2;
  }
  // Booth front counter parapet (allows shooting cleanly over y > counterHeight)
  const b = CAN_RANGE_BOOTH;
  if (
    x >= b.minX - 0.3 &&
    x <= b.maxX + 0.3 &&
    z >= b.maxZ - b.counterDepth * 0.5 &&
    z <= b.maxZ + b.counterDepth * 0.5 &&
    y <= b.counterHeight
  ) {
    return true;
  }
  // Booth side & back concrete walls
  if (z >= b.minZ - 0.35 && z <= b.maxZ + 0.35 && y <= b.wallHeight) {
    if (
      (x >= b.minX - 0.35 && x <= b.minX + 0.15) ||
      (x >= b.maxX - 0.15 && x <= b.maxX + 0.35) ||
      (z >= b.minZ - 0.35 && z <= b.minZ + 0.15 && x >= b.minX && x <= b.maxX)
    ) {
      return true;
    }
  }
  // Downrange props (tables, crates, concrete blocks, pillars)
  for (const p of CAN_RANGE_PROPS) {
    if (x >= p.minX && x <= p.maxX && y >= p.minY && y <= p.maxY && z >= p.minZ && z <= p.maxZ) {
      return true;
    }
  }
  return false;
}

function createDistanceSignTexture(label: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#1d2228';
  ctx.fillRect(0, 0, 256, 128);
  ctx.strokeStyle = '#f59e0b';
  ctx.lineWidth = 8;
  ctx.strokeRect(8, 8, 240, 112);

  ctx.fillStyle = '#fef3c7';
  ctx.font = 'bold 64px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, 128, 68);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createAmmoSignTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 96;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#18241d';
  ctx.fillRect(0, 0, 256, 96);
  ctx.strokeStyle = '#34d399';
  ctx.lineWidth = 6;
  ctx.strokeRect(5, 5, 246, 86);

  ctx.fillStyle = '#6ee7b7';
  ctx.font = 'bold 28px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('MUNIÇÃO', 128, 34);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 26px monospace';
  ctx.fillText('∞ ILIMITADA', 128, 66);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Builds the entire massive concrete sniper shooting range arena for MODO LATAS.
 */
export function buildCanRangeGeometry(textures: ProceduralTextures): {
  group: THREE.Group;
  wallMeshes: THREE.Object3D[];
  dispose: () => void;
} {
  const group = new THREE.Group();
  const wallMeshes: THREE.Object3D[] = [];
  const disposables: Array<{ dispose: () => void }> = [];

  const W = CAN_RANGE_WIDTH;
  const D = CAN_RANGE_DEPTH;
  const H = CAN_RANGE_WALL_HEIGHT;

  // Clone concrete floor & wall textures with dedicated tiling repeats so other modes are untouched
  const floorMap = textures.concreteFloorMap.clone();
  floorMap.repeat.set(16, 40);
  floorMap.needsUpdate = true;
  const floorBump = textures.concreteFloorBump.clone();
  floorBump.repeat.set(16, 40);
  floorBump.needsUpdate = true;
  const useFloorPbr = Boolean(textures.concreteFloorNormal);
  let floorNormal: THREE.CanvasTexture | undefined;
  let floorRoughness: THREE.CanvasTexture | undefined;
  if (useFloorPbr) {
    floorNormal = textures.concreteFloorNormal!.clone();
    floorNormal.repeat.set(16, 40);
    floorNormal.needsUpdate = true;
    floorRoughness = textures.concreteFloorRoughness!.clone();
    floorRoughness.repeat.set(16, 40);
    floorRoughness.needsUpdate = true;
    disposables.push(floorNormal, floorRoughness);
  }
  disposables.push(floorMap, floorBump);

  const longWallMap = textures.concreteWallMap.clone();
  longWallMap.repeat.set(22, 2.2);
  longWallMap.needsUpdate = true;
  const longWallBump = textures.concreteWallBump.clone();
  longWallBump.repeat.set(22, 2.2);
  longWallBump.needsUpdate = true;
  disposables.push(longWallMap, longWallBump);

  const endWallMap = textures.concreteWallMap.clone();
  endWallMap.repeat.set(9, 2.2);
  endWallMap.needsUpdate = true;
  const endWallBump = textures.concreteWallBump.clone();
  endWallBump.repeat.set(9, 2.2);
  endWallBump.needsUpdate = true;
  disposables.push(endWallMap, endWallBump);

  const propConcreteMap = textures.concreteWallMap.clone();
  propConcreteMap.repeat.set(1.5, 1.0);
  propConcreteMap.needsUpdate = true;
  const propConcreteBump = textures.concreteWallBump.clone();
  propConcreteBump.repeat.set(1.5, 1.0);
  propConcreteBump.needsUpdate = true;
  disposables.push(propConcreteMap, propConcreteBump);

  // 1. Massive poured concrete range floor
  const floorGeo = new THREE.PlaneGeometry(W, D);
  const floorMat = new THREE.MeshStandardMaterial({
    map: floorMap,
    ...(useFloorPbr
      ? {
          normalMap: floorNormal,
          normalScale: new THREE.Vector2(0.85, 0.85),
          roughnessMap: floorRoughness,
          roughness: 1.0,
        }
      : {
          bumpMap: floorBump,
          bumpScale: 0.045,
          roughness: 0.9,
        }),
    metalness: 0.02,
  });
  const floor = new THREE.Mesh(floorGeo, floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(W / 2, 0, D / 2);
  floor.receiveShadow = true;
  group.add(floor);
  disposables.push(floorGeo, floorMat);

  // Subtle painted range distance stripes on the concrete floor (every 20m)
  const stripeGeo = new THREE.PlaneGeometry(W - 4, 0.28);
  const stripeMat = new THREE.MeshBasicMaterial({
    color: 0xe2e8f0,
    transparent: true,
    opacity: 0.24,
  });
  for (const dist of [20, 40, 60, 80, 100, 120]) {
    const zPos = CAN_RANGE_BOOTH.maxZ + dist;
    if (zPos < D - 2) {
      const stripe = new THREE.Mesh(stripeGeo, stripeMat);
      stripe.rotation.x = -Math.PI / 2;
      stripe.position.set(W / 2, 0.015, zPos);
      group.add(stripe);
    }
  }
  disposables.push(stripeGeo, stripeMat);

  // 2. Massive perimeter textured concrete walls (12m high!)
  const longWallMat = new THREE.MeshStandardMaterial({
    map: longWallMap,
    bumpMap: longWallBump,
    bumpScale: 0.08,
    roughness: 0.88,
    metalness: 0.03,
  });
  const endWallMat = new THREE.MeshStandardMaterial({
    map: endWallMap,
    bumpMap: endWallBump,
    bumpScale: 0.08,
    roughness: 0.88,
    metalness: 0.03,
  });
  const capMat = new THREE.MeshStandardMaterial({
    color: 0x6f7372,
    roughness: 0.82,
    metalness: 0.06,
  });
  disposables.push(longWallMat, endWallMat, capMat);

  const sideWallGeo = new THREE.BoxGeometry(0.8, H, D);
  const leftWall = new THREE.Mesh(sideWallGeo, longWallMat);
  leftWall.position.set(0, H / 2, D / 2);
  leftWall.receiveShadow = true;
  const rightWall = new THREE.Mesh(sideWallGeo, longWallMat);
  rightWall.position.set(W, H / 2, D / 2);
  rightWall.receiveShadow = true;
  group.add(leftWall, rightWall);
  wallMeshes.push(leftWall, rightWall);
  disposables.push(sideWallGeo);

  const endWallGeo = new THREE.BoxGeometry(W + 0.8, H, 0.8);
  const nearWall = new THREE.Mesh(endWallGeo, endWallMat);
  nearWall.position.set(W / 2, H / 2, 0);
  nearWall.receiveShadow = true;
  const farWall = new THREE.Mesh(endWallGeo, endWallMat);
  farWall.position.set(W / 2, H / 2, D);
  farWall.receiveShadow = true;
  group.add(nearWall, farWall);
  wallMeshes.push(nearWall, farWall);
  disposables.push(endWallGeo);

  // Concrete pilasters along the long side walls every 20m for architectural realism
  const pilasterGeo = new THREE.BoxGeometry(0.95, H + 0.15, 1.1);
  for (let z = 14; z < D - 4; z += 20) {
    const lp = new THREE.Mesh(pilasterGeo, capMat);
    lp.position.set(0.55, H / 2, z);
    lp.castShadow = true;
    lp.receiveShadow = true;
    const rp = new THREE.Mesh(pilasterGeo, capMat);
    rp.position.set(W - 0.55, H / 2, z);
    rp.castShadow = true;
    rp.receiveShadow = true;
    group.add(lp, rp);
  }
  disposables.push(pilasterGeo);

  // Distance marker boards mounted along both side concrete walls (20M..120M)
  const signGeo = new THREE.PlaneGeometry(3.2, 1.6);
  for (const dist of [20, 40, 60, 80, 100, 120]) {
    const zPos = CAN_RANGE_BOOTH.maxZ + dist;
    if (zPos >= D - 2) continue;
    const tex = createDistanceSignTexture(`${dist}M`);
    const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.55, metalness: 0.1 });
    disposables.push(tex, mat);

    const signL = new THREE.Mesh(signGeo, mat);
    signL.position.set(0.46, 5.2, zPos);
    signL.rotation.y = Math.PI / 2;
    const signR = new THREE.Mesh(signGeo, mat);
    signR.position.set(W - 0.46, 5.2, zPos);
    signR.rotation.y = -Math.PI / 2;
    group.add(signL, signR);
  }
  disposables.push(signGeo);

  // 3. The Shooting Booth ("Quadradinho" / Baia de Tiro)
  const b = CAN_RANGE_BOOTH;
  const boothW = b.maxX - b.minX;
  const boothD = b.maxZ - b.minZ;
  const boothCx = (b.minX + b.maxX) / 2;
  const boothCz = (b.minZ + b.maxZ) / 2;

  const boothConcreteMat = new THREE.MeshStandardMaterial({
    map: propConcreteMap,
    bumpMap: propConcreteBump,
    bumpScale: 0.055,
    color: 0xd0d4d2,
    roughness: 0.86,
    metalness: 0.04,
  });
  const counterTopMat = new THREE.MeshStandardMaterial({
    color: 0x5c4632,
    roughness: 0.78,
    metalness: 0.05,
  });
  const boothFloorMat = new THREE.MeshStandardMaterial({
    color: 0x454a4f,
    roughness: 0.92,
    metalness: 0.05,
  });
  disposables.push(boothConcreteMat, counterTopMat, boothFloorMat);

  // Raised rubberized shooting mat inside the booth
  const matGeo = new THREE.BoxGeometry(boothW - 0.2, 0.04, boothD - 0.2);
  const boothMatMesh = new THREE.Mesh(matGeo, boothFloorMat);
  boothMatMesh.position.set(boothCx, 0.02, boothCz);
  boothMatMesh.receiveShadow = true;
  group.add(boothMatMesh);
  disposables.push(matGeo);

  // Left, Right & Back concrete booth walls
  const boothSideGeo = new THREE.BoxGeometry(0.36, b.wallHeight, boothD + 0.36);
  const bLeft = new THREE.Mesh(boothSideGeo, boothConcreteMat);
  bLeft.position.set(b.minX - 0.18, b.wallHeight / 2, boothCz);
  bLeft.castShadow = true;
  bLeft.receiveShadow = true;
  const bRight = new THREE.Mesh(boothSideGeo, boothConcreteMat);
  bRight.position.set(b.maxX + 0.18, b.wallHeight / 2, boothCz);
  bRight.castShadow = true;
  bRight.receiveShadow = true;

  const boothBackGeo = new THREE.BoxGeometry(boothW + 0.72, b.wallHeight, 0.36);
  const bBack = new THREE.Mesh(boothBackGeo, boothConcreteMat);
  bBack.position.set(boothCx, b.wallHeight / 2, b.minZ - 0.18);
  bBack.castShadow = true;
  bBack.receiveShadow = true;

  // Overhead concrete sun-canopy roof on the booth
  const roofGeo = new THREE.BoxGeometry(boothW + 1.2, 0.24, boothD + 1.1);
  const roof = new THREE.Mesh(roofGeo, capMat);
  roof.position.set(boothCx, b.wallHeight + 0.12, boothCz + 0.25);
  roof.castShadow = true;
  roof.receiveShadow = true;

  // Front waist-high concrete shooting counter + timber bench top
  const counterBaseGeo = new THREE.BoxGeometry(boothW, b.counterHeight - 0.08, b.counterDepth - 0.08);
  const counterBase = new THREE.Mesh(counterBaseGeo, boothConcreteMat);
  counterBase.position.set(boothCx, (b.counterHeight - 0.08) / 2, b.maxZ);
  counterBase.castShadow = true;
  counterBase.receiveShadow = true;

  const counterTopGeo = new THREE.BoxGeometry(boothW + 0.14, 0.08, b.counterDepth + 0.12);
  const counterTop = new THREE.Mesh(counterTopGeo, counterTopMat);
  counterTop.position.set(boothCx, b.counterHeight - 0.04, b.maxZ);
  counterTop.castShadow = true;
  counterTop.receiveShadow = true;

  group.add(bLeft, bRight, bBack, roof, counterBase, counterTop);
  wallMeshes.push(bLeft, bRight, bBack, counterBase);
  disposables.push(boothSideGeo, boothBackGeo, roofGeo, counterBaseGeo, counterTopGeo);

  // 4. Unlimited Ammo Supply Box on the right side of the shooting counter
  const ammoGroup = new THREE.Group();
  ammoGroup.position.set(CAN_RANGE_AMMO_STATION.x, CAN_RANGE_AMMO_STATION.y, CAN_RANGE_AMMO_STATION.z);

  const boxGeo = new THREE.BoxGeometry(0.76, 0.38, 0.48);
  const boxMat = new THREE.MeshStandardMaterial({
    color: 0x2f4f38,
    roughness: 0.72,
    metalness: 0.25,
  });
  const ammoBox = new THREE.Mesh(boxGeo, boxMat);
  ammoBox.position.y = 0.19;
  ammoBox.castShadow = true;
  ammoBox.receiveShadow = true;
  ammoGroup.add(ammoBox);

  // Paper dart cone bundles sticking out of the top of the ammo box
  const dartConeGeo = new THREE.ConeGeometry(0.026, 0.18, 10);
  const dartConeMat = new THREE.MeshStandardMaterial({
    map: textures.paperMap,
    color: 0xfefce8,
    roughness: 0.75,
  });
  for (let i = 0; i < 9; i++) {
    const col = i % 3;
    const row = Math.floor(i / 3);
    const cone = new THREE.Mesh(dartConeGeo, dartConeMat);
    cone.position.set(-0.2 + col * 0.2, 0.44, -0.1 + row * 0.1);
    cone.rotation.z = (col - 1) * 0.18;
    cone.rotation.x = (row - 1) * 0.14;
    ammoGroup.add(cone);
  }

  // Front sign plate facing the player (-Z)
  const ammoSignTex = createAmmoSignTexture();
  const ammoSignGeo = new THREE.PlaneGeometry(0.68, 0.25);
  const ammoSignMat = new THREE.MeshStandardMaterial({
    map: ammoSignTex,
    emissive: new THREE.Color(0x064e3b),
    emissiveIntensity: 0.38,
    roughness: 0.45,
  });
  const ammoSign = new THREE.Mesh(ammoSignGeo, ammoSignMat);
  ammoSign.position.set(0, 0.2, -0.245);
  ammoSign.rotation.y = Math.PI;
  ammoGroup.add(ammoSign);

  group.add(ammoGroup);
  disposables.push(boxGeo, boxMat, dartConeGeo, dartConeMat, ammoSignTex, ammoSignGeo, ammoSignMat);

  // 4b. Static Decorative "Conservas Especiais" Cans, Can Crates & Brand Banners in the Booth and Range!
  const bannerLoader = new THREE.TextureLoader();
  const brandTex = bannerLoader.load(`${import.meta.env.BASE_URL}assets/can-label.jpg`, (tex) => {
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 8;
    tex.needsUpdate = true;
  });
  const bannerMat = new THREE.MeshStandardMaterial({
    map: brandTex,
    roughness: 0.52,
    metalness: 0.05,
  });
  const bannerBarMat = new THREE.MeshStandardMaterial({
    color: 0x262b30,
    roughness: 0.45,
    metalness: 0.65,
  });
  const crateWoodMat = new THREE.MeshStandardMaterial({
    map: textures.crateMap,
    roughness: 0.86,
    metalness: 0.02,
  });
  disposables.push(brandTex, bannerMat, bannerBarMat, crateWoodMat);

  const addBrandBanner = (
    x: number,
    y: number,
    z: number,
    width: number,
    height: number,
    rotY: number,
  ) => {
    const bGroup = new THREE.Group();
    bGroup.position.set(x, y, z);
    bGroup.rotation.y = rotY;

    const clothGeo = new THREE.PlaneGeometry(width, height);
    const cloth = new THREE.Mesh(clothGeo, bannerMat);
    cloth.receiveShadow = true;
    bGroup.add(cloth);

    const barThick = Math.max(0.05, height * 0.032);
    const barGeo = new THREE.BoxGeometry(width + barThick * 2.2, barThick, barThick * 1.1);
    const topBar = new THREE.Mesh(barGeo, bannerBarMat);
    topBar.position.set(0, height * 0.5 + barThick * 0.35, 0.01);
    const botBar = new THREE.Mesh(barGeo, bannerBarMat);
    botBar.position.set(0, -height * 0.5 - barThick * 0.35, 0.01);
    bGroup.add(topBar, botBar);

    group.add(bGroup);
    disposables.push(clothGeo, barGeo);
  };

  // Banners inside the shooting booth ("quadradinho")
  addBrandBanner(boothCx, 2.05, b.minZ + 0.06, 3.4, 1.75, 0); // Back wall facing +Z
  addBrandBanner(b.minX + 0.06, 2.05, boothCz, 2.7, 1.4, Math.PI / 2); // Left wall facing +X
  addBrandBanner(b.maxX - 0.06, 2.05, boothCz, 2.7, 1.4, -Math.PI / 2); // Right wall facing -X

  // Giant sponsor banners on the massive concrete range walls
  addBrandBanner(0.48, 6.4, 34, 9.2, 4.8, Math.PI / 2); // Left wall (near-mid)
  addBrandBanner(W - 0.48, 6.4, 34, 9.2, 4.8, -Math.PI / 2); // Right wall (near-mid)
  addBrandBanner(0.48, 6.4, 82, 9.2, 4.8, Math.PI / 2); // Left wall (far)
  addBrandBanner(W - 0.48, 6.4, 82, 9.2, 4.8, -Math.PI / 2); // Right wall (far)
  addBrandBanner(W / 2, 7.6, D - 0.5, 16.5, 8.4, Math.PI); // Centerpiece backstop banner facing the booth!

  // Helper: Static open wooden crate filled with 6 non-moving 3D "Conservas Especiais" cans
  const addStaticCanCrate = (x: number, y: number, z: number, rotY: number) => {
    const cGroup = new THREE.Group();
    cGroup.position.set(x, y, z);
    cGroup.rotation.y = rotY;

    const cw = 0.84;
    const ch = 0.24;
    const cd = 0.58;
    const wallT = 0.04;

    const bottomGeo = new THREE.BoxGeometry(cw, wallT, cd);
    const bottom = new THREE.Mesh(bottomGeo, crateWoodMat);
    bottom.position.y = wallT * 0.5;
    bottom.castShadow = true;
    bottom.receiveShadow = true;
    cGroup.add(bottom);

    const fbGeo = new THREE.BoxGeometry(cw, ch, wallT);
    const front = new THREE.Mesh(fbGeo, crateWoodMat);
    front.position.set(0, ch * 0.5, cd * 0.5 - wallT * 0.5);
    front.castShadow = true;
    front.receiveShadow = true;
    const back = new THREE.Mesh(fbGeo, crateWoodMat);
    back.position.set(0, ch * 0.5, -cd * 0.5 + wallT * 0.5);
    back.castShadow = true;
    back.receiveShadow = true;
    cGroup.add(front, back);

    const lrGeo = new THREE.BoxGeometry(wallT, ch, cd - wallT * 2);
    const left = new THREE.Mesh(lrGeo, crateWoodMat);
    left.position.set(-cw * 0.5 + wallT * 0.5, ch * 0.5, 0);
    left.castShadow = true;
    left.receiveShadow = true;
    const right = new THREE.Mesh(lrGeo, crateWoodMat);
    right.position.set(cw * 0.5 - wallT * 0.5, ch * 0.5, 0);
    right.castShadow = true;
    right.receiveShadow = true;
    cGroup.add(left, right);

    // Mini brand plaque on the front of the crate
    const plaqueGeo = new THREE.PlaneGeometry(0.46, 0.16);
    const plaque = new THREE.Mesh(plaqueGeo, bannerMat);
    plaque.position.set(0, ch * 0.5, cd * 0.5 + 0.004);
    cGroup.add(plaque);

    disposables.push(bottomGeo, fbGeo, lrGeo, plaqueGeo);

    // 3x2 grid of static 3D cans nestled inside the open crate
    const canScale = 0.58;
    for (let r = 0; r < 2; r++) {
      for (let col = 0; col < 3; col++) {
        const can = createCanModel({ scale: canScale });
        can.group.position.set(-0.23 + col * 0.23, wallT, -0.12 + r * 0.24);
        can.group.rotation.y = (col - 1) * 0.22;
        cGroup.add(can.group);
      }
    }

    group.add(cGroup);
  };

  const addStaticCan = (x: number, y: number, z: number, scale: number, rotY: number) => {
    const can = createCanModel({ scale });
    can.group.position.set(x, y, z);
    can.group.rotation.y = rotY;
    group.add(can.group);
  };

  // Decorative static 3-can pyramid on the LEFT side of the shooting booth counter
  const counterCanScale = 0.62;
  const counterCanH = CAN_BASE_HEIGHT * counterCanScale;
  const counterCanR = CAN_BASE_RADIUS * counterCanScale;
  addStaticCan(23.55 - counterCanR * 1.1, b.counterHeight, b.maxZ - 0.12, counterCanScale, Math.PI + 0.18);
  addStaticCan(23.55 + counterCanR * 1.1, b.counterHeight, b.maxZ - 0.12, counterCanScale, Math.PI - 0.15);
  addStaticCan(23.55, b.counterHeight + counterCanH, b.maxZ - 0.12, counterCanScale, Math.PI + 0.04);

  // Demonstration empty uncapped glass bottle ("J HOME GUARAÁ") on the right corner of the shooting booth counter
  const demoBottle = createGlassBottleModel({ scale: 0.72, castShadow: true, receiveShadow: true });
  demoBottle.group.position.set(30.92, b.counterHeight, b.maxZ - 0.18);
  demoBottle.group.rotation.y = Math.PI - 0.28;
  group.add(demoBottle.group);

  // Decorative static can crates & loose cans on the booth floor (tucked neatly in the corners)
  const floorMatTopY = 0.04;
  // Back-left corner: 2 crates on floor + 1 crate stacked slightly angled + loose cans beside them
  addStaticCanCrate(23.35, floorMatTopY, 3.85, 0.14);
  addStaticCanCrate(23.35, floorMatTopY, 4.62, -0.06);
  addStaticCanCrate(23.32, floorMatTopY + 0.28, 3.92, -0.22);
  addStaticCan(24.15, floorMatTopY, 3.72, 0.72, 0.35);
  addStaticCan(24.44, floorMatTopY, 3.88, 0.72, -0.25);
  addStaticCan(24.29, floorMatTopY + CAN_BASE_HEIGHT * 0.72, 3.79, 0.72, 0.08);

  // Back-right corner: 1 can crate + 2 stacked decorative cans on the floor
  addStaticCanCrate(30.65, floorMatTopY, 3.9, -0.28);
  addStaticCan(29.95, floorMatTopY, 3.68, 0.72, -0.4);
  addStaticCan(29.95, floorMatTopY + CAN_BASE_HEIGHT * 0.72, 3.68, 0.72, -0.15);

  // Front-left corner of the booth floor: small decorative pair of cans
  addStaticCan(23.08, floorMatTopY, 8.35, 0.68, Math.PI * 0.42);
  addStaticCan(23.34, floorMatTopY, 8.55, 0.68, Math.PI * 0.75);

  // 5. Downrange Props (concrete tables, wooden crates, barriers, sniper pillars & pedestals)
  const crateMat = new THREE.MeshStandardMaterial({
    map: textures.crateMap,
    roughness: 0.84,
    metalness: 0.03,
  });
  disposables.push(crateMat);

  for (const p of CAN_RANGE_PROPS) {
    const pw = p.maxX - p.minX;
    const ph = p.maxY - p.minY;
    const pd = p.maxZ - p.minZ;
    const cx = (p.minX + p.maxX) / 2;
    const cy = (p.minY + p.maxY) / 2;
    const cz = (p.minZ + p.maxZ) / 2;

    const pGeo = new THREE.BoxGeometry(pw, ph, pd);
    const pMat = p.materialKind === 'crate' ? crateMat : boothConcreteMat;
    const mesh = new THREE.Mesh(pGeo, pMat);
    mesh.position.set(cx, cy, cz);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
    wallMeshes.push(mesh);
    disposables.push(pGeo);

    // Subtle dark concrete cap lip on concrete blocks/pedestals for crisp visual silhouette against cans
    if (p.materialKind === 'concrete') {
      const capGeo = new THREE.BoxGeometry(pw + 0.08, 0.06, pd + 0.08);
      const cap = new THREE.Mesh(capGeo, capMat);
      cap.position.set(cx, p.maxY - 0.03, cz);
      cap.receiveShadow = true;
      group.add(cap);
      disposables.push(capGeo);
    }
  }

  // Sky dome is now managed globally by AtmosphereController (fixed Noon for shooting ranges)

  return {
    group,
    wallMeshes,
    dispose: () => {
      disposables.forEach((d) => d.dispose());
    },
  };
}
