import * as THREE from 'three';
import type { ProceduralTextures } from './textures';

/**
 * Master toggle for all modular construction props on the construction map
 * (Modo Livre & Invasão Robótica). Set to `false` or remove this module import
 * to cleanly disable/remove every prop and its colliders.
 */
export const ENABLE_CONSTRUCTION_PROPS = true;

const GRID_CELL_SIZE = 3.8;

export type ConstructionPropKind =
  | 'rubble_pile'
  | 'sand_pile'
  | 'pebble_pile'
  | 'cement_volcano'
  | 'wheelbarrow';

export interface ConstructionPropPlacement {
  id: string;
  kind: ConstructionPropKind;
  col: number;
  row: number;
  ox: number;
  oz: number;
  rotY: number;
  scale?: number;
  /** Wheelbarrow only: true = leaning upright against a wall; false = resting on floor */
  upright?: boolean;
  /** Wheelbarrow only: optional small sand/mortar load inside the tray */
  loaded?: boolean;
}

export interface ConstructionPropBox {
  x: number;
  z: number;
  halfW: number;
  halfD: number;
  topY: number;
  rotY: number;
}

function seededRand(seed: number) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function propCellToWorld(col: number, row: number): { x: number; z: number } {
  return {
    x: (col + 0.5) * GRID_CELL_SIZE,
    z: (row + 0.5) * GRID_CELL_SIZE,
  };
}

/**
 * Curated placements in FREE_MAZE_GRID (17x17):
 * - Sand, pebble & brick-rubble piles sit near wall corners (rooms, corridors & central courtyard).
 * - Cement mortar volcanos sit in the central area of rooms and the central courtyard.
 * - Wheelbarrows sit near cement volcanos or upright against walls.
 */
export const CONSTRUCTION_PROP_PLACEMENTS: ReadonlyArray<ConstructionPropPlacement> = [
  // --- Wall-corner piles (rooms & corridors) ---
  { id: 'sand-nw', kind: 'sand_pile', col: 6, row: 1, ox: 0.88, oz: -0.88, rotY: 0.4, scale: 1.0 },
  { id: 'rubble-nw', kind: 'rubble_pile', col: 4, row: 3, ox: -0.88, oz: 0.88, rotY: 1.15, scale: 1.02 },
  { id: 'pebble-ne', kind: 'pebble_pile', col: 10, row: 1, ox: -0.88, oz: -0.88, rotY: 2.1, scale: 1.0 },
  { id: 'sand-ne', kind: 'sand_pile', col: 12, row: 3, ox: 0.88, oz: 0.88, rotY: -0.7, scale: 0.95 },
  { id: 'pebble-sw', kind: 'pebble_pile', col: 4, row: 15, ox: -0.88, oz: 0.88, rotY: 0.8, scale: 1.02 },
  { id: 'rubble-sw', kind: 'rubble_pile', col: 6, row: 13, ox: 0.88, oz: -0.88, rotY: 2.45, scale: 0.96 },
  { id: 'sand-se', kind: 'sand_pile', col: 10, row: 13, ox: -0.88, oz: -0.88, rotY: 1.75, scale: 1.0 },
  { id: 'rubble-se', kind: 'rubble_pile', col: 10, row: 15, ox: -0.88, oz: 0.88, rotY: -1.35, scale: 1.0 },
  { id: 'rubble-w', kind: 'rubble_pile', col: 1, row: 5, ox: -0.88, oz: -0.88, rotY: 0.55, scale: 0.96 },
  { id: 'pebble-e', kind: 'pebble_pile', col: 15, row: 11, ox: 0.88, oz: 0.88, rotY: 2.8, scale: 0.96 },

  // --- Central Courtyard (Pátio Central) wall-corner piles ---
  { id: 'sand-patio', kind: 'sand_pile', col: 10, row: 7, ox: 0.85, oz: -0.85, rotY: 0.9, scale: 1.08 },
  { id: 'pebble-patio', kind: 'pebble_pile', col: 6, row: 9, ox: -0.85, oz: 0.85, rotY: 1.9, scale: 1.06 },
  { id: 'rubble-patio', kind: 'rubble_pile', col: 9, row: 7, ox: 0.82, oz: -0.86, rotY: -0.5, scale: 1.04 },

  // --- Cement mortar volcanos (central in rooms & central courtyard) ---
  { id: 'cement-nw', kind: 'cement_volcano', col: 5, row: 2, ox: 0.0, oz: 0.0, rotY: 0.35, scale: 0.96 },
  { id: 'cement-ne', kind: 'cement_volcano', col: 11, row: 2, ox: 0.0, oz: 0.0, rotY: 1.4, scale: 0.96 },
  { id: 'cement-sw', kind: 'cement_volcano', col: 5, row: 14, ox: 0.0, oz: 0.0, rotY: 2.2, scale: 0.96 },
  { id: 'cement-se', kind: 'cement_volcano', col: 11, row: 14, ox: 0.0, oz: 0.0, rotY: -0.8, scale: 0.96 },
  { id: 'cement-patio', kind: 'cement_volcano', col: 8, row: 8, ox: 1.52, oz: 0.0, rotY: 0.6, scale: 1.12 },

  // --- Wheelbarrows (near cement volcanos + upright against walls) ---
  { id: 'wb-patio', kind: 'wheelbarrow', col: 7, row: 8, ox: 0.35, oz: 0.95, rotY: 0.48, upright: false, loaded: true },
  { id: 'wb-nw', kind: 'wheelbarrow', col: 5, row: 3, ox: 0.88, oz: 0.12, rotY: -0.95, upright: false, loaded: false },
  { id: 'wb-se', kind: 'wheelbarrow', col: 11, row: 13, ox: -0.85, oz: -0.25, rotY: 2.15, upright: false, loaded: true },
  { id: 'wb-wall-nw', kind: 'wheelbarrow', col: 6, row: 2, ox: 1.42, oz: 0.35, rotY: -Math.PI / 2, upright: true },
  { id: 'wb-wall-corr', kind: 'wheelbarrow', col: 4, row: 5, ox: -1.42, oz: 0.4, rotY: Math.PI / 2, upright: true },
  { id: 'wb-wall-sw', kind: 'wheelbarrow', col: 5, row: 15, ox: 0.85, oz: 1.42, rotY: Math.PI, upright: true },
];

function buildCollidersForPlacement(p: ConstructionPropPlacement): ConstructionPropBox[] {
  const base = propCellToWorld(p.col, p.row);
  const x = base.x + p.ox;
  const z = base.z + p.oz;
  const s = p.scale ?? 1.0;

  switch (p.kind) {
    case 'sand_pile':
    case 'pebble_pile':
    case 'rubble_pile':
      // Stepped 2-tier silhouette so the player can walk/jump up the slope naturally
      return [
        { x, z, halfW: 0.82 * s, halfD: 0.82 * s, topY: 0.32 * s, rotY: p.rotY },
        { x, z, halfW: 0.45 * s, halfD: 0.45 * s, topY: 0.64 * s, rotY: p.rotY },
      ];
    case 'cement_volcano':
      return [
        { x, z, halfW: 0.86 * s, halfD: 0.86 * s, topY: 0.3 * s, rotY: p.rotY },
        { x, z, halfW: 0.56 * s, halfD: 0.56 * s, topY: 0.56 * s, rotY: p.rotY },
      ];
    case 'wheelbarrow':
      if (p.upright) {
        return [{ x, z, halfW: 0.38, halfD: 0.32, topY: 1.28, rotY: p.rotY }];
      }
      return [{ x, z, halfW: 0.36, halfD: 0.68, topY: 0.72, rotY: p.rotY }];
  }
}

export const CONSTRUCTION_PROP_BOXES: ConstructionPropBox[] = ENABLE_CONSTRUCTION_PROPS
  ? CONSTRUCTION_PROP_PLACEMENTS.flatMap(buildCollidersForPlacement)
  : [];

export function getConstructionPropBoxes(): ConstructionPropBox[] {
  return ENABLE_CONSTRUCTION_PROPS ? CONSTRUCTION_PROP_BOXES : [];
}

/**
 * Fast point-in-prop check at exact geometry height `topY`.
 * Used for darts, robot lasers, and robot line-of-sight occlusion.
 */
export function isPointInsideConstructionProp(x: number, y: number, z: number): boolean {
  if (!ENABLE_CONSTRUCTION_PROPS || y < 0) return false;
  for (const b of CONSTRUCTION_PROP_BOXES) {
    if (y > b.topY) continue;
    const relX = x - b.x;
    const relZ = z - b.z;
    const cosR = Math.cos(-b.rotY);
    const sinR = Math.sin(-b.rotY);
    const localX = relX * cosR - relZ * sinR;
    const localZ = relX * sinR + relZ * cosR;
    if (Math.abs(localX) <= b.halfW && Math.abs(localZ) <= b.halfD) {
      return true;
    }
  }
  return false;
}

function positionHash(vx: number, vy: number, vz: number, seed: number): number {
  return (
    Math.sin(vx * 7.31 + vz * 11.73 + vy * 5.17 + seed * 0.37) * 0.6 +
    Math.cos(vx * 13.19 - vz * 6.71 + seed * 0.71) * 0.4
  );
}

function createOrganicMoundGeometry(
  radius: number,
  height: number,
  seed: number,
  flattenTop = false,
): THREE.BufferGeometry {
  const geo = new THREE.ConeGeometry(radius, height, 20, 5, false);
  geo.translate(0, height * 0.5, 0);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const vx = pos.getX(i);
    const vy = pos.getY(i);
    const vz = pos.getZ(i);
    const r = Math.hypot(vx, vz);
    const hRatio = Math.max(0, Math.min(1, vy / Math.max(0.01, height)));
    const n = positionHash(vx, vy, vz, seed);
    if (r > 0.001) {
      const radialJitter = 1 + n * 0.09 * (1 - hRatio * 0.45);
      pos.setX(i, vx * radialJitter);
      pos.setZ(i, vz * radialJitter);
    }
    if (flattenTop && hRatio > 0.72) {
      pos.setY(i, height * (0.72 + (hRatio - 0.72) * 0.42));
    } else if (vy > 0.02) {
      pos.setY(i, Math.max(0.01, vy + n * 0.025));
    }
  }
  geo.computeVertexNormals();
  return geo;
}

function buildSandPileMesh(
  sandMat: THREE.Material,
  seed: number,
  disposables: { dispose: () => void }[],
): THREE.Group {
  const g = new THREE.Group();
  const mainGeo = createOrganicMoundGeometry(0.92, 0.66, seed, false);
  disposables.push(mainGeo);
  const main = new THREE.Mesh(mainGeo, sandMat);
  main.castShadow = true;
  main.receiveShadow = true;
  g.add(main);

  // Low organic apron around base
  const skirtGeo = createOrganicMoundGeometry(1.06, 0.16, seed + 17, true);
  disposables.push(skirtGeo);
  const skirt = new THREE.Mesh(skirtGeo, sandMat);
  skirt.receiveShadow = true;
  g.add(skirt);
  return g;
}

function buildPebblePileMesh(
  pebbleMat: THREE.Material,
  rockMatA: THREE.Material,
  rockMatB: THREE.Material,
  seed: number,
  disposables: { dispose: () => void }[],
): THREE.Group {
  const g = new THREE.Group();
  const rand = seededRand(seed);

  const moundGeo = createOrganicMoundGeometry(0.9, 0.62, seed, true);
  disposables.push(moundGeo);
  const mound = new THREE.Mesh(moundGeo, pebbleMat);
  mound.castShadow = true;
  mound.receiveShadow = true;
  g.add(mound);

  // Stylized protruding river pebbles on the surface
  const rockGeo = new THREE.DodecahedronGeometry(0.11, 0);
  disposables.push(rockGeo);
  for (let i = 0; i < 16; i++) {
    const ang = (i / 16) * Math.PI * 2 + rand() * 0.35;
    const dist = 0.22 + rand() * 0.56;
    const y = (1 - dist / 0.92) * 0.48 + 0.04;
    const rock = new THREE.Mesh(rockGeo, i % 2 === 0 ? rockMatA : rockMatB);
    rock.position.set(Math.cos(ang) * dist, y, Math.sin(ang) * dist);
    rock.rotation.set(rand() * 3, rand() * 3, rand() * 3);
    rock.scale.set(0.8 + rand() * 0.7, 0.45 + rand() * 0.35, 0.75 + rand() * 0.65);
    rock.castShadow = true;
    rock.receiveShadow = true;
    g.add(rock);
  }
  return g;
}

function buildRubblePileMesh(
  concreteMat: THREE.Material,
  brickMat: THREE.Material,
  stoneMat: THREE.Material,
  seed: number,
  disposables: { dispose: () => void }[],
): THREE.Group {
  const g = new THREE.Group();
  const rand = seededRand(seed);

  // Base rubble mound
  const baseGeo = createOrganicMoundGeometry(0.92, 0.52, seed, true);
  disposables.push(baseGeo);
  const base = new THREE.Mesh(baseGeo, concreteMat);
  base.castShadow = true;
  base.receiveShadow = true;
  g.add(base);

  // Broken red-clay bricks & concrete chunks scattered over the mound
  const brickGeo = new THREE.BoxGeometry(0.24, 0.12, 0.14);
  const slabGeo = new THREE.BoxGeometry(0.26, 0.09, 0.22);
  disposables.push(brickGeo, slabGeo);

  for (let i = 0; i < 18; i++) {
    const ang = rand() * Math.PI * 2;
    const dist = 0.12 + rand() * 0.66;
    const y = Math.max(0.06, (1 - dist / 0.92) * 0.46 + rand() * 0.12);
    const isBrick = i % 3 !== 0;
    const mesh = new THREE.Mesh(
      isBrick ? brickGeo : slabGeo,
      isBrick ? brickMat : i % 2 === 0 ? concreteMat : stoneMat,
    );
    mesh.position.set(Math.cos(ang) * dist, y, Math.sin(ang) * dist);
    mesh.rotation.set((rand() - 0.5) * 1.1, rand() * Math.PI * 2, (rand() - 0.5) * 1.1);
    const sc = 0.78 + rand() * 0.48;
    mesh.scale.set(sc, sc * (0.8 + rand() * 0.35), sc);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    g.add(mesh);
  }
  return g;
}

function buildCementVolcanoMesh(
  dryMat: THREE.Material,
  wetMat: THREE.Material,
  seed: number,
  disposables: { dispose: () => void }[],
): THREE.Group {
  const g = new THREE.Group();
  const rand = seededRand(seed);

  // Cratered volcano profile via LatheGeometry
  const pts = [
    new THREE.Vector2(0.96, 0.0),
    new THREE.Vector2(0.76, 0.22),
    new THREE.Vector2(0.56, 0.54),
    new THREE.Vector2(0.49, 0.56),
    new THREE.Vector2(0.43, 0.38),
    new THREE.Vector2(0.02, 0.36),
  ];
  const ringGeo = new THREE.LatheGeometry(pts, 22);
  const pos = ringGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const vx = pos.getX(i);
    const vy = pos.getY(i);
    const vz = pos.getZ(i);
    const r = Math.hypot(vx, vz);
    if (r > 0.15 && vy > 0.02) {
      const n = positionHash(vx, vy, vz, seed);
      const jitter = 1 + n * 0.05;
      pos.setX(i, vx * jitter);
      pos.setZ(i, vz * jitter);
      if (vy > 0.45) {
        pos.setY(i, vy + n * 0.025);
      }
    }
  }
  ringGeo.computeVertexNormals();
  disposables.push(ringGeo);

  const ringMesh = new THREE.Mesh(ringGeo, dryMat);
  ringMesh.castShadow = true;
  ringMesh.receiveShadow = true;
  g.add(ringMesh);

  // Wet cement pool inside the crater
  const poolGeo = new THREE.CylinderGeometry(0.45, 0.45, 0.04, 20);
  disposables.push(poolGeo);
  const poolMesh = new THREE.Mesh(poolGeo, wetMat);
  poolMesh.position.y = 0.41;
  poolMesh.receiveShadow = true;
  g.add(poolMesh);

  return g;
}

function buildWheelbarrowMesh(
  metalMat: THREE.Material,
  frameMat: THREE.Material,
  redMat: THREE.Material,
  tireMat: THREE.Material,
  sandMat: THREE.Material,
  upright: boolean,
  loaded: boolean,
  disposables: { dispose: () => void }[],
): THREE.Group {
  const root = new THREE.Group();
  const rig = new THREE.Group();

  // Hollow open-top galvanized tray (caçamba aberta em cima)
  const trayGeo = new THREE.CylinderGeometry(0.44, 0.25, 0.28, 4, 1, true);
  trayGeo.rotateY(Math.PI / 4);
  trayGeo.scale(0.84, 1.0, 1.32);
  const trayBottomGeo = new THREE.BoxGeometry(0.3, 0.02, 0.48);
  const rimSideGeo = new THREE.BoxGeometry(0.032, 0.026, 0.84);
  const rimEndGeo = new THREE.BoxGeometry(0.56, 0.026, 0.032);
  disposables.push(trayGeo, trayBottomGeo, rimSideGeo, rimEndGeo);

  const tray = new THREE.Mesh(trayGeo, metalMat);
  tray.position.set(0, 0.52, -0.06);
  tray.castShadow = true;
  tray.receiveShadow = true;
  rig.add(tray);

  const trayBottom = new THREE.Mesh(trayBottomGeo, metalMat);
  trayBottom.position.set(0, 0.39, -0.06);
  trayBottom.receiveShadow = true;
  rig.add(trayBottom);

  for (const side of [-1, 1]) {
    const rimSide = new THREE.Mesh(rimSideGeo, metalMat);
    rimSide.position.set(side * 0.265, 0.66, -0.06);
    rig.add(rimSide);

    const rimEnd = new THREE.Mesh(rimEndGeo, metalMat);
    rimEnd.position.set(0, 0.66, -0.06 + side * 0.41);
    rig.add(rimEnd);
  }

  if (loaded && !upright) {
    const loadGeo = createOrganicMoundGeometry(0.32, 0.22, 919, true);
    disposables.push(loadGeo);
    const load = new THREE.Mesh(loadGeo, sandMat);
    load.position.set(0, 0.6, -0.06);
    load.scale.set(0.85, 1.0, 1.25);
    load.castShadow = true;
    rig.add(load);
  }

  // Tubular side rails + handles
  const railGeo = new THREE.CylinderGeometry(0.018, 0.018, 1.28, 8);
  railGeo.rotateX(Math.PI / 2);
  const gripGeo = new THREE.CylinderGeometry(0.025, 0.025, 0.16, 8);
  gripGeo.rotateX(Math.PI / 2);
  disposables.push(railGeo, gripGeo);

  for (const side of [-1, 1]) {
    const rail = new THREE.Mesh(railGeo, frameMat);
    rail.position.set(side * 0.23, 0.44, 0.12);
    rail.rotation.x = -0.22;
    rail.rotation.y = side * 0.09;
    rail.castShadow = true;
    rig.add(rail);

    const grip = new THREE.Mesh(gripGeo, redMat);
    grip.position.set(side * 0.28, 0.57, 0.69);
    grip.rotation.x = -0.22;
    grip.rotation.y = side * 0.09;
    grip.castShadow = true;
    rig.add(grip);
  }

  // Rear support legs
  const legGeo = new THREE.CylinderGeometry(0.016, 0.016, 0.44, 8);
  const crossbarGeo = new THREE.CylinderGeometry(0.015, 0.015, 0.46, 8);
  crossbarGeo.rotateZ(Math.PI / 2);
  disposables.push(legGeo, crossbarGeo);

  for (const side of [-1, 1]) {
    const leg = new THREE.Mesh(legGeo, frameMat);
    leg.position.set(side * 0.22, 0.22, 0.26);
    leg.rotation.x = 0.14;
    leg.castShadow = true;
    rig.add(leg);
  }
  const cross = new THREE.Mesh(crossbarGeo, frameMat);
  cross.position.set(0, 0.18, 0.27);
  rig.add(cross);

  // Front wheel (black rubber tire + red rim)
  const tireGeo = new THREE.TorusGeometry(0.15, 0.055, 8, 16);
  tireGeo.rotateY(Math.PI / 2);
  const hubGeo = new THREE.CylinderGeometry(0.11, 0.11, 0.07, 14);
  hubGeo.rotateZ(Math.PI / 2);
  disposables.push(tireGeo, hubGeo);

  const tire = new THREE.Mesh(tireGeo, tireMat);
  tire.position.set(0, 0.205, -0.56);
  tire.castShadow = true;
  rig.add(tire);

  const hub = new THREE.Mesh(hubGeo, redMat);
  hub.position.set(0, 0.205, -0.56);
  rig.add(hub);

  if (upright) {
    // Tip forward (-X) so the front wheel & tray nose rest on the floor and red handles point UP against the wall
    rig.rotation.x = -1.24;
    rig.position.set(0, 0.67, 0.08);
  }

  root.add(rig);
  return root;
}

export interface ConstructionPropsBuildResult {
  group: THREE.Group;
  dispose: () => void;
}

export function buildConstructionPropsGeometry(
  textures: ProceduralTextures,
): ConstructionPropsBuildResult {
  const group = new THREE.Group();
  const disposables: { dispose: () => void }[] = [];

  if (!ENABLE_CONSTRUCTION_PROPS) {
    return { group, dispose: () => {} };
  }

  const sandMat = new THREE.MeshStandardMaterial({
    map: textures.sandPileMap,
    bumpMap: textures.sandPileBump,
    bumpScale: 0.04,
    roughness: 0.94,
    metalness: 0.02,
  });
  const pebbleMat = new THREE.MeshStandardMaterial({
    map: textures.pebblePileMap,
    bumpMap: textures.pebblePileBump,
    bumpScale: 0.06,
    roughness: 0.88,
    metalness: 0.04,
  });
  const rockMatA = new THREE.MeshStandardMaterial({
    color: 0x9b866d,
    roughness: 0.82,
    metalness: 0.05,
  });
  const rockMatB = new THREE.MeshStandardMaterial({
    color: 0x746d66,
    roughness: 0.86,
    metalness: 0.04,
  });
  const concreteMat = new THREE.MeshStandardMaterial({
    map: textures.concreteWallMap,
    bumpMap: textures.concreteWallBump,
    bumpScale: 0.04,
    roughness: 0.92,
    metalness: 0.04,
  });
  const brickMat = new THREE.MeshStandardMaterial({
    map: textures.redBrickMap,
    bumpMap: textures.redBrickBump,
    bumpScale: 0.04,
    roughness: 0.88,
    metalness: 0.04,
  });
  const stoneMat = new THREE.MeshStandardMaterial({
    color: 0x80827f,
    roughness: 0.9,
    metalness: 0.04,
  });
  const cementDryMat = new THREE.MeshStandardMaterial({
    map: textures.cementDryMap,
    bumpMap: textures.cementDryBump,
    bumpScale: 0.045,
    roughness: 0.94,
    metalness: 0.03,
  });
  const wetCementMat = new THREE.MeshStandardMaterial({
    map: textures.wetCementMap,
    roughness: 0.18,
    metalness: 0.08,
  });
  const wbMetalMat = new THREE.MeshStandardMaterial({
    color: 0xa6aeb5,
    roughness: 0.42,
    metalness: 0.72,
    side: THREE.DoubleSide,
  });
  const wbFrameMat = new THREE.MeshStandardMaterial({
    color: 0x8a9198,
    roughness: 0.48,
    metalness: 0.65,
  });
  const wbRedMat = new THREE.MeshStandardMaterial({
    color: 0xd62828,
    roughness: 0.52,
    metalness: 0.14,
  });
  const wbTireMat = new THREE.MeshStandardMaterial({
    color: 0x1d1e20,
    roughness: 0.88,
    metalness: 0.05,
  });

  disposables.push(
    sandMat,
    pebbleMat,
    rockMatA,
    rockMatB,
    concreteMat,
    brickMat,
    stoneMat,
    cementDryMat,
    wetCementMat,
    wbMetalMat,
    wbFrameMat,
    wbRedMat,
    wbTireMat,
  );

  CONSTRUCTION_PROP_PLACEMENTS.forEach((p, idx) => {
    const base = propCellToWorld(p.col, p.row);
    const seed = 7001 + idx * 131;
    let mesh: THREE.Group;

    switch (p.kind) {
      case 'sand_pile':
        mesh = buildSandPileMesh(sandMat, seed, disposables);
        break;
      case 'pebble_pile':
        mesh = buildPebblePileMesh(pebbleMat, rockMatA, rockMatB, seed, disposables);
        break;
      case 'rubble_pile':
        mesh = buildRubblePileMesh(concreteMat, brickMat, stoneMat, seed, disposables);
        break;
      case 'cement_volcano':
        mesh = buildCementVolcanoMesh(cementDryMat, wetCementMat, seed, disposables);
        break;
      case 'wheelbarrow':
        mesh = buildWheelbarrowMesh(
          wbMetalMat,
          wbFrameMat,
          wbRedMat,
          wbTireMat,
          sandMat,
          Boolean(p.upright),
          Boolean(p.loaded),
          disposables,
        );
        break;
    }

    const s = p.scale ?? 1.0;
    mesh.position.set(base.x + p.ox, 0, base.z + p.oz);
    mesh.rotation.y = p.rotY;
    mesh.scale.setScalar(s);
    group.add(mesh);
  });

  return {
    group,
    dispose: () => {
      disposables.forEach((d) => d.dispose());
    },
  };
}
