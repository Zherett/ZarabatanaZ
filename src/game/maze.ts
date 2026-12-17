import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { CAN_RANGE_RADAR_GRID } from './canRange';
import { GALLERY_RANGE_RADAR_GRID } from './galleryRange';
import { ProceduralTextures } from './textures';
import { GameMode, MouthpieceLevel, ScissorsLevel, WeaponLevel } from './types';

let cachedBarTablePromise: Promise<THREE.Object3D | null> | null = null;
export function loadBarTableTemplate(): Promise<THREE.Object3D | null> {
  if (!cachedBarTablePromise) {
    const loader = new GLTFLoader();
    const baseUrl =
      (import.meta as unknown as { env?: { BASE_URL?: string } }).env?.BASE_URL ?? '/';
    const normalizedBase = baseUrl.endsWith('/') ? baseUrl : `${baseUrl}/`;
    cachedBarTablePromise = loader
      .loadAsync(`${normalizedBase}models/mesa-bar.glb`)
      .then((gltf) => {
        const root = gltf.scene;
        root.updateMatrixWorld(true);
        const box = new THREE.Box3().setFromObject(root);
        const size = new THREE.Vector3();
        const center = new THREE.Vector3();
        box.getSize(size);
        box.getCenter(center);

        // Normalize so height = 1.0m, bottom rests at y = 0, centered on X/Z
        const normGroup = new THREE.Group();
        const h = Math.max(0.001, size.y);
        const invH = 1.0 / h;
        root.position.set(-center.x * invH, -box.min.y * invH, -center.z * invH);
        root.scale.setScalar(invH);
        root.traverse((obj) => {
          if (obj instanceof THREE.Mesh) {
            obj.castShadow = true;
            obj.receiveShadow = true;
          }
        });
        normGroup.add(root);
        return normGroup;
      })
      .catch(() => null);
  }
  return cachedBarTablePromise;
}

export const CELL_SIZE = 3.8;
export const WALL_HEIGHT = 4.2;
export const HALF_WALL_HEIGHT = 1.48;
export const HALF_WALL_TOP = 1.54; // Exact top of half-wall concrete cap (cleanly below 1.68m eyeHeight!)
export const HALF_WALL_THICKNESS = 0.62; // Slim brick wall width matching chest side depth (D = 0.54m) + cap overhang

export interface HalfWallAABB {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

/**
 * Returns 1 or 2 world-space AABBs for a slim half-height brick wall cell (grid[r][c] === 2),
 * oriented cleanly toward adjacent walls (1 or 2) so chests fit snugly without stage-like bulk.
 */
export function getHalfWallBoxes(c: number, r: number, grid: number[][]): HalfWallAABB[] {
  const rows = grid.length;
  const cols = grid[0].length;
  const isWall = (cc: number, rr: number) =>
    rr >= 0 && rr < rows && cc >= 0 && cc < cols && (grid[rr][cc] === 1 || grid[rr][cc] === 2);

  const hasW = isWall(c - 1, r);
  const hasE = isWall(c + 1, r);
  const hasN = isWall(c, r - 1);
  const hasS = isWall(c, r + 1);

  const cellMinX = c * CELL_SIZE;
  const cellMaxX = (c + 1) * CELL_SIZE;
  const cellMinZ = r * CELL_SIZE;
  const cellMaxZ = (r + 1) * CELL_SIZE;
  const cx = (cellMinX + cellMaxX) * 0.5;
  const cz = (cellMinZ + cellMaxZ) * 0.5;
  const ht = HALF_WALL_THICKNESS * 0.5;

  const hasHoriz = hasW || hasE;
  const hasVert = hasN || hasS;

  if (hasHoriz && !hasVert) {
    return [{ minX: cellMinX, maxX: cellMaxX, minZ: cz - ht, maxZ: cz + ht }];
  }
  if (hasVert && !hasHoriz) {
    return [{ minX: cx - ht, maxX: cx + ht, minZ: cellMinZ, maxZ: cellMaxZ }];
  }
  if (hasHoriz && hasVert) {
    return [
      {
        minX: hasW ? cellMinX : cx - ht,
        maxX: hasE ? cellMaxX : cx + ht,
        minZ: cz - ht,
        maxZ: cz + ht,
      },
      {
        minX: cx - ht,
        maxX: cx + ht,
        minZ: hasN ? cellMinZ : cz - ht,
        maxZ: hasS ? cellMaxZ : cz + ht,
      },
    ];
  }
  // Standalone slim cover wall (1.8m long x 0.62m thick)
  const halfLen = 0.9;
  return [{ minX: cx - halfLen, maxX: cx + halfLen, minZ: cz - ht, maxZ: cz + ht }];
}

/** Fast check whether (x, z) lies over the slim footprint of any half-wall cell (with optional padding). */
export function isPointOnHalfWall(
  x: number,
  z: number,
  grid: number[][],
  pad = 0,
): boolean {
  const rows = grid.length;
  const cols = grid[0].length;
  const c = Math.floor(x / CELL_SIZE);
  const r = Math.floor(z / CELL_SIZE);
  if (r < 0 || r >= rows || c < 0 || c >= cols || grid[r][c] !== 2) return false;
  const boxes = getHalfWallBoxes(c, r, grid);
  for (const b of boxes) {
    if (x >= b.minX - pad && x <= b.maxX + pad && z >= b.minZ - pad && z <= b.maxZ + pad) {
      return true;
    }
  }
  return false;
}

/**
 * 17x17 Classic Mossy Labyrinth ("MODO TEMPO — ÁREA 1"):
 * 1 = Tall brick/concrete mossy wall (4.2m)
 * 0 = Walkable stone corridor / courtyard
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

/**
 * 17x17 Red-Brick & Clean Concrete Arena ("MODO LIVRE — PÁTIO DE TIJOLOS"):
 * 1 = Tall red-clay brick wall (4.2m)
 * 2 = Half-height red-clay brick wall (1.65m — shootable over!)
 * 0 = Clean poured concrete floor
 */
export const FREE_MAZE_GRID: number[][] = [
  [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
  [1, 0, 0, 0, 0, 0, 2, 0, 0, 0, 2, 0, 0, 0, 0, 0, 1],
  [1, 0, 1, 2, 1, 0, 2, 0, 1, 0, 2, 0, 1, 2, 1, 0, 1],
  [1, 0, 2, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 2, 0, 1],
  [1, 0, 1, 0, 1, 2, 2, 0, 2, 2, 1, 0, 1, 0, 1, 0, 1],
  [1, 0, 0, 0, 2, 0, 0, 0, 0, 0, 0, 0, 2, 0, 0, 0, 1],
  [1, 1, 2, 0, 1, 0, 2, 0, 0, 0, 2, 0, 1, 0, 2, 1, 1],
  [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1],
  [1, 0, 2, 1, 2, 0, 0, 0, 0, 0, 0, 0, 2, 1, 2, 0, 1],
  [1, 0, 0, 0, 1, 0, 2, 0, 0, 0, 2, 0, 1, 0, 0, 0, 1],
  [1, 1, 2, 0, 2, 0, 1, 2, 0, 2, 1, 0, 2, 0, 2, 1, 1],
  [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1],
  [1, 0, 1, 2, 1, 0, 2, 0, 1, 0, 2, 0, 1, 2, 1, 0, 1],
  [1, 0, 0, 0, 2, 0, 1, 0, 1, 0, 1, 0, 2, 0, 0, 0, 1],
  [1, 2, 1, 0, 1, 0, 0, 0, 2, 0, 0, 0, 1, 0, 1, 2, 1],
  [1, 0, 0, 0, 0, 0, 2, 0, 0, 0, 2, 0, 0, 0, 0, 0, 1],
  [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
];

export function getGridForMode(mode: GameMode): number[][] {
  if (mode === 'can_range') return CAN_RANGE_RADAR_GRID;
  if (mode === 'gallery_range') return GALLERY_RANGE_RADAR_GRID;
  return mode === 'free_play' || mode === 'robot_invasion' ? FREE_MAZE_GRID : MAZE_GRID;
}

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
  /** Optional wall-mount direction (places the bullseye flat against an adjacent brick wall!) */
  wallMount?: 'north' | 'south' | 'east' | 'west';
}

export interface PickupSpawnDef {
  id: string;
  col: number;
  row: number;
  kind: 'weapon' | 'quiver' | 'drum' | 'ammo' | 'mouthpiece' | 'bag' | 'scissors';
  weaponLevel?: WeaponLevel;
  mouthpieceLevel?: Exclude<MouthpieceLevel, 0>;
  scissorsLevel?: Exclude<ScissorsLevel, 0>;
  ammoAmount?: number;
  label: string;
}

export interface ChestSpawnDef {
  id: string;
  col: number;
  row: number;
  ox: number;
  oz: number;
  /** Base elevation (0 for floor/wall-niche chests, HALF_WALL_TOP for chests perched on low brick walls!) */
  y?: number;
  rotY: number;
  /** Optional wall direction to carve a recessed decorative masonry alcove around the chest */
  wallNiche?: 'north' | 'south' | 'east' | 'west';
}

export const PLAYER_SPAWN = {
  col: 1,
  row: 1,
  yaw: -Math.PI / 2, // Facing +X down the first corridor
};

/** 5 randomized, unobstructed player spawn points shared cleanly across Modo Tempo & Modo Livre */
export const PLAYER_SPAWN_POINTS: ReadonlyArray<{ col: number; row: number; yaw: number }> = [
  { col: 1, row: 1, yaw: -Math.PI / 2 }, // Northwest corner -> facing East (+X)
  { col: 14, row: 1, yaw: Math.PI / 2 }, // Northeast lane -> facing West (-X)
  { col: 1, row: 15, yaw: -Math.PI / 2 }, // Southwest corner -> facing East (+X)
  { col: 15, row: 15, yaw: Math.PI / 2 }, // Southeast corner -> facing West (-X)
  { col: 7, row: 15, yaw: 0 }, // South-center corridor -> facing North (-Z)
];

/** 15 Floating targets for Modo Tempo */
export const TARGET_SPAWNS: TargetSpawnDef[] = [
  { col: 5, row: 1, height: 1.75, radius: 0.62, moveAxis: 'none', moveAmp: 0, moveSpeed: 0 },
  { col: 1, row: 5, height: 1.9, radius: 0.6, moveAxis: 'none', moveAmp: 0, moveSpeed: 0 },
  { col: 5, row: 3, height: 1.65, radius: 0.58, moveAxis: 'x', moveAmp: 0.85, moveSpeed: 1.3 },
  { col: 8, row: 7, height: 2.35, radius: 0.65, moveAxis: 'x', moveAmp: 1.45, moveSpeed: 1.45 },
  { col: 7, row: 8, height: 1.55, radius: 0.58, moveAxis: 'z', moveAmp: 1.1, moveSpeed: 1.15 },
  { col: 9, row: 8, height: 2.0, radius: 0.56, moveAxis: 'none', moveAmp: 0, moveSpeed: 0 },
  { col: 9, row: 1, height: 1.85, radius: 0.55, moveAxis: 'none', moveAmp: 0, moveSpeed: 0 },
  { col: 15, row: 1, height: 2.1, radius: 0.56, moveAxis: 'z', moveAmp: 1.15, moveSpeed: 1.55 },
  { col: 15, row: 5, height: 1.7, radius: 0.55, moveAxis: 'none', moveAmp: 0, moveSpeed: 0 },
  { col: 1, row: 9, height: 1.8, radius: 0.58, moveAxis: 'none', moveAmp: 0, moveSpeed: 0 },
  { col: 15, row: 9, height: 1.95, radius: 0.58, moveAxis: 'x', moveAmp: 0.7, moveSpeed: 1.6 },
  { col: 5, row: 11, height: 1.75, radius: 0.56, moveAxis: 'x', moveAmp: 1.3, moveSpeed: 1.5 },
  { col: 11, row: 11, height: 2.25, radius: 0.56, moveAxis: 'z', moveAmp: 1.1, moveSpeed: 1.4 },
  { col: 3, row: 15, height: 1.85, radius: 0.56, moveAxis: 'none', moveAmp: 0, moveSpeed: 0 },
  { col: 13, row: 15, height: 1.9, radius: 0.55, moveAxis: 'x', moveAmp: 1.0, moveSpeed: 1.7 },
];

/** Mix of floating targets AND wall-mounted bullseye targets for Modo Livre (hidden from minimap, respawn over time!) */
export const FREE_TARGET_SPAWNS: TargetSpawnDef[] = [
  // Floating targets across courtyards & lanes
  { col: 5, row: 1, height: 1.85, radius: 0.62, moveAxis: 'none', moveAmp: 0, moveSpeed: 0 },
  { col: 8, row: 7, height: 2.4, radius: 0.64, moveAxis: 'x', moveAmp: 1.4, moveSpeed: 1.35 },
  { col: 8, row: 9, height: 1.7, radius: 0.58, moveAxis: 'z', moveAmp: 1.0, moveSpeed: 1.15 },
  { col: 13, row: 1, height: 2.05, radius: 0.58, moveAxis: 'none', moveAmp: 0, moveSpeed: 0 },
  { col: 15, row: 5, height: 1.95, radius: 0.58, moveAxis: 'z', moveAmp: 0.9, moveSpeed: 1.3 },
  { col: 3, row: 7, height: 1.8, radius: 0.58, moveAxis: 'none', moveAmp: 0, moveSpeed: 0 },
  { col: 13, row: 7, height: 2.2, radius: 0.6, moveAxis: 'x', moveAmp: 0.9, moveSpeed: 1.25 },
  { col: 5, row: 11, height: 1.85, radius: 0.58, moveAxis: 'x', moveAmp: 1.25, moveSpeed: 1.4 },
  { col: 11, row: 11, height: 2.1, radius: 0.58, moveAxis: 'none', moveAmp: 0, moveSpeed: 0 },
  { col: 8, row: 15, height: 1.9, radius: 0.6, moveAxis: 'none', moveAmp: 0, moveSpeed: 0 },
  // Wall-mounted bullseye targets affixed directly to red-clay brick walls!
  { col: 3, row: 1, height: 2.1, radius: 0.56, moveAxis: 'none', moveAmp: 0, moveSpeed: 0, wallMount: 'north' },
  { col: 1, row: 4, height: 2.0, radius: 0.56, moveAxis: 'none', moveAmp: 0, moveSpeed: 0, wallMount: 'west' },
  { col: 9, row: 3, height: 2.25, radius: 0.56, moveAxis: 'none', moveAmp: 0, moveSpeed: 0, wallMount: 'west' },
  { col: 15, row: 3, height: 2.05, radius: 0.56, moveAxis: 'none', moveAmp: 0, moveSpeed: 0, wallMount: 'east' },
  { col: 1, row: 11, height: 2.1, radius: 0.56, moveAxis: 'none', moveAmp: 0, moveSpeed: 0, wallMount: 'west' },
  { col: 15, row: 11, height: 2.15, radius: 0.56, moveAxis: 'none', moveAmp: 0, moveSpeed: 0, wallMount: 'east' },
  { col: 5, row: 15, height: 2.05, radius: 0.56, moveAxis: 'none', moveAmp: 0, moveSpeed: 0, wallMount: 'south' },
  { col: 12, row: 15, height: 2.2, radius: 0.56, moveAxis: 'none', moveAmp: 0, moveSpeed: 0, wallMount: 'south' },
];

/** Open corridor patrol waypoints for the 4 roaming goofy-face balloons in Modo Livre */
export const BALLOON_ROAM_CELLS: { col: number; row: number }[] = [
  { col: 4, row: 1 },
  { col: 8, row: 1 },
  { col: 13, row: 1 },
  { col: 15, row: 4 },
  { col: 15, row: 7 },
  { col: 11, row: 7 },
  { col: 8, row: 7 },
  { col: 4, row: 7 },
  { col: 1, row: 7 },
  { col: 1, row: 11 },
  { col: 5, row: 11 },
  { col: 11, row: 11 },
  { col: 15, row: 11 },
  { col: 13, row: 15 },
  { col: 8, row: 15 },
  { col: 3, row: 15 },
];

/** 24 valid open corridor/courtyard cells (away from player spawn 1,1) for randomized floor weapon spawns each match! */
export const RANDOM_WEAPON_SPAWN_CELLS: { col: number; row: number }[] = [
  { col: 3, row: 1 },
  { col: 5, row: 1 },
  { col: 7, row: 1 },
  { col: 9, row: 1 },
  { col: 13, row: 1 },
  { col: 3, row: 3 },
  { col: 11, row: 3 },
  { col: 13, row: 3 },
  { col: 1, row: 5 },
  { col: 5, row: 5 },
  { col: 11, row: 5 },
  { col: 15, row: 5 },
  { col: 3, row: 7 },
  { col: 8, row: 7 },
  { col: 13, row: 7 },
  { col: 8, row: 8 },
  { col: 1, row: 9 },
  { col: 15, row: 9 },
  { col: 5, row: 11 },
  { col: 11, row: 11 },
  { col: 1, row: 13 },
  { col: 15, row: 13 },
  { col: 5, row: 15 },
  { col: 13, row: 15 },
];

/** High-altitude aerial patrol waypoints for flying drones (above low walls and across main lanes) */
export const DRONE_PATROL_CELLS: { col: number; row: number }[] = [
  { col: 3, row: 1 },
  { col: 8, row: 1 },
  { col: 14, row: 1 },
  { col: 15, row: 6 },
  { col: 11, row: 7 },
  { col: 8, row: 7 },
  { col: 5, row: 7 },
  { col: 1, row: 7 },
  { col: 1, row: 12 },
  { col: 6, row: 11 },
  { col: 11, row: 11 },
  { col: 15, row: 12 },
  { col: 12, row: 15 },
  { col: 7, row: 15 },
  { col: 3, row: 15 },
];

/** Floor pickups for Modo Tempo (extra loose ammo bundles since crafting is disabled) */
export const PICKUP_SPAWNS_TIME: PickupSpawnDef[] = [
  { id: 'wpn-2', col: 3, row: 3, kind: 'weapon', weaponLevel: 2, label: 'CANO COM UM CABO (50 CM)' },
  { id: 'wpn-3', col: 7, row: 1, kind: 'weapon', weaponLevel: 3, label: 'CANO COM DOIS CABOS (50 CM)' },
  { id: 'wpn-4', col: 8, row: 8, kind: 'weapon', weaponLevel: 4, label: 'CANO COM CABO E MIRA (50 CM)' },
  { id: 'wpn-5', col: 1, row: 13, kind: 'weapon', weaponLevel: 5, label: 'CANO DUPLO LADO A LADO (50 CM)' },
  { id: 'wpn-6', col: 13, row: 3, kind: 'weapon', weaponLevel: 6, label: 'CANO SNIPER (70 CM + LUNETA)' },
  { id: 'wpn-7', col: 5, row: 11, kind: 'weapon', weaponLevel: 7, label: 'CANO QUÍNTUPLO (5 CANOS)' },
  { id: 'quiver-1', col: 3, row: 7, kind: 'quiver', label: 'PORTA-DARDOS (+3 · RECARGA RÁPIDA)' },
  { id: 'drum-1', col: 9, row: 5, kind: 'drum', label: 'TAMBOR IMPROVISADO (+6 · MIRA PESADA)' },
  { id: 'bag-1', col: 5, row: 7, kind: 'bag', label: 'BOLSA DE SUPRIMENTOS (MELHORIA)' },
  { id: 'bag-2', col: 13, row: 9, kind: 'bag', label: 'BOLSA DE SUPRIMENTOS (MELHORIA)' },
  { id: 'bag-3', col: 3, row: 13, kind: 'bag', label: 'BOLSA DE SUPRIMENTOS (MELHORIA)' },
  { id: 'bocal-1', col: 1, row: 5, kind: 'mouthpiece', mouthpieceLevel: 1, label: 'BOCAL SIMPLES (NV.1 · -17% QUEDA)' },
  { id: 'bocal-2', col: 11, row: 5, kind: 'mouthpiece', mouthpieceLevel: 2, label: 'BOCAL REFORÇADO (NV.2 · -32% QUEDA)' },
  { id: 'bocal-3', col: 15, row: 13, kind: 'mouthpiece', mouthpieceLevel: 3, label: 'BOCAL ALTA PRESSÃO (NV.3 · -44% QUEDA)' },
  // Loose ammo packs for Time Attack (since crafting is disabled)
  { id: 'ammo-1', col: 2, row: 1, kind: 'ammo', ammoAmount: 3, label: 'DARDOS AVULSOS (+3)' },
  { id: 'ammo-2', col: 5, row: 5, kind: 'ammo', ammoAmount: 3, label: 'DARDOS AVULSOS (+3)' },
  { id: 'ammo-3', col: 1, row: 7, kind: 'ammo', ammoAmount: 3, label: 'DARDOS AVULSOS (+3)' },
  { id: 'ammo-4', col: 11, row: 7, kind: 'ammo', ammoAmount: 3, label: 'DARDOS AVULSOS (+3)' },
  { id: 'ammo-5', col: 8, row: 11, kind: 'ammo', ammoAmount: 3, label: 'DARDOS AVULSOS (+3)' },
  { id: 'ammo-6', col: 8, row: 15, kind: 'ammo', ammoAmount: 3, label: 'DARDOS AVULSOS (+3)' },
];

/** Floor pickups for Modo Livre (scarce ammo since crafting is enabled!) */
export const PICKUP_SPAWNS_FREE: PickupSpawnDef[] = [
  { id: 'wpn-2', col: 3, row: 3, kind: 'weapon', weaponLevel: 2, label: 'CANO COM UM CABO (50 CM)' },
  { id: 'wpn-3', col: 7, row: 1, kind: 'weapon', weaponLevel: 3, label: 'CANO COM DOIS CABOS (50 CM)' },
  { id: 'wpn-4', col: 8, row: 8, kind: 'weapon', weaponLevel: 4, label: 'CANO COM CABO E MIRA (50 CM)' },
  { id: 'wpn-5', col: 1, row: 13, kind: 'weapon', weaponLevel: 5, label: 'CANO DUPLO LADO A LADO (50 CM)' },
  { id: 'wpn-6', col: 13, row: 3, kind: 'weapon', weaponLevel: 6, label: 'CANO SNIPER (70 CM + LUNETA)' },
  { id: 'wpn-7', col: 5, row: 11, kind: 'weapon', weaponLevel: 7, label: 'CANO QUÍNTUPLO (5 CANOS)' },
  { id: 'quiver-1', col: 3, row: 7, kind: 'quiver', label: 'PORTA-DARDOS (+3 · RECARGA RÁPIDA)' },
  { id: 'drum-1', col: 9, row: 5, kind: 'drum', label: 'TAMBOR IMPROVISADO (+6 · MIRA PESADA)' },
  { id: 'quiver-2', col: 13, row: 11, kind: 'quiver', label: 'PORTA-DARDOS (+3 · RECARGA RÁPIDA)' },
  { id: 'bag-1', col: 5, row: 7, kind: 'bag', label: 'BOLSA DE SUPRIMENTOS (MELHORIA)' },
  { id: 'bag-2', col: 13, row: 9, kind: 'bag', label: 'BOLSA DE SUPRIMENTOS (MELHORIA)' },
  { id: 'bag-3', col: 3, row: 13, kind: 'bag', label: 'BOLSA DE SUPRIMENTOS (MELHORIA)' },
  { id: 'bocal-1', col: 1, row: 5, kind: 'mouthpiece', mouthpieceLevel: 1, label: 'BOCAL SIMPLES (NV.1 · -17% QUEDA)' },
  { id: 'bocal-2', col: 11, row: 5, kind: 'mouthpiece', mouthpieceLevel: 2, label: 'BOCAL REFORÇADO (NV.2 · -32% QUEDA)' },
  { id: 'bocal-3', col: 15, row: 13, kind: 'mouthpiece', mouthpieceLevel: 3, label: 'BOCAL ALTA PRESSÃO (NV.3 · -44% QUEDA)' },
  { id: 'ammo-1', col: 1, row: 7, kind: 'ammo', ammoAmount: 2, label: 'DARDOS AVULSOS (+2)' },
  { id: 'ammo-2', col: 8, row: 15, kind: 'ammo', ammoAmount: 2, label: 'DARDOS AVULSOS (+2)' },
  { id: 'scissors-1', col: 2, row: 7, kind: 'scissors', scissorsLevel: 1, label: 'TESOURA BÁSICA (NV.1)' },
  { id: 'scissors-2', col: 9, row: 3, kind: 'scissors', scissorsLevel: 1, label: 'TESOURA BÁSICA (NV.1)' },
  { id: 'scissors-3', col: 7, row: 13, kind: 'scissors', scissorsLevel: 1, label: 'TESOURA BÁSICA (NV.1)' },
  { id: 'scissors-4', col: 14, row: 7, kind: 'scissors', scissorsLevel: 1, label: 'TESOURA BÁSICA (NV.1)' },
  { id: 'scissors-5', col: 15, row: 3, kind: 'scissors', scissorsLevel: 2, label: 'TESOURA PRETA (NV.2)' },
];

/** Single-use loot chests for Modo Tempo — recessed 100% INSIDE real carved 3D wall alcoves so corridors stay wide open */
export const CHEST_SPAWNS_TIME: ChestSpawnDef[] = [
  { id: 'chest-t1', col: 4, row: 1, ox: 0.0, oz: -2.36, y: 0, rotY: 0, wallNiche: 'north' },
  { id: 'chest-t2', col: 6, row: 5, ox: 0.0, oz: -2.36, y: 0, rotY: 0, wallNiche: 'north' },
  { id: 'chest-t3', col: 10, row: 7, ox: 0.0, oz: -2.36, y: 0, rotY: 0, wallNiche: 'north' },
  { id: 'chest-t4', col: 3, row: 11, ox: 0.0, oz: 2.36, y: 0, rotY: Math.PI, wallNiche: 'south' },
  { id: 'chest-t5', col: 15, row: 7, ox: 2.36, oz: 0.0, y: 0, rotY: -Math.PI / 2, wallNiche: 'east' },
  { id: 'chest-t6', col: 11, row: 15, ox: 0.0, oz: 2.36, y: 0, rotY: Math.PI, wallNiche: 'south' },
];

/** Respawning loot chests for Modo Livre & Invasão Robótica: 2 perched on low half-walls + 2 recessed inside real carved 3D wall alcoves! */
export const CHEST_SPAWNS_FREE: ChestSpawnDef[] = [
  { id: 'chest-f1', col: 6, row: 1, ox: 0.0, oz: 0.0, y: HALF_WALL_TOP, rotY: Math.PI / 2 },
  { id: 'chest-f2', col: 10, row: 9, ox: 0.0, oz: 0.0, y: HALF_WALL_TOP, rotY: -Math.PI / 2 },
  { id: 'chest-f3', col: 1, row: 9, ox: -2.36, oz: 0.0, y: 0, rotY: Math.PI / 2, wallNiche: 'west' },
  { id: 'chest-f4', col: 13, row: 15, ox: 0.0, oz: 2.36, y: 0, rotY: Math.PI, wallNiche: 'south' },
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

/** Loose white paper sheets scattered on the floor in Modo Livre — NEVER shown on radar */
export const PAPER_SHEET_SPAWNS: PaperSheetSpawnDef[] = [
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
 * Builds the 3D arena geometry for either:
 * - 'time_attack': Classic mossy stone/brick labyrinth, flagstone floor, hanging vines, NO crafting crates
 * - 'free_play': Red-clay brick labyrinth with mixed tall (4.2m) & half-height (1.65m) walls,
 *                clean seamless poured concrete floor, and wooden crafting crates
 */
export function buildMazeGeometry(
  textures: ProceduralTextures,
  mode: GameMode = 'time_attack',
): MazeBuildResult {
  const group = new THREE.Group();
  const disposables: { dispose: () => void }[] = [];

  const grid = getGridForMode(mode);
  const isFreePlay = mode === 'free_play' || mode === 'robot_invasion';
  const rows = grid.length;
  const cols = grid[0].length;
  const worldW = cols * CELL_SIZE;
  const worldD = rows * CELL_SIZE;

  // 1. Floor (PBR poured concrete across maze modes when enabled; legacy flagstone in Modo Tempo if disabled)
  const floorGeo = new THREE.PlaneGeometry(worldW + 4, worldD + 4);
  floorGeo.rotateX(-Math.PI / 2);
  const useConcretePbr = Boolean(textures.concreteFloorNormal);
  const floorMat = new THREE.MeshStandardMaterial({
    map: useConcretePbr || isFreePlay ? textures.concreteFloorMap : textures.floorMap,
    ...(useConcretePbr
      ? {
          normalMap: textures.concreteFloorNormal,
          normalScale: new THREE.Vector2(0.85, 0.85),
          roughnessMap: textures.concreteFloorRoughness,
          roughness: 1.0,
        }
      : {
          bumpMap: isFreePlay ? textures.concreteFloorBump : textures.floorBump,
          bumpScale: isFreePlay ? 0.085 : 0.08,
          roughness: isFreePlay ? 0.94 : 0.88,
        }),
    metalness: 0.01,
  });
  const floor = new THREE.Mesh(floorGeo, floorMat);
  floor.position.set(worldW / 2, 0, worldD / 2);
  floor.receiveShadow = true;
  group.add(floor);
  disposables.push(floorGeo, floorMat);

  // Identify wall cells that hold a real carved 3D chest alcove so we replace them with U-shaped hollow alcove geometry!
  const modeChests = isFreePlay ? CHEST_SPAWNS_FREE : CHEST_SPAWNS_TIME;
  const carvedAlcoves: Array<{ wc: number; wr: number; rotY: number }> = [];
  const carvedKeySet = new Set<string>();
  for (const ch of modeChests) {
    if (!ch.wallNiche) continue;
    const wc = ch.col + (ch.wallNiche === 'east' ? 1 : ch.wallNiche === 'west' ? -1 : 0);
    const wr = ch.row + (ch.wallNiche === 'south' ? 1 : ch.wallNiche === 'north' ? -1 : 0);
    if (wr >= 0 && wr < rows && wc >= 0 && wc < cols && grid[wr][wc] === 1) {
      const k = `${wc},${wr}`;
      if (!carvedKeySet.has(k)) {
        carvedKeySet.add(k);
        const rotY =
          ch.wallNiche === 'north'
            ? 0
            : ch.wallNiche === 'south'
              ? Math.PI
              : ch.wallNiche === 'west'
                ? Math.PI / 2
                : -Math.PI / 2;
        carvedAlcoves.push({ wc, wr, rotY });
      }
    }
  }

  // 2. Partition wall cells into tall walls (1) and half-height walls (2), skipping carved alcove wall cells
  const tallCoords: { c: number; r: number }[] = [];
  const halfCoords: { c: number; r: number }[] = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (grid[r][c] === 1 && !carvedKeySet.has(`${c},${r}`)) tallCoords.push({ c, r });
      else if (grid[r][c] === 2) halfCoords.push({ c, r });
    }
  }

  const useBrickPbr = Boolean(textures.redBrickNormal);
  const wallMap = useBrickPbr || isFreePlay ? textures.redBrickMap : textures.wallMap;
  const wallBump = useBrickPbr || isFreePlay ? textures.redBrickBump : textures.wallBump;

  const wallMat = new THREE.MeshStandardMaterial({
    map: wallMap,
    ...(useBrickPbr
      ? {
          normalMap: textures.redBrickNormal,
          normalScale: new THREE.Vector2(1.15, 1.15),
          roughnessMap: textures.redBrickRoughness,
          roughness: 1.0,
        }
      : {
          bumpMap: wallBump,
          bumpScale: isFreePlay ? 0.1 : 0.14,
          roughness: 0.87,
        }),
    metalness: 0.02,
  });

  // Build multi-variant brick materials:
  // 0 = clean base (repeat 2x2)
  // 1..3 = broken-1..3, 4..6 = moss-1..3, 7..9 = plaster-1..3, 10..12 = plaster-moss-1..3 (all full-wall 1x1 mosaics)
  const wallMats: THREE.MeshStandardMaterial[] = [wallMat];
  if (useBrickPbr && textures.redBrickVariants && textures.redBrickVariants.length > 0) {
    for (const v of textures.redBrickVariants) {
      const mat = new THREE.MeshStandardMaterial({
        map: v.map,
        normalMap: v.normal,
        normalScale: new THREE.Vector2(1.15, 1.15),
        roughnessMap: v.roughness,
        roughness: 1.0,
        metalness: 0.02,
      });
      wallMats.push(mat);
      disposables.push(mat);
    }
  }

  // Deterministic anti-clustering spatial distribution (~72% clean brick, ~28% weathered split evenly across 4 categories)
  const cellVariantMap = new Map<string, number>();
  const cellCategoryMap = new Map<string, number>(); // 0 = clean, 1..4 = weathered categories
  {
    let seed = isFreePlay ? 94217 : 51829;
    const nextRand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    const assignCell = (c: number, r: number, cleanChance: number, bottomOnly: boolean) => {
      const key = `${c},${r}`;
      if (wallMats.length < 13) {
        cellVariantMap.set(key, 0);
        cellCategoryMap.set(key, 0);
        return;
      }

      // Inspect nearby already-assigned walls to prevent clumping & same-category neighbors
      const forbiddenCats = new Set<number>();
      let nearbyWeathered = 0;
      for (let dr = -1; dr <= 1; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
          if (dc === 0 && dr === 0) continue;
          const nCat = cellCategoryMap.get(`${c + dc},${r + dr}`) ?? 0;
          if (nCat > 0) {
            nearbyWeathered++;
            forbiddenCats.add(nCat);
          }
        }
      }
      // Also avoid same category directly across a 1-cell corridor (distance 2 orthogonally)
      for (const [dc, dr] of [
        [-2, 0],
        [2, 0],
        [0, -2],
        [0, 2],
      ]) {
        const nCat = cellCategoryMap.get(`${c + dc},${r + dr}`) ?? 0;
        if (nCat > 0) forbiddenCats.add(nCat);
      }

      const roll = nextRand();
      if (roll < cleanChance || nearbyWeathered >= 2) {
        cellVariantMap.set(key, 0);
        cellCategoryMap.set(key, 0);
        return;
      }

      const allowedCats = [1, 2, 3, 4].filter((cat) => !forbiddenCats.has(cat));
      if (allowedCats.length === 0) {
        cellVariantMap.set(key, 0);
        cellCategoryMap.set(key, 0);
        return;
      }

      const cat = allowedCats[Math.floor(nextRand() * allowedCats.length)];
      // Bottom-quadrant variants per category so low half-walls actually show the weathered detail:
      // Cat 1 (broken): 1,2 | Cat 2 (moss): 4,6 | Cat 3 (plaster): 7,9 | Cat 4 (plaster-moss): 10,11
      const bottomVariantsByCat: Record<number, number[]> = {
        1: [1, 2],
        2: [4, 6],
        3: [7, 9],
        4: [10, 11],
      };
      const allVariantsByCat: Record<number, number[]> = {
        1: [1, 2, 3],
        2: [4, 5, 6],
        3: [7, 8, 9],
        4: [10, 11, 12],
      };
      const pool = bottomOnly ? bottomVariantsByCat[cat] : allVariantsByCat[cat];
      const variantIdx = pool[Math.floor(nextRand() * pool.length)];
      cellVariantMap.set(key, variantIdx);
      cellCategoryMap.set(key, cat);
    };

    for (const { c, r } of tallCoords) assignCell(c, r, 0.72, false);
    for (const { c, r } of halfCoords) assignCell(c, r, 0.82, true);
    for (const al of carvedAlcoves) assignCell(al.wc, al.wr, 0.78, true);
  }

  const pickWallVariantIdx = (c: number, r: number): number => cellVariantMap.get(`${c},${r}`) ?? 0;
  let capMap: THREE.CanvasTexture | undefined;
  let capNormal: THREE.CanvasTexture | undefined;
  let capRoughness: THREE.CanvasTexture | undefined;
  if (useConcretePbr) {
    capMap = textures.concreteFloorMap.clone();
    capMap.repeat.set(1, 1);
    capMap.needsUpdate = true;
    capNormal = textures.concreteFloorNormal!.clone();
    capNormal.repeat.set(1, 1);
    capNormal.needsUpdate = true;
    capRoughness = textures.concreteFloorRoughness!.clone();
    capRoughness.repeat.set(1, 1);
    capRoughness.needsUpdate = true;
    disposables.push(capMap, capNormal, capRoughness);
  }

  const capMat = new THREE.MeshStandardMaterial({
    color: useConcretePbr ? 0xdad8d2 : isFreePlay ? 0x9b9d99 : 0x6f6c64,
    ...(useConcretePbr
      ? {
          map: capMap,
          normalMap: capNormal,
          normalScale: new THREE.Vector2(0.75, 0.75),
          roughnessMap: capRoughness,
          roughness: 1.0,
        }
      : {
          roughness: 0.9,
        }),
    metalness: 0.02,
  });
  const plinthMat = new THREE.MeshStandardMaterial({
    color: useConcretePbr ? 0xb4b2ac : isFreePlay ? 0x80827e : 0x52524a,
    ...(useConcretePbr
      ? {
          map: capMap,
          normalMap: capNormal,
          normalScale: new THREE.Vector2(0.75, 0.75),
          roughnessMap: capRoughness,
          roughness: 1.0,
        }
      : {
          roughness: 0.92,
        }),
    metalness: 0.02,
  });
  disposables.push(wallMat, capMat, plinthMat);

  const wallMeshes: THREE.Object3D[] = [floor];
  const dummy = new THREE.Object3D();

  /** Scales BoxGeometry UVs proportionally to world-space meters so thin caps/plinths & alcove bricks never stretch */
  const scaleBoxUVs = (
    geo: THREE.BoxGeometry,
    bw: number,
    bh: number,
    bd: number,
    refW = CELL_SIZE,
    refH = WALL_HEIGHT,
  ) => {
    const uv = geo.attributes.uv;
    const vScale = bh / refH;
    const uX = bw / refW;
    const uZ = bd / refW;
    // BoxGeometry face order: +X (0..3), -X (4..7), +Y (8..11), -Y (12..15), +Z (16..19), -Z (20..23)
    for (let i = 0; i < uv.count; i++) {
      const face = Math.floor(i / 4);
      const u = uv.getX(i);
      const v = uv.getY(i);
      if (face === 0 || face === 1) {
        uv.setXY(i, u * uZ, v * vScale);
      } else if (face === 4 || face === 5) {
        uv.setXY(i, u * uX, v * vScale);
      } else {
        uv.setXY(i, u * uX, v * uZ);
      }
    }
    uv.needsUpdate = true;
  };

  const CONCRETE_TILE_M = 3.0;

  // Tall walls (4.2m) — weathered variants apply ONLY to face 0 (+X) while the other 5 faces stay clean brick,
  // and each instance rotates around Y so the weathered face points into an open corridor (zero corner duplication!)
  if (tallCoords.length > 0) {
    const wallGeo = new THREE.BoxGeometry(CELL_SIZE, WALL_HEIGHT, CELL_SIZE);
    const buckets: Array<Array<{ c: number; r: number }>> = wallMats.map(() => []);
    for (const coord of tallCoords) {
      buckets[pickWallVariantIdx(coord.c, coord.r)].push(coord);
    }

    const pickOpenCorridorRotY = (c: number, r: number): number => {
      // Local +X rotated by ry: 0 -> East (+X), PI -> West (-X), -PI/2 -> South (+Z), PI/2 -> North (-Z)
      const candidates: number[] = [];
      const isOpen = (cc: number, rr: number) =>
        rr >= 0 && rr < rows && cc >= 0 && cc < cols && grid[rr][cc] !== 1;
      if (isOpen(c + 1, r)) candidates.push(0);
      if (isOpen(c - 1, r)) candidates.push(Math.PI);
      if (isOpen(c, r + 1)) candidates.push(-Math.PI / 2);
      if (isOpen(c, r - 1)) candidates.push(Math.PI / 2);
      if (candidates.length === 0) return 0;
      return candidates[(c * 31 + r * 17) % candidates.length];
    };

    buckets.forEach((coords, variantIdx) => {
      if (coords.length === 0) return;
      const instMat: THREE.Material | THREE.Material[] =
        variantIdx === 0
          ? wallMat
          : [wallMats[variantIdx], wallMat, wallMat, wallMat, wallMat, wallMat];
      const wallInst = new THREE.InstancedMesh(wallGeo, instMat, coords.length);
      wallInst.castShadow = true;
      wallInst.receiveShadow = true;
      coords.forEach(({ c, r }, idx) => {
        const { x, z } = cellToWorld(c, r);
        dummy.position.set(x, WALL_HEIGHT / 2, z);
        dummy.rotation.set(0, variantIdx === 0 ? 0 : pickOpenCorridorRotY(c, r), 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        wallInst.setMatrixAt(idx, dummy.matrix);
      });
      wallInst.instanceMatrix.needsUpdate = true;
      wallInst.computeBoundingSphere();
      group.add(wallInst);
      wallMeshes.push(wallInst);
    });

    const capGeo = new THREE.BoxGeometry(CELL_SIZE + 0.12, 0.24, CELL_SIZE + 0.12);
    scaleBoxUVs(capGeo, CELL_SIZE + 0.12, 0.24, CELL_SIZE + 0.12, CONCRETE_TILE_M, CONCRETE_TILE_M);
    const capInst = new THREE.InstancedMesh(capGeo, capMat, tallCoords.length);
    capInst.castShadow = true;
    capInst.receiveShadow = true;

    const plinthGeo = new THREE.BoxGeometry(CELL_SIZE + 0.1, 0.26, CELL_SIZE + 0.1);
    scaleBoxUVs(plinthGeo, CELL_SIZE + 0.1, 0.26, CELL_SIZE + 0.1, CONCRETE_TILE_M, CONCRETE_TILE_M);
    const plinthInst = new THREE.InstancedMesh(plinthGeo, plinthMat, tallCoords.length);
    plinthInst.receiveShadow = true;

    tallCoords.forEach(({ c, r }, idx) => {
      const { x, z } = cellToWorld(c, r);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);

      dummy.position.set(x, WALL_HEIGHT + 0.08, z);
      dummy.updateMatrix();
      capInst.setMatrixAt(idx, dummy.matrix);

      dummy.position.set(x, 0.13, z);
      dummy.updateMatrix();
      plinthInst.setMatrixAt(idx, dummy.matrix);
    });
    capInst.instanceMatrix.needsUpdate = true;
    plinthInst.instanceMatrix.needsUpdate = true;
    capInst.computeBoundingSphere();
    plinthInst.computeBoundingSphere();

    group.add(capInst, plinthInst);
    disposables.push(wallGeo, capGeo, plinthGeo);
  }

  // Half-height slim red clay brick walls (0.62m thick, 1.54m top — fits supply chests snugly!)
  if (halfCoords.length > 0) {
    const cachedWallGeos = new Map<string, THREE.BoxGeometry>();
    const cachedCapGeos = new Map<string, THREE.BoxGeometry>();

    for (const { c, r } of halfCoords) {
      const boxes = getHalfWallBoxes(c, r, grid);
      for (const b of boxes) {
        const bw = b.maxX - b.minX;
        const bd = b.maxZ - b.minZ;
        const bx = (b.minX + b.maxX) * 0.5;
        const bz = (b.minZ + b.maxZ) * 0.5;
        const key = `${bw.toFixed(3)}x${bd.toFixed(3)}`;

        let wGeo = cachedWallGeos.get(key);
        if (!wGeo) {
          wGeo = new THREE.BoxGeometry(bw, HALF_WALL_HEIGHT, bd);
          scaleBoxUVs(wGeo, bw, HALF_WALL_HEIGHT, bd);
          cachedWallGeos.set(key, wGeo);
          disposables.push(wGeo);
        }
        let cGeo = cachedCapGeos.get(key);
        if (!cGeo) {
          cGeo = new THREE.BoxGeometry(bw + 0.08, 0.12, bd + 0.08);
          scaleBoxUVs(cGeo, bw + 0.08, 0.12, bd + 0.08, CONCRETE_TILE_M, CONCRETE_TILE_M);
          cachedCapGeos.set(key, cGeo);
          disposables.push(cGeo);
        }

        const variantIdx = pickWallVariantIdx(c, r);
        let halfMeshMat: THREE.Material | THREE.Material[] = wallMat;
        if (variantIdx > 0) {
          const vMat = wallMats[variantIdx];
          // Apply weathered texture to only ONE long side face so front/back & ends stay clean brick
          const isHoriz = bw >= bd;
          const targetFace = isHoriz ? ((c + r) % 2 === 0 ? 4 : 5) : (c + r) % 2 === 0 ? 0 : 1;
          halfMeshMat = [0, 1, 2, 3, 4, 5].map((f) => (f === targetFace ? vMat : wallMat));
        }
        const wMesh = new THREE.Mesh(wGeo, halfMeshMat);
        wMesh.position.set(bx, HALF_WALL_HEIGHT * 0.5, bz);
        wMesh.castShadow = true;
        wMesh.receiveShadow = true;

        const cMesh = new THREE.Mesh(cGeo, capMat);
        cMesh.position.set(bx, HALF_WALL_HEIGHT, bz);
        cMesh.castShadow = true;
        cMesh.receiveShadow = true;

        group.add(wMesh, cMesh);
        wallMeshes.push(wMesh);
      }
    }
  }

  // 3. Hanging ivy / vines ONLY when using legacy mossy Modo Tempo walls (hidden when PBR red brick is active)
  if (!isFreePlay && !useBrickPbr && tallCoords.length > 0) {
    const vineTransforms: {
      x: number;
      y: number;
      z: number;
      sx: number;
      sy: number;
      sz: number;
      ry: number;
      shade: number;
    }[] = [];
    let seed = 1337;
    const nextRand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    for (const { c, r } of tallCoords) {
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
        if (nr >= 0 && nr < rows && nc >= 0 && nc < cols && grid[nr][nc] === 0) {
          if (nextRand() < 0.44) {
            const strands = 3 + Math.floor(nextRand() * 3);
            const lateralBase = (nextRand() - 0.5) * (CELL_SIZE * 0.62);
            for (let s = 0; s < strands; s++) {
              const vx =
                x +
                d.dc * (CELL_SIZE * 0.5 + 0.06) +
                (d.dc === 0 ? lateralBase + (nextRand() - 0.5) * 0.3 : 0);
              const vz =
                z +
                d.dr * (CELL_SIZE * 0.5 + 0.06) +
                (d.dr === 0 ? lateralBase + (nextRand() - 0.5) * 0.3 : 0);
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
        tint.setRGB(0.16 + v.shade * 0.12, 0.34 + v.shade * 0.2, 0.13 + v.shade * 0.07);
        leafInst.setColorAt(i, tint);
      });
      leafInst.instanceMatrix.needsUpdate = true;
      if (leafInst.instanceColor) leafInst.instanceColor.needsUpdate = true;
      leafInst.computeBoundingSphere();
      group.add(leafInst);
      disposables.push(leafGeo, leafMat);
    }
  }

  // 4. Bar Table crafting workbenches (mesa-bar.glb) — visible while walking the map AND in crafting view!
  if (isFreePlay) {
    const benchHolder = new THREE.Group();
    group.add(benchHolder);

    // Lightweight fallback while mesa-bar.glb streams in
    const fallbackGeo = new THREE.BoxGeometry(1, 0.08, 1);
    const fallbackMat = new THREE.MeshStandardMaterial({
      color: 0x5c3c24,
      roughness: 0.78,
      metalness: 0.05,
    });
    const fallbackInst = new THREE.InstancedMesh(fallbackGeo, fallbackMat, CRATE_WORKBENCHES.length);
    fallbackInst.castShadow = true;
    fallbackInst.receiveShadow = true;
    CRATE_WORKBENCHES.forEach((sp, idx) => {
      dummy.position.set(sp.x, sp.size - 0.04, sp.z);
      dummy.rotation.set(0, sp.rotY, 0);
      dummy.scale.setScalar(sp.size);
      dummy.updateMatrix();
      fallbackInst.setMatrixAt(idx, dummy.matrix);
    });
    fallbackInst.instanceMatrix.needsUpdate = true;
    fallbackInst.computeBoundingSphere();
    benchHolder.add(fallbackInst);
    disposables.push(fallbackGeo, fallbackMat);

    let disposed = false;
    disposables.push({
      dispose: () => {
        disposed = true;
      },
    });

    loadBarTableTemplate().then((template) => {
      if (disposed || !template) return;
      fallbackInst.visible = false;
      CRATE_WORKBENCHES.forEach((sp) => {
        const table = template.clone(true);
        table.position.set(sp.x, 0, sp.z);
        table.rotation.set(0, sp.rotY, 0);
        table.scale.setScalar(sp.size);
        benchHolder.add(table);
      });
    });
  }

  // 4b. Real 3D carved brick/stone wall alcoves (1.56m wide x 1.66m tall x 1.15m deep hollow cavity!)
  //     Chests sit 100% inside the carved masonry cavity with full clearance for the opening lid & zero corridor protrusion!
  if (carvedAlcoves.length > 0) {
    const openW = 1.56;
    const openH = 1.66;
    const openD = 1.15;
    const cheekW = (CELL_SIZE - openW) * 0.5; // 1.12m each side
    const upperH = WALL_HEIGHT - openH; // 2.54m above opening
    const backD = CELL_SIZE - openD; // 2.65m solid wall behind the alcove

    const cheekGeo = new THREE.BoxGeometry(cheekW, WALL_HEIGHT, CELL_SIZE);
    scaleBoxUVs(cheekGeo, cheekW, WALL_HEIGHT, CELL_SIZE);
    const upperGeo = new THREE.BoxGeometry(openW, upperH, CELL_SIZE);
    scaleBoxUVs(upperGeo, openW, upperH, CELL_SIZE);
    const backGeo = new THREE.BoxGeometry(openW, openH, backD);
    scaleBoxUVs(backGeo, openW, openH, backD);
    const capGeo = new THREE.BoxGeometry(CELL_SIZE + 0.12, 0.24, CELL_SIZE + 0.12);
    scaleBoxUVs(capGeo, CELL_SIZE + 0.12, 0.24, CELL_SIZE + 0.12, CONCRETE_TILE_M, CONCRETE_TILE_M);
    const jambGeo = new THREE.BoxGeometry(0.12, openH + 0.04, 0.14);
    scaleBoxUVs(jambGeo, 0.12, openH + 0.04, 0.14, CONCRETE_TILE_M, CONCRETE_TILE_M);
    const lintelGeo = new THREE.BoxGeometry(openW + 0.28, 0.14, 0.16);
    scaleBoxUVs(lintelGeo, openW + 0.28, 0.14, 0.16, CONCRETE_TILE_M, CONCRETE_TILE_M);
    const sidePlinthGeo = new THREE.BoxGeometry(cheekW + 0.06, 0.26, CELL_SIZE + 0.1);
    scaleBoxUVs(sidePlinthGeo, cheekW + 0.06, 0.26, CELL_SIZE + 0.1, CONCRETE_TILE_M, CONCRETE_TILE_M);
    disposables.push(cheekGeo, upperGeo, backGeo, capGeo, jambGeo, lintelGeo, sidePlinthGeo);

    for (const al of carvedAlcoves) {
      const center = cellToWorld(al.wc, al.wr);
      const aGroup = new THREE.Group();
      aGroup.position.set(center.x, 0, center.z);
      aGroup.rotation.y = al.rotY; // Local +Z opens straight into the corridor!

      const alcoveMat = wallMats[pickWallVariantIdx(al.wc, al.wr)];
      const leftCheek = new THREE.Mesh(cheekGeo, alcoveMat);
      leftCheek.position.set(-(openW * 0.5 + cheekW * 0.5), WALL_HEIGHT * 0.5, 0);
      leftCheek.castShadow = true;
      leftCheek.receiveShadow = true;

      const rightCheek = new THREE.Mesh(cheekGeo, alcoveMat);
      rightCheek.position.set(openW * 0.5 + cheekW * 0.5, WALL_HEIGHT * 0.5, 0);
      rightCheek.castShadow = true;
      rightCheek.receiveShadow = true;

      const upperWall = new THREE.Mesh(upperGeo, alcoveMat);
      upperWall.position.set(0, openH + upperH * 0.5, 0);
      upperWall.castShadow = true;
      upperWall.receiveShadow = true;

      const backWall = new THREE.Mesh(backGeo, alcoveMat);
      backWall.position.set(0, openH * 0.5, -CELL_SIZE * 0.5 + backD * 0.5);
      backWall.castShadow = true;
      backWall.receiveShadow = true;

      const topCap = new THREE.Mesh(capGeo, capMat);
      topCap.position.set(0, WALL_HEIGHT + 0.08, 0);
      topCap.castShadow = true;
      topCap.receiveShadow = true;

      const plinthL = new THREE.Mesh(sidePlinthGeo, plinthMat);
      plinthL.position.set(-(openW * 0.5 + cheekW * 0.5), 0.13, 0);
      const plinthR = new THREE.Mesh(sidePlinthGeo, plinthMat);
      plinthR.position.set(openW * 0.5 + cheekW * 0.5, 0.13, 0);

      // Subtle architectural trim framing the carved opening flush at z = +CELL_SIZE/2
      const jambL = new THREE.Mesh(jambGeo, capMat);
      jambL.position.set(-(openW * 0.5 + 0.04), openH * 0.5, CELL_SIZE * 0.5 - 0.03);
      const jambR = new THREE.Mesh(jambGeo, capMat);
      jambR.position.set(openW * 0.5 + 0.04, openH * 0.5, CELL_SIZE * 0.5 - 0.03);
      const lintel = new THREE.Mesh(lintelGeo, capMat);
      lintel.position.set(0, openH + 0.06, CELL_SIZE * 0.5 - 0.02);

      aGroup.add(leftCheek, rightCheek, upperWall, backWall, topCap, plinthL, plinthR, jambL, jambR, lintel);
      group.add(aGroup);
      wallMeshes.push(leftCheek, rightCheek, upperWall, backWall);
    }
  }

  // Sky dome is now managed globally by AtmosphereController (physical Sky + clouds + night starfield & 3D moon)

  return {
    group,
    wallMeshes,
    dispose: () => {
      disposables.forEach((d) => d.dispose());
    },
  };
}

export interface SolidPlatformBox {
  x: number;
  z: number;
  halfW: number;
  halfD: number;
  topY: number;
  rotY: number;
}

/**
 * Resolves smooth sliding circle-vs-maze-grid collision for player movement.
 * Tall walls (1) always block; half-height walls (2) only block laterally when playerY is below their top surface,
 * allowing the player to jump onto and vault cleanly over low walls!
 */
export function resolveMazeCollision(
  x: number,
  z: number,
  radius: number,
  grid: number[][] = MAZE_GRID,
  playerY = 0,
): { x: number; z: number } {
  let nx = x;
  let nz = z;
  const rows = grid.length;
  const cols = grid[0].length;
  const canClearHalfWall = playerY >= HALF_WALL_TOP - 0.18;

  const minC = Math.max(0, Math.floor((nx - radius) / CELL_SIZE) - 1);
  const maxC = Math.min(cols - 1, Math.floor((nx + radius) / CELL_SIZE) + 1);
  const minR = Math.max(0, Math.floor((nz - radius) / CELL_SIZE) - 1);
  const maxR = Math.min(rows - 1, Math.floor((nz + radius) / CELL_SIZE) + 1);

  for (let r = minR; r <= maxR; r++) {
    for (let c = minC; c <= maxC; c++) {
      const cell = grid[r][c];
      if (cell === 0) continue;
      if (cell === 2 && canClearHalfWall) continue;

      const boxes: HalfWallAABB[] =
        cell === 2
          ? getHalfWallBoxes(c, r, grid)
          : [
              {
                minX: c * CELL_SIZE,
                maxX: (c + 1) * CELL_SIZE,
                minZ: r * CELL_SIZE,
                maxZ: (r + 1) * CELL_SIZE,
              },
            ];

      for (const b of boxes) {
        const boxMinX = b.minX;
        const boxMaxX = b.maxX;
        const boxMinZ = b.minZ;
        const boxMaxZ = b.maxZ;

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
  }

  return { x: nx, z: nz };
}

/**
 * Resolves lateral circle-vs-oriented-box collision against solid climbable boxes (wooden crates & chests)
 * ONLY when playerY is below the box's top clearance threshold.
 */
export function resolvePlatformBoxesCollision(
  x: number,
  z: number,
  radius: number,
  playerY: number,
  boxes: SolidPlatformBox[],
): { x: number; z: number } {
  let nx = x;
  let nz = z;

  for (const b of boxes) {
    if (playerY >= b.topY - 0.18) continue;

    // Transform circle center into box local space
    const relX = nx - b.x;
    const relZ = nz - b.z;
    const cosR = Math.cos(-b.rotY);
    const sinR = Math.sin(-b.rotY);
    const localX = relX * cosR - relZ * sinR;
    const localZ = relX * sinR + relZ * cosR;

    const closestX = Math.max(-b.halfW, Math.min(localX, b.halfW));
    const closestZ = Math.max(-b.halfD, Math.min(localZ, b.halfD));
    const dx = localX - closestX;
    const dz = localZ - closestZ;
    const distSq = dx * dx + dz * dz;

    if (distSq < radius * radius) {
      let pushLocalX = 0;
      let pushLocalZ = 0;
      const dist = Math.sqrt(distSq);
      if (dist > 0.0001) {
        const push = radius - dist;
        pushLocalX = (dx / dist) * push;
        pushLocalZ = (dz / dist) * push;
      } else {
        const penX = b.halfW - Math.abs(localX);
        const penZ = b.halfD - Math.abs(localZ);
        if (penX < penZ) {
          pushLocalX = (localX >= 0 ? 1 : -1) * (penX + radius);
        } else {
          pushLocalZ = (localZ >= 0 ? 1 : -1) * (penZ + radius);
        }
      }

      // Rotate push vector back to world space
      const invCos = Math.cos(b.rotY);
      const invSin = Math.sin(b.rotY);
      nx += pushLocalX * invCos - pushLocalZ * invSin;
      nz += pushLocalX * invSin + pushLocalZ * invCos;
    }
  }

  return { x: nx, z: nz };
}

/**
 * Computes the highest walkable surface Y directly supporting the player's footprint
 * (floor = 0, wooden crafting crates, supply chests, and low half-height brick walls).
 */
export function getSupportGroundY(
  x: number,
  z: number,
  footRadius: number,
  currentPlayerY: number,
  grid: number[][],
  boxes: SolidPlatformBox[],
): number {
  let supportY = 0;
  const rows = grid.length;
  const cols = grid[0].length;
  const stepTolerance = 0.22;

  // 1. Check half-height brick walls (cell === 2)
  if (currentPlayerY >= HALF_WALL_TOP - stepTolerance) {
    const minC = Math.max(0, Math.floor((x - footRadius) / CELL_SIZE));
    const maxC = Math.min(cols - 1, Math.floor((x + footRadius) / CELL_SIZE));
    const minR = Math.max(0, Math.floor((z - footRadius) / CELL_SIZE));
    const maxR = Math.min(rows - 1, Math.floor((z + footRadius) / CELL_SIZE));
    for (let r = minR; r <= maxR; r++) {
      for (let c = minC; c <= maxC; c++) {
        if (grid[r][c] !== 2) continue;
        const boxes = getHalfWallBoxes(c, r, grid);
        for (const b of boxes) {
          const cx = Math.max(b.minX, Math.min(x, b.maxX));
          const cz = Math.max(b.minZ, Math.min(z, b.maxZ));
          const dSq = (x - cx) * (x - cx) + (z - cz) * (z - cz);
          if (dSq <= footRadius * footRadius) {
            supportY = Math.max(supportY, HALF_WALL_TOP);
          }
        }
      }
    }
  }

  // 2. Check oriented climbable boxes (wooden crates & supply chests)
  for (const b of boxes) {
    if (currentPlayerY < b.topY - stepTolerance) continue;
    const relX = x - b.x;
    const relZ = z - b.z;
    const cosR = Math.cos(-b.rotY);
    const sinR = Math.sin(-b.rotY);
    const localX = relX * cosR - relZ * sinR;
    const localZ = relX * sinR + relZ * cosR;
    const closestX = Math.max(-b.halfW, Math.min(localX, b.halfW));
    const closestZ = Math.max(-b.halfD, Math.min(localZ, b.halfD));
    const dx = localX - closestX;
    const dz = localZ - closestZ;
    if (dx * dx + dz * dz <= footRadius * footRadius) {
      supportY = Math.max(supportY, b.topY);
    }
  }

  return supportY;
}

/** Fast point-in-wall check for dart projectile flight (respects exact half-wall top with zero invisible lip!) */
export function isPointInsideWall(
  x: number,
  y: number,
  z: number,
  grid: number[][] = MAZE_GRID,
): boolean {
  if (y < 0) return false;
  const c = Math.floor(x / CELL_SIZE);
  const r = Math.floor(z / CELL_SIZE);
  if (r < 0 || r >= grid.length || c < 0 || c >= grid[0].length) return y <= WALL_HEIGHT + 0.15;
  const cell = grid[r][c];
  if (cell === 1) return y <= WALL_HEIGHT + 0.15;
  if (cell === 2) {
    if (y > HALF_WALL_TOP) return false;
    const boxes = getHalfWallBoxes(c, r, grid);
    for (const b of boxes) {
      if (x >= b.minX && x <= b.maxX && z >= b.minZ && z <= b.maxZ) return true;
    }
    return false;
  }
  return false;
}
