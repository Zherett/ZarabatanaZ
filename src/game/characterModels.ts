import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { buildAutoRiggedGlbHand } from './handAutoRigger';
import type { WeaponMaterials } from './weapons';

/**
 * Configuration for external .glb models:
 * - Hand GLB (`public/models/hand-lowpoly.glb`) is enabled & auto-rigged with 16 bones!
 * - Character GLB hook remains ready for a future character model drop-in.
 */
export const EXTERNAL_MODEL_CONFIG = {
  useExternalGlb: false,
  useExternalHandGlb: true,
  handGlbUrl: '/ZarabatanaZ/models/hand-lowpoly.glb',
  characterGlbUrl: '/ZarabatanaZ/models/character.glb',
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

export interface StylizedCharacterAvatar {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  headPivot: THREE.Group;
  leftArmPivot: THREE.Group;
  rightArmPivot: THREE.Group;
  leftHand: THREE.Group;
  rightHand: THREE.Group;
  weaponPivot: THREE.Group;
  leftLegPivot: THREE.Group;
  rightLegPivot: THREE.Group;
  weaponMesh: THREE.Object3D | null;
  weaponKey: string;
  targetPos: THREE.Vector3;
  targetYaw: number;
  targetPitch: number;
  isSprinting: boolean;
  isSliding: boolean;
  walkPhase: number;
}

/**
 * Builds the cute stylized cartoon 3D character matching the reference image:
 * rounded head, dark oval eyes, small nose, gentle smile, ears, smooth torso,
 * colored shorts, sandals, and articulated 5-finger hands.
 */
export function createStylizedCharacterAvatar(opts: {
  nickname: string;
  shortsColor: string;
  mats: WeaponMaterials;
}): StylizedCharacterAvatar {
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
  const eyeMat = new THREE.MeshStandardMaterial({
    color: 0x221a16,
    roughness: 0.35,
  });
  const sandalMat = new THREE.MeshStandardMaterial({
    color: 0x7b7166,
    roughness: 0.85,
  });

  // --- LEGS & SANDALS ---
  const buildLeg = (side: -1 | 1) => {
    const hip = new THREE.Group();
    hip.position.set(side * 0.115, 0.72, 0);

    // Shorts leg cuff
    const cuffGeo = new THREE.CylinderGeometry(0.088, 0.082, 0.24, 14);
    const cuff = new THREE.Mesh(cuffGeo, shortsMat);
    cuff.position.y = -0.11;
    cuff.castShadow = true;
    hip.add(cuff);

    // Bare lower leg
    const shinGeo = new THREE.CapsuleGeometry(0.052, 0.36, 6, 12);
    const shin = new THREE.Mesh(shinGeo, skinMat);
    shin.position.y = -0.43;
    shin.castShadow = true;
    hip.add(shin);

    // Rounded foot
    const footGeo = new THREE.CapsuleGeometry(0.052, 0.11, 6, 10);
    footGeo.rotateX(Math.PI / 2);
    const foot = new THREE.Mesh(footGeo, skinMat);
    foot.scale.set(1.0, 0.68, 1.0);
    foot.position.set(0, -0.68, -0.035);
    hip.add(foot);

    // Sandal sole & strap
    const sole = new THREE.Mesh(new THREE.BoxGeometry(0.115, 0.025, 0.23), sandalMat);
    sole.position.set(0, -0.705, -0.035);
    hip.add(sole);

    const strap = new THREE.Mesh(new THREE.TorusGeometry(0.054, 0.012, 8, 14, Math.PI), sandalMat);
    strap.position.set(0, -0.675, -0.04);
    hip.add(strap);

    return hip;
  };

  const leftLegPivot = buildLeg(-1);
  const rightLegPivot = buildLeg(1);
  bodyPivot.add(leftLegPivot, rightLegPivot);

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
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.18, 0.28, 8, 16), skinMat);
  torso.scale.set(1.02, 1.0, 0.78);
  torso.position.y = 1.06;
  torso.castShadow = true;
  bodyPivot.add(torso);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.072, 0.1, 12), skinMat);
  neck.position.y = 1.32;
  bodyPivot.add(neck);

  // --- CUTE CARTOON HEAD ---
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 1.36, 0);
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

  // --- ARTICULATED ARMS & 5-FINGER HANDS ---
  const buildArm = (isRight: boolean) => {
    const side = isRight ? 1 : -1;
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.21, 1.24, 0);

    const upperArm = new THREE.Mesh(new THREE.CapsuleGeometry(0.046, 0.36, 6, 10), skinMat);
    upperArm.rotation.x = Math.PI / 2;
    upperArm.position.set(0, -0.02, -0.18);
    upperArm.castShadow = true;
    shoulder.add(upperArm);

    const hand = buildArticulatedHand(isRight, opts.mats);
    hand.scale.setScalar(1.32);
    hand.position.set(0, -0.02, -0.4);
    shoulder.add(hand);

    return { shoulder, hand };
  };

  const leftArm = buildArm(false);
  const rightArm = buildArm(true);
  bodyPivot.add(leftArm.shoulder, rightArm.shoulder);

  // Weapon pivot attached to right hand area
  const weaponPivot = new THREE.Group();
  weaponPivot.position.set(0, -0.01, -0.42);
  rightArm.shoulder.add(weaponPivot);

  // Floating nickname sprite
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

  return {
    root,
    bodyPivot,
    headPivot,
    leftArmPivot: leftArm.shoulder,
    rightArmPivot: rightArm.shoulder,
    leftHand: leftArm.hand,
    rightHand: rightArm.hand,
    weaponPivot,
    leftLegPivot,
    rightLegPivot,
    weaponMesh: null,
    weaponKey: '',
    targetPos: new THREE.Vector3(),
    targetYaw: 0,
    targetPitch: 0,
    isSprinting: false,
    isSliding: false,
    walkPhase: 0,
  };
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
    avatar.bodyPivot.position.y += (-0.36 - avatar.bodyPivot.position.y) * Math.min(1, dt * 12);
    avatar.bodyPivot.rotation.x += (0.38 - avatar.bodyPivot.rotation.x) * Math.min(1, dt * 12);
    avatar.leftLegPivot.rotation.x += (0.85 - avatar.leftLegPivot.rotation.x) * Math.min(1, dt * 12);
    avatar.rightLegPivot.rotation.x += (0.45 - avatar.rightLegPivot.rotation.x) * Math.min(1, dt * 12);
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
      avatar.leftArmPivot.rotation.set(avatar.targetPitch * 0.45 - swing * 0.35, 0.12, 0);
    } else {
      avatar.leftLegPivot.rotation.x *= Math.max(0, 1 - dt * 10);
      avatar.rightLegPivot.rotation.x *= Math.max(0, 1 - dt * 10);
      avatar.leftArmPivot.rotation.set(avatar.targetPitch * 0.55, 0.25, 0);
    }
  }
}
