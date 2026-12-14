import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import type { ScissorsLevel } from './types';

export type ActiveScissorsLevel = Exclude<ScissorsLevel, 0>;

interface RawScissorsAsset {
  geometry: THREE.BufferGeometry;
  material: THREE.Material;
}

const SCISSORS_URLS: Record<ActiveScissorsLevel, string> = {
  1: '/ZarabatanaZ/models/scissors1.glb',
  2: '/ZarabatanaZ/models/scissors2.glb',
  3: '/ZarabatanaZ/models/scissors3.glb',
};

const _loader = new GLTFLoader();
const rawCache: Partial<Record<ActiveScissorsLevel, Promise<RawScissorsAsset | null>>> = {};
const riggedGeoCache: Partial<Record<ActiveScissorsLevel, THREE.BufferGeometry>> = {};

function loadRawScissors(level: ActiveScissorsLevel): Promise<RawScissorsAsset | null> {
  if (!rawCache[level]) {
    rawCache[level] = _loader
      .loadAsync(SCISSORS_URLS[level])
      .then((gltf) => {
        let found: THREE.Mesh | null = null;
        gltf.scene.traverse((obj) => {
          if (!found && obj instanceof THREE.Mesh) {
            found = obj;
          }
        });
        if (!found) return null;
        const mesh = found as THREE.Mesh;
        const mat = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
        return {
          geometry: mesh.geometry.clone(),
          material: mat,
        };
      })
      .catch(() => null);
  }
  return rawCache[level]!;
}

/**
 * Builds a cached 2-bone skinned BufferGeometry for Option A (subtle blade open/close around central pivot).
 * Raw scissors span Y in [-0.95, +0.95], X symmetric across 0.
 */
function getOrBuildRiggedScissorsGeo(
  level: ActiveScissorsLevel,
  rawGeo: THREE.BufferGeometry,
): THREE.BufferGeometry {
  const existing = riggedGeoCache[level];
  if (existing) return existing;

  const geo = rawGeo.clone();
  const posAttr = geo.getAttribute('position') as THREE.BufferAttribute;
  const skinIndices = new Uint16Array(posAttr.count * 4);
  const skinWeights = new Float32Array(posAttr.count * 4);

  const pivotY = 0.04;
  for (let i = 0; i < posAttr.count; i++) {
    const x = posAttr.getX(i);
    const y = posAttr.getY(i);
    const offset = i * 4;

    const dy = y - pivotY;
    const distFromPivot = Math.hypot(x, dy);

    if (distFromPivot < 0.08) {
      skinIndices[offset] = 0;
      skinWeights[offset] = 1;
    } else {
      const signedHalf = dy >= 0 ? x : -x;
      const blendHalf = THREE.MathUtils.clamp((signedHalf + 0.06) / 0.12, 0, 1);
      const pivotFade = THREE.MathUtils.clamp((distFromPivot - 0.08) / 0.14, 0, 1);

      const wRoot = 1 - pivotFade;
      const wA = pivotFade * blendHalf;
      const wB = pivotFade * (1 - blendHalf);

      skinIndices[offset] = 0;
      skinIndices[offset + 1] = 1;
      skinIndices[offset + 2] = 2;
      skinWeights[offset] = wRoot;
      skinWeights[offset + 1] = wA;
      skinWeights[offset + 2] = wB;
    }
  }

  geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(skinIndices, 4));
  geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(skinWeights, 4));
  geo.computeBoundingBox();
  geo.computeBoundingSphere();

  riggedGeoCache[level] = geo;
  return geo;
}

export interface RiggedCraftScissors {
  group: THREE.Group;
  setOpenAngle: (angleRad: number) => void;
}

/**
 * Loads one of the 3 optimized GLB scissors models and attaches a 2-bone auto-rig (Option A)
 * for subtle opening/closing jaw motion on the crafting bench.
 */
export function createRiggedCraftScissors(level: ActiveScissorsLevel): RiggedCraftScissors {
  const group = new THREE.Group();
  let jawA: THREE.Bone | null = null;
  let jawB: THREE.Bone | null = null;
  let currentAngle = 0.08;

  const setOpenAngle = (angleRad: number) => {
    currentAngle = THREE.MathUtils.clamp(angleRad * 0.55, 0, 0.19);
    if (jawA) jawA.rotation.z = -currentAngle;
    if (jawB) jawB.rotation.z = currentAngle;
  };

  void loadRawScissors(level).then((asset) => {
    if (!asset) return;
    const geo = getOrBuildRiggedScissorsGeo(level, asset.geometry);

    const rootBone = new THREE.Bone();
    rootBone.name = 'scissors_root';
    rootBone.position.set(0, 0.04, 0);

    const boneA = new THREE.Bone();
    boneA.name = 'scissors_jawA';
    rootBone.add(boneA);

    const boneB = new THREE.Bone();
    boneB.name = 'scissors_jawB';
    rootBone.add(boneB);

    const skinned = new THREE.SkinnedMesh(geo, asset.material);
    skinned.castShadow = false;
    skinned.receiveShadow = true;
    skinned.frustumCulled = false;
    skinned.scale.setScalar(0.082);
    skinned.add(rootBone);

    const skeleton = new THREE.Skeleton([rootBone, boneA, boneB]);
    skinned.bind(skeleton);

    jawA = boneA;
    jawB = boneB;
    setOpenAngle(currentAngle);
    group.add(skinned);
  });

  return { group, setOpenAngle };
}

/**
 * Creates a lightweight static 3D pickup mesh for scissors (Lv.1, Lv.2, Lv.3) dropped on the floor, chests, balloons, or drones.
 */
export function createScissorsPickupMesh(level: ActiveScissorsLevel): THREE.Group {
  const container = new THREE.Group();
  void loadRawScissors(level).then((asset) => {
    if (!asset) return;
    const mesh = new THREE.Mesh(asset.geometry, asset.material);
    mesh.scale.setScalar(0.165);
    mesh.rotation.set(0.22, 0.35, -0.45);
    mesh.castShadow = false;
    mesh.receiveShadow = true;
    container.add(mesh);
  });
  return container;
}
