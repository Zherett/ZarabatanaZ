import * as THREE from 'three';

/**
 * Reusable 3D Empty & Uncapped 2L PET Plastic Bottle Model (saved offline for future use).
 *
 * Supports two variants:
 * - `'green'`: Classic Brazilian translucent emerald-green 2L PET soda bottle
 * - `'clear'`: Crystal-clear / white-translucent 2L PET bottle
 *
 * Features faithful PET anatomy matching the reference:
 * - 5-lobed petaloid base ("fundo de 5 pés") resting flush at y = 0
 * - Smooth tall cylindrical body with subtle waist & glossy rounded shoulder
 * - Prominent neck support collar ring + 3 screw-thread ridges + open uncapped mouth
 * - Denser plastic tint at the thick neck/collar and petaloid base, thin translucent body
 *
 * Origin (0, 0, 0) is at the exact BOTTOM CENTER of the 5 petaloid feet.
 */

export type PetBottleVariant = 'green' | 'clear';

/** Real-world-inspired 2L PET proportions (normalized to ~0.34m tall x ~0.106m diameter at scale 1.0) */
export const PET_BOTTLE_BASE_RADIUS = 0.053;
export const PET_BOTTLE_BASE_HEIGHT = 0.34;

export interface PetBottleModelOptions {
  /** Color variant: `'green'` (verde) or `'clear'` (branca/transparente). Default `'green'`. */
  variant?: PetBottleVariant;
  /** Uniform scale multiplier (default 1.0 -> 0.106m diameter x 0.34m tall). */
  scale?: number;
  castShadow?: boolean;
  receiveShadow?: boolean;
}

export interface PetBottleModelInstance {
  group: THREE.Group;
  variant: PetBottleVariant;
  radius: number;
  height: number;
}

interface VariantMaterials {
  outerMat: THREE.MeshPhysicalMaterial;
  innerMat: THREE.MeshPhysicalMaterial;
  neckMat: THREE.MeshPhysicalMaterial;
  baseMat: THREE.MeshPhysicalMaterial;
}

interface SharedPetBottleResources {
  outerBodyGeo: THREE.BufferGeometry;
  innerBodyGeo: THREE.BufferGeometry;
  baseCoreGeo: THREE.BufferGeometry;
  neckGeo: THREE.LatheGeometry;
  collarGeo: THREE.TorusGeometry;
  threadGeo: THREE.TorusGeometry;
  materials: Record<PetBottleVariant, VariantMaterials>;
}

let sharedResources: SharedPetBottleResources | null = null;

/**
 * Builds the 2L PET bottle body silhouette from bottom petaloid zone (y=0) up to the base of the neck (y=0.915*h).
 */
function buildPetBodyLathePoints(r: number, h: number, inset: number): THREE.Vector2[] {
  const rad = (mult: number) => Math.max(0.005, r * mult - inset);
  const pts: Array<[number, number]> = [
    [Math.max(0.004, r * 0.18 - inset * 0.5), h * 0.028 + inset * 0.6],
    [rad(0.46), h * 0.015 + inset * 0.4],
    [rad(0.76), h * 0.004 + inset * 0.3],
    [rad(0.92), h * 0.025],
    [rad(0.99), h * 0.068],
    [rad(1.0), h * 0.125],
    // Slight natural PET body contour
    [rad(0.985), h * 0.34],
    [rad(0.995), h * 0.58],
    [rad(1.0), h * 0.72],
    // Smooth rounded PET dome shoulder
    [rad(0.96), h * 0.775],
    [rad(0.86), h * 0.825],
    [rad(0.68), h * 0.868],
    [rad(0.47), h * 0.896],
    [rad(0.32), h * 0.914],
  ];
  return pts.map(([x, y]) => new THREE.Vector2(x, y));
}

/**
 * Sculpt 5-lobed petaloid feet ("fundo de 5 pés") into the lower 11% of a LatheGeometry
 * (radialSegments must be a multiple of 5 for exact 5-fold symmetry!).
 */
function applyPetaloidBaseDeformation(geo: THREE.BufferGeometry, h: number): void {
  const pos = geo.attributes.position;
  const maxPetalY = h * 0.115;

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    if (y >= maxPetalY) continue;

    const radius = Math.hypot(x, z);
    if (radius < 0.0005) continue;

    const angle = Math.atan2(z, x);
    // 5-fold cosine: +1 at the 5 feet tips, -1 at the 5 recessed valleys between feet
    const lobe = Math.cos(angle * 5);
    const tHeight = 1 - y / maxPetalY; // 1 at bottom, 0 at maxPetalY
    const smoothT = tHeight * tHeight * (3 - 2 * tHeight);

    // Pull valleys slightly inward and upward, push feet slightly outward and down to y = 0
    const radialScale = 1 + lobe * 0.075 * smoothT;
    const valleyLift = (1 - lobe) * 0.5 * (h * 0.026) * smoothT;

    pos.setXYZ(i, x * radialScale, Math.max(0, y + valleyLift), z * radialScale);
  }

  // Shift so lowest vertex sits cleanly at y = 0
  geo.computeBoundingBox();
  if (geo.boundingBox && Math.abs(geo.boundingBox.min.y) > 0.0001) {
    geo.translate(0, -geo.boundingBox.min.y, 0);
  }
  geo.computeVertexNormals();
}

/**
 * Builds the thickened open PET neck (collar seat -> threaded cylinder -> rolled open lip).
 */
function buildPetNeckLathePoints(r: number, h: number): THREE.Vector2[] {
  const pts: Array<[number, number]> = [
    [r * 0.315, h * 0.908],
    [r * 0.31, h * 0.922],
    // Protruding collar flange base
    [r * 0.375, h * 0.925],
    [r * 0.375, h * 0.934],
    [r * 0.305, h * 0.936],
    // Threaded neck cylinder
    [r * 0.305, h * 0.988],
    // Rolled open mouth rim (hollow top)
    [r * 0.318, h * 0.996],
    [r * 0.285, h * 1.0],
    [r * 0.255, h * 0.994],
    [r * 0.255, h * 0.92],
  ];
  return pts.map(([x, y]) => new THREE.Vector2(x, y));
}

function createVariantMaterials(variant: PetBottleVariant): VariantMaterials {
  if (variant === 'green') {
    return {
      // Translucent emerald-green PET outer wall
      outerMat: new THREE.MeshPhysicalMaterial({
        color: 0x2ba84a,
        emissive: 0x06240e,
        emissiveIntensity: 0.1,
        roughness: 0.06,
        metalness: 0.02,
        clearcoat: 1.0,
        clearcoatRoughness: 0.04,
        transparent: true,
        opacity: 0.44,
        depthWrite: false,
        side: THREE.FrontSide,
        envMapIntensity: 1.45,
      }),
      // Soft inner green reflection wall
      innerMat: new THREE.MeshPhysicalMaterial({
        color: 0x3bc25c,
        roughness: 0.1,
        metalness: 0.01,
        transparent: true,
        opacity: 0.22,
        depthWrite: false,
        side: THREE.BackSide,
      }),
      // Thicker darker bottle-green neck, collar & screw threads
      neckMat: new THREE.MeshPhysicalMaterial({
        color: 0x116e29,
        emissive: 0x031a09,
        emissiveIntensity: 0.08,
        roughness: 0.08,
        metalness: 0.03,
        clearcoat: 1.0,
        clearcoatRoughness: 0.05,
        transparent: true,
        opacity: 0.78,
        envMapIntensity: 1.5,
      }),
      // Denser green PET thickness at the 5-lobed base center
      baseMat: new THREE.MeshPhysicalMaterial({
        color: 0x147d2f,
        roughness: 0.09,
        metalness: 0.02,
        clearcoat: 1.0,
        transparent: true,
        opacity: 0.62,
        depthWrite: false,
      }),
    };
  }

  // 'clear' — Crystal-clear / white-translucent PET bottle
  return {
    outerMat: new THREE.MeshPhysicalMaterial({
      color: 0xeef6ff,
      emissive: 0x1b2430,
      emissiveIntensity: 0.06,
      roughness: 0.04,
      metalness: 0.03,
      clearcoat: 1.0,
      clearcoatRoughness: 0.03,
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
      side: THREE.FrontSide,
      envMapIntensity: 1.85,
    }),
    innerMat: new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      roughness: 0.08,
      metalness: 0.01,
      transparent: true,
      opacity: 0.15,
      depthWrite: false,
      side: THREE.BackSide,
    }),
    // Slightly denser translucent milky-clear PET at the thick neck/collar/threads
    neckMat: new THREE.MeshPhysicalMaterial({
      color: 0xdce8f4,
      roughness: 0.07,
      metalness: 0.03,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
      transparent: true,
      opacity: 0.56,
      envMapIntensity: 1.65,
    }),
    // Subtle milky-clear thickness at the petaloid base dimple
    baseMat: new THREE.MeshPhysicalMaterial({
      color: 0xd8e5f2,
      roughness: 0.08,
      metalness: 0.02,
      clearcoat: 1.0,
      transparent: true,
      opacity: 0.44,
      depthWrite: false,
    }),
  };
}

function getSharedPetBottleResources(): SharedPetBottleResources {
  if (sharedResources) return sharedResources;

  const r = PET_BOTTLE_BASE_RADIUS;
  const h = PET_BOTTLE_BASE_HEIGHT;

  // 45 radial segments (multiple of 5) gives smooth 5-lobed petaloid symmetry
  const outerBodyGeo = new THREE.LatheGeometry(buildPetBodyLathePoints(r, h, 0), 45);
  applyPetaloidBaseDeformation(outerBodyGeo, h);

  const innerBodyGeo = new THREE.LatheGeometry(buildPetBodyLathePoints(r, h, 0.0022), 35);
  applyPetaloidBaseDeformation(innerBodyGeo, h);

  // Subtle denser base refraction cap inside the bottom petaloid dimple
  const baseCoreGeo = new THREE.CylinderGeometry(r * 0.72, r * 0.56, h * 0.028, 25);
  baseCoreGeo.translate(0, h * 0.022, 0);

  // Thickened open neck + support collar
  const neckGeo = new THREE.LatheGeometry(buildPetNeckLathePoints(r, h), 28);

  // Crisp collar ring & 3 horizontal PET screw-thread ridges
  const collarGeo = new THREE.TorusGeometry(r * 0.365, r * 0.026, 8, 28);
  collarGeo.rotateX(Math.PI / 2);

  const threadGeo = new THREE.TorusGeometry(r * 0.312, r * 0.021, 8, 28);
  threadGeo.rotateX(Math.PI / 2);

  sharedResources = {
    outerBodyGeo,
    innerBodyGeo,
    baseCoreGeo,
    neckGeo,
    collarGeo,
    threadGeo,
    materials: {
      green: createVariantMaterials('green'),
      clear: createVariantMaterials('clear'),
    },
  };
  return sharedResources;
}

/**
 * Creates a reusable empty, uncapped 3D PET bottle mesh group (`'green'` or `'clear'`).
 * All geometries and materials are cached and tagged with `userData.sharedAsset = true`.
 */
export function createPetBottleModel(
  options: PetBottleModelOptions = {},
): PetBottleModelInstance {
  const variant: PetBottleVariant = options.variant ?? 'green';
  const scale = options.scale ?? 1.0;
  const castShadow = options.castShadow ?? true;
  const receiveShadow = options.receiveShadow ?? true;

  const res = getSharedPetBottleResources();
  const mats = res.materials[variant];
  const h = PET_BOTTLE_BASE_HEIGHT;

  const group = new THREE.Group();
  group.name = `PetBottle_${variant}`;

  const baseCore = new THREE.Mesh(res.baseCoreGeo, mats.baseMat);
  baseCore.renderOrder = 1;
  baseCore.userData.sharedAsset = true;

  const innerBody = new THREE.Mesh(res.innerBodyGeo, mats.innerMat);
  innerBody.renderOrder = 2;
  innerBody.userData.sharedAsset = true;

  const outerBody = new THREE.Mesh(res.outerBodyGeo, mats.outerMat);
  outerBody.castShadow = castShadow;
  outerBody.receiveShadow = receiveShadow;
  outerBody.renderOrder = 3;
  outerBody.userData.sharedAsset = true;

  const neck = new THREE.Mesh(res.neckGeo, mats.neckMat);
  neck.castShadow = castShadow;
  neck.receiveShadow = receiveShadow;
  neck.renderOrder = 4;
  neck.userData.sharedAsset = true;

  const collar = new THREE.Mesh(res.collarGeo, mats.neckMat);
  collar.position.y = h * 0.929;
  collar.renderOrder = 4;
  collar.userData.sharedAsset = true;

  group.add(baseCore, innerBody, outerBody, neck, collar);

  // 3 stacked screw-thread ridges along the open neck (slightly tilted for helical PET feel)
  const threadHeights = [0.949, 0.965, 0.981];
  for (const ty of threadHeights) {
    const thread = new THREE.Mesh(res.threadGeo, mats.neckMat);
    thread.position.y = h * ty;
    thread.rotation.z = 0.055;
    thread.renderOrder = 4;
    thread.userData.sharedAsset = true;
    group.add(thread);
  }

  group.scale.setScalar(scale);

  return {
    group,
    variant,
    radius: PET_BOTTLE_BASE_RADIUS * scale,
    height: PET_BOTTLE_BASE_HEIGHT * scale,
  };
}
