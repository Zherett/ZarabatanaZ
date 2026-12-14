import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import type { FingerJointPair } from './characterModels';

const HAND_GLB_URL = '/ZarabatanaZ/models/hand-lowpoly.glb';
const HAND_SCALE = 0.056;

interface RawHandAsset {
  geometry: THREE.BufferGeometry;
  normalMap: THREE.Texture | null;
}

interface FingerLandmarkRaw {
  name: 'thumb' | 'index' | 'middle' | 'ring' | 'pinky';
  knuckle: [number, number, number];
  tip: [number, number, number];
  radius: number;
}

/**
 * Exact anatomical landmarks measured from public/models/hand-lowpoly.glb
 * (raw space: fingers +Y, wrist -Y, palm -Z, thumb +X).
 */
const RAW_FINGER_LANDMARKS: FingerLandmarkRaw[] = [
  { name: 'thumb', knuckle: [0.22, -0.22, 0.01], tip: [0.694, 0.079, -0.027], radius: 0.16 },
  { name: 'index', knuckle: [0.21, 0.27, 0.0], tip: [0.248, 0.828, -0.026], radius: 0.13 },
  { name: 'middle', knuckle: [-0.06, 0.28, 0.0], tip: [-0.081, 0.952, -0.04], radius: 0.13 },
  { name: 'ring', knuckle: [-0.3, 0.24, -0.01], tip: [-0.365, 0.836, -0.063], radius: 0.125 },
  { name: 'pinky', knuckle: [-0.45, 0.15, -0.01], tip: [-0.655, 0.564, -0.044], radius: 0.115 },
];

const _gltfLoader = new GLTFLoader();
let cachedAssetPromise: Promise<RawHandAsset | null> | null = null;
const cachedRiggedGeos: { left: THREE.BufferGeometry | null; right: THREE.BufferGeometry | null } = {
  left: null,
  right: null,
};

const _segAb = new THREE.Vector3();
const _segAp = new THREE.Vector3();
const _segClosest = new THREE.Vector3();

function loadRawHandAsset(): Promise<RawHandAsset | null> {
  if (!cachedAssetPromise) {
    cachedAssetPromise = _gltfLoader
      .loadAsync(HAND_GLB_URL)
      .then((gltf) => {
        let foundMesh: THREE.Mesh | null = null;
        gltf.scene.traverse((obj) => {
          if (!foundMesh && obj instanceof THREE.Mesh) {
            foundMesh = obj;
          }
        });
        if (!foundMesh) return null;
        const mesh = foundMesh as THREE.Mesh;
        const mat = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
        const normalMap =
          mat instanceof THREE.MeshStandardMaterial ? mat.normalMap ?? null : null;
        return {
          geometry: mesh.geometry.clone(),
          normalMap,
        };
      })
      .catch(() => null);
  }
  return cachedAssetPromise;
}

/** Converts raw GLB point -> normalized anatomical hand space (palm -Y, fingers -Z) */
function rawToNormalized(p: [number, number, number], isRight: boolean): THREE.Vector3 {
  // Shift slightly so palm center is near X=0, Y=0, Z=0.008
  const rx = (p[0] + 0.08) * HAND_SCALE;
  const ry = (p[1] + 0.05) * HAND_SCALE;
  const rz = p[2] * HAND_SCALE;

  // Rotate -90 deg around X: (x, y, z) -> (x, z, -y)
  const nx = isRight ? -rx : rx;
  const ny = rz;
  const nz = -ry;
  return new THREE.Vector3(nx, ny, nz);
}

function closestPointOnSegment(
  p: THREE.Vector3,
  a: THREE.Vector3,
  b: THREE.Vector3,
): { t: number; dist: number } {
  _segAb.subVectors(b, a);
  const lenSq = _segAb.lengthSq();
  if (lenSq < 1e-8) return { t: 0, dist: p.distanceTo(a) };
  _segAp.subVectors(p, a);
  const t = Math.max(0, Math.min(1, _segAp.dot(_segAb) / lenSq));
  _segClosest.copy(a).addScaledVector(_segAb, t);
  return { t, dist: p.distanceTo(_segClosest) };
}

export interface AutoRiggedHandResult {
  mesh: THREE.SkinnedMesh;
  fingers: {
    thumb: FingerJointPair;
    index: FingerJointPair;
    middle: FingerJointPair;
    ring: FingerJointPair;
    pinky: FingerJointPair;
  };
}

/**
 * Loads public/models/hand-lowpoly.glb, auto-rigs all 5 fingers with a 16-bone THREE.Skeleton,
 * and returns a SkinnedMesh + FingerJointPair controls ready for applyHandPose().
 */
export async function buildAutoRiggedGlbHand(
  isRight: boolean,
  skinMat: THREE.MeshStandardMaterial,
): Promise<AutoRiggedHandResult | null> {
  const asset = await loadRawHandAsset();
  if (!asset) return null;

  // 1. Build 16-bone Skeleton (0 = palmBone, then 3 bones per finger: base, mid, distal)
  const bones: THREE.Bone[] = [];
  const palmBone = new THREE.Bone();
  palmBone.name = 'palm';
  palmBone.position.set(0, 0, 0.01);
  bones.push(palmBone);

  const fingerData: Array<{
    name: FingerLandmarkRaw['name'];
    knuckle: THREE.Vector3;
    tip: THREE.Vector3;
    radius: number;
    baseIdx: number;
    midIdx: number;
    distalIdx: number;
    baseBone: THREE.Bone;
    midBone: THREE.Bone;
    distalBone: THREE.Bone;
  }> = [];

  const forward = new THREE.Vector3(0, 0, -1);

  for (const lm of RAW_FINGER_LANDMARKS) {
    const knuckle = rawToNormalized(lm.knuckle, isRight);
    const tip = rawToNormalized(lm.tip, isRight);
    const dir = new THREE.Vector3().subVectors(tip, knuckle).normalize();
    const totalLen = knuckle.distanceTo(tip);

    const baseBone = new THREE.Bone();
    baseBone.name = `${lm.name}_base`;
    baseBone.position.copy(knuckle).sub(palmBone.position);
    baseBone.quaternion.setFromUnitVectors(forward, dir);
    palmBone.add(baseBone);
    const baseIdx = bones.length;
    bones.push(baseBone);

    const midBone = new THREE.Bone();
    midBone.name = `${lm.name}_mid`;
    midBone.position.set(0, 0, -totalLen * 0.44);
    baseBone.add(midBone);
    const midIdx = bones.length;
    bones.push(midBone);

    const distalBone = new THREE.Bone();
    distalBone.name = `${lm.name}_distal`;
    distalBone.position.set(0, 0, -totalLen * 0.3);
    midBone.add(distalBone);
    const distalIdx = bones.length;
    bones.push(distalBone);

    fingerData.push({
      name: lm.name,
      knuckle,
      tip,
      radius: lm.radius * HAND_SCALE,
      baseIdx,
      midIdx,
      distalIdx,
      baseBone,
      midBone,
      distalBone,
    });
  }

  // 2. Reuse cached skinned BufferGeometry per side so repeated hand instances share 1 GPU VBO!
  const sideKey = isRight ? 'right' : 'left';
  let geo = cachedRiggedGeos[sideKey];
  if (!geo) {
    geo = asset.geometry.clone();
    const posAttr = geo.getAttribute('position') as THREE.BufferAttribute;
    const normAttr = geo.getAttribute('normal') as THREE.BufferAttribute | undefined;

    for (let i = 0; i < posAttr.count; i++) {
      const nv = rawToNormalized([posAttr.getX(i), posAttr.getY(i), posAttr.getZ(i)], isRight);
      posAttr.setXYZ(i, nv.x, nv.y, nv.z);

      if (normAttr) {
        const nx = normAttr.getX(i);
        const ny = normAttr.getY(i);
        const nz = normAttr.getZ(i);
        normAttr.setXYZ(i, isRight ? -nx : nx, nz, -ny);
      }
    }
    posAttr.needsUpdate = true;
    if (normAttr) normAttr.needsUpdate = true;

    if (isRight && geo.index) {
      const idx = geo.index;
      for (let i = 0; i < idx.count; i += 3) {
        const b = idx.getX(i + 1);
        const c = idx.getX(i + 2);
        idx.setX(i + 1, c);
        idx.setX(i + 2, b);
      }
      idx.needsUpdate = true;
    }

    const skinIndices = new Uint16Array(posAttr.count * 4);
    const skinWeights = new Float32Array(posAttr.count * 4);
    const v = new THREE.Vector3();

    for (let i = 0; i < posAttr.count; i++) {
      v.fromBufferAttribute(posAttr, i);

      let bestFinger: (typeof fingerData)[number] | null = null;
      let bestT = 0;
      let bestScore = Infinity;

      for (const fd of fingerData) {
        const { t, dist } = closestPointOnSegment(v, fd.knuckle, fd.tip);
        const score = t <= 0.001 ? dist * 1.85 : dist / Math.max(0.004, fd.radius);
        if (score < bestScore && dist < fd.radius * 2.1 && t > 0.01) {
          bestScore = score;
          bestFinger = fd;
          bestT = t;
        }
      }

      const offset = i * 4;
      if (!bestFinger || bestT <= 0.04) {
        skinIndices[offset] = 0;
        skinWeights[offset] = 1;
      } else if (bestT < 0.22) {
        const wBase = (bestT - 0.04) / 0.18;
        skinIndices[offset] = 0;
        skinIndices[offset + 1] = bestFinger.baseIdx;
        skinWeights[offset] = 1 - wBase;
        skinWeights[offset + 1] = wBase;
      } else if (bestT < 0.52) {
        const wMid = (bestT - 0.22) / 0.3;
        skinIndices[offset] = bestFinger.baseIdx;
        skinIndices[offset + 1] = bestFinger.midIdx;
        skinWeights[offset] = 1 - wMid;
        skinWeights[offset + 1] = wMid;
      } else {
        const wDist = Math.min(1, (bestT - 0.52) / 0.28);
        skinIndices[offset] = bestFinger.midIdx;
        skinIndices[offset + 1] = bestFinger.distalIdx;
        skinWeights[offset] = 1 - wDist;
        skinWeights[offset + 1] = wDist;
      }
    }

    geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(skinIndices, 4));
    geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(skinWeights, 4));
    geo.computeBoundingBox();
    geo.computeBoundingSphere();
    cachedRiggedGeos[sideKey] = geo;
  }

  const material = skinMat;
  if (asset.normalMap && !material.normalMap) {
    material.normalMap = asset.normalMap;
    material.normalScale = new THREE.Vector2(0.45, 0.45);
    material.needsUpdate = true;
  }

  const skinnedMesh = new THREE.SkinnedMesh(geo, material);
  skinnedMesh.castShadow = false;
  skinnedMesh.receiveShadow = true;
  skinnedMesh.frustumCulled = false;
  skinnedMesh.add(palmBone);

  const skeleton = new THREE.Skeleton(bones);
  skinnedMesh.bind(skeleton);

  const byName = new Map(fingerData.map((f) => [f.name, f]));
  const makePair = (name: FingerLandmarkRaw['name']): FingerJointPair => {
    const fd = byName.get(name)!;
    return {
      base: fd.baseBone as unknown as THREE.Group,
      distal: fd.midBone as unknown as THREE.Group,
      tip: fd.distalBone as unknown as THREE.Group,
      restBaseRot: fd.baseBone.rotation.clone(),
      restDistalRot: fd.midBone.rotation.clone(),
      restTipRot: fd.distalBone.rotation.clone(),
    };
  };

  return {
    mesh: skinnedMesh,
    fingers: {
      thumb: makePair('thumb'),
      index: makePair('index'),
      middle: makePair('middle'),
      ring: makePair('ring'),
      pinky: makePair('pinky'),
    },
  };
}
