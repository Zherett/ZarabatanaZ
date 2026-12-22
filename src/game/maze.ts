import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { CAN_RANGE_RADAR_GRID } from './canRange';
import {
  buildConstructionPropsGeometry,
  ENABLE_CONSTRUCTION_PROPS,
  isPointInsideConstructionProp,
} from './constructionProps';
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
export const WALL_THICKNESS = 0.36; // Realistic double-brick + mortar wall thickness (~36cm)
export const PILLAR_SIZE = 0.42; // Concrete structural column & flush top ring beam width
export const WINDOW_SILL_TOP = 1.12; // Brick sill + concrete windowsill height
export const WINDOW_LINTEL_BOTTOM = 2.48; // Bottom of concrete window lintel (open 1.36m tall aperture)
export const WINDOW_OPENING_WIDTH = 1.82; // Open window width along the wall cell
export const HALF_WALL_HEIGHT = 1.48;
export const HALF_WALL_TOP = 1.54; // Exact top of half-wall concrete cap (cleanly below 1.68m eyeHeight!)
export const HALF_WALL_THICKNESS = 0.46; // Slim construction half-wall with concrete cap supporting chests

export interface HalfWallAABB {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export function isWallCell(cell: number): boolean {
  return cell === 1 || cell === 2 || cell === 3 || cell === 4;
}

/**
 * Returns 1 or 2 world-space AABBs for any slim wall cell (1 = full wall, 2 = half-wall, 3 = window wall,
 * 4 = interior corner L-partition wall that does not bridge to the outer boundary or r=4/12 stubs),
 * connecting cleanly to adjacent wall cells.
 */
export function getWallBoxes(
  c: number,
  r: number,
  grid: number[][],
  thickness = WALL_THICKNESS,
): HalfWallAABB[] {
  const rows = grid.length;
  const cols = grid[0].length;
  const srcVal = grid[r]?.[c] ?? 0;
  const hasWall = (cc: number, rr: number) => {
    if (rr < 0 || rr >= rows || cc < 0 || cc >= cols) return false;
    const nv = grid[rr][cc];
    if (!isWallCell(nv)) return false;
    // Cell type 4 (interior corner L-wall) keeps the outer corridor & r=4/12 doorway clear
    if (srcVal === 4 && (cc === 0 || cc === cols - 1 || rr === 4 || rr === rows - 5)) return false;
    if (nv === 4 && (c === 0 || c === cols - 1 || r === 4 || r === rows - 5)) return false;
    return true;
  };

  const hasW = hasWall(c - 1, r);
  const hasE = hasWall(c + 1, r);
  const hasN = hasWall(c, r - 1);
  const hasS = hasWall(c, r + 1);

  const cellMinX = c * CELL_SIZE;
  const cellMaxX = (c + 1) * CELL_SIZE;
  const cellMinZ = r * CELL_SIZE;
  const cellMaxZ = (r + 1) * CELL_SIZE;
  const cx = (cellMinX + cellMaxX) * 0.5;
  const cz = (cellMinZ + cellMaxZ) * 0.5;
  const ht = thickness * 0.5;

  const hasHoriz = hasW || hasE;
  const hasVert = hasN || hasS;

  if (hasHoriz && !hasVert) {
    return [
      {
        minX: hasW ? cellMinX : cx - ht,
        maxX: hasE ? cellMaxX : cx + ht,
        minZ: cz - ht,
        maxZ: cz + ht,
      },
    ];
  }
  if (hasVert && !hasHoriz) {
    return [
      {
        minX: cx - ht,
        maxX: cx + ht,
        minZ: hasN ? cellMinZ : cz - ht,
        maxZ: hasS ? cellMaxZ : cz + ht,
      },
    ];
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
  // Standalone slim wall segment (1.8m long)
  const halfLen = 0.9;
  return [{ minX: cx - halfLen, maxX: cx + halfLen, minZ: cz - ht, maxZ: cz + ht }];
}

/**
 * Returns 1 or 2 world-space AABBs for a slim half-height brick wall cell (grid[r][c] === 2).
 */
export function getHalfWallBoxes(c: number, r: number, grid: number[][]): HalfWallAABB[] {
  return getWallBoxes(c, r, grid, HALF_WALL_THICKNESS);
}

/** Returns the climbable surface Y (HALF_WALL_TOP or WINDOW_SILL_TOP) if (x, z) is over a half-wall or interior window for spiders. */
export function getSpiderClimbSurfaceY(
  x: number,
  z: number,
  grid: number[][],
  pad = 0.26,
): number {
  const rows = grid.length;
  const cols = grid[0].length;
  const c = Math.floor(x / CELL_SIZE);
  const r = Math.floor(z / CELL_SIZE);
  if (r <= 0 || r >= rows - 1 || c <= 0 || c >= cols - 1) return 0;
  const cell = grid[r][c];
  if (cell !== 2 && cell !== 3) return 0;
  const boxes =
    cell === 2 ? getHalfWallBoxes(c, r, grid) : getWallBoxes(c, r, grid, WALL_THICKNESS);
  for (const b of boxes) {
    if (x >= b.minX - pad && x <= b.maxX + pad && z >= b.minZ - pad && z <= b.maxZ + pad) {
      return cell === 2 ? HALF_WALL_TOP : WINDOW_SILL_TOP + 0.08;
    }
  }
  return 0;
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
 * 17x17 Dense Construction Apartments Floorplan ("MODO LIVRE — APARTAMENTOS EM OBRA"):
 * 0 = Clean poured concrete floor (small side-by-side apartments, ring corridors & open central courtyard)
 * 1 = Slim full-height red-clay brick wall (0.36m thick, 4.2m tall) with flush concrete pillars, ring beams & rebar
 * 2 = Slim half-height construction wall (1.48m tall — cover & vaultable, free of chests)
 * 3 = Slim full-height brick wall with open window (1.12m..2.48m — darts pass right through!)
 */
export const FREE_MAZE_GRID: number[][] = [
  [1, 1, 3, 1, 1, 1, 3, 1, 1, 1, 3, 1, 1, 1, 3, 1, 1],
  [1, 0, 0, 1, 0, 0, 0, 1, 0, 1, 0, 0, 0, 1, 0, 0, 1],
  [1, 4, 0, 3, 0, 0, 0, 0, 0, 1, 0, 0, 0, 3, 0, 4, 1],
  [3, 4, 1, 1, 0, 0, 0, 1, 1, 1, 0, 0, 0, 1, 1, 4, 3],
  [1, 1, 0, 1, 1, 3, 1, 1, 0, 1, 1, 3, 1, 1, 0, 1, 1],
  [1, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 1],
  [3, 0, 2, 1, 0, 1, 3, 2, 0, 2, 3, 1, 0, 1, 2, 0, 3],
  [1, 0, 0, 3, 0, 2, 0, 0, 0, 0, 0, 2, 0, 3, 0, 0, 1],
  [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1],
  [1, 0, 0, 3, 0, 2, 0, 0, 0, 0, 0, 2, 0, 3, 0, 0, 1],
  [3, 0, 2, 1, 1, 1, 3, 2, 0, 2, 3, 1, 1, 1, 2, 0, 3],
  [1, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 1],
  [1, 1, 0, 1, 1, 3, 1, 1, 0, 1, 1, 3, 1, 1, 0, 1, 1],
  [3, 4, 1, 1, 0, 0, 0, 1, 1, 1, 0, 0, 0, 1, 1, 4, 3],
  [1, 4, 0, 3, 0, 0, 0, 1, 0, 0, 0, 0, 0, 3, 0, 4, 1],
  [1, 0, 0, 1, 0, 0, 0, 1, 0, 1, 0, 0, 0, 1, 0, 0, 1],
  [1, 1, 3, 1, 1, 1, 3, 1, 1, 1, 3, 1, 1, 1, 3, 1, 1],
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
  { col: 8, row: 15, yaw: 0 }, // South-center corridor -> facing North (-Z)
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
  // Floating targets across courtyard, corridors & apartments
  { col: 6, row: 1, height: 1.85, radius: 0.62, moveAxis: 'none', moveAmp: 0, moveSpeed: 0 },
  { col: 8, row: 7, height: 2.35, radius: 0.64, moveAxis: 'x', moveAmp: 1.4, moveSpeed: 1.35 },
  { col: 8, row: 9, height: 1.75, radius: 0.58, moveAxis: 'z', moveAmp: 0.9, moveSpeed: 1.15 },
  { col: 12, row: 1, height: 2.05, radius: 0.58, moveAxis: 'none', moveAmp: 0, moveSpeed: 0 },
  { col: 15, row: 5, height: 1.95, radius: 0.58, moveAxis: 'z', moveAmp: 0.8, moveSpeed: 1.3 },
  { col: 4, row: 7, height: 1.8, radius: 0.58, moveAxis: 'none', moveAmp: 0, moveSpeed: 0 },
  { col: 12, row: 7, height: 2.15, radius: 0.6, moveAxis: 'x', moveAmp: 0.7, moveSpeed: 1.25 },
  { col: 5, row: 11, height: 1.85, radius: 0.58, moveAxis: 'x', moveAmp: 1.25, moveSpeed: 1.4 },
  { col: 11, row: 11, height: 2.1, radius: 0.58, moveAxis: 'none', moveAmp: 0, moveSpeed: 0 },
  { col: 8, row: 15, height: 1.9, radius: 0.6, moveAxis: 'none', moveAmp: 0, moveSpeed: 0 },
  // Wall-mounted bullseye targets affixed directly to solid red-clay brick walls (never on window cells)
  { col: 1, row: 1, height: 2.1, radius: 0.56, moveAxis: 'none', moveAmp: 0, moveSpeed: 0, wallMount: 'north' },
  { col: 1, row: 5, height: 2.0, radius: 0.56, moveAxis: 'none', moveAmp: 0, moveSpeed: 0, wallMount: 'west' },
  { col: 4, row: 3, height: 2.2, radius: 0.56, moveAxis: 'none', moveAmp: 0, moveSpeed: 0, wallMount: 'west' },
  { col: 15, row: 1, height: 2.05, radius: 0.56, moveAxis: 'none', moveAmp: 0, moveSpeed: 0, wallMount: 'east' },
  { col: 1, row: 11, height: 2.1, radius: 0.56, moveAxis: 'none', moveAmp: 0, moveSpeed: 0, wallMount: 'west' },
  { col: 15, row: 11, height: 2.15, radius: 0.56, moveAxis: 'none', moveAmp: 0, moveSpeed: 0, wallMount: 'east' },
  { col: 5, row: 15, height: 2.05, radius: 0.56, moveAxis: 'none', moveAmp: 0, moveSpeed: 0, wallMount: 'south' },
  { col: 11, row: 15, height: 2.2, radius: 0.56, moveAxis: 'none', moveAmp: 0, moveSpeed: 0, wallMount: 'south' },
];

/** Open corridor patrol waypoints for the 4 roaming goofy-face balloons in Modo Livre */
export const BALLOON_ROAM_CELLS: { col: number; row: number }[] = [
  { col: 4, row: 2 },
  { col: 8, row: 2 },
  { col: 12, row: 2 },
  { col: 14, row: 5 },
  { col: 12, row: 5 },
  { col: 12, row: 8 },
  { col: 8, row: 8 },
  { col: 4, row: 8 },
  { col: 4, row: 5 },
  { col: 2, row: 5 },
  { col: 4, row: 11 },
  { col: 8, row: 11 },
  { col: 12, row: 11 },
  { col: 14, row: 11 },
  { col: 8, row: 14 },
  { col: 4, row: 14 },
];

/** 24 valid open apartment/cortyard cells (away from player spawn 1,1) for randomized floor weapon spawns each match! */
export const RANDOM_WEAPON_SPAWN_CELLS: { col: number; row: number }[] = [
  { col: 4, row: 1 },
  { col: 6, row: 1 },
  { col: 8, row: 1 },
  { col: 10, row: 1 },
  { col: 12, row: 1 },
  { col: 4, row: 3 },
  { col: 10, row: 3 },
  { col: 12, row: 3 },
  { col: 1, row: 5 },
  { col: 5, row: 5 },
  { col: 11, row: 5 },
  { col: 15, row: 5 },
  { col: 4, row: 7 },
  { col: 8, row: 7 },
  { col: 12, row: 7 },
  { col: 8, row: 8 },
  { col: 1, row: 9 },
  { col: 15, row: 9 },
  { col: 5, row: 11 },
  { col: 11, row: 11 },
  { col: 2, row: 14 },
  { col: 14, row: 14 },
  { col: 6, row: 15 },
  { col: 12, row: 15 },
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
  { id: 'wpn-5', col: 2, row: 14, kind: 'weapon', weaponLevel: 5, label: 'CANO DUPLO LADO A LADO (50 CM)' },
  { id: 'wpn-6', col: 13, row: 3, kind: 'weapon', weaponLevel: 6, label: 'CANO SNIPER (70 CM + LUNETA)' },
  { id: 'wpn-7', col: 5, row: 11, kind: 'weapon', weaponLevel: 7, label: 'CANO QUÍNTUPLO (5 CANOS)' },
  { id: 'quiver-1', col: 3, row: 7, kind: 'quiver', label: 'PORTA-DARDOS (+3 · RECARGA RÁPIDA)' },
  { id: 'drum-1', col: 9, row: 5, kind: 'drum', label: 'TAMBOR IMPROVISADO (+6 · MIRA PESADA)' },
  { id: 'bag-1', col: 5, row: 7, kind: 'bag', label: 'BOLSA DE SUPRIMENTOS (MELHORIA)' },
  { id: 'bag-2', col: 13, row: 9, kind: 'bag', label: 'BOLSA DE SUPRIMENTOS (MELHORIA)' },
  { id: 'bag-3', col: 3, row: 13, kind: 'bag', label: 'BOLSA DE SUPRIMENTOS (MELHORIA)' },
  { id: 'bocal-1', col: 1, row: 5, kind: 'mouthpiece', mouthpieceLevel: 1, label: 'BOCAL SIMPLES (NV.1 · -17% QUEDA)' },
  { id: 'bocal-2', col: 11, row: 5, kind: 'mouthpiece', mouthpieceLevel: 2, label: 'BOCAL REFORÇADO (NV.2 · -32% QUEDA)' },
  { id: 'bocal-3', col: 14, row: 14, kind: 'mouthpiece', mouthpieceLevel: 3, label: 'BOCAL ALTA PRESSÃO (NV.3 · -44% QUEDA)' },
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
  { id: 'wpn-2', col: 4, row: 3, kind: 'weapon', weaponLevel: 2, label: 'CANO COM UM CABO (50 CM)' },
  { id: 'wpn-3', col: 6, row: 1, kind: 'weapon', weaponLevel: 3, label: 'CANO COM DOIS CABOS (50 CM)' },
  { id: 'wpn-4', col: 8, row: 8, kind: 'weapon', weaponLevel: 4, label: 'CANO COM CABO E MIRA (50 CM)' },
  { id: 'wpn-5', col: 2, row: 14, kind: 'weapon', weaponLevel: 5, label: 'CANO DUPLO LADO A LADO (50 CM)' },
  { id: 'wpn-6', col: 12, row: 3, kind: 'weapon', weaponLevel: 6, label: 'CANO SNIPER (70 CM + LUNETA)' },
  { id: 'wpn-7', col: 5, row: 11, kind: 'weapon', weaponLevel: 7, label: 'CANO QUÍNTUPLO (5 CANOS)' },
  { id: 'quiver-1', col: 4, row: 7, kind: 'quiver', label: 'PORTA-DARDOS (+3 · RECARGA RÁPIDA)' },
  { id: 'drum-1', col: 9, row: 5, kind: 'drum', label: 'TAMBOR IMPROVISADO (+6 · MIRA PESADA)' },
  { id: 'quiver-2', col: 12, row: 11, kind: 'quiver', label: 'PORTA-DARDOS (+3 · RECARGA RÁPIDA)' },
  { id: 'bag-1', col: 6, row: 8, kind: 'bag', label: 'BOLSA DE SUPRIMENTOS (MELHORIA)' },
  { id: 'bag-2', col: 12, row: 9, kind: 'bag', label: 'BOLSA DE SUPRIMENTOS (MELHORIA)' },
  { id: 'bag-3', col: 4, row: 13, kind: 'bag', label: 'BOLSA DE SUPRIMENTOS (MELHORIA)' },
  { id: 'bocal-1', col: 1, row: 5, kind: 'mouthpiece', mouthpieceLevel: 1, label: 'BOCAL SIMPLES (NV.1 · -17% QUEDA)' },
  { id: 'bocal-2', col: 11, row: 5, kind: 'mouthpiece', mouthpieceLevel: 2, label: 'BOCAL REFORÇADO (NV.2 · -32% QUEDA)' },
  { id: 'bocal-3', col: 14, row: 14, kind: 'mouthpiece', mouthpieceLevel: 3, label: 'BOCAL ALTA PRESSÃO (NV.3 · -44% QUEDA)' },
  { id: 'ammo-1', col: 1, row: 7, kind: 'ammo', ammoAmount: 2, label: 'DARDOS AVULSOS (+2)' },
  { id: 'ammo-2', col: 8, row: 15, kind: 'ammo', ammoAmount: 2, label: 'DARDOS AVULSOS (+2)' },
  { id: 'scissors-1', col: 2, row: 7, kind: 'scissors', scissorsLevel: 1, label: 'TESOURA BÁSICA (NV.1)' },
  { id: 'scissors-2', col: 10, row: 3, kind: 'scissors', scissorsLevel: 1, label: 'TESOURA BÁSICA (NV.1)' },
  { id: 'scissors-3', col: 6, row: 13, kind: 'scissors', scissorsLevel: 1, label: 'TESOURA BÁSICA (NV.1)' },
  { id: 'scissors-4', col: 14, row: 7, kind: 'scissors', scissorsLevel: 1, label: 'TESOURA BÁSICA (NV.1)' },
  { id: 'scissors-5', col: 14, row: 2, kind: 'scissors', scissorsLevel: 2, label: 'TESOURA PRETA (NV.2)' },
];

/** Single-use loot chests for Modo Tempo — placed flush against corridor walls + 1 center courtyard chest */
export const CHEST_SPAWNS_TIME: ChestSpawnDef[] = [
  { id: 'chest-t1', col: 4, row: 1, ox: 0.0, oz: -1.48, y: 0, rotY: 0 },
  { id: 'chest-t2', col: 6, row: 5, ox: 0.0, oz: -1.48, y: 0, rotY: 0 },
  { id: 'chest-t3', col: 10, row: 7, ox: 0.0, oz: -1.48, y: 0, rotY: 0 },
  { id: 'chest-t4', col: 3, row: 11, ox: 0.0, oz: 1.48, y: 0, rotY: Math.PI },
  { id: 'chest-t5', col: 15, row: 7, ox: 1.48, oz: 0.0, y: 0, rotY: -Math.PI / 2 },
  { id: 'chest-t6', col: 11, row: 15, ox: 0.0, oz: 1.48, y: 0, rotY: Math.PI },
  { id: 'chest-t7', col: 8, row: 8, ox: 0.0, oz: 0.0, y: 0, rotY: 0 },
];

/** Respawning cardboard loot boxes for Modo Livre & Invasão Robótica — flush against walls + 1 center courtyard chest */
export const CHEST_SPAWNS_FREE: ChestSpawnDef[] = [
  { id: 'chest-f1', col: 4, row: 1, ox: 0.0, oz: -1.48, y: 0, rotY: 0 },
  { id: 'chest-f2', col: 12, row: 1, ox: 0.0, oz: -1.48, y: 0, rotY: 0 },
  { id: 'chest-f3', col: 1, row: 8, ox: -1.48, oz: 0.0, y: 0, rotY: Math.PI / 2 },
  { id: 'chest-f4', col: 14, row: 15, ox: 0.0, oz: 1.48, y: 0, rotY: Math.PI },
  { id: 'chest-f5', col: 8, row: 8, ox: 0.0, oz: 0.0, y: 0, rotY: 0 },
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
  { id: 'crate-1', c: 2, r: 1, ox: 0.25, oz: -0.9, s: 1.06, ry: 0.12 },
  { id: 'crate-2', c: 6, r: 7, ox: -0.45, oz: -0.45, s: 1.10, ry: 0.35 },
  { id: 'crate-3', c: 10, r: 9, ox: 0.45, oz: 0.45, s: 1.08, ry: 0.7 },
  { id: 'crate-4', c: 8, r: 5, ox: 0.0, oz: -0.45, s: 1.06, ry: 0.06 },
  { id: 'crate-5', c: 12, r: 15, ox: 0.35, oz: 0.75, s: 1.08, ry: 1.4 },
  { id: 'crate-6', c: 2, r: 15, ox: -0.2, oz: 0.45, s: 1.06, ry: 0.45 },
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
  { id: 'paper-1', col: 2, row: 2, ox: 0.35, oz: 0.55, rotY: 0.42 },
  { id: 'paper-2', col: 2, row: 2, ox: -0.35, oz: 0.25, rotY: 1.25 },
  { id: 'paper-3', col: 5, row: 5, ox: 0.55, oz: -0.45, rotY: 2.1 },
  { id: 'paper-4', col: 7, row: 7, ox: -0.62, oz: 0.55, rotY: 0.78 },
  { id: 'paper-5', col: 10, row: 3, ox: 0.4, oz: -0.55, rotY: 1.9 },
  { id: 'paper-6', col: 14, row: 2, ox: -0.4, oz: 0.45, rotY: 0.3 },
  { id: 'paper-7', col: 4, row: 11, ox: 0.52, oz: -0.45, rotY: 2.6 },
  { id: 'paper-8', col: 8, row: 14, ox: -0.35, oz: 0.55, rotY: 1.1 },
  { id: 'paper-9', col: 12, row: 11, ox: -0.55, oz: -0.45, rotY: 0.85 },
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
  floorGeo.computeTangents();
  const useConcretePbr = Boolean(textures.concreteFloorNormal);
  const floorMat = new THREE.MeshStandardMaterial({
    map: useConcretePbr || isFreePlay ? textures.concreteFloorMap : textures.floorMap,
    ...(useConcretePbr
      ? {
          normalMap: textures.concreteFloorNormal,
          normalScale: new THREE.Vector2(0.55, 0.55),
          roughness: 0.9,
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

  // 2. Partition wall cells into tall walls (1 or 4), window walls (3), and half-height walls (2)
  const tallCoords: { c: number; r: number }[] = [];
  const windowCoords: { c: number; r: number }[] = [];
  const halfCoords: { c: number; r: number }[] = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (grid[r][c] === 1 || grid[r][c] === 4) tallCoords.push({ c, r });
      else if (grid[r][c] === 3) windowCoords.push({ c, r });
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
          normalScale: new THREE.Vector2(0.8, 0.8),
          roughness: 0.88,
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
        normalScale: new THREE.Vector2(0.8, 0.8),
        roughness: 0.88,
        metalness: 0.02,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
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
    for (const { c, r } of windowCoords) assignCell(c, r, 0.85, false);
    for (const { c, r } of halfCoords) assignCell(c, r, 0.82, true);
  }

  const pickWallVariantIdx = (c: number, r: number): number => cellVariantMap.get(`${c},${r}`) ?? 0;

  // Cloned floor concrete texture (repeat 1x1) for world-space UV baldrame/rodapé & window sills
  let cementMap: THREE.CanvasTexture | undefined;
  let cementNormal: THREE.CanvasTexture | undefined;
  if (useConcretePbr) {
    cementMap = textures.concreteFloorMap.clone();
    cementMap.repeat.set(1, 1);
    cementMap.needsUpdate = true;
    disposables.push(cementMap);
    if (textures.concreteFloorNormal) {
      cementNormal = textures.concreteFloorNormal.clone();
      cementNormal.repeat.set(1, 1);
      cementNormal.needsUpdate = true;
      disposables.push(cementNormal);
    }
  }

  // Structural concrete for BOTH vertical pillars and horizontal top ring beams (unified seamless flow!)
  const pillarMat = new THREE.MeshStandardMaterial({
    color: 0xe2e0da,
    map: textures.concretePillarMap,
    bumpMap: textures.concretePillarBump,
    bumpScale: 0.025,
    roughness: 0.91,
    metalness: 0.02,
  });
  // Natural floor-matching cement for window sills (parapeitos), lintels, half-wall caps, and wall plinths (rodapé)
  const sillMat = new THREE.MeshStandardMaterial({
    color: 0xd8d6d0,
    map: cementMap ?? textures.concreteFloorMap,
    ...(cementNormal ? { normalMap: cementNormal, normalScale: new THREE.Vector2(0.42, 0.42) } : {}),
    roughness: 0.9,
    metalness: 0.01,
  });
  const plinthMat = new THREE.MeshStandardMaterial({
    color: 0xc2c0ba,
    map: cementMap ?? textures.concreteFloorMap,
    ...(cementNormal ? { normalMap: cementNormal, normalScale: new THREE.Vector2(0.45, 0.45) } : {}),
    roughness: 0.92,
    metalness: 0.01,
  });
  const rebarMat = new THREE.MeshStandardMaterial({
    color: 0x735c4e,
    map: textures.rebarMap,
    bumpMap: textures.rebarBump,
    bumpScale: 0.03,
    roughness: 0.72,
    metalness: 0.56,
  });
  const woodPlankMat = new THREE.MeshStandardMaterial({
    color: 0xe6d6c0,
    map: textures.woodPlankMap,
    bumpMap: textures.woodPlankBump,
    bumpScale: 0.035,
    roughness: 0.88,
    metalness: 0.02,
  });
  const nailMat = new THREE.MeshStandardMaterial({
    color: 0x262626,
    roughness: 0.55,
    metalness: 0.65,
  });
  disposables.push(wallMat, pillarMat, sillMat, plinthMat, rebarMat, woodPlankMat, nailMat);

  const wallMeshes: THREE.Object3D[] = [floor];
  const dummy = new THREE.Object3D();

  /** Creates a BoxGeometry with world-space UVs so adjacent brick walls, window pieces & beams align seamlessly! */
  const createWorldUVBox = (
    bx: number,
    by: number,
    bz: number,
    bw: number,
    bh: number,
    bd: number,
    refW = CELL_SIZE,
    refH = WALL_HEIGHT,
    withTangents = false,
  ): THREE.BoxGeometry => {
    const geo = new THREE.BoxGeometry(bw, bh, bd);
    const pos = geo.attributes.position;
    const uv = geo.attributes.uv;
    // BoxGeometry face order: +X (0..3), -X (4..7), +Y (8..11), -Y (12..15), +Z (16..19), -Z (20..23)
    for (let i = 0; i < pos.count; i++) {
      const face = Math.floor(i / 4);
      const wx = bx + pos.getX(i);
      const wy = by + pos.getY(i);
      const wz = bz + pos.getZ(i);
      if (face === 0 || face === 1) {
        uv.setXY(i, wz / refW, wy / refH);
      } else if (face === 4 || face === 5) {
        uv.setXY(i, wx / refW, wy / refH);
      } else {
        uv.setXY(i, wx / refW, wz / refW);
      }
    }
    uv.needsUpdate = true;
    if (withTangents) geo.computeTangents();
    disposables.push(geo);
    return geo;
  };

  const CONCRETE_TILE_M = 3.2;
  const BEAM_HEIGHT = 0.24;
  const BEAM_EXTRA = PILLAR_SIZE - WALL_THICKNESS; // Exact flush match between horizontal top ring beam and vertical pillars!

  // Tall thin brick walls (cell === 1, 0.36m thick, 4.2m tall) + flush top ring beams & floor-cement rodapé
  if (tallCoords.length > 0) {
    const overlayBuckets: Array<Array<{ x: number; z: number; rotY: number; span: number }>> =
      wallMats.map(() => []);

    for (const { c, r } of tallCoords) {
      const boxes = getWallBoxes(c, r, grid, WALL_THICKNESS);
      const variantIdx = pickWallVariantIdx(c, r);

      boxes.forEach((b, segIdx) => {
        const bw = b.maxX - b.minX;
        const bd = b.maxZ - b.minZ;
        const bx = (b.minX + b.maxX) * 0.5;
        const bz = (b.minZ + b.maxZ) * 0.5;
        // Micro-offset on second perpendicular segment at L/T junctions prevents any internal corner z-fighting
        const zFightFix = segIdx > 0 ? 0.002 : 0;

        const wGeo = createWorldUVBox(
          bx,
          WALL_HEIGHT * 0.5,
          bz,
          bw - zFightFix,
          WALL_HEIGHT,
          bd - zFightFix,
          CELL_SIZE,
          WALL_HEIGHT,
          true,
        );
        const wMesh = new THREE.Mesh(wGeo, wallMat);
        wMesh.position.set(bx, WALL_HEIGHT * 0.5, bz);
        wMesh.castShadow = true;
        wMesh.receiveShadow = true;

        // Horizontal top ring beam ("viga superior") flush with vertical pillars (width = PILLAR_SIZE)
        const isHoriz = bw >= bd;
        const beamW = isHoriz ? bw + (segIdx === 0 ? 0 : -0.002) : PILLAR_SIZE - zFightFix;
        const beamD = isHoriz ? PILLAR_SIZE - zFightFix : bd + (segIdx === 0 ? 0 : -0.002);
        const beamY = WALL_HEIGHT + BEAM_HEIGHT * 0.5;
        const beamGeo = createWorldUVBox(
          bx,
          beamY,
          bz,
          beamW,
          BEAM_HEIGHT,
          beamD,
          CONCRETE_TILE_M,
          CONCRETE_TILE_M,
          false,
        );
        const beamMesh = new THREE.Mesh(beamGeo, pillarMat);
        beamMesh.position.set(bx, beamY, bz);
        beamMesh.castShadow = true;
        beamMesh.receiveShadow = true;

        // Natural floor-cement base plinth ("rodapé / baldrame") wrapping open wall ends cleanly (no z-fighting)
        const plinthW = (isHoriz ? bw + 0.04 : WALL_THICKNESS + 0.04) - zFightFix;
        const plinthD = (isHoriz ? WALL_THICKNESS + 0.04 : bd + 0.04) - zFightFix;
        const plinthH = isHoriz ? 0.22 : 0.222;
        const plinthGeo = createWorldUVBox(
          bx,
          plinthH * 0.5,
          bz,
          plinthW,
          plinthH,
          plinthD,
          CONCRETE_TILE_M,
          CONCRETE_TILE_M,
          false,
        );
        const plinthMesh = new THREE.Mesh(plinthGeo, plinthMat);
        plinthMesh.position.set(bx, plinthH * 0.5, bz);
        plinthMesh.receiveShadow = true;

        group.add(wMesh, beamMesh, plinthMesh);
        wallMeshes.push(wMesh);

        // Optional weathered brick overlay on one open side of straight full-span segments
        if (variantIdx > 0 && boxes.length === 1) {
          const span = isHoriz ? bw : bd;
          if (span >= CELL_SIZE * 0.85) {
            const sideSign = (c * 31 + r * 17) % 2 === 0 ? 1 : -1;
            const ox = isHoriz ? bx : bx + sideSign * (bw * 0.5 + 0.008);
            const oz = isHoriz ? bz + sideSign * (bd * 0.5 + 0.008) : bz;
            const rotY = isHoriz ? (sideSign > 0 ? 0 : Math.PI) : sideSign > 0 ? Math.PI / 2 : -Math.PI / 2;
            overlayBuckets[variantIdx].push({ x: ox, z: oz, rotY, span });
          }
        }
      });
    }

    // Add weathered overlays as InstancedMeshes per variant
    const hasOverlays = overlayBuckets.some((b, i) => i > 0 && b.length > 0);
    if (hasOverlays) {
      const overlayGeo = new THREE.PlaneGeometry(CELL_SIZE, WALL_HEIGHT);
      overlayGeo.computeTangents();
      disposables.push(overlayGeo);
      for (let vIdx = 1; vIdx < overlayBuckets.length; vIdx++) {
        const faces = overlayBuckets[vIdx];
        if (faces.length === 0) continue;
        const overlayInst = new THREE.InstancedMesh(overlayGeo, wallMats[vIdx], faces.length);
        overlayInst.castShadow = false;
        overlayInst.receiveShadow = true;
        faces.forEach((f, i) => {
          dummy.position.set(f.x, WALL_HEIGHT * 0.5, f.z);
          dummy.rotation.set(0, f.rotY, 0);
          dummy.scale.set(f.span / CELL_SIZE, 1, 1);
          dummy.updateMatrix();
          overlayInst.setMatrixAt(i, dummy.matrix);
        });
        overlayInst.instanceMatrix.needsUpdate = true;
        overlayInst.computeBoundingSphere();
        group.add(overlayInst);
      }
    }
  }

  // Window walls (cell === 3): world-space UV brick masonry + floor-cement windowsill (parapeito) & lintel (verga)
  if (windowCoords.length > 0) {
    const openH = WINDOW_LINTEL_BOTTOM - WINDOW_SILL_TOP;
    const upperH = WALL_HEIGHT - WINDOW_LINTEL_BOTTOM;

    for (const { c, r } of windowCoords) {
      const boxes = getWallBoxes(c, r, grid, WALL_THICKNESS);
      for (const b of boxes) {
        const bw = b.maxX - b.minX;
        const bd = b.maxZ - b.minZ;
        const bx = (b.minX + b.maxX) * 0.5;
        const bz = (b.minZ + b.maxZ) * 0.5;
        const isHoriz = bw >= bd;
        const span = isHoriz ? bw : bd;
        const thick = isHoriz ? bd : bw;
        // Clamp effective window opening so flanking brick piers NEVER protrude past the wall span!
        const effOpenW = Math.min(WINDOW_OPENING_WIDTH, Math.max(0.9, span - 0.52));
        const pierLen = Math.max(0.2, (span - effOpenW) * 0.5);
        const pierOffset = (effOpenW + pierLen) * 0.5;

        // Lower sill brick course (world-space UVs align seamlessly with adjacent full walls!)
        const lowY = WINDOW_SILL_TOP * 0.5;
        const lowGeo = createWorldUVBox(bx, lowY, bz, bw, WINDOW_SILL_TOP, bd, CELL_SIZE, WALL_HEIGHT, true);
        const lowMesh = new THREE.Mesh(lowGeo, wallMat);
        lowMesh.position.set(bx, lowY, bz);
        lowMesh.castShadow = true;
        lowMesh.receiveShadow = true;

        // Upper header brick course (world-space UVs!)
        const topY = WINDOW_LINTEL_BOTTOM + upperH * 0.5;
        const topGeo = createWorldUVBox(bx, topY, bz, bw, upperH, bd, CELL_SIZE, WALL_HEIGHT, true);
        const topMesh = new THREE.Mesh(topGeo, wallMat);
        topMesh.position.set(bx, topY, bz);
        topMesh.castShadow = true;
        topMesh.receiveShadow = true;

        // Left & right flanking brick piers around window opening (world-space UVs!)
        const pierW = isHoriz ? pierLen : thick;
        const pierD = isHoriz ? thick : pierLen;
        const midY = WINDOW_SILL_TOP + openH * 0.5;
        const ax = isHoriz ? bx - pierOffset : bx;
        const az = isHoriz ? bz : bz - pierOffset;
        const bx2 = isHoriz ? bx + pierOffset : bx;
        const bz2 = isHoriz ? bz : bz + pierOffset;

        const pierAGeo = createWorldUVBox(ax, midY, az, pierW, openH, pierD, CELL_SIZE, WALL_HEIGHT, true);
        const pierA = new THREE.Mesh(pierAGeo, wallMat);
        pierA.position.set(ax, midY, az);
        pierA.castShadow = true;
        pierA.receiveShadow = true;

        const pierBGeo = createWorldUVBox(bx2, midY, bz2, pierW, openH, pierD, CELL_SIZE, WALL_HEIGHT, true);
        const pierB = new THREE.Mesh(pierBGeo, wallMat);
        pierB.position.set(bx2, midY, bz2);
        pierB.castShadow = true;
        pierB.receiveShadow = true;

        // Natural floor-cement windowsill ("parapeito") & lintel ("verga")
        const sillLen = Math.min(span, effOpenW + 0.22);
        const lintelLen = Math.min(span, effOpenW + 0.38);
        const sillY = WINDOW_SILL_TOP + 0.035;
        const sillGeo = createWorldUVBox(
          bx,
          sillY,
          bz,
          isHoriz ? sillLen : thick + 0.06,
          0.08,
          isHoriz ? thick + 0.06 : sillLen,
          CONCRETE_TILE_M,
          CONCRETE_TILE_M,
          false,
        );
        const sillMesh = new THREE.Mesh(sillGeo, sillMat);
        sillMesh.position.set(bx, sillY, bz);
        sillMesh.castShadow = true;
        sillMesh.receiveShadow = true;

        const lintelY = WINDOW_LINTEL_BOTTOM + 0.06;
        const lintelGeo = createWorldUVBox(
          bx,
          lintelY,
          bz,
          isHoriz ? lintelLen : thick + 0.04,
          0.14,
          isHoriz ? thick + 0.04 : lintelLen,
          CONCRETE_TILE_M,
          CONCRETE_TILE_M,
          false,
        );
        const lintelMesh = new THREE.Mesh(lintelGeo, sillMat);
        lintelMesh.position.set(bx, lintelY, bz);
        lintelMesh.castShadow = true;
        lintelMesh.receiveShadow = true;

        // Flush top ring beam (matches pillarMat & PILLAR_SIZE!) + natural floor-cement rodapé
        const beamY = WALL_HEIGHT + BEAM_HEIGHT * 0.5;
        const beamGeo = createWorldUVBox(
          bx,
          beamY,
          bz,
          isHoriz ? bw : PILLAR_SIZE,
          BEAM_HEIGHT,
          isHoriz ? PILLAR_SIZE : bd,
          CONCRETE_TILE_M,
          CONCRETE_TILE_M,
          false,
        );
        const beamMesh = new THREE.Mesh(beamGeo, pillarMat);
        beamMesh.position.set(bx, beamY, bz);
        beamMesh.castShadow = true;
        beamMesh.receiveShadow = true;

        const winPlinthH = isHoriz ? 0.22 : 0.222;
        const plinthGeo = createWorldUVBox(
          bx,
          winPlinthH * 0.5,
          bz,
          isHoriz ? bw + 0.04 : WALL_THICKNESS + 0.04,
          winPlinthH,
          isHoriz ? WALL_THICKNESS + 0.04 : bd + 0.04,
          CONCRETE_TILE_M,
          CONCRETE_TILE_M,
          false,
        );
        const plinthMesh = new THREE.Mesh(plinthGeo, plinthMat);
        plinthMesh.position.set(bx, winPlinthH * 0.5, bz);
        plinthMesh.receiveShadow = true;

        group.add(lowMesh, topMesh, pierA, pierB, sillMesh, lintelMesh, beamMesh, plinthMesh);
        wallMeshes.push(lowMesh, topMesh, pierA, pierB);

        // Exterior facade windows (looking out toward the sidewalk & outer perimeter wall):
        // nail 4 irregular wooden planks across the OUTSIDE of the window with guaranteed vertical clearance (zero overlap/z-fighting!)
        const isExteriorWindow = r === 0 || r === rows - 1 || c === 0 || c === cols - 1;
        if (isExteriorWindow) {
          const outSign =
            r === 0 ? -1 : r === rows - 1 ? 1 : c === 0 ? -1 : 1;
          const plankT = 0.032;
          const plankH = 0.165;
          const plankLen = Math.min(span - 0.14, effOpenW + 0.36);
          const plankGeo = new THREE.BoxGeometry(plankLen, plankH, plankT);
          const nailGeo = new THREE.CylinderGeometry(0.011, 0.011, 0.014, 6);
          nailGeo.rotateX(Math.PI / 2);
          disposables.push(plankGeo, nailGeo);

          const boardCount = 4;
          const seedBase = c * 97 + r * 53 + 17;
          for (let bi = 0; bi < boardCount; bi++) {
            const hRand = Math.sin(seedBase + bi * 12.73) * 43758.5453;
            const frac = hRand - Math.floor(hRand);
            const hRand2 = Math.sin(seedBase + bi * 29.19) * 19384.231;
            const frac2 = hRand2 - Math.floor(hRand2);

            const tY = (bi + 0.5) / boardCount;
            // Bounded vertical jitter + bounded tilt guarantee adjacent planks NEVER intersect
            const py = WINDOW_SILL_TOP + 0.12 + tY * (openH - 0.24) + (frac - 0.5) * 0.032;
            const tiltZ = (frac2 - 0.5) * 0.085; // Subtle irregular nailed angle (±2.4°)
            const latShift = (frac - 0.5) * 0.08;
            const depthStagger = (bi % 2) * 0.008; // Alternating outward offset eliminates any coplanar z-fighting

            const boardGrp = new THREE.Group();
            const plank = new THREE.Mesh(plankGeo, woodPlankMat);
            plank.castShadow = true;
            plank.receiveShadow = true;
            boardGrp.add(plank);

            // 2 nails on each end of the plank
            for (const nx of [-plankLen * 0.43, plankLen * 0.43]) {
              for (const ny of [-0.04, 0.04]) {
                const nail = new THREE.Mesh(nailGeo, nailMat);
                nail.position.set(nx, ny, outSign * (plankT * 0.5 + 0.004));
                boardGrp.add(nail);
              }
            }

            if (isHoriz) {
              boardGrp.position.set(
                bx + latShift,
                py,
                bz + outSign * (thick * 0.5 + plankT * 0.5 + 0.006 + depthStagger),
              );
              boardGrp.rotation.z = tiltZ;
            } else {
              boardGrp.position.set(
                bx + outSign * (thick * 0.5 + plankT * 0.5 + 0.006 + depthStagger),
                py,
                bz + latShift,
              );
              boardGrp.rotation.y = Math.PI / 2;
              boardGrp.rotation.z = tiltZ;
            }
            group.add(boardGrp);
          }
        }
      }
    }
  }

  // Vertical concrete construction pillars ("pilares") terminating flush into the horizontal top ring beam + exposed rebar
  {
    const pillarSpots: Array<{ x: number; z: number; height: number; rebarBaseY: number; rebarH: number }> = [];
    const hasWallAt = (cc: number, rr: number) =>
      rr >= 0 && rr < rows && cc >= 0 && cc < cols && isWallCell(grid[rr][cc]);

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const cell = grid[r][c];
        // Exposed rebar & concrete pillars ONLY on tall full walls (1 & 4, never on low half-walls!)
        if (cell !== 1 && cell !== 4) continue;
        const hasW = hasWallAt(c - 1, r);
        const hasE = hasWallAt(c + 1, r);
        const hasN = hasWallAt(c, r - 1);
        const hasS = hasWallAt(c, r + 1);
        const nCount = (hasW ? 1 : 0) + (hasE ? 1 : 0) + (hasN ? 1 : 0) + (hasS ? 1 : 0);
        const isJunction = (hasW || hasE) && (hasN || hasS);
        const isEnd = nCount <= 1;
        const isPeriodic = (c + r) % 2 === 0;
        if (isJunction || isEnd || isPeriodic) {
          const { x, z } = cellToWorld(c, r);
          const hJitter = ((c * 19 + r * 37) % 5) * 0.08;
          // Pillar rises cleanly to WALL_HEIGHT so it meets the flush horizontal top ring beam with zero overlap!
          pillarSpots.push({
            x,
            z,
            height: WALL_HEIGHT,
            rebarBaseY: WALL_HEIGHT + BEAM_HEIGHT,
            rebarH: 0.65 + hJitter,
          });
        }
      }
    }

    if (pillarSpots.length > 0) {
      // 1 InstancedMesh for all vertical concrete pillars (matches PILLAR_SIZE & pillarMat of horizontal ring beams!)
      const pillarGeo = new THREE.BoxGeometry(PILLAR_SIZE, 1, PILLAR_SIZE);
      const pPos = pillarGeo.attributes.position;
      const pUv = pillarGeo.attributes.uv;
      for (let i = 0; i < pPos.count; i++) {
        const face = Math.floor(i / 4);
        const px = pPos.getX(i);
        const py = pPos.getY(i) + 0.5;
        const pz = pPos.getZ(i);
        if (face === 0 || face === 1) pUv.setXY(i, (pz + PILLAR_SIZE * 0.5) / CONCRETE_TILE_M, (py * WALL_HEIGHT) / CONCRETE_TILE_M);
        else if (face === 4 || face === 5) pUv.setXY(i, (px + PILLAR_SIZE * 0.5) / CONCRETE_TILE_M, (py * WALL_HEIGHT) / CONCRETE_TILE_M);
        else pUv.setXY(i, (px + PILLAR_SIZE * 0.5) / CONCRETE_TILE_M, (pz + PILLAR_SIZE * 0.5) / CONCRETE_TILE_M);
      }
      pUv.needsUpdate = true;
      const pillarInst = new THREE.InstancedMesh(pillarGeo, pillarMat, pillarSpots.length);
      pillarInst.castShadow = true;
      pillarInst.receiveShadow = true;

      // Also add corner cap nodes at top of junctions so ring beams always close cleanly over pillar tops
      const nodeGeo = new THREE.BoxGeometry(PILLAR_SIZE + 0.002, BEAM_HEIGHT + 0.002, PILLAR_SIZE + 0.002);
      const tallPillars = pillarSpots.filter((p) => p.height >= WALL_HEIGHT - 0.1);
      const nodeInst =
        tallPillars.length > 0
          ? new THREE.InstancedMesh(nodeGeo, pillarMat, tallPillars.length)
          : null;
      if (nodeInst) {
        nodeInst.castShadow = true;
        nodeInst.receiveShadow = true;
      }

      const verticalRods: Array<{ x: number; y: number; z: number; h: number }> = [];
      const stirrupBars: Array<{ x: number; y: number; z: number; rotY: number }> = [];
      const rodOff = 0.09;

      let nodeIdx = 0;
      pillarSpots.forEach((p, idx) => {
        dummy.position.set(p.x, p.height * 0.5, p.z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(1, p.height, 1);
        dummy.updateMatrix();
        pillarInst.setMatrixAt(idx, dummy.matrix);

        if (nodeInst && p.height >= WALL_HEIGHT - 0.1) {
          dummy.position.set(p.x, WALL_HEIGHT + BEAM_HEIGHT * 0.5, p.z);
          dummy.rotation.set(0, 0, 0);
          dummy.scale.set(1, 1, 1);
          dummy.updateMatrix();
          nodeInst.setMatrixAt(nodeIdx++, dummy.matrix);
        }

        for (const sx of [-rodOff, rodOff]) {
          for (const sz of [-rodOff, rodOff]) {
            verticalRods.push({
              x: p.x + sx,
              y: p.rebarBaseY + p.rebarH * 0.5 - 0.03,
              z: p.z + sz,
              h: p.rebarH,
            });
          }
        }

        const rings = p.rebarH > 0.5 ? [0.18, 0.42, 0.64] : [0.15];
        for (const ry of rings) {
          if (ry >= p.rebarH - 0.06) continue;
          const sy = p.rebarBaseY + ry;
          stirrupBars.push(
            { x: p.x, y: sy, z: p.z - rodOff, rotY: 0 },
            { x: p.x, y: sy, z: p.z + rodOff, rotY: 0 },
            { x: p.x - rodOff, y: sy, z: p.z, rotY: Math.PI / 2 },
            { x: p.x + rodOff, y: sy, z: p.z, rotY: Math.PI / 2 },
          );
        }
      });

      pillarInst.instanceMatrix.needsUpdate = true;
      pillarInst.computeBoundingSphere();
      group.add(pillarInst);
      wallMeshes.push(pillarInst);
      disposables.push(pillarGeo);

      if (nodeInst) {
        nodeInst.instanceMatrix.needsUpdate = true;
        nodeInst.computeBoundingSphere();
        group.add(nodeInst);
        disposables.push(nodeGeo);
      } else {
        nodeGeo.dispose();
      }

      if (verticalRods.length > 0) {
        const rodGeo = new THREE.CylinderGeometry(0.011, 0.011, 1, 6);
        const rodInst = new THREE.InstancedMesh(rodGeo, rebarMat, verticalRods.length);
        rodInst.castShadow = true;
        verticalRods.forEach((r, idx) => {
          dummy.position.set(r.x, r.y, r.z);
          dummy.rotation.set(0, 0, 0);
          dummy.scale.set(1, r.h, 1);
          dummy.updateMatrix();
          rodInst.setMatrixAt(idx, dummy.matrix);
        });
        rodInst.instanceMatrix.needsUpdate = true;
        rodInst.computeBoundingSphere();
        group.add(rodInst);
        disposables.push(rodGeo);
      }

      if (stirrupBars.length > 0) {
        const stirrupGeo = new THREE.BoxGeometry(rodOff * 2 + 0.02, 0.012, 0.012);
        const stirrupInst = new THREE.InstancedMesh(stirrupGeo, rebarMat, stirrupBars.length);
        stirrupBars.forEach((s, idx) => {
          dummy.position.set(s.x, s.y, s.z);
          dummy.rotation.set(0, s.rotY, 0);
          dummy.scale.set(1, 1, 1);
          dummy.updateMatrix();
          stirrupInst.setMatrixAt(idx, dummy.matrix);
        });
        stirrupInst.instanceMatrix.needsUpdate = true;
        stirrupInst.computeBoundingSphere();
        group.add(stirrupInst);
        disposables.push(stirrupGeo);
      }
    }
  }

  // Half-height slim red clay brick walls (0.46m thick, 1.54m top — world-space UVs + floor-cement cap & rodapé!)
  if (halfCoords.length > 0) {
    for (const { c, r } of halfCoords) {
      const boxes = getHalfWallBoxes(c, r, grid);
      boxes.forEach((b, segIdx) => {
        const bw = b.maxX - b.minX;
        const bd = b.maxZ - b.minZ;
        const bx = (b.minX + b.maxX) * 0.5;
        const bz = (b.minZ + b.maxZ) * 0.5;
        const zFightFix = segIdx > 0 ? 0.002 : 0;

        const wGeo = createWorldUVBox(
          bx,
          HALF_WALL_HEIGHT * 0.5,
          bz,
          bw - zFightFix,
          HALF_WALL_HEIGHT,
          bd - zFightFix,
          CELL_SIZE,
          WALL_HEIGHT,
          true,
        );
        const wMesh = new THREE.Mesh(wGeo, wallMat);
        wMesh.position.set(bx, HALF_WALL_HEIGHT * 0.5, bz);
        wMesh.castShadow = true;
        wMesh.receiveShadow = true;

        const cGeo = createWorldUVBox(
          bx,
          HALF_WALL_HEIGHT,
          bz,
          bw + 0.06 - zFightFix,
          0.1,
          bd + 0.06 - zFightFix,
          CONCRETE_TILE_M,
          CONCRETE_TILE_M,
          false,
        );
        const cMesh = new THREE.Mesh(cGeo, sillMat);
        cMesh.position.set(bx, HALF_WALL_HEIGHT, bz);
        cMesh.castShadow = true;
        cMesh.receiveShadow = true;

        const pGeo = createWorldUVBox(
          bx,
          0.09,
          bz,
          bw + 0.04 - zFightFix,
          0.18,
          bd + 0.04 - zFightFix,
          CONCRETE_TILE_M,
          CONCRETE_TILE_M,
          false,
        );
        const pMesh = new THREE.Mesh(pGeo, plinthMat);
        pMesh.position.set(bx, 0.09, bz);
        pMesh.receiveShadow = true;

        group.add(wMesh, cMesh, pMesh);
        wallMeshes.push(wMesh);
      });
    }
  }
  void BEAM_EXTRA;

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

    let disposed = false;
    disposables.push({
      dispose: () => {
        disposed = true;
      },
    });

    loadBarTableTemplate().then((template) => {
      if (disposed || !template) return;
      CRATE_WORKBENCHES.forEach((sp) => {
        const table = template.clone(true);
        table.position.set(sp.x, 0, sp.z);
        table.rotation.set(0, sp.rotY, 0);
        table.scale.setScalar(sp.size);
        benchHolder.add(table);
      });
    });
  }

  // 5. Outer Perimeter Boundary Wall along the outer edge of the sidewalk (taller than house + pillars + rebar + colored glass shards!)
  {
    const OUTER_WALL_HEIGHT = WALL_HEIGHT + 0.85; // ~5.05m (slightly taller than the 4.2m house)
    const OUTER_THICK = 0.38;
    const OUTER_PILLAR = 0.44;
    const padOut = 1.85;
    const minX = -padOut;
    const maxX = worldW + padOut;
    const minZ = -padOut;
    const maxZ = worldD + padOut;
    const spanX = maxX - minX;
    const spanZ = maxZ - minZ;
    const midX = (minX + maxX) * 0.5;
    const midZ = (minZ + maxZ) * 0.5;

    const outerSegments: Array<{ bx: number; bz: number; bw: number; bd: number; isHoriz: boolean }> = [
      { bx: midX, bz: minZ, bw: spanX + OUTER_THICK, bd: OUTER_THICK, isHoriz: true },
      { bx: midX, bz: maxZ, bw: spanX + OUTER_THICK, bd: OUTER_THICK, isHoriz: true },
      { bx: minX, bz: midZ, bw: OUTER_THICK, bd: spanZ - OUTER_THICK, isHoriz: false },
      { bx: maxX, bz: midZ, bw: OUTER_THICK, bd: spanZ - OUTER_THICK, isHoriz: false },
    ];

    for (const seg of outerSegments) {
      // Main brick perimeter wall
      const wGeo = createWorldUVBox(
        seg.bx,
        OUTER_WALL_HEIGHT * 0.5,
        seg.bz,
        seg.bw,
        OUTER_WALL_HEIGHT,
        seg.bd,
        CELL_SIZE,
        WALL_HEIGHT,
        true,
      );
      const wMesh = new THREE.Mesh(wGeo, wallMat);
      wMesh.position.set(seg.bx, OUTER_WALL_HEIGHT * 0.5, seg.bz);
      wMesh.castShadow = true;
      wMesh.receiveShadow = true;

      // Flush top concrete ring beam
      const beamY = OUTER_WALL_HEIGHT + BEAM_HEIGHT * 0.5;
      const beamGeo = createWorldUVBox(
        seg.bx,
        beamY,
        seg.bz,
        seg.isHoriz ? seg.bw + 0.06 : OUTER_PILLAR,
        BEAM_HEIGHT,
        seg.isHoriz ? OUTER_PILLAR : seg.bd + 0.06,
        CONCRETE_TILE_M,
        CONCRETE_TILE_M,
        false,
      );
      const beamMesh = new THREE.Mesh(beamGeo, pillarMat);
      beamMesh.position.set(seg.bx, beamY, seg.bz);
      beamMesh.castShadow = true;
      beamMesh.receiveShadow = true;

      // Floor-cement base rodapé
      const plinthGeo = createWorldUVBox(
        seg.bx,
        0.12,
        seg.bz,
        seg.isHoriz ? seg.bw + 0.04 : OUTER_THICK + 0.04,
        0.24,
        seg.isHoriz ? OUTER_THICK + 0.04 : seg.bd + 0.04,
        CONCRETE_TILE_M,
        CONCRETE_TILE_M,
        false,
      );
      const plinthMesh = new THREE.Mesh(plinthGeo, plinthMat);
      plinthMesh.position.set(seg.bx, 0.12, seg.bz);
      plinthMesh.receiveShadow = true;

      // Rough mortar bed on top of outer wall holding the broken glass shards
      const mortarY = OUTER_WALL_HEIGHT + BEAM_HEIGHT + 0.03;
      const mortarGeo = createWorldUVBox(
        seg.bx,
        mortarY,
        seg.bz,
        seg.isHoriz ? seg.bw : 0.24,
        0.065,
        seg.isHoriz ? 0.24 : seg.bd,
        CONCRETE_TILE_M,
        CONCRETE_TILE_M,
        false,
      );
      const mortarMesh = new THREE.Mesh(mortarGeo, plinthMat);
      mortarMesh.position.set(seg.bx, mortarY, seg.bz);

      group.add(wMesh, beamMesh, plinthMesh, mortarMesh);
      wallMeshes.push(wMesh);
    }

    // Spaced vertical concrete pillars + exposed rebar along the outer perimeter wall
    const outerPillars: Array<{ x: number; z: number; rebarH: number }> = [];
    const pillarStep = CELL_SIZE * 2; // Every 7.6m
    for (let x = minX; x <= maxX + 0.01; x += pillarStep) {
      const cx = Math.min(maxX, x);
      outerPillars.push({ x: cx, z: minZ, rebarH: 0.72 + (Math.round(cx) % 3) * 0.09 });
      outerPillars.push({ x: cx, z: maxZ, rebarH: 0.74 + (Math.round(cx + 1) % 3) * 0.09 });
    }
    for (let z = minZ + pillarStep; z < maxZ - 0.5; z += pillarStep) {
      outerPillars.push({ x: minX, z, rebarH: 0.72 + (Math.round(z) % 3) * 0.09 });
      outerPillars.push({ x: maxX, z, rebarH: 0.75 + (Math.round(z + 2) % 3) * 0.09 });
    }

    if (outerPillars.length > 0) {
      const pGeo = new THREE.BoxGeometry(OUTER_PILLAR, OUTER_WALL_HEIGHT, OUTER_PILLAR);
      const pInst = new THREE.InstancedMesh(pGeo, pillarMat, outerPillars.length);
      pInst.castShadow = true;
      pInst.receiveShadow = true;

      const rods: Array<{ x: number; y: number; z: number; h: number }> = [];
      const stirrups: Array<{ x: number; y: number; z: number; rotY: number }> = [];
      const rOff = 0.095;
      const baseTop = OUTER_WALL_HEIGHT + BEAM_HEIGHT;

      outerPillars.forEach((p, idx) => {
        dummy.position.set(p.x, OUTER_WALL_HEIGHT * 0.5, p.z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        pInst.setMatrixAt(idx, dummy.matrix);

        for (const sx of [-rOff, rOff]) {
          for (const sz of [-rOff, rOff]) {
            rods.push({ x: p.x + sx, y: baseTop + p.rebarH * 0.5 - 0.03, z: p.z + sz, h: p.rebarH });
          }
        }
        for (const ry of [0.18, 0.44]) {
          if (ry >= p.rebarH - 0.06) continue;
          const sy = baseTop + ry;
          stirrups.push(
            { x: p.x, y: sy, z: p.z - rOff, rotY: 0 },
            { x: p.x, y: sy, z: p.z + rOff, rotY: 0 },
            { x: p.x - rOff, y: sy, z: p.z, rotY: Math.PI / 2 },
            { x: p.x + rOff, y: sy, z: p.z, rotY: Math.PI / 2 },
          );
        }
      });
      pInst.instanceMatrix.needsUpdate = true;
      pInst.computeBoundingSphere();
      group.add(pInst);
      disposables.push(pGeo);

      const rodGeo = new THREE.CylinderGeometry(0.011, 0.011, 1, 6);
      const rodInst = new THREE.InstancedMesh(rodGeo, rebarMat, rods.length);
      rods.forEach((r, i) => {
        dummy.position.set(r.x, r.y, r.z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(1, r.h, 1);
        dummy.updateMatrix();
        rodInst.setMatrixAt(i, dummy.matrix);
      });
      rodInst.instanceMatrix.needsUpdate = true;
      rodInst.computeBoundingSphere();
      group.add(rodInst);
      disposables.push(rodGeo);

      const stGeo = new THREE.BoxGeometry(rOff * 2 + 0.02, 0.012, 0.012);
      const stInst = new THREE.InstancedMesh(stGeo, rebarMat, stirrups.length);
      stirrups.forEach((s, i) => {
        dummy.position.set(s.x, s.y, s.z);
        dummy.rotation.set(0, s.rotY, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        stInst.setMatrixAt(i, dummy.matrix);
      });
      stInst.instanceMatrix.needsUpdate = true;
      stInst.computeBoundingSphere();
      group.add(stInst);
      disposables.push(stGeo);
    }

    // Colored broken bottle glass shards ("cacos de vidro") embedded along the entire top of the outer perimeter wall!
    {
      const shardGeo = new THREE.ConeGeometry(0.075, 0.22, 3, 1);
      shardGeo.scale(1.0, 1.0, 0.22); // Flatten into a sharp jagged glass shard
      const shardMat = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        roughness: 0.12,
        metalness: 0.18,
        transparent: true,
        opacity: 0.86,
        side: THREE.DoubleSide,
      });

      const glassPalette = [
        0x2e8b38, // Bottle green
        0x4caf50, // Bright emerald glass
        0xb85c14, // Beer amber/brown
        0xd98a1c, // Golden amber
        0xcfe8e0, // Clear pale sea-glass
        0x1f6e3a, // Deep green
        0x8a4110, // Dark brown bottle
      ];

      let gSeed = 918273;
      const gRand = () => {
        gSeed = (gSeed * 16807) % 2147483647;
        return (gSeed - 1) / 2147483646;
      };

      const shards: Array<{
        x: number;
        y: number;
        z: number;
        rx: number;
        ry: number;
        rz: number;
        sx: number;
        sy: number;
        col: number;
      }> = [];
      const shardBaseY = OUTER_WALL_HEIGHT + BEAM_HEIGHT + 0.10;
      const step = 0.42;

      const addRun = (x0: number, z0: number, x1: number, z1: number) => {
        const dist = Math.hypot(x1 - x0, z1 - z0);
        const count = Math.floor(dist / step);
        const ux = (x1 - x0) / dist;
        const uz = (z1 - z0) / dist;
        const nx = -uz;
        const nz = ux;
        for (let i = 1; i < count; i++) {
          const t = (i + (gRand() - 0.5) * 0.65) * step;
          const lat = (gRand() - 0.5) * 0.16;
          shards.push({
            x: x0 + ux * t + nx * lat,
            y: shardBaseY + (gRand() - 0.35) * 0.035,
            z: z0 + uz * t + nz * lat,
            rx: (gRand() - 0.5) * 0.55,
            ry: gRand() * Math.PI * 2,
            rz: (gRand() - 0.5) * 0.55,
            sx: 0.72 + gRand() * 0.85,
            sy: 0.75 + gRand() * 0.95,
            col: glassPalette[Math.floor(gRand() * glassPalette.length)],
          });
        }
      };

      addRun(minX, minZ, maxX, minZ);
      addRun(minX, maxZ, maxX, maxZ);
      addRun(minX, minZ, minX, maxZ);
      addRun(maxX, minZ, maxX, maxZ);

      const shardInst = new THREE.InstancedMesh(shardGeo, shardMat, shards.length);
      const tint = new THREE.Color();
      shards.forEach((s, i) => {
        dummy.position.set(s.x, s.y, s.z);
        dummy.rotation.set(s.rx, s.ry, s.rz);
        dummy.scale.set(s.sx, s.sy, 1);
        dummy.updateMatrix();
        shardInst.setMatrixAt(i, dummy.matrix);
        tint.setHex(s.col);
        shardInst.setColorAt(i, tint);
      });
      shardInst.instanceMatrix.needsUpdate = true;
      if (shardInst.instanceColor) shardInst.instanceColor.needsUpdate = true;
      shardInst.computeBoundingSphere();
      group.add(shardInst);
      disposables.push(shardGeo, shardMat);
    }
  }

  // Sky dome is now managed globally by AtmosphereController (physical Sky + clouds + night starfield & 3D moon)

  if (isFreePlay && ENABLE_CONSTRUCTION_PROPS) {
    const props = buildConstructionPropsGeometry(textures);
    group.add(props.group);
    disposables.push(props);
  }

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
  allowInteriorWindows = false,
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
      if (cell === 3 && allowInteriorWindows && r > 0 && r < rows - 1 && c > 0 && c < cols - 1) {
        continue;
      }

      const boxes: HalfWallAABB[] =
        cell === 2
          ? getHalfWallBoxes(c, r, grid)
          : getWallBoxes(c, r, grid, WALL_THICKNESS);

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

/** Fast point-in-wall check for dart projectile flight (respects thin walls, half-walls, and open windows!) */
export function isPointInsideWall(
  x: number,
  y: number,
  z: number,
  grid: number[][] = MAZE_GRID,
): boolean {
  if (y < 0) return false;
  const c = Math.floor(x / CELL_SIZE);
  const r = Math.floor(z / CELL_SIZE);
  if (r < 0 || r >= grid.length || c < 0 || c >= grid[0].length) return y <= WALL_HEIGHT + 0.2;
  const cell = grid[r][c];
  if (cell === 1 || cell === 3 || cell === 4) {
    if (y > WALL_HEIGHT + 0.2) return false;
    const boxes = getWallBoxes(c, r, grid, WALL_THICKNESS);
    for (const b of boxes) {
      if (x >= b.minX && x <= b.maxX && z >= b.minZ && z <= b.maxZ) {
        if (cell === 3 && y > WINDOW_SILL_TOP + 0.01 && y < WINDOW_LINTEL_BOTTOM - 0.01) {
          const isHoriz = b.maxX - b.minX >= b.maxZ - b.minZ;
          const cx = (c + 0.5) * CELL_SIZE;
          const cz = (r + 0.5) * CELL_SIZE;
          const halfWin = WINDOW_OPENING_WIDTH * 0.5;
          if (isHoriz ? Math.abs(x - cx) < halfWin : Math.abs(z - cz) < halfWin) {
            return false;
          }
        }
        return true;
      }
    }
    return false;
  }
  if (cell === 2) {
    if (y > HALF_WALL_TOP) return false;
    const boxes = getHalfWallBoxes(c, r, grid);
    for (const b of boxes) {
      if (x >= b.minX && x <= b.maxX && z >= b.minZ && z <= b.maxZ) return true;
    }
    return false;
  }
  if (grid === FREE_MAZE_GRID && ENABLE_CONSTRUCTION_PROPS && isPointInsideConstructionProp(x, y, z)) {
    return true;
  }
  return false;
}

export interface VaultCandidate {
  kind: 'half_wall' | 'window';
  endX: number;
  endZ: number;
  obstacleTopY: number;
}

/**
 * Checks whether the player at (px, pz) looking along (forwardX, forwardZ) is directly facing
 * a vaultable interior half-wall (cell === 2) or window opening (cell === 3) within short range.
 * Returns the clean landing coordinates on the opposite side, or null if vaulting is not valid.
 */
export function findVaultCandidate(
  px: number,
  pz: number,
  forwardX: number,
  forwardZ: number,
  grid: number[][],
): VaultCandidate | null {
  const rows = grid.length;
  const cols = grid[0].length;
  const pc = Math.floor(px / CELL_SIZE);
  const pr = Math.floor(pz / CELL_SIZE);

  let best: (VaultCandidate & { dist: number }) | null = null;

  for (let r = Math.max(1, pr - 1); r <= Math.min(rows - 2, pr + 1); r++) {
    for (let c = Math.max(1, pc - 1); c <= Math.min(cols - 2, pc + 1); c++) {
      const cell = grid[r][c];
      if (cell !== 2 && cell !== 3) continue;

      const boxes =
        cell === 2 ? getHalfWallBoxes(c, r, grid) : getWallBoxes(c, r, grid, WALL_THICKNESS);
      const cellCenter = cellToWorld(c, r);

      for (const b of boxes) {
        const bw = b.maxX - b.minX;
        const bd = b.maxZ - b.minZ;
        const isHoriz = bw >= bd;
        const wallCx = (b.minX + b.maxX) * 0.5;
        const wallCz = (b.minZ + b.maxZ) * 0.5;

        // Lateral alignment check along the wall
        const latOffset = isHoriz ? Math.abs(px - wallCx) : Math.abs(pz - wallCz);
        const maxLat =
          cell === 3
            ? Math.min(WINDOW_OPENING_WIDTH * 0.46, (isHoriz ? bw : bd) * 0.44)
            : (isHoriz ? bw : bd) * 0.5;
        if (latOffset > maxLat) continue;

        // Perpendicular distance from player to the wall face
        const halfThick = (isHoriz ? bd : bw) * 0.5;
        const signedPerp = isHoriz ? pz - wallCz : px - wallCx;
        const distToFace = Math.abs(signedPerp) - halfThick;
        if (distToFace < -0.15 || distToFace > 1.38) continue;

        // Normal pointing FROM player INTO the wall
        const sideSign = signedPerp >= 0 ? -1 : 1;
        const toWallX = isHoriz ? 0 : sideSign;
        const toWallZ = isHoriz ? sideSign : 0;

        // Player MUST be facing the wall/window ("de frente")
        const facingDot = forwardX * toWallX + forwardZ * toWallZ;
        if (facingDot < 0.62) continue;

        // Compute clean landing spot cleanly past the opposite face of the thin wall/window
        const clearDist = halfThick + 0.82;
        const endX = isHoriz
          ? cell === 3
            ? THREE.MathUtils.clamp(px, cellCenter.x - 0.55, cellCenter.x + 0.55)
            : px
          : wallCx + toWallX * clearDist;
        const endZ = isHoriz
          ? wallCz + toWallZ * clearDist
          : cell === 3
            ? THREE.MathUtils.clamp(pz, cellCenter.z - 0.55, cellCenter.z + 0.55)
            : pz;

        // Ensure landing spot stays inside the inner house bounds and does NOT land inside any solid wall box!
        const minInside = CELL_SIZE * 0.65;
        const maxInsideX = (cols - 0.65) * CELL_SIZE;
        const maxInsideZ = (rows - 0.65) * CELL_SIZE;
        if (endX < minInside || endX > maxInsideX || endZ < minInside || endZ > maxInsideZ) continue;
        if (isPointInsideWall(endX, 0.75, endZ, grid)) continue;

        if (!best || distToFace < best.dist) {
          best = {
            kind: cell === 3 ? 'window' : 'half_wall',
            endX,
            endZ,
            obstacleTopY: cell === 3 ? WINDOW_SILL_TOP + 0.08 : HALF_WALL_TOP,
            dist: distToFace,
          };
        }
      }
    }
  }

  return best ? { kind: best.kind, endX: best.endX, endZ: best.endZ, obstacleTopY: best.obstacleTopY } : null;
}
