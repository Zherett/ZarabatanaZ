import * as THREE from 'three';

/**
 * Reusable 3D Empty & Uncapped Glass Bottle Model ("J HOME GUARANÁ" — Refrigerante de Guaraná)
 *
 * Origin (0, 0, 0) is placed at the exact BOTTOM CENTER of the bottle so it sits flush on
 * ledges, tables, or the Workshop 3D pedestal.
 * - Intentionally EMPTY (translucent hollow amber glass with zero liquid inside)
 * - Intentionally UNCAPPED (open glass mouth rim at the top of the neck)
 * - Includes break/shatter shard generator (`createBottleShatterPieces`) for top/neck or mid-body hits.
 */

export const BOTTLE_BASE_RADIUS = 0.095;
export const BOTTLE_BASE_HEIGHT = 0.52;

export interface BottleModelOptions {
  /** Uniform scale multiplier (default 1.0 -> 0.19m diameter x 0.52m tall). */
  scale?: number;
  castShadow?: boolean;
  receiveShadow?: boolean;
}

export interface BottleModelInstance {
  group: THREE.Group;
  radius: number;
  height: number;
}

export interface BottleShatterPiece {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  rotVel: THREE.Vector3;
}

interface SharedBottleResources {
  outerGlassGeo: THREE.LatheGeometry;
  innerGlassGeo: THREE.LatheGeometry;
  baseGlassGeo: THREE.CylinderGeometry;
  labelGeo: THREE.CylinderGeometry;
  glassOuterMat: THREE.MeshPhysicalMaterial;
  glassInnerMat: THREE.MeshPhysicalMaterial;
  glassBaseMat: THREE.MeshPhysicalMaterial;
  labelMat: THREE.MeshStandardMaterial;
  shardGeo: THREE.BufferGeometry;
}

let sharedBottleResources: SharedBottleResources | null = null;

function buildBottleLathePoints(r: number, h: number, inset: number): THREE.Vector2[] {
  // Smooth long-neck beer/guaraná bottle silhouette (open at the top — NO cap!)
  const pts: Array<[number, number]> = [
    [Math.max(0.008, r * 0.88 - inset), 0.0 + inset * 0.5],
    [Math.max(0.01, r - inset), h * 0.03],
    [Math.max(0.01, r - inset), h * 0.48],
    [Math.max(0.01, r * 0.96 - inset), h * 0.55],
    [Math.max(0.01, r * 0.80 - inset), h * 0.62],
    [Math.max(0.01, r * 0.56 - inset), h * 0.69],
    [Math.max(0.01, r * 0.42 - inset), h * 0.77],
    [Math.max(0.01, r * 0.36 - inset), h * 0.88],
    [Math.max(0.01, r * 0.34 - inset), h * 0.955],
    // Rolled glass neck collar (uncapped open mouth)
    [Math.max(0.01, r * 0.40 - inset * 0.6), h * 0.972],
    [Math.max(0.01, r * 0.38 - inset * 0.6), h * 0.992],
    [Math.max(0.01, r * 0.31 - inset * 0.5), h * 1.0],
  ];
  return pts.map(([x, y]) => new THREE.Vector2(x, y));
}

function getSharedBottleResources(): SharedBottleResources {
  if (sharedBottleResources) return sharedBottleResources;

  const r = BOTTLE_BASE_RADIUS;
  const h = BOTTLE_BASE_HEIGHT;

  const outerGlassGeo = new THREE.LatheGeometry(buildBottleLathePoints(r, h, 0), 32);
  const innerGlassGeo = new THREE.LatheGeometry(buildBottleLathePoints(r, h, 0.0065), 24);

  // Thick solid amber glass bottom disc (authentic empty bottle base refraction)
  const baseGlassGeo = new THREE.CylinderGeometry(r * 0.96, r * 0.88, h * 0.042, 28);
  baseGlassGeo.translate(0, h * 0.021, 0);

  // Two opposite curved square labels (front +Z and back -Z), leaving left & right sides pure bare amber glass!
  const labelH = h * 0.37;
  const labelArc = Math.PI * 0.62; // ~112 deg per side -> true square proportions with zero wrap seam
  const labelGeo = new THREE.CylinderGeometry(
    r + 0.0014,
    r + 0.0014,
    labelH,
    24,
    1,
    true,
    -labelArc * 0.5,
    labelArc,
  );
  labelGeo.translate(0, h * 0.275, 0);

  // Translucent EMPTY amber glass (light passes cleanly through — clearly no liquid inside!)
  const glassOuterMat = new THREE.MeshPhysicalMaterial({
    color: 0x8f3d12,
    emissive: 0x1a0902,
    emissiveIntensity: 0.14,
    roughness: 0.07,
    metalness: 0.04,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
    transparent: true,
    opacity: 0.46,
    depthWrite: false,
    side: THREE.FrontSide,
    envMapIntensity: 1.5,
  });

  // Subtle inner glass wall catching light from inside the hollow empty bottle
  const glassInnerMat = new THREE.MeshPhysicalMaterial({
    color: 0xa44a18,
    roughness: 0.12,
    metalness: 0.02,
    transparent: true,
    opacity: 0.24,
    depthWrite: false,
    side: THREE.BackSide,
  });

  // Slightly denser amber tint at the thick glass bottom base
  const glassBaseMat = new THREE.MeshPhysicalMaterial({
    color: 0x6b2b0c,
    roughness: 0.1,
    metalness: 0.05,
    clearcoat: 1.0,
    transparent: true,
    opacity: 0.72,
  });

  const labelMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.48,
    metalness: 0.02,
    side: THREE.FrontSide,
  });

  const texLoader = new THREE.TextureLoader();
  const baseUrl =
    (import.meta as unknown as { env?: { BASE_URL?: string } }).env?.BASE_URL ?? '/';
  const normalizedBase = baseUrl.endsWith('/') ? baseUrl : `${baseUrl}/`;
  const labelTex = texLoader.load(`${normalizedBase}assets/bottle-label.jpg`, (tex) => {
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    tex.anisotropy = 4;
    tex.needsUpdate = true;
    labelMat.needsUpdate = true;
  });
  labelTex.colorSpace = THREE.SRGBColorSpace;
  labelMat.map = labelTex;

  // Jagged triangular glass shard geometry for shattering bursts
  const shardShape = new THREE.Shape();
  shardShape.moveTo(0, 0.045);
  shardShape.lineTo(0.028, -0.015);
  shardShape.lineTo(0.005, -0.042);
  shardShape.lineTo(-0.024, -0.022);
  shardShape.closePath();
  const shardGeo = new THREE.ExtrudeGeometry(shardShape, {
    depth: 0.005,
    bevelEnabled: false,
  });

  sharedBottleResources = {
    outerGlassGeo,
    innerGlassGeo,
    baseGlassGeo,
    labelGeo,
    glassOuterMat,
    glassInnerMat,
    glassBaseMat,
    labelMat,
    shardGeo,
  };
  return sharedBottleResources;
}

export function createGlassBottleModel(options: BottleModelOptions = {}): BottleModelInstance {
  const scale = options.scale ?? 1.0;
  const castShadow = options.castShadow ?? true;
  const receiveShadow = options.receiveShadow ?? true;

  const res = getSharedBottleResources();
  const group = new THREE.Group();

  // Thick empty glass bottom
  const baseMesh = new THREE.Mesh(res.baseGlassGeo, res.glassBaseMat);
  baseMesh.castShadow = castShadow;
  baseMesh.receiveShadow = receiveShadow;
  group.add(baseMesh);

  // Inner hollow wall (renders before outer glass for clean empty-interior depth)
  const innerMesh = new THREE.Mesh(res.innerGlassGeo, res.glassInnerMat);
  innerMesh.renderOrder = 1;
  group.add(innerMesh);

  // Outer translucent amber glass body + open uncapped neck
  const outerMesh = new THREE.Mesh(res.outerGlassGeo, res.glassOuterMat);
  outerMesh.castShadow = castShadow;
  outerMesh.receiveShadow = receiveShadow;
  outerMesh.renderOrder = 2;
  group.add(outerMesh);

  // Top open lip highlight ring (emphasizes that the bottle is open & uncapped)
  const lipGeo = new THREE.TorusGeometry(BOTTLE_BASE_RADIUS * 0.34, 0.0045, 8, 24);
  lipGeo.rotateX(Math.PI / 2);
  const lipMesh = new THREE.Mesh(lipGeo, res.glassBaseMat);
  lipMesh.position.y = BOTTLE_BASE_HEIGHT * 0.996;
  lipMesh.renderOrder = 3;
  group.add(lipMesh);

  // Two opposite square "J HOME GUARANÁ" labels (front +Z & back -Z), bare glass on the sides
  const frontLabel = new THREE.Mesh(res.labelGeo, res.labelMat);
  frontLabel.castShadow = false;
  frontLabel.receiveShadow = receiveShadow;
  frontLabel.renderOrder = 3;
  group.add(frontLabel);

  const backLabel = new THREE.Mesh(res.labelGeo, res.labelMat);
  backLabel.rotation.y = Math.PI;
  backLabel.castShadow = false;
  backLabel.receiveShadow = receiveShadow;
  backLabel.renderOrder = 3;
  group.add(backLabel);

  group.scale.setScalar(scale);

  return {
    group,
    radius: BOTTLE_BASE_RADIUS * scale,
    height: BOTTLE_BASE_HEIGHT * scale,
  };
}

/**
 * Generates physical flying amber glass shards when a bottle is struck in the neck ('top')
 * or mid-body ('middle'), ready to be driven by gravity & rotation in the shooting range.
 */
export function createBottleShatterPieces(
  zone: 'top' | 'middle',
  origin: THREE.Vector3,
  impactDir: THREE.Vector3,
  scale = 1.0,
): BottleShatterPiece[] {
  const res = getSharedBottleResources();
  const count = zone === 'top' ? 10 : 16;
  const pieces: BottleShatterPiece[] = [];
  const yOffset = zone === 'top' ? BOTTLE_BASE_HEIGHT * 0.78 * scale : BOTTLE_BASE_HEIGHT * 0.42 * scale;

  for (let i = 0; i < count; i++) {
    const mat = i % 3 === 0 ? res.glassBaseMat : res.glassOuterMat;
    const mesh = new THREE.Mesh(res.shardGeo, mat);
    const s = (0.55 + Math.random() * 0.85) * scale;
    mesh.scale.set(s, s, s);
    mesh.position.set(
      origin.x + (Math.random() - 0.5) * 0.08 * scale,
      origin.y + yOffset + (Math.random() - 0.5) * 0.1 * scale,
      origin.z + (Math.random() - 0.5) * 0.08 * scale,
    );
    mesh.rotation.set(Math.random() * Math.PI, Math.random() * Math.PI, Math.random() * Math.PI);

    const spreadSpeed = 1.6 + Math.random() * 2.8;
    const angle = Math.random() * Math.PI * 2;
    const vel = new THREE.Vector3(
      Math.cos(angle) * spreadSpeed + impactDir.x * (1.8 + Math.random() * 1.4),
      1.2 + Math.random() * 2.4,
      Math.sin(angle) * spreadSpeed + impactDir.z * (1.8 + Math.random() * 1.4),
    );
    const rotVel = new THREE.Vector3(
      (Math.random() - 0.5) * 14,
      (Math.random() - 0.5) * 14,
      (Math.random() - 0.5) * 14,
    );
    pieces.push({ mesh, vel, rotVel });
  }

  return pieces;
}
