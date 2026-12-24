import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { buildAutoRiggedGlbHand } from './handAutoRigger';
import type { WeaponMaterials } from './weapons';

const _baseUrl =
  (import.meta as unknown as { env?: { BASE_URL?: string } }).env?.BASE_URL ?? '/ZarabatanaZ/';
const _normalizedBase = _baseUrl.endsWith('/') ? _baseUrl : `${_baseUrl}/`;

/**
 * Configuration for external .glb models:
 * - Hand GLB (`public/models/hand-lowpoly.glb`) is enabled & auto-rigged with 16 bones!
 * - Character GLB (`public/models/character.glb`) loads automatically via SkeletonUtils.clone
 *   when present, with seamless fallback to the articulated procedural humanoid.
 */
export const EXTERNAL_MODEL_CONFIG = {
  useExternalGlb: true,
  useExternalHandGlb: true,
  handGlbUrl: `${_normalizedBase}models/hand-lowpoly.glb`,
  characterGlbUrl: `${_normalizedBase}models/character.glb`,
} as const;

export type HandPoseName =
  | 'open_flat'
  | 'grip_pipe'
  | 'grip_handle'
  | 'grip_can'
  | 'grip_karambit'
  | 'karambit_spin'
  | 'reload_pinch'
  | 'craft_pinch'
  | 'craft_scissors'
  | 'craft_roll';

export interface FingerJointPair {
  base: THREE.Group;
  distal: THREE.Group;
  tip?: THREE.Group;
  restBaseRot: THREE.Euler;
  restDistalRot: THREE.Euler;
  restTipRot?: THREE.Euler;
}

export interface ArticulatedHandRig {
  isRight: boolean;
  root: THREE.Group;
  currentPose: HandPoseName;
  fingers: {
    thumb: FingerJointPair;
    index: FingerJointPair;
    middle: FingerJointPair;
    ring: FingerJointPair;
    pinky: FingerJointPair;
  };
  /** Optional external GLB skeleton root if loaded */
  externalGlbRoot?: THREE.Object3D;
}

interface FingerPoseAngles {
  baseX: number;
  baseY?: number;
  baseZ?: number;
  distalX: number;
  tipX?: number;
}

type FullHandPoseSpec = {
  thumb: FingerPoseAngles;
  index: FingerPoseAngles;
  middle: FingerPoseAngles;
  ring: FingerPoseAngles;
  pinky: FingerPoseAngles;
};

const HAND_POSES: Record<HandPoseName, FullHandPoseSpec> = {
  open_flat: {
    thumb: { baseX: 0.12, baseZ: 0.12, distalX: 0.08 },
    index: { baseX: 0.08, distalX: 0.08 },
    middle: { baseX: 0.06, distalX: 0.06 },
    ring: { baseX: 0.08, distalX: 0.08 },
    pinky: { baseX: 0.1, distalX: 0.1 },
  },
  grip_pipe: {
    thumb: { baseX: 0.48, baseZ: 0.42, distalX: 0.42, tipX: 0.32 },
    index: { baseX: 0.94, distalX: 0.92, tipX: 0.72 },
    middle: { baseX: 0.98, distalX: 0.96, tipX: 0.76 },
    ring: { baseX: 1.0, distalX: 0.98, tipX: 0.78 },
    pinky: { baseX: 1.02, distalX: 0.98, tipX: 0.76 },
  },
  grip_handle: {
    thumb: { baseX: 0.42, baseZ: 0.46, distalX: 0.36, tipX: 0.28 },
    index: { baseX: 0.72, distalX: 0.78, tipX: 0.62 },
    middle: { baseX: 0.76, distalX: 0.82, tipX: 0.65 },
    ring: { baseX: 0.78, distalX: 0.84, tipX: 0.66 },
    pinky: { baseX: 0.8, distalX: 0.84, tipX: 0.64 },
  },
  grip_can: {
    thumb: { baseX: 0.34, baseZ: 0.38, distalX: 0.28, tipX: 0.22 },
    index: { baseX: 0.56, distalX: 0.62, tipX: 0.48 },
    middle: { baseX: 0.58, distalX: 0.64, tipX: 0.5 },
    ring: { baseX: 0.6, distalX: 0.66, tipX: 0.52 },
    pinky: { baseX: 0.62, distalX: 0.66, tipX: 0.5 },
  },
  grip_karambit: {
    thumb: { baseX: 0.58, baseZ: 0.62, distalX: 0.5 },
    index: { baseX: 0.88, distalX: 0.85 },
    middle: { baseX: 1.2, distalX: 1.15 },
    ring: { baseX: 1.24, distalX: 1.18 },
    pinky: { baseX: 1.26, distalX: 1.18 },
  },
  karambit_spin: {
    thumb: { baseX: 0.32, baseZ: 0.36, distalX: 0.2 },
    index: { baseX: -0.05, baseY: 0, baseZ: 0, distalX: 0.04 }, // Straight extended finger through ring!
    middle: { baseX: 0.72, distalX: 0.7 },
    ring: { baseX: 0.88, distalX: 0.82 },
    pinky: { baseX: 0.96, distalX: 0.88 },
  },
  reload_pinch: {
    thumb: { baseX: 0.72, baseZ: 0.52, distalX: 0.42 },
    index: { baseX: 0.78, distalX: 0.65 },
    middle: { baseX: 1.15, distalX: 1.1 },
    ring: { baseX: 1.22, distalX: 1.15 },
    pinky: { baseX: 1.26, distalX: 1.18 },
  },
  craft_pinch: {
    thumb: { baseX: 0.68, baseZ: 0.48, distalX: 0.36 },
    index: { baseX: 0.72, distalX: 0.58 },
    middle: { baseX: 0.45, distalX: 0.42 },
    ring: { baseX: 0.58, distalX: 0.52 },
    pinky: { baseX: 0.66, distalX: 0.58 },
  },
  craft_scissors: {
    thumb: { baseX: 0.65, baseZ: 0.56, distalX: 0.35 },
    index: { baseX: 0.52, distalX: 0.44 },
    middle: { baseX: 0.62, distalX: 0.52 },
    ring: { baseX: 1.12, distalX: 1.05 },
    pinky: { baseX: 1.18, distalX: 1.1 },
  },
  craft_roll: {
    thumb: { baseX: 0.48, baseZ: 0.4, distalX: 0.3 },
    index: { baseX: 0.62, distalX: 0.52 },
    middle: { baseX: 0.64, distalX: 0.54 },
    ring: { baseX: 0.66, distalX: 0.55 },
    pinky: { baseX: 0.68, distalX: 0.56 },
  },
};

const _gltfLoader = new GLTFLoader();

export interface CharacterGlbTemplate {
  scene: THREE.Group;
  animations: THREE.AnimationClip[];
}

let cachedCharacterTemplatePromise: Promise<CharacterGlbTemplate | null> | null = null;

export interface HumanoidBoneMap {
  hips?: THREE.Object3D;
  spine?: THREE.Object3D;
  chest?: THREE.Object3D;
  neck?: THREE.Object3D;
  head?: THREE.Object3D;
  leftUpperArm?: THREE.Object3D;
  leftForeArm?: THREE.Object3D;
  leftHand?: THREE.Object3D;
  rightUpperArm?: THREE.Object3D;
  rightForeArm?: THREE.Object3D;
  rightHand?: THREE.Object3D;
  leftThigh?: THREE.Object3D;
  leftShin?: THREE.Object3D;
  leftFoot?: THREE.Object3D;
  rightThigh?: THREE.Object3D;
  rightShin?: THREE.Object3D;
  rightFoot?: THREE.Object3D;
  leftFingers?: Array<{ bone: THREE.Object3D; rest: THREE.Quaternion; isThumb: boolean }>;
  rightFingers?: Array<{ bone: THREE.Object3D; rest: THREE.Quaternion; isThumb: boolean }>;
}

type HumanoidBoneSlot = Exclude<keyof HumanoidBoneMap, 'leftFingers' | 'rightFingers'>;

const BONE_PATTERNS: Record<HumanoidBoneSlot, RegExp[]> = {
  hips: [/^mixamorig:?hips$/i, /^hips$/i, /^pelvis$/i, /^root$/i],
  spine: [/^mixamorig:?spine$/i, /^spine$/i, /^spine_01$/i],
  chest: [/^mixamorig:?spine2$/i, /^mixamorig:?spine1$/i, /^chest$/i, /^upperchest$/i, /^spine_02$/i],
  neck: [/^mixamorig:?neck$/i, /^neck$/i],
  head: [/^mixamorig:?head$/i, /^head$/i],
  leftUpperArm: [/^mixamorig:?leftarm$/i, /^leftupperarm$/i, /^upper_arm\.l$/i, /^upperarm_l$/i, /^arm\.l$/i],
  leftForeArm: [/^mixamorig:?leftforearm$/i, /^leftforearm$/i, /^leftlowerarm$/i, /^forearm\.l$/i, /^lowerarm_l$/i],
  leftHand: [/^mixamorig:?lefthand$/i, /^lefthand$/i, /^hand\.l$/i, /^hand_l$/i],
  rightUpperArm: [/^mixamorig:?rightarm$/i, /^rightupperarm$/i, /^upper_arm\.r$/i, /^upperarm_r$/i, /^arm\.r$/i],
  rightForeArm: [/^mixamorig:?rightforearm$/i, /^rightforearm$/i, /^rightlowerarm$/i, /^forearm\.r$/i, /^lowerarm_r$/i],
  rightHand: [/^mixamorig:?righthand$/i, /^righthand$/i, /^hand\.r$/i, /^hand_r$/i],
  leftThigh: [/^mixamorig:?leftupleg$/i, /^leftthigh$/i, /^leftupperleg$/i, /^thigh\.l$/i, /^thigh_l$/i],
  leftShin: [/^mixamorig:?leftleg$/i, /^leftshin$/i, /^leftlowerleg$/i, /^shin\.l$/i, /^calf_l$/i],
  leftFoot: [/^mixamorig:?leftfoot$/i, /^leftfoot$/i, /^foot\.l$/i, /^foot_l$/i],
  rightThigh: [/^mixamorig:?rightupleg$/i, /^rightthigh$/i, /^rightupperleg$/i, /^thigh\.r$/i, /^thigh_r$/i],
  rightShin: [/^mixamorig:?rightleg$/i, /^rightshin$/i, /^rightlowerleg$/i, /^shin\.r$/i, /^calf_r$/i],
  rightFoot: [/^mixamorig:?rightfoot$/i, /^rightfoot$/i, /^foot\.r$/i, /^foot_r$/i],
};

function mapHumanoidBones(root: THREE.Object3D): HumanoidBoneMap {
  const bones: HumanoidBoneMap = {};
  const allObjects: THREE.Object3D[] = [];
  root.traverse((obj) => {
    allObjects.push(obj);
  });
  (Object.keys(BONE_PATTERNS) as HumanoidBoneSlot[]).forEach((slot) => {
    for (const pattern of BONE_PATTERNS[slot]) {
      const found = allObjects.find((o) => pattern.test(o.name));
      if (found) {
        bones[slot] = found;
        break;
      }
    }
  });
  const leftFingers: NonNullable<HumanoidBoneMap['leftFingers']> = [];
  const rightFingers: NonNullable<HumanoidBoneMap['rightFingers']> = [];
  for (const obj of allObjects) {
    if (/^mixamorig:?LeftHand(Thumb|Index|Middle|Ring|Pinky)[123]$/i.test(obj.name)) {
      leftFingers.push({
        bone: obj,
        rest: obj.quaternion.clone(),
        isThumb: /Thumb/i.test(obj.name),
      });
    } else if (/^mixamorig:?RightHand(Thumb|Index|Middle|Ring|Pinky)[123]$/i.test(obj.name)) {
      rightFingers.push({
        bone: obj,
        rest: obj.quaternion.clone(),
        isThumb: /Thumb/i.test(obj.name),
      });
    }
  }
  bones.leftFingers = leftFingers;
  bones.rightFingers = rightFingers;
  return bones;
}

/**
 * Loads and normalizes `public/models/character.glb` once (height ~1.72m, feet at y=0, facing -Z).
 * Returns null gracefully if the file is not present yet so the articulated fallback stays active.
 */
export function loadCharacterGlbTemplate(): Promise<CharacterGlbTemplate | null> {
  if (!EXTERNAL_MODEL_CONFIG.useExternalGlb) return Promise.resolve(null);
  if (!cachedCharacterTemplatePromise) {
    cachedCharacterTemplatePromise = _gltfLoader
      .loadAsync(EXTERNAL_MODEL_CONFIG.characterGlbUrl)
      .then((gltf) => {
        const sceneRoot = gltf.scene;
        sceneRoot.updateMatrixWorld(true);
        const box = new THREE.Box3().setFromObject(sceneRoot);
        const size = new THREE.Vector3();
        const center = new THREE.Vector3();
        box.getSize(size);
        box.getCenter(center);

        const norm = new THREE.Group();
        const h = Math.max(0.01, size.y);
        const scale = 1.72 / h;
        sceneRoot.scale.setScalar(scale);
        sceneRoot.position.set(-center.x * scale, -box.min.y * scale, -center.z * scale);
        // Standard Mixamo/GLB models face +Z; our game avatars face -Z
        sceneRoot.rotation.y = Math.PI;
        sceneRoot.traverse((obj) => {
          if (obj instanceof THREE.Mesh) {
            obj.castShadow = true;
            obj.receiveShadow = true;
            obj.frustumCulled = false;
          }
        });
        norm.add(sceneRoot);
        return {
          scene: norm,
          animations: gltf.animations ?? [],
        };
      })
      .catch(() => null);
  }
  return cachedCharacterTemplatePromise;
}

/**
 * Hidden future hook: loads an optional external .glb model when EXTERNAL_MODEL_CONFIG.useExternalGlb is enabled.
 */
export async function loadOptionalExternalGlb(url: string): Promise<THREE.Group | null> {
  if (!EXTERNAL_MODEL_CONFIG.useExternalGlb) return null;
  try {
    const gltf = await _gltfLoader.loadAsync(url);
    return gltf.scene;
  } catch {
    return null;
  }
}

function createArticulatedFinger(
  mats: WeaponMaterials,
  opts: {
    radius: number;
    proximalLen: number;
    distalLen: number;
    pos: [number, number, number];
    restRot: [number, number, number];
  },
): FingerJointPair {
  const base = new THREE.Group();
  base.position.set(opts.pos[0], opts.pos[1], opts.pos[2]);
  base.rotation.set(opts.restRot[0], opts.restRot[1], opts.restRot[2]);

  // Smooth knuckle sphere
  const knuckle = new THREE.Mesh(new THREE.SphereGeometry(opts.radius * 1.04, 10, 8), mats.skin);
  knuckle.castShadow = true;
  base.add(knuckle);

  // Proximal phalanx pointing forward along -Z
  const proxGeo = new THREE.CapsuleGeometry(opts.radius, opts.proximalLen, 6, 10);
  proxGeo.rotateX(Math.PI / 2);
  const prox = new THREE.Mesh(proxGeo, mats.skin);
  prox.position.set(0, 0, -opts.proximalLen * 0.5 - opts.radius * 0.15);
  prox.castShadow = true;
  base.add(prox);

  // Distal joint at the tip of proximal phalanx
  const distal = new THREE.Group();
  distal.position.set(0, 0, -opts.proximalLen - opts.radius * 0.3);
  base.add(distal);

  const midJoint = new THREE.Mesh(new THREE.SphereGeometry(opts.radius * 0.94, 8, 8), mats.skin);
  distal.add(midJoint);

  const distGeo = new THREE.CapsuleGeometry(opts.radius * 0.88, opts.distalLen, 6, 10);
  distGeo.rotateX(Math.PI / 2);
  const dist = new THREE.Mesh(distGeo, mats.skin);
  dist.position.set(0, 0, -opts.distalLen * 0.5 - opts.radius * 0.15);
  dist.castShadow = true;
  distal.add(dist);

  return {
    base,
    distal,
    restBaseRot: base.rotation.clone(),
    restDistalRot: distal.rotation.clone(),
  };
}

/**
 * Builds a stylized smooth cartoon 5-finger articulated hand (matching the rounded 3D reference).
 * Exposes `hand.userData.rig` (`ArticulatedHandRig`) for per-finger pose animation.
 * Also supports attaching an external GLB rig later via `EXTERNAL_MODEL_CONFIG`.
 */
export function buildArticulatedHand(isRight: boolean, mats: WeaponMaterials): THREE.Group {
  const hand = new THREE.Group();
  const proceduralGroup = new THREE.Group();
  hand.add(proceduralGroup);
  const side = isRight ? 1 : -1;

  // Smooth rounded cartoon palm (compact & clean, zero protruding wrist/forearm stump!)
  const palmCore = new THREE.Mesh(new THREE.SphereGeometry(0.029, 14, 12), mats.skin);
  palmCore.scale.set(0.96, 0.56, 1.04);
  palmCore.position.set(0, -0.002, 0.006);
  palmCore.castShadow = true;
  proceduralGroup.add(palmCore);

  // Subtle rounded palm heel (stays compact at z <= 0.024)
  const heel = new THREE.Mesh(new THREE.SphereGeometry(0.022, 12, 10), mats.skin);
  heel.scale.set(0.92, 0.62, 0.72);
  heel.position.set(0, -0.003, 0.022);
  proceduralGroup.add(heel);

  // Thumb (inner side toward center of body: -side * X)
  const thumb = createArticulatedFinger(mats, {
    radius: 0.0085,
    proximalLen: 0.017,
    distalLen: 0.014,
    pos: [-side * 0.025, -0.003, 0.014],
    restRot: [0.08, side * 0.58, side * 0.35],
  });
  proceduralGroup.add(thumb.base);

  // 4 fingers across the top edge of the palm (-Z direction)
  const index = createArticulatedFinger(mats, {
    radius: 0.0074,
    proximalLen: 0.02,
    distalLen: 0.016,
    pos: [-side * 0.018, 0.003, -0.02],
    restRot: [0, side * 0.09, 0],
  });
  const middle = createArticulatedFinger(mats, {
    radius: 0.0076,
    proximalLen: 0.023,
    distalLen: 0.018,
    pos: [-side * 0.005, 0.004, -0.022],
    restRot: [0, side * 0.02, 0],
  });
  const ring = createArticulatedFinger(mats, {
    radius: 0.0072,
    proximalLen: 0.02,
    distalLen: 0.016,
    pos: [side * 0.008, 0.003, -0.02],
    restRot: [0, -side * 0.05, 0],
  });
  const pinky = createArticulatedFinger(mats, {
    radius: 0.0064,
    proximalLen: 0.015,
    distalLen: 0.013,
    pos: [side * 0.02, 0.001, -0.016],
    restRot: [0, -side * 0.14, 0],
  });

  proceduralGroup.add(index.base, middle.base, ring.base, pinky.base);

  const rig: ArticulatedHandRig = {
    isRight,
    root: hand,
    currentPose: 'grip_pipe',
    fingers: { thumb, index, middle, ring, pinky },
  };
  hand.userData.rig = rig;

  // Apply default grip pose immediately on procedural fallback
  applyHandPose(hand, 'grip_pipe', 1);

  // Upgrade seamlessly to the auto-rigged external GLB hand (public/models/hand-lowpoly.glb)
  if (EXTERNAL_MODEL_CONFIG.useExternalHandGlb) {
    void buildAutoRiggedGlbHand(isRight, mats.skin).then((glbResult) => {
      if (!glbResult) return;
      proceduralGroup.visible = false;
      hand.add(glbResult.mesh);
      rig.fingers = glbResult.fingers;
      rig.externalGlbRoot = glbResult.mesh;
      applyHandPose(hand, rig.currentPose, 1);
    });
  }

  return hand;
}

function applyFingerTarget(
  joint: FingerJointPair,
  target: FingerPoseAngles,
  side: number,
  blend: number,
) {
  // Curl inward (-X bends downward toward palm in -Z forward hand space)
  const targetBaseX = joint.restBaseRot.x - target.baseX;
  const targetBaseY = joint.restBaseRot.y + (target.baseY ?? 0) * side;
  const targetBaseZ = joint.restBaseRot.z + (target.baseZ ?? 0) * side;
  const targetDistalX = joint.restDistalRot.x - target.distalX;

  joint.base.rotation.x = THREE.MathUtils.lerp(joint.base.rotation.x, targetBaseX, blend);
  joint.base.rotation.y = THREE.MathUtils.lerp(joint.base.rotation.y, targetBaseY, blend);
  joint.base.rotation.z = THREE.MathUtils.lerp(joint.base.rotation.z, targetBaseZ, blend);
  joint.distal.rotation.x = THREE.MathUtils.lerp(joint.distal.rotation.x, targetDistalX, blend);
  if (joint.tip && joint.restTipRot) {
    const targetTipX = joint.restTipRot.x - (target.tipX ?? target.distalX * 0.72);
    joint.tip.rotation.x = THREE.MathUtils.lerp(joint.tip.rotation.x, targetTipX, blend);
  }
}

/**
 * Smoothly blends all 5 fingers of a hand to a named pose.
 */
export function applyHandPose(hand: THREE.Group, pose: HandPoseName, blend = 0.35) {
  const rig = hand.userData.rig as ArticulatedHandRig | undefined;
  if (!rig) return;
  rig.currentPose = pose;
  const spec = HAND_POSES[pose];
  const side = rig.isRight ? 1 : -1;
  const t = Math.max(0, Math.min(1, blend));

  applyFingerTarget(rig.fingers.thumb, spec.thumb, side, t);
  applyFingerTarget(rig.fingers.index, spec.index, side, t);
  applyFingerTarget(rig.fingers.middle, spec.middle, side, t);
  applyFingerTarget(rig.fingers.ring, spec.ring, side, t);
  applyFingerTarget(rig.fingers.pinky, spec.pinky, side, t);
}

export type CharacterAvatarMode = 'local_fp' | 'remote_tp';

export interface StylizedCharacterAvatar {
  mode: CharacterAvatarMode;
  root: THREE.Group;
  bodyPivot: THREE.Group;
  headPivot: THREE.Group;
  leftArmPivot: THREE.Group;
  rightArmPivot: THREE.Group;
  leftElbowPivot: THREE.Group;
  rightElbowPivot: THREE.Group;
  leftHand: THREE.Group;
  rightHand: THREE.Group;
  weaponPivot: THREE.Group;
  leftLegPivot: THREE.Group;
  rightLegPivot: THREE.Group;
  leftKneePivot: THREE.Group;
  rightKneePivot: THREE.Group;
  weaponMesh: THREE.Object3D | null;
  weaponKey: string;
  targetPos: THREE.Vector3;
  targetYaw: number;
  targetPitch: number;
  isSprinting: boolean;
  isCrouching: boolean;
  isSliding: boolean;
  slideProgress: number;
  walkPhase: number;
  glbRoot: THREE.Object3D | null;
  glbBones: HumanoidBoneMap | null;
  glbRestQuats: Partial<Record<HumanoidBoneSlot, THREE.Quaternion>> | null;
  glbRestHipsY: number;
  glbMixer: THREE.AnimationMixer | null;
  glbWalkAction: THREE.AnimationAction | null;
  glbRunAction: THREE.AnimationAction | null;
}

/**
 * Builds the unified 3D character rig used for both remote multiplayer avatars (`remote_tp`)
 * and the local first-person body + sliding legs (`local_fp`). Automatically upgrades to
 * `public/models/character.glb` via SkeletonUtils.clone if the file exists.
 */
export function createStylizedCharacterAvatar(opts: {
  nickname: string;
  shortsColor: string;
  mats: WeaponMaterials;
  mode?: CharacterAvatarMode;
}): StylizedCharacterAvatar {
  const mode: CharacterAvatarMode = opts.mode ?? 'remote_tp';
  const isLocalFp = mode === 'local_fp';
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const skinMat = new THREE.MeshStandardMaterial({
    color: 0xe6baa0,
    roughness: 0.72,
    metalness: 0.02,
  });
  const shortsMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(opts.shortsColor || '#437988'),
    roughness: 0.78,
    metalness: 0.04,
  });
  const shirtMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(opts.shortsColor || '#437988').multiplyScalar(0.72),
    roughness: 0.82,
    metalness: 0.03,
  });
  const eyeMat = new THREE.MeshStandardMaterial({
    color: 0x221a16,
    roughness: 0.35,
  });
  const shoeMat = new THREE.MeshStandardMaterial({
    color: 0x2d333b,
    roughness: 0.8,
  });
  const soleMat = new THREE.MeshStandardMaterial({
    color: 0xe5e7eb,
    roughness: 0.75,
  });

  // --- ARTICULATED LEGS (HIP -> THIGH -> KNEE -> SHIN -> SNEAKER) ---
  const buildLeg = (side: -1 | 1) => {
    const hip = new THREE.Group();
    hip.position.set(side * 0.115, 0.74, 0);

    const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.076, 0.36, 14), shortsMat);
    thigh.position.y = -0.17;
    thigh.castShadow = true;
    hip.add(thigh);

    const knee = new THREE.Group();
    knee.position.set(0, -0.36, 0);
    hip.add(knee);

    const shin = new THREE.Mesh(new THREE.CapsuleGeometry(0.054, 0.26, 6, 12), skinMat);
    shin.position.y = -0.16;
    shin.castShadow = true;
    knee.add(shin);

    // Stylized sneaker / boot (clearly visible in 1st-person when sliding!)
    const shoeUpper = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.08, 0.23), shoeMat);
    shoeUpper.position.set(0, -0.33, -0.045);
    shoeUpper.castShadow = true;
    knee.add(shoeUpper);

    const shoeSole = new THREE.Mesh(new THREE.BoxGeometry(0.118, 0.028, 0.242), soleMat);
    shoeSole.position.set(0, -0.375, -0.045);
    knee.add(shoeSole);

    return { hip, knee };
  };

  const leftLeg = buildLeg(-1);
  const rightLeg = buildLeg(1);
  bodyPivot.add(leftLeg.hip, rightLeg.hip);

  // --- SHORTS PELVIS ---
  const shortsWaist = new THREE.Mesh(new THREE.CylinderGeometry(0.195, 0.205, 0.22, 16), shortsMat);
  shortsWaist.position.y = 0.78;
  shortsWaist.castShadow = true;
  bodyPivot.add(shortsWaist);

  const waistband = new THREE.Mesh(new THREE.TorusGeometry(0.196, 0.018, 8, 20), shortsMat);
  waistband.rotation.x = Math.PI / 2;
  waistband.position.y = 0.885;
  bodyPivot.add(waistband);

  // --- SMOOTH TORSO & NECK ---
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.18, 0.28, 8, 16), shirtMat);
  torso.scale.set(1.02, 1.0, 0.78);
  torso.position.y = 1.06;
  torso.castShadow = true;
  bodyPivot.add(torso);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.072, 0.1, 12), skinMat);
  neck.position.y = 1.32;
  neck.visible = !isLocalFp;
  bodyPivot.add(neck);

  // --- CUTE CARTOON HEAD (hidden in local_fp to prevent camera clipping) ---
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 1.36, 0);
  headPivot.visible = !isLocalFp;
  bodyPivot.add(headPivot);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.215, 20, 16), skinMat);
  head.scale.set(0.96, 1.06, 0.96);
  head.position.y = 0.21;
  head.castShadow = true;
  headPivot.add(head);

  // Ears
  for (const side of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.044, 10, 10), skinMat);
    ear.scale.set(0.6, 1.05, 0.75);
    ear.position.set(side * 0.205, 0.2, 0.01);
    headPivot.add(ear);
  }

  // Dark oval eyes (-Z is forward!)
  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.CapsuleGeometry(0.014, 0.016, 6, 8), eyeMat);
    eye.position.set(side * 0.074, 0.23, -0.195);
    headPivot.add(eye);
  }

  // Cute round nose
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.022, 10, 8), skinMat);
  nose.position.set(0, 0.195, -0.212);
  headPivot.add(nose);

  // Gentle curved smile
  const smile = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.0055, 6, 12, Math.PI * 0.78), eyeMat);
  smile.position.set(0, 0.158, -0.198);
  smile.rotation.z = Math.PI + Math.PI * 0.11;
  headPivot.add(smile);

  // --- ARTICULATED ARMS (SHOULDER -> ELBOW -> FOREARM -> 5-FINGER HAND) ---
  const buildArm = (isRight: boolean) => {
    const side = isRight ? 1 : -1;
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.21, 1.24, 0);
    // Arms in local_fp are rendered by FirstPersonArms inside viewModelRoot with 2-bone IK
    shoulder.visible = !isLocalFp;

    const upperArm = new THREE.Mesh(new THREE.CapsuleGeometry(0.048, 0.18, 6, 10), shirtMat);
    upperArm.rotation.x = Math.PI / 2;
    upperArm.position.set(0, -0.01, -0.1);
    upperArm.castShadow = true;
    shoulder.add(upperArm);

    const elbow = new THREE.Group();
    elbow.position.set(0, -0.015, -0.22);
    shoulder.add(elbow);

    const forearm = new THREE.Mesh(new THREE.CapsuleGeometry(0.04, 0.18, 6, 10), skinMat);
    forearm.rotation.x = Math.PI / 2;
    forearm.position.set(0, 0, -0.1);
    forearm.castShadow = true;
    elbow.add(forearm);

    const hand = buildArticulatedHand(isRight, opts.mats);
    hand.scale.setScalar(1.28);
    hand.position.set(0, 0, -0.21);
    elbow.add(hand);

    return { shoulder, elbow, hand };
  };

  const leftArm = buildArm(false);
  const rightArm = buildArm(true);
  bodyPivot.add(leftArm.shoulder, rightArm.shoulder);

  // Weapon pivot attached to right forearm/hand area
  const weaponPivot = new THREE.Group();
  weaponPivot.position.set(0, 0.01, -0.22);
  rightArm.elbow.add(weaponPivot);

  // Floating nickname sprite (multiplayer remote only)
  if (!isLocalFp) {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 64;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = 'rgba(10, 12, 16, 0.78)';
      ctx.fillRect(16, 12, 224, 40);
      ctx.strokeStyle = opts.shortsColor || '#38bdf8';
      ctx.lineWidth = 3;
      ctx.strokeRect(16, 12, 224, 40);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 24px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(opts.nickname.slice(0, 14), 128, 33);
    }
    const labelTex = new THREE.CanvasTexture(canvas);
    const labelMat = new THREE.SpriteMaterial({ map: labelTex, transparent: true, depthTest: false });
    const label = new THREE.Sprite(labelMat);
    label.position.set(0, 2.02, 0);
    label.scale.set(1.25, 0.31, 1);
    root.add(label);
  }

  const avatar: StylizedCharacterAvatar = {
    mode,
    root,
    bodyPivot,
    headPivot,
    leftArmPivot: leftArm.shoulder,
    rightArmPivot: rightArm.shoulder,
    leftElbowPivot: leftArm.elbow,
    rightElbowPivot: rightArm.elbow,
    leftHand: leftArm.hand,
    rightHand: rightArm.hand,
    weaponPivot,
    leftLegPivot: leftLeg.hip,
    rightLegPivot: rightLeg.hip,
    leftKneePivot: leftLeg.knee,
    rightKneePivot: rightLeg.knee,
    weaponMesh: null,
    weaponKey: '',
    targetPos: new THREE.Vector3(),
    targetYaw: 0,
    targetPitch: 0,
    isSprinting: false,
    isCrouching: false,
    isSliding: false,
    slideProgress: 0,
    walkPhase: 0,
    glbRoot: null,
    glbBones: null,
    glbRestQuats: null,
    glbRestHipsY: 0.86,
    glbMixer: null,
    glbWalkAction: null,
    glbRunAction: null,
  };

  // Async upgrade to external character.glb (if present in public/models/character.glb)
  if (EXTERNAL_MODEL_CONFIG.useExternalGlb) {
    void loadCharacterGlbTemplate().then((template) => {
      if (!template) return;
      const cloned = SkeletonUtils.clone(template.scene);
      const bones = mapHumanoidBones(cloned);
      const restQuats: Partial<Record<HumanoidBoneSlot, THREE.Quaternion>> = {};
      (Object.keys(BONE_PATTERNS) as HumanoidBoneSlot[]).forEach((slot) => {
        const b = bones[slot];
        if (b) restQuats[slot] = b.quaternion.clone();
      });

      avatar.glbRoot = cloned;
      avatar.glbBones = bones;
      avatar.glbRestQuats = restQuats;
      avatar.glbRestHipsY = bones.hips ? bones.hips.position.y : 0.86;

      if (template.animations.length > 0) {
        const mixer = new THREE.AnimationMixer(cloned);
        const walkClip =
          template.animations.find((a) => /walk/i.test(a.name)) ?? template.animations[0];
        const runClip =
          template.animations.find((a) => /run/i.test(a.name)) ?? walkClip;
        avatar.glbMixer = mixer;
        avatar.glbWalkAction = mixer.clipAction(walkClip);
        avatar.glbRunAction = mixer.clipAction(runClip);
        avatar.glbWalkAction.play();
        avatar.glbRunAction.play();
        avatar.glbWalkAction.setEffectiveWeight(0);
        avatar.glbRunAction.setEffectiveWeight(0);
      }

      // Hide procedural body meshes while keeping weaponPivot & remote label intact
      bodyPivot.visible = false;
      if (isLocalFp) {
        if (bones.neck) bones.neck.scale.setScalar(0.001);
        if (bones.head) bones.head.scale.setScalar(0.001);
        if (bones.leftUpperArm) bones.leftUpperArm.scale.setScalar(0.001);
        if (bones.rightUpperArm) bones.rightUpperArm.scale.setScalar(0.001);
      } else if (bones.rightHand) {
        // Re-parent weaponPivot to the GLB right hand so held blowguns/karambit track the skeleton
        bones.rightHand.add(weaponPivot);
        weaponPivot.position.set(0, 0.04, 0.02);
        weaponPivot.rotation.set(Math.PI * 0.5, 0, 0);
      }
      root.add(cloned);
    });
  }

  return avatar;
}

const _glbDeltaEuler = new THREE.Euler();
const _glbDeltaQuat = new THREE.Quaternion();

function setBoneRelative(
  bone: THREE.Object3D | undefined,
  rest: THREE.Quaternion | undefined,
  rx: number,
  ry: number,
  rz: number,
) {
  if (!bone || !rest) return;
  _glbDeltaEuler.set(rx, ry, rz, 'XYZ');
  _glbDeltaQuat.setFromEuler(_glbDeltaEuler);
  bone.quaternion.copy(rest).multiply(_glbDeltaQuat);
}

function applyGlbPose(
  avatar: StylizedCharacterAvatar,
  opts: {
    dt: number;
    speed: number;
    isSprinting: boolean;
    isCrouching: boolean;
    isSliding: boolean;
    bodyDropY: number;
    torsoLeanX: number;
    headPitchX: number;
    leftHipX: number;
    leftKneeX: number;
    rightHipX: number;
    rightKneeX: number;
    leftArmX: number;
    rightArmX: number;
  },
) {
  const bones = avatar.glbBones;
  const rest = avatar.glbRestQuats;
  if (!bones || !rest) return;

  // Use embedded Walking / Running AnimationClips when moving upright
  const useLocomotionClip =
    Boolean(avatar.glbMixer && avatar.glbWalkAction && avatar.glbRunAction) &&
    !opts.isSliding &&
    !opts.isCrouching &&
    opts.speed > 0.35;

  if (avatar.glbMixer && avatar.glbWalkAction && avatar.glbRunAction) {
    if (useLocomotionClip) {
      const runBlend = opts.isSprinting ? 1 : 0;
      avatar.glbWalkAction.setEffectiveWeight(1 - runBlend);
      avatar.glbRunAction.setEffectiveWeight(runBlend);
      avatar.glbMixer.update(opts.dt);
    } else {
      avatar.glbWalkAction.setEffectiveWeight(0);
      avatar.glbRunAction.setEffectiveWeight(0);
    }
  }

  if (bones.hips) {
    bones.hips.position.y = avatar.glbRestHipsY + opts.bodyDropY;
  }

  if (!useLocomotionClip) {
    // Mixamo LeftUpLeg/RightUpLeg rest quat has X=180deg flip -> negative local X swings leg forward!
    setBoneRelative(bones.spine, rest.spine, opts.torsoLeanX, 0, 0);
    setBoneRelative(bones.leftThigh, rest.leftThigh, -opts.leftHipX, 0, 0);
    setBoneRelative(bones.leftShin, rest.leftShin, -opts.leftKneeX, 0, 0);
    setBoneRelative(bones.rightThigh, rest.rightThigh, -opts.rightHipX, 0, 0);
    setBoneRelative(bones.rightShin, rest.rightShin, -opts.rightKneeX, 0, 0);
  }

  if (avatar.mode === 'remote_tp') {
    setBoneRelative(bones.head, rest.head, opts.headPitchX, 0, 0);
    // Relax Mixamo T-pose arms down & forward into a natural blowgun stance
    setBoneRelative(bones.leftUpperArm, rest.leftUpperArm, -0.35 + opts.leftArmX, 0.25, -1.05);
    setBoneRelative(bones.rightUpperArm, rest.rightUpperArm, -0.55 + opts.rightArmX, -0.2, 1.05);
  }
}

const _ikPosA = new THREE.Vector3();
const _ikPosB = new THREE.Vector3();
const _ikPosC = new THREE.Vector3();
const _ikDir = new THREE.Vector3();
const _ikCurDir = new THREE.Vector3();
const _ikPole = new THREE.Vector3();
const _ikBend = new THREE.Vector3();
const _ikElbow = new THREE.Vector3();
const _ikDeltaQ = new THREE.Quaternion();
const _ikCurWQ = new THREE.Quaternion();
const _ikParentWQ = new THREE.Quaternion();

function aimBoneTowardWorld(
  bone: THREE.Object3D,
  childBone: THREE.Object3D,
  targetWorld: THREE.Vector3,
) {
  bone.updateMatrixWorld(true);
  bone.getWorldPosition(_ikPosA);
  childBone.getWorldPosition(_ikPosB);
  _ikCurDir.subVectors(_ikPosB, _ikPosA);
  _ikDir.subVectors(targetWorld, _ikPosA);
  if (_ikCurDir.lengthSq() < 1e-8 || _ikDir.lengthSq() < 1e-8) return;
  _ikCurDir.normalize();
  _ikDir.normalize();

  _ikDeltaQ.setFromUnitVectors(_ikCurDir, _ikDir);
  bone.getWorldQuaternion(_ikCurWQ);
  _ikCurWQ.premultiply(_ikDeltaQ);

  if (bone.parent) {
    bone.parent.getWorldQuaternion(_ikParentWQ);
    bone.quaternion.copy(_ikParentWQ.invert().multiply(_ikCurWQ));
  } else {
    bone.quaternion.copy(_ikCurWQ);
  }
  bone.updateMatrixWorld(true);
}

function curlGlbFingers(
  fingers: NonNullable<HumanoidBoneMap['leftFingers']> | undefined,
  curlRad = 1.05,
) {
  if (!fingers) return;
  for (const f of fingers) {
    const angle = f.isThumb ? curlRad * 0.55 : curlRad;
    _glbDeltaEuler.set(angle, 0, f.isThumb ? 0.35 : 0, 'XYZ');
    _glbDeltaQuat.setFromEuler(_glbDeltaEuler);
    f.bone.quaternion.copy(f.rest).multiply(_glbDeltaQuat);
  }
}

function solveGlbArmIk(
  rootQuat: THREE.Quaternion,
  upperArm: THREE.Object3D | undefined,
  foreArm: THREE.Object3D | undefined,
  hand: THREE.Object3D | undefined,
  restUpper: THREE.Quaternion | undefined,
  restFore: THREE.Quaternion | undefined,
  restHand: THREE.Quaternion | undefined,
  fingers: NonNullable<HumanoidBoneMap['leftFingers']> | undefined,
  targetWorld: THREE.Vector3,
  side: -1 | 1,
) {
  if (!upperArm || !foreArm || !hand || !restUpper || !restFore) return;

  // Reset to bind orientation & unit scale before solving so twist/stretch never accumulates
  upperArm.quaternion.copy(restUpper);
  foreArm.quaternion.copy(restFore);
  if (restHand) hand.quaternion.copy(restHand);
  upperArm.scale.set(1, 1, 1);
  foreArm.scale.set(1, 1, 1);
  hand.scale.set(1, 1, 1);
  upperArm.updateMatrixWorld(true);

  upperArm.getWorldPosition(_ikPosA);
  foreArm.getWorldPosition(_ikPosB);
  hand.getWorldPosition(_ikPosC);

  const l1Base = _ikPosA.distanceTo(_ikPosB);
  const l2Base = _ikPosB.distanceTo(_ikPosC);
  const maxBase = (l1Base + l2Base) * 0.96;

  // Offset target 6cm back toward shoulder so the closed FIST (not the wrist) sits on the pipe grip!
  _ikDir.subVectors(targetWorld, _ikPosA);
  const rawLen = _ikDir.length();
  if (rawLen < 0.08 || maxBase < 0.03) return;
  _ikDir.divideScalar(rawLen);
  const rawDist = Math.max(0.08, rawLen - 0.065);

  // Stretch smoothly along the limb axis if weapon grip is beyond the cartoon arm's natural reach
  const stretch = rawDist > maxBase ? rawDist / maxBase : 1.0;
  if (stretch > 1.001) {
    upperArm.scale.set(1, stretch, 1);
    foreArm.scale.set(1, stretch, 1);
    hand.scale.setScalar(1 / stretch);
    upperArm.updateMatrixWorld(true);
  }

  const l1 = l1Base * stretch;
  const l2 = l2Base * stretch;
  const d = THREE.MathUtils.clamp(rawDist, 0.05, l1 + l2 - 0.004);

  const cosA = THREE.MathUtils.clamp(
    (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d),
    -1,
    1,
  );
  const along = l1 * cosA;
  const perp = l1 * Math.sqrt(Math.max(0, 1 - cosA * cosA));

  // Wide downward-outward pole vector so arms frame the bottom corners and never cross the crosshair
  _ikPole.set(side * 1.15, -0.85, 0.15).normalize().applyQuaternion(rootQuat);
  _ikBend.copy(_ikPole).addScaledVector(_ikDir, -_ikPole.dot(_ikDir));
  if (_ikBend.lengthSq() < 1e-6) {
    _ikBend.set(side, -1, 0).normalize().applyQuaternion(rootQuat);
  } else {
    _ikBend.normalize();
  }

  _ikElbow.copy(_ikPosA).addScaledVector(_ikDir, along).addScaledVector(_ikBend, perp);
  _ikPosC.copy(_ikPosA).addScaledVector(_ikDir, d);

  aimBoneTowardWorld(upperArm, foreArm, _ikElbow);
  aimBoneTowardWorld(foreArm, hand, _ikPosC);
  curlGlbFingers(fingers, 1.05);
}

/**
 * Updates the local player's 3D world-space body, legs & continuous GLB arms
 * (zero-lag, camera-safe offset, and forward-extended 3D leg visible when sliding!).
 */
export function updateLocalPlayerBodyRig(
  avatar: StylizedCharacterAvatar,
  state: {
    x: number;
    y: number;
    z: number;
    yaw: number;
    horizSpeed: number;
    isSprinting: boolean;
    isCrouching: boolean;
    isSliding: boolean;
    slideProgress: number;
    rightHandTarget?: THREE.Vector3 | null;
    leftHandTarget?: THREE.Vector3 | null;
  },
  dt: number,
) {
  avatar.root.position.set(state.x, state.y, state.z);
  avatar.root.rotation.y = state.yaw;
  avatar.isSprinting = state.isSprinting;
  avatar.isCrouching = state.isCrouching;
  avatar.isSliding = state.isSliding;
  avatar.slideProgress = state.slideProgress;

  const k = Math.min(1, dt * 15);
  let targetBodyZ = 0.28;
  let targetBodyY = 0;
  let targetBodyRotX = 0;
  let leftHipX = 0;
  let leftKneeX = 0;
  let rightHipX = 0;
  let rightKneeX = 0;

  if (state.isSliding) {
    // Slide pose: torso leans BACKWARD (-0.58) behind camera, left leg kicks straight forward, right leg tucks!
    targetBodyY = -0.44;
    targetBodyZ = 0.26;
    targetBodyRotX = -0.58;
    leftHipX = 1.42;
    leftKneeX = -0.08;
    rightHipX = 0.85;
    rightKneeX = -1.38;
  } else if (state.isCrouching) {
    targetBodyY = -0.32;
    targetBodyZ = 0.3;
    targetBodyRotX = -0.14;
    leftHipX = 0.65;
    leftKneeX = -1.15;
    rightHipX = 0.55;
    rightKneeX = -1.05;
  } else if (state.horizSpeed > 0.35) {
    avatar.walkPhase += dt * (state.isSprinting ? 12 : 8.2);
    const swing = Math.sin(avatar.walkPhase) * (state.isSprinting ? 0.62 : 0.4);
    leftHipX = swing;
    rightHipX = -swing;
    leftKneeX = Math.max(0, -swing) * -0.7;
    rightKneeX = Math.max(0, swing) * -0.7;
    targetBodyRotX = state.isSprinting ? -0.08 : 0;
  }

  avatar.bodyPivot.position.y += (targetBodyY - avatar.bodyPivot.position.y) * k;
  avatar.bodyPivot.position.z += (targetBodyZ - avatar.bodyPivot.position.z) * k;
  avatar.bodyPivot.rotation.x += (targetBodyRotX - avatar.bodyPivot.rotation.x) * k;
  avatar.leftLegPivot.rotation.x += (leftHipX - avatar.leftLegPivot.rotation.x) * k;
  avatar.leftKneePivot.rotation.x += (leftKneeX - avatar.leftKneePivot.rotation.x) * k;
  avatar.rightLegPivot.rotation.x += (rightHipX - avatar.rightLegPivot.rotation.x) * k;
  avatar.rightKneePivot.rotation.x += (rightKneeX - avatar.rightKneePivot.rotation.x) * k;

  if (avatar.glbBones) {
    if (avatar.glbRoot) {
      avatar.glbRoot.position.z = avatar.bodyPivot.position.z;
    }
    applyGlbPose(avatar, {
      dt,
      speed: state.horizSpeed,
      isSprinting: state.isSprinting,
      isCrouching: state.isCrouching,
      isSliding: state.isSliding,
      bodyDropY: avatar.bodyPivot.position.y,
      torsoLeanX: avatar.bodyPivot.rotation.x,
      headPitchX: 0,
      leftHipX: avatar.leftLegPivot.rotation.x,
      leftKneeX: avatar.leftKneePivot.rotation.x,
      rightHipX: avatar.rightLegPivot.rotation.x,
      rightKneeX: avatar.rightKneePivot.rotation.x,
      leftArmX: 0,
      rightArmX: 0,
    });

    avatar.root.updateMatrixWorld(true);
    const bones = avatar.glbBones;
    const rest = avatar.glbRestQuats;
    if (rest) {
      if (state.rightHandTarget) {
        solveGlbArmIk(
          avatar.root.quaternion,
          bones.rightUpperArm,
          bones.rightForeArm,
          bones.rightHand,
          rest.rightUpperArm,
          rest.rightForeArm,
          rest.rightHand,
          bones.rightFingers,
          state.rightHandTarget,
          1,
        );
      }
      if (state.leftHandTarget) {
        solveGlbArmIk(
          avatar.root.quaternion,
          bones.leftUpperArm,
          bones.leftForeArm,
          bones.leftHand,
          rest.leftUpperArm,
          rest.leftForeArm,
          rest.leftHand,
          bones.leftFingers,
          state.leftHandTarget,
          -1,
        );
      }
    }
  }
}

/**
 * Smoothly updates a remote player's stylized character pose (interpolation, walk/sprint swing, slide, aim pitch).
 */
export function updateStylizedCharacterAvatar(avatar: StylizedCharacterAvatar, dt: number) {
  const alpha = Math.min(1, dt * 14);
  const prevX = avatar.root.position.x;
  const prevZ = avatar.root.position.z;

  avatar.root.position.lerp(avatar.targetPos, alpha);

  const dx = avatar.root.position.x - prevX;
  const dz = avatar.root.position.z - prevZ;
  const speed = dt > 0.0001 ? Math.hypot(dx, dz) / dt : 0;

  // Shortest-angle yaw lerp
  let diff = avatar.targetYaw - avatar.root.rotation.y;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  avatar.root.rotation.y += diff * alpha;

  avatar.headPivot.rotation.x += (avatar.targetPitch * 0.65 - avatar.headPivot.rotation.x) * alpha;
  avatar.rightArmPivot.rotation.x +=
    (avatar.targetPitch * 0.85 - avatar.rightArmPivot.rotation.x) * alpha;

  if (avatar.isSliding) {
    avatar.bodyPivot.position.y += (-0.42 - avatar.bodyPivot.position.y) * Math.min(1, dt * 12);
    avatar.bodyPivot.rotation.x += (-0.52 - avatar.bodyPivot.rotation.x) * Math.min(1, dt * 12);
    avatar.leftLegPivot.rotation.x += (1.35 - avatar.leftLegPivot.rotation.x) * Math.min(1, dt * 12);
    avatar.leftKneePivot.rotation.x += (-0.08 - avatar.leftKneePivot.rotation.x) * Math.min(1, dt * 12);
    avatar.rightLegPivot.rotation.x += (0.85 - avatar.rightLegPivot.rotation.x) * Math.min(1, dt * 12);
    avatar.rightKneePivot.rotation.x += (-1.35 - avatar.rightKneePivot.rotation.x) * Math.min(1, dt * 12);
    avatar.leftArmPivot.rotation.set(-0.45, 0.35, -0.3);
  } else {
    avatar.bodyPivot.position.y += (0 - avatar.bodyPivot.position.y) * Math.min(1, dt * 12);
    const sprintLean = avatar.isSprinting && speed > 1.2 ? -0.1 : 0;
    avatar.bodyPivot.rotation.x += (sprintLean - avatar.bodyPivot.rotation.x) * Math.min(1, dt * 10);

    if (speed > 0.35) {
      avatar.walkPhase += dt * (avatar.isSprinting ? 12 : 8);
      const swing = Math.sin(avatar.walkPhase) * (avatar.isSprinting ? 0.65 : 0.42);
      avatar.leftLegPivot.rotation.x = swing;
      avatar.rightLegPivot.rotation.x = -swing;
      avatar.leftKneePivot.rotation.x = Math.max(0, -swing) * -0.7;
      avatar.rightKneePivot.rotation.x = Math.max(0, swing) * -0.7;
      avatar.leftArmPivot.rotation.set(avatar.targetPitch * 0.45 - swing * 0.35, 0.12, 0);
    } else {
      avatar.leftLegPivot.rotation.x *= Math.max(0, 1 - dt * 10);
      avatar.rightLegPivot.rotation.x *= Math.max(0, 1 - dt * 10);
      avatar.leftKneePivot.rotation.x *= Math.max(0, 1 - dt * 10);
      avatar.rightKneePivot.rotation.x *= Math.max(0, 1 - dt * 10);
      avatar.leftArmPivot.rotation.set(avatar.targetPitch * 0.55, 0.25, 0);
    }
  }

  if (avatar.glbBones) {
    applyGlbPose(avatar, {
      dt,
      speed,
      isSprinting: avatar.isSprinting,
      isCrouching: avatar.isCrouching,
      isSliding: avatar.isSliding,
      bodyDropY: avatar.bodyPivot.position.y,
      torsoLeanX: avatar.bodyPivot.rotation.x,
      headPitchX: avatar.headPivot.rotation.x,
      leftHipX: avatar.leftLegPivot.rotation.x,
      leftKneeX: avatar.leftKneePivot.rotation.x,
      rightHipX: avatar.rightLegPivot.rotation.x,
      rightKneeX: avatar.rightKneePivot.rotation.x,
      leftArmX: avatar.leftArmPivot.rotation.x,
      rightArmX: avatar.rightArmPivot.rotation.x,
    });
  }
}
