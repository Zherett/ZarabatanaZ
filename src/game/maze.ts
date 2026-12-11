import * as THREE from 'three';
import { ProceduralTextures } from './textures';
import { MouthpieceLevel, WeaponLevel } from './types';

export const CELL_SIZE = 3.8;
export const WALL_HEIGHT = 4.2;

/**
 * 17x17 Hand-crafted labyrinth ("LABIRINTO - ÁREA 1"):
 * 1 = Brick/concrete mossy wall
 * 0 = Walkable stone corridor / courtyard
 * Features:
 * - Immediate sunlit opening corridor with first floating target directly ahead
 * - Central open courtyard with oscillating targets
 * - Dedicated alcoves / dead-ends holding Levels 2..6 + Porta-Dardos + Paper Dart bundles
 * - Long eastern/northern sniper lane ideal for the 70cm Sniper PVC blowgun
 */
export const MAZE_GRID: number[][] = [
  [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
  [1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1],
  [1, 0, 1, 1, 1, 0, 1, 0, 1, 0, 1, 0, 1, 1, 1, 0, 1],
  [1, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 1],
  [1, 0, 1, 0, 1, 1, 1, 0, 1, 1, 1, 0, 1, 0, 1, 0, 1],
  [1, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 1],
  [1, 1, 1, 0, 1, 0, 1, 0, 0, 0, 1, 0, 1, 0, 1, 1, 1],
  [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1],
  [1, 0, 1, 1, 1, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 0, 1],
  [1, 0, 0, 0, 1, 0, 1, 0, 0, 0, 1, 0, 1, 0, 0, 0, 1],
  [1, 1, 1, 0, 1, 0, 1, 1, 0, 1, 1, 0, 1, 0, 1, 1, 1],
  [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1],
  [1, 0, 1, 1, 1, 0, 1, 0, 1, 0, 1, 0, 1, 1, 1, 0, 1],
  [1, 0, 0, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 0, 0, 1],
  [1, 1, 1, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 1, 1, 1],
  [1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1],
  [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
];

export function cellToWorld(col: number, row: number): { x: number; z: number } {
  return {
    x: (col + 0.5) * CELL_SIZE,
    z: (row + 0.5) * CELL_SIZE,
  };
}

export interface TargetSpawnDef {
  col: number;
  row: number;
  height: number;
  radius: number;
  moveAxis: 'none' | 'x' | 'z';
  moveAmp: number;
  moveSpeed: number;
}

export interface PickupSpawnDef {
  id: string;
  col: number;
  row: number;
  kind: 'weapon' | 'quiver' | 'ammo' | 'mouthpiece';
  weaponLevel?: WeaponLevel;
  mouthpieceLevel?: Exclude<MouthpieceLevel, 0>;
  ammoAmount?: number;
  label: string;
}

export const PLAYER_SPAWN = {
  col: 1,
  row: 1,
  yaw: -Math.PI / 2, // Facing +X down the first corridor right toward Target #1!
};

export const TARGET_SPAWNS: TargetSpawnDef[] = [
  // Opening corridor easy sightline target
  { col: 5, row: 1, height: 1.75, radius: 0.62, moveAxis: 'none', moveAmp: 0, moveSpeed: 0 },
  // First right turn branch
  { col: 1, row: 5, height: 1.9, radius: 0.6, moveAxis: 'none', moveAmp: 0, moveSpeed: 0 },
  // Northwest inner corridor
  { col: 5, row: 3, height: 1.65, radius: 0.58, moveAxis: 'x', moveAmp: 0.85, moveSpeed: 1.3 },
  // Central courtyard — 3 iconic floating targets at staggered heights
  { col: 8, row: 7, height: 2.35, radius: 0.65, moveAxis: 'x', moveAmp: 1.45, moveSpeed: 1.45 },
  { col: 7, row: 8, height: 1.55, radius: 0.58, moveAxis: 'z', moveAmp: 1.1, moveSpeed: 1.15 },
  { col: 9, row: 8, height: 2.0, radius: 0.56, moveAxis: 'none', moveAmp: 0, moveSpeed: 0 },
  // North center pocket
  { col: 9, row: 1, height: 1.85, radius: 0.55, moveAxis: 'none', moveAmp: 0, moveSpeed: 0 },
  // Northeast sniper corridor
  { col: 15, row: 1, height: 2.1, radius: 0.56, moveAxis: 'z', moveAmp: 1.15, moveSpeed: 1.55 },
  { col: 15, row: 5, height: 1.7, radius: 0.55, moveAxis: 'none', moveAmp: 0, moveSpeed: 0 },
  // West mid-corridor
  { col: 1, row: 9, height: 1.8, radius: 0.58, moveAxis: 'none', moveAmp: 0, moveSpeed: 0 },
  // East mid-corridor
  { col: 15, row: 9, height: 1.95, radius: 0.58, moveAxis: 'x', moveAmp: 0.7, moveSpeed: 1.6 },
  // South cross-corridor moving targets
  { col: 5, row: 11, height: 1.75, radius: 0.56, moveAxis: 'x', moveAmp: 1.3, moveSpeed: 1.5 },
  { col: 11, row: 11, height: 2.25, radius: 0.56, moveAxis: 'z', moveAmp: 1.1, moveSpeed: 1.4 },
  // Deep south chambers
  { col: 3, row: 15, height: 1.85, radius: 0.56, moveAxis: 'none', moveAmp: 0, moveSpeed: 0 },
  { col: 13, row: 15, height: 1.9, radius: 0.55, moveAxis: 'x', moveAmp: 1.0, moveSpeed: 1.7 },
];

export const PICKUP_SPAWNS: PickupSpawnDef[] = [
  // Weapon progression pickups placed in strategic alcoves and intersections
  { id: 'wpn-2', col: 3, row: 3, kind: 'weapon', weaponLevel: 2, label: 'CANO COM UM CABO (50 CM)' },
  { id: 'wpn-3', col: 7, row: 1, kind: 'weapon', weaponLevel: 3, label: 'CANO COM DOIS CABOS (50 CM)' },
  { id: 'wpn-4', col: 8, row: 8, kind: 'weapon', weaponLevel: 4, label: 'CANO COM CABO E MIRA (50 CM)' },
  { id: 'wpn-5', col: 1, row: 13, kind: 'weapon', weaponLevel: 5, label: 'CANO DUPLO LADO A LADO (50 CM)' },
  { id: 'wpn-6', col: 13, row: 3, kind: 'weapon', weaponLevel: 6, label: 'CANO SNIPER (70 CM + LUNETA)' },
  // Collectible Porta-Dardos (+5 reserve capacity)
  { id: 'quiver-1', col: 3, row: 7, kind: 'quiver', label: 'PORTA-DARDOS (+5 CAPACIDADE)' },
  // 3 Mouthpiece ("Bocal") Mod variations (hidden from radar — each boosts blow force & reduces dart drop)
  {
    id: 'bocal-1',
    col: 1,
    row: 5,
    kind: 'mouthpiece',
    mouthpieceLevel: 1,
    label: 'BOCAL SIMPLES (NV.1 · -20% QUEDA)',
  },
  {
    id: 'bocal-2',
    col: 11,
    row: 5,
    kind: 'mouthpiece',
    mouthpieceLevel: 2,
    label: 'BOCAL REFORÇADO (NV.2 · -38% QUEDA)',
  },
  {
    id: 'bocal-3',
    col: 15,
    row: 13,
    kind: 'mouthpiece',
    mouthpieceLevel: 3,
    label: 'BOCAL ALTA PRESSÃO (NV.3 · -56% QUEDA)',
  },
  // Very scarce loose Paper Dart refills (only 2 small bundles across the entire map!)
  { id: 'ammo-1', col: 1, row: 7, kind: 'ammo', ammoAmount: 2, label: 'DARDOS AVULSOS (+2)' },
  { id: 'ammo-2', col: 8, row: 15, kind: 'ammo', ammoAmount: 2, label: 'DARDOS AVULSOS (+2)' },
];

export interface CrateWorkbenchDef {
  id: string;
  col: number;
  row: number;
  ox: number;
  oz: number;
  size: number;
  rotY: number;
  x: number;
  z: number;
}

const RAW_CRATE_SPOTS = [
  { id: 'crate-1', c: 3, r: 1, ox: 0.72, oz: -1.18, s: 0.84, ry: 0.12 },
  { id: 'crate-2', c: 6, r: 7, ox: -1.1, oz: -1.1, s: 0.94, ry: 0.35 },
  { id: 'crate-3', c: 10, r: 7, ox: 1.1, oz: -1.1, s: 0.88, ry: 0.7 },
  { id: 'crate-4', c: 5, r: 5, ox: -1.12, oz: 1.12, s: 0.9, ry: 1.05 },
  { id: 'crate-5', c: 11, r: 13, ox: 1.1, oz: 1.1, s: 0.92, ry: 1.4 },
  { id: 'crate-6', c: 13, r: 11, ox: 1.0, oz: 1.0, s: 0.88, ry: 0.45 },
];

export const CRATE_WORKBENCHES: CrateWorkbenchDef[] = RAW_CRATE_SPOTS.map((sp) => {
  const wPos = cellToWorld(sp.c, sp.r);
  return {
    id: sp.id,
    col: sp.c,
    row: sp.r,
    ox: sp.ox,
    oz: sp.oz,
    size: sp.s,
    rotY: sp.ry,
    x: wPos.x + sp.ox,
    z: wPos.z + sp.oz,
  };
});

export interface PaperSheetSpawnDef {
  id: string;
  col: number;
  row: number;
  ox: number;
  oz: number;
  rotY: number;
}

/** Loose white paper sheets scattered on the floor across the maze — NEVER shown on radar */
export const PAPER_SHEET_SPAWNS: PaperSheetSpawnDef[] = [
  // Opening corridor near first wooden crate so player discovers crafting naturally
  { id: 'paper-1', col: 2, row: 1, ox: 0.35, oz: 0.72, rotY: 0.42 },
  { id: 'paper-2', col: 1, row: 3, ox: -0.65, oz: 0.25, rotY: 1.25 },
  { id: 'paper-3', col: 5, row: 5, ox: 0.75, oz: -0.55, rotY: 2.1 },
  { id: 'paper-4', col: 7, row: 7, ox: -0.82, oz: 0.65, rotY: 0.78 },
  { id: 'paper-5', col: 11, row: 3, ox: 0.4, oz: -0.7, rotY: 1.9 },
  { id: 'paper-6', col: 15, row: 3, ox: -0.5, oz: 0.55, rotY: 0.3 },
  { id: 'paper-7', col: 3, row: 11, ox: 0.62, oz: -0.45, rotY: 2.6 },
  { id: 'paper-8', col: 9, row: 13, ox: -0.45, oz: 0.65, rotY: 1.1 },
  { id: 'paper-9', col: 13, row: 11, ox: -0.7, oz: -0.52, rotY: 0.85 },
];

export interface MazeBuildResult {
  group: THREE.Group;
  wallMeshes: THREE.Object3D[];
  dispose: () => void;
}

/**
 * Builds the 3D mossy brick/stone labyrinth using InstancedMeshes for crisp lighting and high FPS.
 */
export function buildMazeGeometry(textures: ProceduralTextures): MazeBuildResult {
  const group = new THREE.Group();
  const disposables: { dispose: () => void }[] = [];

  const rows = MAZE_GRID.length;
  const cols = MAZE_GRID[0].length;
  const worldW = cols * CELL_SIZE;
  const worldD = rows * CELL_SIZE;

  // 1. Stone flagstone floor
  const floorGeo = new THREE.PlaneGeometry(worldW + 4, worldD + 4);
  floorGeo.rotateX(-Math.PI / 2);
  const floorMat = new THREE.MeshStandardMaterial({
    map: textures.floorMap,
    bumpMap: textures.floorBump,
    bumpScale: 0.08,
    roughness: 0.88,
    metalness: 0.02,
  });
  const floor = new THREE.Mesh(floorGeo, floorMat);
  floor.position.set(worldW / 2, 0, worldD / 2);
  floor.receiveShadow = true;
  group.add(floor);
  disposables.push(floorGeo, floorMat);

  // 2. Count walls for InstancedMesh
  const wallCoords: { c: number; r: number }[] = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (MAZE_GRID[r][c] === 1) wallCoords.push({ c, r });
    }
  }

  // Main brick/mossy concrete wall blocks
  const wallGeo = new THREE.BoxGeometry(CELL_SIZE, WALL_HEIGHT, CELL_SIZE);
  const wallMat = new THREE.MeshStandardMaterial({
    map: textures.wallMap,
    bumpMap: textures.wallBump,
    bumpScale: 0.14,
    roughness: 0.86,
    metalness: 0.02,
  });
  const wallInst = new THREE.InstancedMesh(wallGeo, wallMat, wallCoords.length);
  wallInst.castShadow = true;
  wallInst.receiveShadow = true;

  // Stone top coping ledge + base plinth trim for architectural realism
  const capGeo = new THREE.BoxGeometry(CELL_SIZE + 0.12, 0.24, CELL_SIZE + 0.12);
  const capMat = new THREE.MeshStandardMaterial({
    color: 0x6f6c64,
    roughness: 0.9,
    metalness: 0.02,
  });
  const capInst = new THREE.InstancedMesh(capGeo, capMat, wallCoords.length);
  capInst.castShadow = true;
  capInst.receiveShadow = true;

  const plinthGeo = new THREE.BoxGeometry(CELL_SIZE + 0.1, 0.28, CELL_SIZE + 0.1);
  const plinthMat = new THREE.MeshStandardMaterial({
    color: 0x52524a,
    roughness: 0.92,
    metalness: 0.02,
  });
  const plinthInst = new THREE.InstancedMesh(plinthGeo, plinthMat, wallCoords.length);
  plinthInst.receiveShadow = true;

  const dummy = new THREE.Object3D();
  wallCoords.forEach(({ c, r }, idx) => {
    const { x, z } = cellToWorld(c, r);

    dummy.position.set(x, WALL_HEIGHT / 2, z);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    wallInst.setMatrixAt(idx, dummy.matrix);

    dummy.position.set(x, WALL_HEIGHT + 0.08, z);
    dummy.updateMatrix();
    capInst.setMatrixAt(idx, dummy.matrix);

    dummy.position.set(x, 0.14, z);
    dummy.updateMatrix();
    plinthInst.setMatrixAt(idx, dummy.matrix);
  });
  wallInst.instanceMatrix.needsUpdate = true;
  capInst.instanceMatrix.needsUpdate = true;
  plinthInst.instanceMatrix.needsUpdate = true;
  wallInst.computeBoundingSphere();
  capInst.computeBoundingSphere();
  plinthInst.computeBoundingSphere();

  group.add(wallInst, capInst, plinthInst);
  disposables.push(wallGeo, wallMat, capGeo, capMat, plinthGeo, plinthMat);

  // 3. Procedural hanging ivy / vines & moss clusters draped on exposed wall faces
  const vineTransforms: { x: number; y: number; z: number; sx: number; sy: number; sz: number; ry: number; shade: number }[] = [];
  let seed = 1337;
  const nextRand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (const { c, r } of wallCoords) {
    const { x, z } = cellToWorld(c, r);
    const dirs = [
      { dc: 1, dr: 0, ry: Math.PI / 2 },
      { dc: -1, dr: 0, ry: -Math.PI / 2 },
      { dc: 0, dr: 1, ry: 0 },
      { dc: 0, dr: -1, ry: Math.PI },
    ];
    for (const d of dirs) {
      const nc = c + d.dc;
      const nr = r + d.dr;
      if (nr >= 0 && nr < rows && nc >= 0 && nc < cols && MAZE_GRID[nr][nc] === 0) {
        if (nextRand() < 0.44) {
          // Hang a cluster of 3-5 ivy leaf clumps cascading from wall top
          const strands = 3 + Math.floor(nextRand() * 3);
          const lateralBase = (nextRand() - 0.5) * (CELL_SIZE * 0.62);
          for (let s = 0; s < strands; s++) {
            const vx = x + d.dc * (CELL_SIZE * 0.5 + 0.06) + (d.dc === 0 ? lateralBase + (nextRand() - 0.5) * 0.3 : 0);
            const vz = z + d.dr * (CELL_SIZE * 0.5 + 0.06) + (d.dr === 0 ? lateralBase + (nextRand() - 0.5) * 0.3 : 0);
            const vy = WALL_HEIGHT - 0.25 - s * (0.42 + nextRand() * 0.25);
            if (vy > 0.6) {
              vineTransforms.push({
                x: vx,
                y: vy,
                z: vz,
                sx: 0.28 + nextRand() * 0.28,
                sy: 0.34 + nextRand() * 0.3,
                sz: 0.14 + nextRand() * 0.1,
                ry: d.ry + (nextRand() - 0.5) * 0.4,
                shade: nextRand(),
              });
            }
          }
        }
      }
    }
  }

  if (vineTransforms.length > 0) {
    const leafGeo = new THREE.DodecahedronGeometry(0.45, 0);
    const leafMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.85,
      metalness: 0.0,
    });
    const leafInst = new THREE.InstancedMesh(leafGeo, leafMat, vineTransforms.length);
    const tint = new THREE.Color();

    vineTransforms.forEach((v, i) => {
      dummy.position.set(v.x, v.y, v.z);
      dummy.rotation.set(0.2, v.ry, 0.1);
      dummy.scale.set(v.sx, v.sy, v.sz);
      dummy.updateMatrix();
      leafInst.setMatrixAt(i, dummy.matrix);
      // Natural botanical moss/ivy green tint variations
      tint.setRGB(
        0.16 + v.shade * 0.12,
        0.34 + v.shade * 0.2,
        0.13 + v.shade * 0.07,
      );
      leafInst.setColorAt(i, tint);
    });
    leafInst.instanceMatrix.needsUpdate = true;
    if (leafInst.instanceColor) leafInst.instanceColor.needsUpdate = true;
    leafInst.computeBoundingSphere();
    group.add(leafInst);
    disposables.push(leafGeo, leafMat);
  }

  // 4. Grounded wooden supply crates (interactive crafting workbenches!)
  const crateGeo = new THREE.BoxGeometry(1, 1, 1);
  const crateMat = new THREE.MeshStandardMaterial({
    map: textures.crateMap,
    roughness: 0.84,
    metalness: 0.02,
  });
  const crateInst = new THREE.InstancedMesh(crateGeo, crateMat, CRATE_WORKBENCHES.length);
  crateInst.castShadow = true;
  crateInst.receiveShadow = true;
  CRATE_WORKBENCHES.forEach((sp, idx) => {
    dummy.position.set(sp.x, sp.size / 2, sp.z);
    dummy.rotation.set(0, sp.rotY, 0);
    dummy.scale.setScalar(sp.size);
    dummy.updateMatrix();
    crateInst.setMatrixAt(idx, dummy.matrix);
  });
  crateInst.instanceMatrix.needsUpdate = true;
  crateInst.computeBoundingSphere();
  group.add(crateInst);
  disposables.push(crateGeo, crateMat);

  // 5. Sunlit open sky dome surrounding the labyrinth
  const skyGeo = new THREE.SphereGeometry(140, 28, 18);
  const skyMat = new THREE.MeshBasicMaterial({
    map: textures.skyMap,
    side: THREE.BackSide,
    fog: false,
  });
  const sky = new THREE.Mesh(skyGeo, skyMat);
  sky.position.set(worldW / 2, 12, worldD / 2);
  group.add(sky);
  disposables.push(skyGeo, skyMat);

  return {
    group,
    wallMeshes: [wallInst, floor],
    dispose: () => {
      disposables.forEach((d) => d.dispose());
    },
  };
}

/**
 * Resolves smooth sliding circle-vs-maze-grid collision for player walking.
 */
export function resolveMazeCollision(
  x: number,
  z: number,
  radius: number,
): { x: number; z: number } {
  let nx = x;
  let nz = z;
  const rows = MAZE_GRID.length;
  const cols = MAZE_GRID[0].length;

  const minC = Math.max(0, Math.floor((nx - radius) / CELL_SIZE) - 1);
  const maxC = Math.min(cols - 1, Math.floor((nx + radius) / CELL_SIZE) + 1);
  const minR = Math.max(0, Math.floor((nz - radius) / CELL_SIZE) - 1);
  const maxR = Math.min(rows - 1, Math.floor((nz + radius) / CELL_SIZE) + 1);

  for (let r = minR; r <= maxR; r++) {
    for (let c = minC; c <= maxC; c++) {
      if (MAZE_GRID[r][c] !== 1) continue;
      const boxMinX = c * CELL_SIZE;
      const boxMaxX = (c + 1) * CELL_SIZE;
      const boxMinZ = r * CELL_SIZE;
      const boxMaxZ = (r + 1) * CELL_SIZE;

      const closestX = Math.max(boxMinX, Math.min(nx, boxMaxX));
      const closestZ = Math.max(boxMinZ, Math.min(nz, boxMaxZ));

      const dx = nx - closestX;
      const dz = nz - closestZ;
      const distSq = dx * dx + dz * dz;

      if (distSq < radius * radius) {
        const dist = Math.sqrt(distSq);
        if (dist > 0.0001) {
          const push = radius - dist;
          nx += (dx / dist) * push;
          nz += (dz / dist) * push;
        } else {
          // Deep inside edge fallback: push out along nearest axis
          const penL = Math.abs(nx - boxMinX);
          const penR = Math.abs(boxMaxX - nx);
          const penT = Math.abs(nz - boxMinZ);
          const penB = Math.abs(boxMaxZ - nz);
          const minPen = Math.min(penL, penR, penT, penB);
          if (minPen === penL) nx = boxMinX - radius;
          else if (minPen === penR) nx = boxMaxX + radius;
          else if (minPen === penT) nz = boxMinZ - radius;
          else nz = boxMaxZ + radius;
        }
      }
    }
  }

  return { x: nx, z: nz };
}

/** Fast point-in-wall check for dart projectile flight */
export function isPointInsideWall(x: number, y: number, z: number): boolean {
  if (y < 0 || y > WALL_HEIGHT + 0.15) return false;
  const c = Math.floor(x / CELL_SIZE);
  const r = Math.floor(z / CELL_SIZE);
  if (r < 0 || r >= MAZE_GRID.length || c < 0 || c >= MAZE_GRID[0].length) return true;
  return MAZE_GRID[r][c] === 1;
}
