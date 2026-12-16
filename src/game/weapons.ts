import * as THREE from 'three';
import { createBrownCapyCanModel, createPobrickersBarModel } from './consumableModels';
import { applyHandPose, buildArticulatedHand, HandPoseName } from './characterModels';
import { loadBarTableTemplate } from './maze';
import { createScissorsPickupMesh } from './scissorsModels';
import { ProceduralTextures } from './textures';
import {
  AmmoHolderKind,
  BoostKind,
  BOOST_SPECS,
  MouthpieceLevel,
  ScissorsLevel,
  TIER_AURA_SPECS,
  WEAPON_SPECS,
  WeaponLevel,
} from './types';

export interface WeaponMaterials {
  pvc: THREE.MeshStandardMaterial;
  pvcInner: THREE.MeshStandardMaterial;
  tape: THREE.MeshPhysicalMaterial;
  paper: THREE.MeshStandardMaterial;
  paperShadow: THREE.MeshStandardMaterial;
  cardboard: THREE.MeshStandardMaterial;
  cardboardEdge: THREE.MeshStandardMaterial;
  scopeBody: THREE.MeshStandardMaterial;
  scopeLens: THREE.MeshPhysicalMaterial;
  metalPin: THREE.MeshStandardMaterial;
  skin: THREE.MeshStandardMaterial;
  sleeve: THREE.MeshStandardMaterial;
  arrowBetter: THREE.MeshStandardMaterial;
  arrowWorse: THREE.MeshStandardMaterial;
  mouthpieceTrim1: THREE.MeshStandardMaterial;
  mouthpieceTrim2: THREE.MeshStandardMaterial;
  mouthpieceTrim3: THREE.MeshStandardMaterial;
  bagFabric: THREE.MeshStandardMaterial;
  bagPocket: THREE.MeshStandardMaterial;
  bagBuckle: THREE.MeshStandardMaterial;
  sharedSet: Set<THREE.Material>;
  dispose: () => void;
}

export function createWeaponMaterials(textures: ProceduralTextures): WeaponMaterials {
  // Smooth satin-matte taupe-brown weldable PVC matching the reference photo (zero stripes or harsh ridges)
  const pvc = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.pvcMap,
    roughness: 0.78,
    metalness: 0.0,
    envMapIntensity: 0.28,
  });

  const pvcInner = new THREE.MeshStandardMaterial({
    color: 0x2b1f17,
    roughness: 0.96,
    metalness: 0.0,
    envMapIntensity: 0.08,
    side: THREE.BackSide,
  });

  // Black vinyl electrical tape: only material with subtle satin-gloss sheen
  const tape = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    map: textures.tapeMap,
    roughness: 0.34,
    metalness: 0.04,
    clearcoat: 0.38,
    clearcoatRoughness: 0.36,
    envMapIntensity: 0.85,
  });

  const paper = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.paperMap,
    roughness: 0.9,
    metalness: 0.0,
    envMapIntensity: 0.22,
    side: THREE.DoubleSide,
  });

  const paperShadow = new THREE.MeshStandardMaterial({
    color: 0xd4d9e1,
    roughness: 0.92,
    metalness: 0.0,
  });

  const cardboard = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.cardboardMap,
    roughness: 0.92,
    metalness: 0.0,
    envMapIntensity: 0.18,
  });

  const cardboardEdge = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.cardboardEdgeMap,
    roughness: 0.95,
    metalness: 0.0,
    envMapIntensity: 0.14,
  });

  const scopeBody = new THREE.MeshStandardMaterial({
    color: 0x212428,
    roughness: 0.65,
    metalness: 0.2,
  });

  const scopeLens = new THREE.MeshPhysicalMaterial({
    color: 0x76b8e8,
    roughness: 0.08,
    metalness: 0.15,
    clearcoat: 1.0,
    transparent: true,
    opacity: 0.72,
  });

  const metalPin = new THREE.MeshStandardMaterial({
    color: 0xd0d4dc,
    roughness: 0.32,
    metalness: 0.8,
  });

  const skin = new THREE.MeshStandardMaterial({
    color: 0xc99672,
    roughness: 0.82,
    metalness: 0.0,
    envMapIntensity: 0.25,
  });

  const sleeve = new THREE.MeshStandardMaterial({
    color: 0x2d3833,
    roughness: 0.9,
    metalness: 0.0,
    envMapIntensity: 0.2,
  });

  const arrowBetter = new THREE.MeshStandardMaterial({
    color: 0x22c55e,
    emissive: 0x16a34a,
    emissiveIntensity: 0.65,
    roughness: 0.35,
    metalness: 0.1,
  });

  const arrowWorse = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    emissive: 0xdc2626,
    emissiveIntensity: 0.65,
    roughness: 0.35,
    metalness: 0.1,
  });

  // Subtle metallic/colored pressure-seal trim bands distinguishing Bocal Tiers 1, 2, and 3
  const mouthpieceTrim1 = new THREE.MeshStandardMaterial({
    color: 0xa8b3be,
    roughness: 0.45,
    metalness: 0.35,
  });

  const mouthpieceTrim2 = new THREE.MeshStandardMaterial({
    color: 0xe5a23c,
    roughness: 0.36,
    metalness: 0.55,
  });

  const mouthpieceTrim3 = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0284c7,
    emissiveIntensity: 0.25,
    roughness: 0.28,
    metalness: 0.65,
  });

  const bagFabric = new THREE.MeshStandardMaterial({
    color: 0x4b5c3e,
    roughness: 0.88,
    metalness: 0.02,
  });

  const bagPocket = new THREE.MeshStandardMaterial({
    color: 0x3b4831,
    roughness: 0.9,
    metalness: 0.02,
  });

  const bagBuckle = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    roughness: 0.35,
    metalness: 0.72,
  });

  const all = [
    pvc,
    pvcInner,
    tape,
    paper,
    paperShadow,
    cardboard,
    cardboardEdge,
    scopeBody,
    scopeLens,
    metalPin,
    skin,
    sleeve,
    arrowBetter,
    arrowWorse,
    mouthpieceTrim1,
    mouthpieceTrim2,
    mouthpieceTrim3,
    bagFabric,
    bagPocket,
    bagBuckle,
  ];

  return {
    pvc,
    pvcInner,
    tape,
    paper,
    paperShadow,
    cardboard,
    cardboardEdge,
    scopeBody,
    scopeLens,
    metalPin,
    skin,
    sleeve,
    arrowBetter,
    arrowWorse,
    mouthpieceTrim1,
    mouthpieceTrim2,
    mouthpieceTrim3,
    bagFabric,
    bagPocket,
    bagBuckle,
    sharedSet: new Set<THREE.Material>(all),
    dispose: () => {
      all.forEach((m) => m.dispose());
    },
  };
}

/**
 * Creates a hollow 20mm brown PVC tube segment running along -Z from z=0 to z=-length.
 */
function createHollowPvcTube(
  length: number,
  outerRadius: number,
  mats: WeaponMaterials,
): THREE.Group {
  const group = new THREE.Group();
  const innerRadius = outerRadius * 0.8;

  // Smooth high-segment outer pipe cylinder aligned along Z (32 segments = zero facet creases)
  const outerGeo = new THREE.CylinderGeometry(outerRadius, outerRadius, length, 32, 1, true);
  outerGeo.rotateX(Math.PI / 2);
  const outerMesh = new THREE.Mesh(outerGeo, mats.pvc);
  outerMesh.position.z = -length / 2;
  outerMesh.castShadow = true;
  outerMesh.receiveShadow = true;
  group.add(outerMesh);

  // Dark inner bore
  const innerGeo = new THREE.CylinderGeometry(innerRadius, innerRadius, length, 24, 1, true);
  innerGeo.rotateX(Math.PI / 2);
  const innerMesh = new THREE.Mesh(innerGeo, mats.pvcInner);
  innerMesh.position.z = -length / 2;
  group.add(innerMesh);

  // Rear mouthpiece rim (z = 0) and front muzzle rim (z = -length)
  const rimGeo = new THREE.RingGeometry(innerRadius, outerRadius, 32);
  const rearRim = new THREE.Mesh(rimGeo, mats.pvc);
  rearRim.position.z = 0;
  group.add(rearRim);

  const frontRim = new THREE.Mesh(rimGeo, mats.pvc);
  frontRim.position.z = -length;
  frontRim.rotation.y = Math.PI;
  group.add(frontRim);

  return group;
}

/**
 * Creates a thin stadium/pill-shaped black electrical tape wrap around two side-by-side horizontal barrels:
 * circular on the left & right sides hugging the pipes, taut and flat across the top & bottom.
 */
function createTwinBarrelTapeWrap(
  lengthZ: number,
  halfSpacing: number,
  pipeOuterRadius: number,
  mats: WeaponMaterials,
  mat: THREE.Material = mats.tape,
): THREE.Mesh {
  const r = pipeOuterRadius + 0.0014;
  const shape = new THREE.Shape();
  shape.absarc(halfSpacing, 0, r, -Math.PI / 2, Math.PI / 2, false);
  shape.lineTo(-halfSpacing, r);
  shape.absarc(-halfSpacing, 0, r, Math.PI / 2, Math.PI * 1.5, false);
  shape.lineTo(halfSpacing, -r);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: lengthZ,
    bevelEnabled: false,
    curveSegments: 16,
  });
  geo.translate(0, 0, -lengthZ / 2);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true;
  return mesh;
}

/**
 * Creates a hollow outer-tangent electrical tape strap looping around the outside of the 6-slot drum
 * and the main barrel(s), leaving the interior of the drum completely unobstructed.
 */
function createDrumTapeStrap(
  drumX: number,
  drumY: number,
  drumOuterR: number,
  barrelRightX: number,
  barrelOuterR: number,
  lengthZ: number,
  mats: WeaponMaterials,
): THREE.Mesh {
  const tapeT = 0.0022;
  const r1Out = drumOuterR + tapeT;
  const r2Out = barrelOuterR + tapeT;
  const r1In = drumOuterR + 0.0002;
  const r2In = barrelOuterR + 0.0002;

  const dx = barrelRightX - drumX;
  const dy = 0 - drumY;
  const dist = Math.hypot(dx, dy);
  const theta = Math.atan2(dy, dx);

  const traceLoop = (r1: number, r2: number, target: THREE.Shape | THREE.Path) => {
    const cosA = Math.max(-0.98, Math.min(0.98, (r1 - r2) / dist));
    const alpha = Math.acos(cosA);
    const aTop = theta + alpha;
    const aBot = theta - alpha;

    // Outer-left arc around drum (from top tangent, CCW around left/back of drum to bottom tangent)
    target.absarc(drumX, drumY, r1, aTop, aBot + Math.PI * 2, false);
    // Bottom taut tangent to barrel
    target.lineTo(barrelRightX + Math.cos(aBot) * r2, Math.sin(aBot) * r2);
    // Outer-right arc around barrel (from bottom tangent, CCW around right side to top tangent)
    target.absarc(barrelRightX, 0, r2, aBot, aTop, false);
    // Top taut tangent back to drum
    target.lineTo(drumX + Math.cos(aTop) * r1, drumY + Math.sin(aTop) * r1);
  };

  const shape = new THREE.Shape();
  traceLoop(r1Out, r2Out, shape);

  const hole = new THREE.Path();
  traceLoop(r1In, r2In, hole);
  shape.holes.push(hole);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: lengthZ,
    bevelEnabled: false,
    curveSegments: 18,
  });
  geo.translate(0, 0, -lengthZ / 2);
  const mesh = new THREE.Mesh(geo, mats.tape);
  mesh.castShadow = true;
  return mesh;
}

/**
 * Creates a horizontal PVC forend (support pipe) tucked directly underneath the Sniper barrel,
 * bound with two vertical stadium-shaped black electrical tape wraps + a center grip tape band.
 */
function createHorizontalForend(
  zCenter: number,
  pipeRadius: number,
  mats: WeaponMaterials,
): THREE.Group {
  const group = new THREE.Group();
  const forendLen = 0.105;
  const lowerY = -(pipeRadius * 2.02);

  // Short hollow brown PVC support pipe running horizontally parallel beneath the main barrel
  const forendPipe = createHollowPvcTube(forendLen, pipeRadius, mats);
  forendPipe.position.set(0, lowerY, zCenter + forendLen * 0.5);
  group.add(forendPipe);

  // Center black electrical tape comfort wrap on the lower forend pipe
  const midTapeGeo = new THREE.CylinderGeometry(pipeRadius + 0.0014, pipeRadius + 0.0014, 0.056, 18, 1, true);
  midTapeGeo.rotateX(Math.PI / 2);
  const midTape = new THREE.Mesh(midTapeGeo, mats.tape);
  midTape.position.set(0, lowerY, zCenter);
  group.add(midTape);

  // Two vertical stadium-shaped black tape wraps lashing the forend tightly to the main barrel
  const r = pipeRadius + 0.0015;
  const shape = new THREE.Shape();
  shape.absarc(0, 0, r, 0, Math.PI, false);
  shape.lineTo(-r, lowerY);
  shape.absarc(0, lowerY, r, Math.PI, Math.PI * 2, false);
  shape.lineTo(r, 0);

  const wrapLen = 0.022;
  const wrapGeo = new THREE.ExtrudeGeometry(shape, {
    depth: wrapLen,
    bevelEnabled: false,
    curveSegments: 16,
  });
  wrapGeo.translate(0, 0, -wrapLen / 2);

  for (const offsetZ of [-0.032, 0.032]) {
    const wrap = new THREE.Mesh(wrapGeo, mats.tape);
    wrap.position.set(0, 0, zCenter + offsetZ);
    wrap.castShadow = true;
    group.add(wrap);
  }

  return group;
}

/**
 * Adds a hollow open-bottom rim (brown PVC wall thickness + outer black tape edge) aligned to a curve's end.
 */
function addHollowHandleBottomRim(
  parent: THREE.Group,
  endPt: THREE.Vector3,
  endTangent: THREE.Vector3,
  innerR: number,
  pvcOuterR: number,
  tapeOuterR: number,
  mats: WeaponMaterials,
) {
  const rimGroup = new THREE.Group();
  rimGroup.position.copy(endPt);
  const dir = endTangent.clone().normalize();
  rimGroup.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), dir);

  const pvcRim = new THREE.Mesh(new THREE.RingGeometry(innerR, pvcOuterR, 18), mats.pvc);
  rimGroup.add(pvcRim);

  const tapeRim = new THREE.Mesh(new THREE.RingGeometry(pvcOuterR, tapeOuterR, 18), mats.tape);
  tapeRim.position.z = 0.0002;
  rimGroup.add(tapeRim);

  parent.add(rimGroup);
}

/**
 * Curved hollow PVC ergonomic grip handle attached beneath the barrel, seamlessly wrapped in black
 * electrical tape with an open hollow bottom showing the PVC pipe wall and dark inner bore.
 */
function createCurvedHandle(
  zPos: number,
  isRear: boolean,
  isDouble: boolean,
  mats: WeaponMaterials,
): THREE.Group {
  const group = new THREE.Group();
  group.position.set(0, -0.008, zPos);

  // Curved PVC grip starting right inside the barrel collar so there is zero gap or PVC bleed at the joint
  const curve = isRear
    ? new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0.008, 0),
        new THREE.Vector3(0, -0.024, 0.011),
        new THREE.Vector3(0, -0.066, 0.03),
        new THREE.Vector3(0, -0.105, 0.044),
      ])
    : new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0.008, 0),
        new THREE.Vector3(0, -0.023, -0.005),
        new THREE.Vector3(0, -0.062, -0.015),
        new THREE.Vector3(0, -0.098, -0.022),
      ]);

  const innerR = 0.0098;
  const pvcOuterR = 0.0124;
  const tapeOuterR = 0.0138;

  // Continuous black electrical tape outer sleeve from the barrel collar all the way to the open bottom
  const gripTapeGeo = new THREE.TubeGeometry(curve, 16, tapeOuterR, 16, false);
  const gripTape = new THREE.Mesh(gripTapeGeo, mats.tape);
  gripTape.castShadow = true;
  group.add(gripTape);

  // Dark hollow inner PVC bore visible when looking into the open bottom of the handle
  const innerCurve = new THREE.CatmullRomCurve3([
    curve.getPoint(0.2),
    curve.getPoint(0.55),
    curve.getPoint(0.82),
    curve.getPoint(1.0),
  ]);
  const innerBoreGeo = new THREE.TubeGeometry(innerCurve, 12, innerR, 14, false);
  const innerBore = new THREE.Mesh(innerBoreGeo, mats.pvcInner);
  group.add(innerBore);

  // Open hollow bottom rim showing the brown PVC pipe wall thickness + outer black tape layer (no sphere cap!)
  addHollowHandleBottomRim(group, curve.getPoint(1), curve.getTangent(1), innerR, pvcOuterR, tapeOuterR, mats);

  // Black electrical tape collar binding the handle cleanly onto the barrel(s)
  if (isDouble) {
    const collar = createTwinBarrelTapeWrap(0.046, 0.0122, 0.0112, mats);
    collar.position.set(0, 0.008, 0);
    group.add(collar);
  } else {
    const collarGeo = new THREE.CylinderGeometry(0.0145, 0.0145, 0.048, 18);
    collarGeo.rotateX(Math.PI / 2);
    const collar = new THREE.Mesh(collarGeo, mats.tape);
    collar.position.set(0, 0.008, 0);
    group.add(collar);
  }

  return group;
}

/**
 * Paper cone dart mesh (100% pure white rolled paper cone, pointing along -Z).
 */
export function createPaperDartMesh(mats: WeaponMaterials, scale = 1): THREE.Group {
  const group = new THREE.Group();

  // Authentic hand-rolled spiral paper cone dart (continuous sleek taper, NO stepped arrowhead!)
  const length = 0.098 * scale;
  const baseR = 0.009 * scale;
  const tipR = 0.00035 * scale;

  // Main continuous open-ended paper cone: fine rolled tip at -Z, open rolled mouth at +Z
  const coneGeo = new THREE.CylinderGeometry(tipR, baseR, length, 20, 1, true);
  coneGeo.rotateX(-Math.PI / 2);
  const cone = new THREE.Mesh(coneGeo, mats.paper);
  cone.castShadow = true;
  group.add(cone);

  // Subtle spiral paper-overlap seam winding around the cone (~2.4 turns, matching real hand-rolled paper)
  const seamPts: THREE.Vector3[] = [];
  const turns = 2.35;
  const steps = 28;
  for (let i = 0; i <= steps; i++) {
    const u = i / steps; // 0 near tip -> 1 at rear mouth
    const z = THREE.MathUtils.lerp(-length * 0.43, length * 0.495, u);
    const r = THREE.MathUtils.lerp(tipR, baseR, (z + length * 0.5) / length) + 0.00018 * scale;
    const angle = u * Math.PI * 2 * turns;
    seamPts.push(new THREE.Vector3(Math.cos(angle) * r, Math.sin(angle) * r, z));
  }
  const seamCurve = new THREE.CatmullRomCurve3(seamPts);
  const seamGeo = new THREE.TubeGeometry(seamCurve, 26, 0.00026 * scale, 4, false);
  const seam = new THREE.Mesh(seamGeo, mats.paperShadow);
  group.add(seam);

  // Subtle inner rolled-paper overlap curl at the rear open mouth (+Z)
  const lipLen = 0.016 * scale;
  const lipGeo = new THREE.CylinderGeometry(
    baseR * 0.8,
    baseR * 0.92,
    lipLen,
    12,
    1,
    true,
    0,
    Math.PI * 1.15,
  );
  lipGeo.rotateX(-Math.PI / 2);
  const lip = new THREE.Mesh(lipGeo, mats.paperShadow);
  lip.position.z = length * 0.5 - lipLen * 0.46;
  group.add(lip);

  return group;
}

/**
 * Crumpled, flattened, unrecoverable pure white paper cone dart spawned when a shot misses and hits wall/floor.
 */
export function createCrumpledDartMesh(mats: WeaponMaterials, scale = 1.25): THREE.Group {
  const group = new THREE.Group();

  // Flattened rear body of crumpled pure white cone
  const bodyGeo = new THREE.ConeGeometry(0.011 * scale, 0.058 * scale, 7, 2, true);
  bodyGeo.rotateX(-Math.PI / 2);
  const body = new THREE.Mesh(bodyGeo, mats.paper);
  body.scale.set(1.22, 0.28, 0.85);
  body.rotation.z = 0.22;
  group.add(body);

  // Bent, crushed white paper nose folded sharply sideways
  const noseGeo = new THREE.ConeGeometry(0.0065 * scale, 0.032 * scale, 6, 1, true);
  noseGeo.rotateX(-Math.PI / 2);
  const nose = new THREE.Mesh(noseGeo, mats.paper);
  nose.position.set(0.008 * scale, -0.002 * scale, -0.034 * scale);
  nose.rotation.set(0.18, -0.78, 0.42);
  nose.scale.set(1.1, 0.34, 0.72);
  group.add(nose);

  // Creased white paper tip bent sideways
  const tipGeo = new THREE.BoxGeometry(0.007 * scale, 0.003 * scale, 0.012 * scale);
  const tip = new THREE.Mesh(tipGeo, mats.paper);
  tip.position.set(0.016 * scale, -0.002 * scale, -0.044 * scale);
  tip.rotation.y = -0.85;
  group.add(tip);

  return group;
}

/**
 * Compact Side-mounted Porta-Dardos (PVC + black tape dart holder with 3 VERTICAL paper darts)
 * oriented vertically along Y on the LEFT side (-X) of the weapon. Gives +3 darts & faster reload.
 */
export function createQuiverMesh(mats: WeaponMaterials, visibleDarts = 3): THREE.Group {
  const group = new THREE.Group();

  // Compact base mounting block wrapped in black tape along the barrel side
  const blockGeo = new THREE.BoxGeometry(0.016, 0.026, 0.072);
  const block = new THREE.Mesh(blockGeo, mats.tape);
  group.add(block);

  // 3 vertical brown PVC rings arranged side-by-side along Z, holding up to 3 vertical white paper darts
  for (let i = 0; i < 3; i++) {
    const zOff = (i - 1) * 0.021;

    // Vertical PVC pipe ring (aligned along Y — perpendicular to barrel firing direction!)
    const ringGeo = new THREE.CylinderGeometry(0.0086, 0.0086, 0.028, 14, 1, true);
    const ring = new THREE.Mesh(ringGeo, mats.pvc);
    ring.position.set(-0.011, 0.001, zOff);
    ring.castShadow = true;
    group.add(ring);

    const innerGeo = new THREE.CylinderGeometry(0.007, 0.007, 0.028, 12, 1, true);
    const inner = new THREE.Mesh(innerGeo, mats.pvcInner);
    inner.position.copy(ring.position);
    group.add(inner);

    // Top & bottom PVC rims on the vertical ring
    const rimGeo = new THREE.RingGeometry(0.007, 0.0086, 14);
    const topRim = new THREE.Mesh(rimGeo, mats.pvc);
    topRim.rotation.x = -Math.PI / 2;
    topRim.position.set(-0.011, 0.015, zOff);
    group.add(topRim);

    const botRim = new THREE.Mesh(rimGeo, mats.pvc);
    botRim.rotation.x = Math.PI / 2;
    botRim.position.set(-0.011, -0.013, zOff);
    group.add(botRim);

    // Black tape loop strap wrapping each vertical PVC ring to the mount
    const loopGeo = new THREE.CylinderGeometry(0.0094, 0.0094, 0.008, 14, 1, true);
    const loop = new THREE.Mesh(loopGeo, mats.tape);
    loop.position.set(-0.011, 0.001, zOff);
    group.add(loop);

    if (i < visibleDarts) {
      // Pure white paper cone dart tucked VERTICALLY inside the ring (tip down, flared tail upright for quick grab!)
      const dart = createPaperDartMesh(mats, 0.86);
      dart.rotation.x = -Math.PI / 2;
      dart.position.set(-0.011, 0.006, zOff);
      group.add(dart);
    }
  }

  return group;
}

/**
 * Improvised 6-Dart Revolver-Style Drum ("Tambor Improvisado"):
 * 6 short brown PVC pipe rings arranged in a circular pistol-cylinder pattern around a taped core,
 * lashed together with black electrical tape and loaded with 6 rolled white paper cone darts.
 */
export function createDrumHolderMesh(mats: WeaponMaterials, visibleDarts = 6): THREE.Group {
  const group = new THREE.Group();

  // Central black-taped hub axle
  const coreGeo = new THREE.CylinderGeometry(0.0078, 0.0078, 0.044, 14);
  coreGeo.rotateX(Math.PI / 2);
  const core = new THREE.Mesh(coreGeo, mats.tape);
  group.add(core);

  // 6 brown PVC pipe chambers in a revolver drum ring
  const chamberOrbit = 0.0172;
  const chamberOuterR = 0.0086;
  const chamberInnerR = 0.0068;
  const chamberLen = 0.036;

  for (let i = 0; i < 6; i++) {
    const angle = (i / 6) * Math.PI * 2 + Math.PI / 6;
    const cx = Math.cos(angle) * chamberOrbit;
    const cy = Math.sin(angle) * chamberOrbit;

    // Short brown PVC pipe ring (same texture/material as the main barrel!)
    const ringOuterGeo = new THREE.CylinderGeometry(chamberOuterR, chamberOuterR, chamberLen, 20, 1, true);
    ringOuterGeo.rotateX(Math.PI / 2);
    const ringOuter = new THREE.Mesh(ringOuterGeo, mats.pvc);
    ringOuter.position.set(cx, cy, 0);
    ringOuter.castShadow = true;
    group.add(ringOuter);

    const ringInnerGeo = new THREE.CylinderGeometry(chamberInnerR, chamberInnerR, chamberLen, 20, 1, true);
    ringInnerGeo.rotateX(Math.PI / 2);
    const ringInner = new THREE.Mesh(ringInnerGeo, mats.pvcInner);
    ringInner.position.set(cx, cy, 0);
    group.add(ringInner);

    // Front & rear PVC ring rims so the hollow pipes look authentic up close
    const rimGeo = new THREE.RingGeometry(chamberInnerR, chamberOuterR, 20);
    const rearRim = new THREE.Mesh(rimGeo, mats.pvc);
    rearRim.position.set(cx, cy, chamberLen * 0.5);
    group.add(rearRim);

    const frontRim = new THREE.Mesh(rimGeo, mats.pvc);
    frontRim.position.set(cx, cy, -chamberLen * 0.5);
    frontRim.rotation.y = Math.PI;
    group.add(frontRim);

    // Pure white paper cone dart tucked cleanly inside this drum chamber (baseR 0.0063 < chamberInnerR 0.0068, zero z-fighting!)
    if (i < visibleDarts) {
      const dart = createPaperDartMesh(mats, 0.7);
      dart.position.set(cx, cy, -0.015);
      group.add(dart);
    }
  }

  // Improvised black electrical tape wrap ("gambiarra") binding all 6 PVC rings around the outside
  const outerWrapGeo = new THREE.CylinderGeometry(0.0268, 0.0268, 0.015, 20, 1, true);
  outerWrapGeo.rotateX(Math.PI / 2);
  const outerWrap = new THREE.Mesh(outerWrapGeo, mats.tape);
  group.add(outerWrap);

  // Two secondary angled tape bands holding the drum tight
  for (const zOff of [-0.011, 0.011]) {
    const bandGeo = new THREE.TorusGeometry(0.0258, 0.0022, 8, 22);
    const band = new THREE.Mesh(bandGeo, mats.tape);
    band.position.z = zOff;
    group.add(band);
  }

  // Rear metal/tape stopper disc capping the back axle
  const capGeo = new THREE.CylinderGeometry(0.012, 0.012, 0.006, 14);
  capGeo.rotateX(Math.PI / 2);
  const cap = new THREE.Mesh(capGeo, mats.tape);
  cap.position.z = 0.022;
  group.add(cap);

  return group;
}

/**
 * Handcrafted Tactical Bag / Backpack ("Bolsa") pickup mesh (expands dart, sheet & strip limits).
 */
export function createBagPickupMesh(mats: WeaponMaterials): THREE.Group {
  const group = new THREE.Group();

  // Main olive canvas body
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.3, 0.14), mats.bagFabric);
  body.castShadow = true;
  group.add(body);

  // Rounded top flap
  const topFlap = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.072, 0.258, 12), mats.bagPocket);
  topFlap.rotation.z = Math.PI / 2;
  topFlap.position.set(0, 0.145, 0);
  group.add(topFlap);

  // Front utility pouch pocket
  const frontPocket = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.14, 0.055), mats.bagPocket);
  frontPocket.position.set(0, -0.05, 0.09);
  group.add(frontPocket);

  // Side pockets
  for (const sx of [-0.145, 0.145]) {
    const sidePocket = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.13, 0.09), mats.bagPocket);
    sidePocket.position.set(sx, -0.055, 0);
    group.add(sidePocket);
  }

  // Two vertical black straps + brass buckles on front
  for (const sx of [-0.068, 0.068]) {
    const strap = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.24, 0.018), mats.tape);
    strap.position.set(sx, 0.02, 0.088);
    group.add(strap);

    const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.034, 0.026), mats.bagBuckle);
    buckle.position.set(sx, 0.015, 0.094);
    group.add(buckle);
  }

  // Top carry loop handle
  const handle = new THREE.Mesh(new THREE.TorusGeometry(0.042, 0.01, 8, 14, Math.PI), mats.tape);
  handle.position.set(0, 0.205, 0);
  group.add(handle);

  return group;
}

/**
 * Small bundle of 2 cut white paper strips (dropped by balloons or revealed from chests).
 */
export function createPaperStripBundleMesh(mats: WeaponMaterials): THREE.Group {
  const group = new THREE.Group();
  for (let i = 0; i < 2; i++) {
    const geo = new THREE.BoxGeometry(0.11, 0.004, 0.28);
    const strip = new THREE.Mesh(geo, mats.paper);
    strip.position.set((i - 0.5) * 0.035, i * 0.012, (i - 0.5) * 0.02);
    strip.rotation.y = (i === 0 ? 0.22 : -0.18);
    strip.castShadow = true;
    group.add(strip);
  }
  return group;
}

/**
 * Glowing chest-exclusive Boost Canister 3D prop (Stamina green, Combat Agility cyan, Craft Scissors gold).
 */
export function createBoostPickupMesh(boostKind: BoostKind, mats: WeaponMaterials): THREE.Group {
  const group = new THREE.Group();
  const colorHex = BOOST_SPECS[boostKind].colorHex;

  const glowMat = new THREE.MeshStandardMaterial({
    color: colorHex,
    emissive: colorHex,
    emissiveIntensity: 0.72,
    roughness: 0.22,
    metalness: 0.2,
  });

  // Glowing core canister
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.078, 0.084, 0.24, 18), glowMat);
  body.castShadow = true;
  group.add(body);

  // Top & bottom dark taped end-caps
  const capGeo = new THREE.CylinderGeometry(0.086, 0.086, 0.038, 18);
  const topCap = new THREE.Mesh(capGeo, mats.tape);
  topCap.position.y = 0.12;
  group.add(topCap);

  const botCap = new THREE.Mesh(capGeo, mats.tape);
  botCap.position.y = -0.12;
  group.add(botCap);

  // Top nozzle/pull-ring
  const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.042, 0.035, 14), mats.metalPin);
  nozzle.position.y = 0.155;
  group.add(nozzle);

  // Orbital glowing emblem ring
  const orbitRing = new THREE.Mesh(new THREE.TorusGeometry(0.125, 0.011, 8, 22), glowMat);
  orbitRing.rotation.x = Math.PI * 0.38;
  group.add(orbitRing);

  // Distinctive crossed silver scissor blades on Craft Boost canister
  if (boostKind === 'craft') {
    for (const side of [-1, 1]) {
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.13, 0.008), mats.metalPin);
      blade.position.set(0, 0.01, 0.09);
      blade.rotation.z = side * 0.48;
      group.add(blade);
    }
  }

  return group;
}

/**
 * Continuous hollow brown PVC cone Mouthpiece ("Bocal") fitted onto the rear blowing end (z = 0 -> +Z):
 * - Standardized front radius matching the pipe & standardized 3.5 cm rear opening (radius 0.0175m) on ALL levels
 * - Progressive rearward elongation across Lv.1 (3.2cm), Lv.2 (4.6cm), Lv.3 (6.0cm)
 * - Lv.3 adds a protective black electrical tape band around the rear mouth rim
 */
export function createMouthpieceMesh(
  level: Exclude<MouthpieceLevel, 0>,
  isDouble: boolean,
  mats: WeaponMaterials,
): THREE.Group {
  const group = new THREE.Group();

  // Standardized front & rear radii (3.5 cm diameter = 0.0175m radius at rear mouth for ALL tiers!)
  const frontR = isDouble ? 0.0152 : 0.0116;
  const rearR = 0.0175;
  const coneLen = level === 1 ? 0.032 : level === 2 ? 0.046 : 0.060;
  const wallT = 0.0018;

  // Level 3 is 100% wrapped in black electrical tape; Level 1 & 2 use brown PVC cone
  const outerMat = level === 3 ? mats.tape : mats.pvc;
  const outerGeo = new THREE.CylinderGeometry(rearR, frontR, coneLen, 24, 1, true);
  outerGeo.rotateX(Math.PI / 2);
  const outer = new THREE.Mesh(outerGeo, outerMat);
  outer.position.z = coneLen * 0.5 - 0.004;
  outer.castShadow = true;
  group.add(outer);

  // Dark inner hollow bore lining (BackSide material already on mats.pvcInner)
  const innerFrontR = Math.max(0.004, frontR - wallT);
  const innerGeo = new THREE.CylinderGeometry(
    rearR - wallT,
    innerFrontR,
    coneLen,
    24,
    1,
    true,
  );
  innerGeo.rotateX(Math.PI / 2);
  const inner = new THREE.Mesh(innerGeo, mats.pvcInner);
  inner.position.z = coneLen * 0.5 - 0.004;
  group.add(inner);

  // Clean front lip ring closing wall thickness flush at the barrel-mounting end (-Z)
  const frontRimGeo = new THREE.RingGeometry(innerFrontR, frontR, 24);
  const frontRim = new THREE.Mesh(frontRimGeo, outerMat);
  frontRim.rotation.y = Math.PI;
  frontRim.position.z = -0.004;
  group.add(frontRim);

  // Clean rear lip ring closing wall thickness flush at the 3.5 cm mouth (+Z)
  const rearRimGeo = new THREE.RingGeometry(rearR - wallT, rearR, 24);
  const rearRim = new THREE.Mesh(rearRimGeo, outerMat);
  rearRim.position.z = coneLen - 0.004;
  group.add(rearRim);

  // Clean front collar ring bridging seamlessly onto twin barrels when equipped on Double Barrel
  if (isDouble) {
    const bridge = createTwinBarrelTapeWrap(0.014, 0.0122, 0.0112, mats, outerMat);
    bridge.position.z = -0.004;
    group.add(bridge);
  }

  // Level 2 only: black electrical tape band around the rear mouth rim (former Lv.3 skin)
  if (level === 2) {
    const tapeLen = coneLen * 0.36;
    const tStart = 1 - 0.36;
    const coneStartR = THREE.MathUtils.lerp(frontR, rearR, tStart);
    const tapeThick = 0.00045;
    const tapeFrontR = coneStartR + tapeThick;
    const tapeRearR = rearR + tapeThick;
    const tapeGeo = new THREE.CylinderGeometry(tapeRearR, tapeFrontR, tapeLen, 24, 1, true);
    tapeGeo.rotateX(Math.PI / 2);
    const tapeMesh = new THREE.Mesh(tapeGeo, mats.tape);
    tapeMesh.position.z = coneLen - tapeLen * 0.5 - 0.004;
    group.add(tapeMesh);

    // Close the front step edge of the tape wrap cleanly against the PVC cone (-Z)
    const tapeFrontRimGeo = new THREE.RingGeometry(coneStartR - 0.00015, tapeFrontR, 24);
    const tapeFrontRim = new THREE.Mesh(tapeFrontRimGeo, mats.tape);
    tapeFrontRim.rotation.y = Math.PI;
    tapeFrontRim.position.z = coneLen - tapeLen - 0.004;
    group.add(tapeFrontRim);

    // Close the rear lip edge of the tape wrap flush at the mouth (+Z)
    const tapeRimGeo = new THREE.RingGeometry(rearR - 0.0002, tapeRearR, 24);
    const tapeRim = new THREE.Mesh(tapeRimGeo, mats.tape);
    tapeRim.position.z = coneLen - 0.0038;
    group.add(tapeRim);
  }

  return group;
}

/**
 * Safely disposes all BufferGeometries and non-shared Materials inside an Object3D subtree.
 */
export function disposeObject3D(root: THREE.Object3D, sharedMaterials?: Set<THREE.Material>) {
  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh || obj instanceof THREE.Line || obj instanceof THREE.Points) {
      obj.geometry?.dispose();
      const mat = obj.material;
      if (Array.isArray(mat)) {
        for (const m of mat) {
          if (m && !sharedMaterials?.has(m)) m.dispose();
        }
      } else if (mat && !sharedMaterials?.has(mat)) {
        mat.dispose();
      }
    } else if (obj instanceof THREE.Sprite) {
      if (obj.material && !sharedMaterials?.has(obj.material)) {
        obj.material.dispose();
      }
    }
  });
}

/**
 * Builds the seated white paper dart funnel visible inside the rear breech of a loaded PVC barrel.
 */
function createChamberedDartCapMesh(innerRadius: number, mats: WeaponMaterials): THREE.Group {
  const g = new THREE.Group();

  // Hollow white paper cone tapering forward into the barrel (reuses shared DoubleSide mats.paper!)
  const coneLen = 0.044;
  const coneGeo = new THREE.ConeGeometry(innerRadius * 0.96, coneLen, 16, 1, true);
  coneGeo.rotateX(-Math.PI / 2);
  coneGeo.translate(0, 0, -coneLen * 0.5);
  const cone = new THREE.Mesh(coneGeo, mats.paper);
  g.add(cone);

  // Crisp bright white folded paper rim flush against the inside edge of the PVC pipe
  const rimGeo = new THREE.RingGeometry(innerRadius * 0.62, innerRadius * 0.98, 18);
  const rim = new THREE.Mesh(rimGeo, mats.paper);
  rim.position.z = -0.0008;
  g.add(rim);

  // Subtle shaded inner funnel depth disc slightly deeper inside the cone (reuses shared mats.paperShadow!)
  const innerDepthGeo = new THREE.CircleGeometry(innerRadius * 0.62, 14);
  const innerDepth = new THREE.Mesh(innerDepthGeo, mats.paperShadow);
  innerDepth.position.z = -0.008;
  g.add(innerDepth);

  return g;
}

/**
 * Toggles visibility of each barrel's rear chambered white paper dart indicator,
 * aligned with the next-to-fire barrel index so the exact barrel that just fired turns dark!
 */
export function updateWeaponChamberVisuals(
  weaponGroup: THREE.Group | null,
  loadedDarts: number,
  capacity: number,
  nextBarrelIndex = 0,
) {
  if (!weaponGroup) return;
  const clamped = Math.max(0, Math.min(capacity, loadedDarts));
  const loadedSet = new Set<number>();
  for (let k = 0; k < clamped; k++) {
    loadedSet.add((nextBarrelIndex + k) % capacity);
  }
  for (let i = 0; i < capacity; i++) {
    const cap = weaponGroup.getObjectByName(`chamberDart_${i}`);
    if (cap) {
      cap.visible = loadedSet.has(i);
    }
  }
}

/** 5-barrel pentagonal cluster offsets (x, y) in meters for Level 7 Cano Quíntuplo */
export const FIVE_BARREL_OFFSETS: readonly { x: number; y: number }[] = [0, 1, 2, 3, 4].map((i) => {
  const angle = -Math.PI / 2 + (i * Math.PI * 2) / 5;
  const ringR = 0.0175;
  return {
    x: Math.cos(angle) * ringR,
    y: Math.sin(angle) * ringR,
  };
});

/**
 * Builds one of the 7 authentic PVC blowgun weapon models + optional Porta-Dardos (+3) / Tambor (+6) + optional Bocal mod.
 */
export function createWeaponModel(
  level: WeaponLevel,
  ammoHolder: AmmoHolderKind,
  mats: WeaponMaterials,
  mouthpieceLevel: MouthpieceLevel = 0,
  holderDarts?: number,
): THREE.Group {
  const spec = WEAPON_SPECS[level];
  const root = new THREE.Group();
  const radius = 0.0112; // 22mm OD (matches 20mm Brazilian PVC pipe)
  const len = spec.lengthMeters;

  if (spec.isFiveBarrel) {
    // Level 7: 5-Barrel PVC Cluster Blowgun (matching the reference photo on the green cutting mat!)
    const tubeR = 0.0094;
    FIVE_BARREL_OFFSETS.forEach((off, idx) => {
      const pipe = createHollowPvcTube(len, tubeR, mats);
      pipe.position.set(off.x, off.y, 0);
      root.add(pipe);

      const chamberDart = createChamberedDartCapMesh(tubeR * 0.78, mats);
      chamberDart.name = `chamberDart_${idx}`;
      chamberDart.position.set(off.x, off.y, -0.0006);
      root.add(chamberDart);
    });

    // Central core manifold stub at rear & front inside the 5-barrel bundle
    const coreRearGeo = new THREE.CylinderGeometry(0.011, 0.011, 0.075, 14);
    coreRearGeo.rotateX(Math.PI / 2);
    const coreRear = new THREE.Mesh(coreRearGeo, mats.pvc);
    coreRear.position.set(0, 0, -0.055);
    root.add(coreRear);

    // 3 circular PVC spacer collars wrapped tightly with black vinyl electrical tape!
    const collarZList = [-0.095, -0.255, -0.415];
    for (const cz of collarZList) {
      const collarGeo = new THREE.CylinderGeometry(0.0315, 0.0315, 0.036, 22);
      collarGeo.rotateX(Math.PI / 2);
      const collar = new THREE.Mesh(collarGeo, mats.pvc);
      collar.position.set(0, 0, cz);
      collar.castShadow = true;
      root.add(collar);

      const tapeCollarGeo = new THREE.CylinderGeometry(0.0328, 0.0328, 0.024, 22);
      tapeCollarGeo.rotateX(Math.PI / 2);
      const tapeCollar = new THREE.Mesh(tapeCollarGeo, mats.tape);
      tapeCollar.position.set(0, 0, cz);
      root.add(tapeCollar);
    }

    // Lower parallel PVC support bar running underneath the 5-barrel bundle (linked by 90° elbows!)
    const railY = -0.052;
    const railLen = 0.33;
    const railGeo = new THREE.CylinderGeometry(0.0102, 0.0102, railLen, 14);
    railGeo.rotateX(Math.PI / 2);
    const rail = new THREE.Mesh(railGeo, mats.pvc);
    rail.position.set(0, railY, -0.26);
    rail.castShadow = true;
    root.add(rail);

    // Rear & front 90° PVC elbows joining the lower rail up into the 5-barrel cluster
    for (const ez of [-0.095, -0.425]) {
      const riser = new THREE.Mesh(new THREE.CylinderGeometry(0.0105, 0.0105, 0.038, 12), mats.pvc);
      riser.position.set(0, -0.035, ez);
      root.add(riser);

      const elbow = new THREE.Mesh(new THREE.SphereGeometry(0.013, 12, 10), mats.pvc);
      elbow.position.set(0, railY, ez);
      root.add(elbow);
    }

    // Rear ergonomic pistol grip joined directly onto the lower rail/elbow, angled backward & fully taped with hollow bottom
    const rearGripGroup = new THREE.Group();
    rearGripGroup.position.set(0, railY, -0.105);

    const rearCollarGeo = new THREE.CylinderGeometry(0.0148, 0.0148, 0.05, 16);
    rearCollarGeo.rotateX(Math.PI / 2);
    const rearCollar = new THREE.Mesh(rearCollarGeo, mats.tape);
    rearCollar.position.z = 0.004;
    rearGripGroup.add(rearCollar);

    const rearGripCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.0, 0),
      new THREE.Vector3(0, -0.026, 0.01),
      new THREE.Vector3(0, -0.062, 0.026),
      new THREE.Vector3(0, -0.098, 0.04),
    ]);
    const rearGripTape = new THREE.Mesh(
      new THREE.TubeGeometry(rearGripCurve, 14, 0.0138, 16, false),
      mats.tape,
    );
    rearGripTape.castShadow = true;
    rearGripGroup.add(rearGripTape);

    const rearInnerCurve = new THREE.CatmullRomCurve3([
      rearGripCurve.getPoint(0.2),
      rearGripCurve.getPoint(0.6),
      rearGripCurve.getPoint(1.0),
    ]);
    const rearInnerBore = new THREE.Mesh(
      new THREE.TubeGeometry(rearInnerCurve, 10, 0.0098, 14, false),
      mats.pvcInner,
    );
    rearGripGroup.add(rearInnerBore);

    addHollowHandleBottomRim(
      rearGripGroup,
      rearGripCurve.getPoint(1),
      rearGripCurve.getTangent(1),
      0.0098,
      0.0124,
      0.0138,
      mats,
    );
    root.add(rearGripGroup);

    // Front vertical hollow PVC foregrip with seamless black tape wrap & open hollow bottom
    const frontGripGroup = new THREE.Group();
    frontGripGroup.position.set(0, railY, -0.365);
    const tJoint = new THREE.Mesh(new THREE.CylinderGeometry(0.0145, 0.0145, 0.04, 16), mats.tape);
    tJoint.rotation.x = Math.PI / 2;
    frontGripGroup.add(tJoint);

    const vGripLen = 0.098;
    const vGripTape = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0136, 0.0138, vGripLen, 16, 1, true),
      mats.tape,
    );
    vGripTape.position.set(0, -vGripLen * 0.5, 0);
    vGripTape.castShadow = true;
    frontGripGroup.add(vGripTape);

    const vGripInner = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0098, 0.0098, vGripLen * 0.85, 14, 1, true),
      mats.pvcInner,
    );
    vGripInner.position.set(0, -vGripLen * 0.575, 0);
    frontGripGroup.add(vGripInner);

    addHollowHandleBottomRim(
      frontGripGroup,
      new THREE.Vector3(0, -vGripLen, 0),
      new THREE.Vector3(0, -1, 0),
      0.0098,
      0.0124,
      0.0138,
      mats,
    );
    root.add(frontGripGroup);

    // Iron sights on top of the 5-barrel black tape collars (rear twin notch posts + front center post)
    const sightBaseY = 0.0328;
    const rearNotchL = new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.012, 0.007), mats.tape);
    rearNotchL.position.set(-0.0065, sightBaseY + 0.0055, -0.095);
    root.add(rearNotchL);

    const rearNotchR = new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.012, 0.007), mats.tape);
    rearNotchR.position.set(0.0065, sightBaseY + 0.0055, -0.095);
    root.add(rearNotchR);

    const frontPost = new THREE.Mesh(new THREE.BoxGeometry(0.0032, 0.012, 0.006), mats.tape);
    frontPost.position.set(0, sightBaseY + 0.0055, -0.415);
    root.add(frontPost);
  } else if (spec.isDoubleBarrel) {
    // Level 5: Two parallel 20mm brown PVC barrels side by side
    const leftPipe = createHollowPvcTube(len, radius, mats);
    leftPipe.position.x = -0.0122;
    root.add(leftPipe);

    const rightPipe = createHollowPvcTube(len, radius, mats);
    rightPipe.position.x = 0.0122;
    root.add(rightPipe);

    const chamberZ = mouthpieceLevel !== 0 ? -0.0025 : -0.0006;
    const leftDart = createChamberedDartCapMesh(radius * 0.78, mats);
    leftDart.name = 'chamberDart_0';
    leftDart.position.set(-0.0122, 0, chamberZ);
    root.add(leftDart);

    const rightDart = createChamberedDartCapMesh(radius * 0.78, mats);
    rightDart.name = 'chamberDart_1';
    rightDart.position.set(0.0122, 0, chamberZ);
    root.add(rightDart);

    // 3 stadium-shaped black electrical tape wraps hugging the twin barrels cleanly
    const bandPositions = [-0.075, -0.25, -0.435];
    for (const bz of bandPositions) {
      const band = createTwinBarrelTapeWrap(0.036, 0.0122, radius, mats);
      band.position.set(0, 0, bz);
      root.add(band);
    }
  } else {
    // Single 20mm brown PVC pipe (50cm or 70cm Sniper)
    const pipe = createHollowPvcTube(len, radius, mats);
    root.add(pipe);

    const chamberDart = createChamberedDartCapMesh(radius * 0.78, mats);
    chamberDart.name = 'chamberDart_0';
    chamberDart.position.set(0, 0, mouthpieceLevel !== 0 ? -0.0025 : -0.0006);
    root.add(chamberDart);

    // Mouthpiece black tape comfort band on L2+
    if (level >= 2) {
      const mouthTapeGeo = new THREE.CylinderGeometry(radius + 0.0014, radius + 0.0014, 0.032, 18);
      mouthTapeGeo.rotateX(Math.PI / 2);
      const mouthTape = new THREE.Mesh(mouthTapeGeo, mats.tape);
      mouthTape.position.z = -0.018;
      root.add(mouthTape);
    }
  }

  // Handles (Level 7 builds its own bespoke lower rail + vertical foregrip + rear taped handle above!)
  if (level >= 2 && !spec.isFiveBarrel) {
    const rearGrip = createCurvedHandle(-0.135, true, spec.isDoubleBarrel, mats);
    root.add(rearGrip);
  }
  if (level >= 3 && !spec.isFiveBarrel) {
    if (level === 6) {
      // Sniper uses a horizontal taped PVC forend support underneath the barrel instead of a vertical grip
      const forend = createHorizontalForend(-0.42, radius, mats);
      root.add(forend);
    } else {
      const frontGrip = createCurvedHandle(-0.345, false, spec.isDoubleBarrel, mats);
      root.add(frontGrip);
    }
  }

  // Level 4 & 5: Improvised iron sights taped to barrel (Level 7 builds its own collar-mounted sights above)
  if (spec.hasFrontSight && !spec.isFiveBarrel) {
    const muzzleZ = -len + 0.032;
    // Tape wrap at front sight
    if (spec.isDoubleBarrel) {
      const frontBand = createTwinBarrelTapeWrap(0.028, 0.0122, radius, mats);
      frontBand.position.set(0, 0, muzzleZ);
      root.add(frontBand);
    } else {
      const frontBandGeo = new THREE.CylinderGeometry(radius + 0.002, radius + 0.002, 0.028, 16);
      frontBandGeo.rotateX(Math.PI / 2);
      const frontBand = new THREE.Mesh(frontBandGeo, mats.tape);
      frontBand.position.set(0, 0, muzzleZ);
      root.add(frontBand);
    }

    // Front circular sight hood + pinpoint post
    const hoodGeo = new THREE.TorusGeometry(0.011, 0.0017, 10, 20);
    const hood = new THREE.Mesh(hoodGeo, mats.tape);
    hood.position.set(0, 0.021, muzzleZ);
    root.add(hood);

    const postGeo = new THREE.CylinderGeometry(0.0012, 0.0012, 0.012, 8);
    const post = new THREE.Mesh(postGeo, mats.metalPin);
    post.position.set(0, 0.017, muzzleZ);
    root.add(post);

    // Rear notched sight bracket
    if (spec.isDoubleBarrel) {
      const rearBand = createTwinBarrelTapeWrap(0.024, 0.0122, radius, mats);
      rearBand.position.set(0, 0, -0.095);
      root.add(rearBand);
    } else {
      const rearBandGeo = new THREE.CylinderGeometry(radius + 0.0018, radius + 0.0018, 0.024, 16);
      rearBandGeo.rotateX(Math.PI / 2);
      const rearBand = new THREE.Mesh(rearBandGeo, mats.tape);
      rearBand.position.set(0, 0, -0.095);
      root.add(rearBand);
    }

    const notchL = new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.011, 0.006), mats.tape);
    notchL.position.set(-0.006, 0.017, -0.095);
    root.add(notchL);

    const notchR = new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.011, 0.006), mats.tape);
    notchR.position.set(0.006, 0.017, -0.095);
    root.add(notchR);
  }

  // Level 6: Improvised Sniper Optical Scope (70cm barrel + top luneta with black tape mounts)
  if (spec.hasScope) {
    const scopeGroup = new THREE.Group();
    scopeGroup.position.set(0, 0.036, -0.32);

    // Main scope tube
    const mainGeo = new THREE.CylinderGeometry(0.0135, 0.0135, 0.24, 18);
    mainGeo.rotateX(Math.PI / 2);
    const mainTube = new THREE.Mesh(mainGeo, mats.scopeBody);
    mainTube.castShadow = true;
    scopeGroup.add(mainTube);

    // Flared front objective bell
    const frontBellGeo = new THREE.CylinderGeometry(0.0185, 0.0135, 0.055, 18);
    frontBellGeo.rotateX(Math.PI / 2);
    const frontBell = new THREE.Mesh(frontBellGeo, mats.scopeBody);
    frontBell.position.z = -0.145;
    scopeGroup.add(frontBell);

    // Front optical lens glass
    const lensGeo = new THREE.CircleGeometry(0.016, 18);
    const frontLens = new THREE.Mesh(lensGeo, mats.scopeLens);
    frontLens.position.z = -0.173;
    frontLens.rotation.y = Math.PI;
    scopeGroup.add(frontLens);

    // Rear eyepiece bell
    const rearBellGeo = new THREE.CylinderGeometry(0.0135, 0.016, 0.045, 18);
    rearBellGeo.rotateX(Math.PI / 2);
    const rearBell = new THREE.Mesh(rearBellGeo, mats.scopeBody);
    rearBell.position.z = 0.14;
    scopeGroup.add(rearBell);

    const rearLens = new THREE.Mesh(new THREE.CircleGeometry(0.0135, 16), mats.scopeLens);
    rearLens.position.z = 0.163;
    scopeGroup.add(rearLens);

    // Top adjustment turret knob
    const turret = new THREE.Mesh(new THREE.CylinderGeometry(0.0055, 0.0055, 0.012, 12), mats.tape);
    turret.position.set(0, 0.017, 0);
    scopeGroup.add(turret);

    // Two taped riser mounts binding the scope to the 70cm brown PVC pipe
    for (const mz of [-0.075, 0.075]) {
      const riser = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.036, 0.032), mats.tape);
      riser.position.set(0, -0.022, mz);
      scopeGroup.add(riser);

      const strap = new THREE.Mesh(new THREE.CylinderGeometry(0.0155, 0.0155, 0.034, 16), mats.tape);
      strap.rotation.x = Math.PI / 2;
      strap.position.set(0, -0.036, mz);
      scopeGroup.add(strap);
    }

    root.add(scopeGroup);

    // Extra muzzle stabilizer tape wrap on 70cm tip
    const tipTape = new THREE.Mesh(new THREE.CylinderGeometry(radius + 0.0016, radius + 0.0016, 0.034, 16), mats.tape);
    tipTape.rotation.x = Math.PI / 2;
    tipTape.position.z = -len + 0.024;
    root.add(tipTape);
  }

  // Optional side-mounted Porta-Dardos (+3) or Tambor Improvisado (+6) on the LEFT side (-X)
  if (spec.supportsAttachments && ammoHolder === 'quiver') {
    const quiver = createQuiverMesh(mats, holderDarts ?? 3);
    const xPos = spec.isDoubleBarrel ? -0.036 : -0.024;
    quiver.position.set(xPos, 0.002, -0.235);
    root.add(quiver);

    // Black electrical tape straps binding quiver onto left side of barrel
    for (const tz of [-0.212, -0.258]) {
      const strap = new THREE.Mesh(
        new THREE.BoxGeometry(spec.isDoubleBarrel ? 0.076 : 0.048, 0.026, 0.016),
        mats.tape,
      );
      strap.position.set(-0.01, 0.001, tz);
      root.add(strap);
    }
  } else if (spec.supportsAttachments && ammoHolder === 'drum') {
    const drum = createDrumHolderMesh(mats, holderDarts ?? 6);
    const xPos = spec.isDoubleBarrel ? -0.049 : -0.037;
    drum.position.set(xPos, -0.006, -0.235);
    root.add(drum);

    // Hollow outer-tangent electrical tape loops wrapping around the outside of the drum & barrel(s)
    const barrelRightX = spec.isDoubleBarrel ? 0.0122 : 0;
    for (const tz of [-0.223, -0.247]) {
      const strap = createDrumTapeStrap(xPos, -0.006, 0.0268, barrelRightX, radius, 0.011, mats);
      strap.position.set(0, 0, tz);
      root.add(strap);
    }
  }

  // Optional rear-mounted Bocal (Mouthpiece) mod for stronger blow seal & less dart drop
  if (spec.supportsMouthpiece && mouthpieceLevel !== 0) {
    const bocal = createMouthpieceMesh(mouthpieceLevel, spec.isDoubleBarrel, mats);
    bocal.position.set(0, 0, 0.001);
    root.add(bocal);
  }

  return root;
}

/**
 * Truly hollow composite wooden supply chest ("Baú") grounded flush at y = 0:
 * - Hollow wooden base built from 4 walls + recessed plank floor with darker shaded depth
 * - Dark slate-iron structural corner posts, top rim frame, and vertical reinforcement straps
 * - Hollow curved arched lid with visible inner planks, internal iron ribs, rear hinges & yellow brass clasp
 */
export function createLootChestMesh(
  chestTexture: THREE.CanvasTexture,
  _mats: WeaponMaterials,
): { group: THREE.Group; lidPivot: THREE.Group; glowRing: THREE.Mesh; dispose: () => void } {
  const root = new THREE.Group();
  const disposables: { dispose: () => void }[] = [];

  const woodOuterMat = new THREE.MeshStandardMaterial({
    map: chestTexture,
    roughness: 0.8,
    metalness: 0.03,
  });
  // Darker shaded plank material for the recessed interior walls, floor & inside of arched lid
  const woodInnerMat = new THREE.MeshStandardMaterial({
    map: chestTexture,
    color: 0x8e796a,
    roughness: 0.92,
    metalness: 0.0,
    side: THREE.DoubleSide,
  });
  // Deep shadow floor liner at bottom of cavity for unmistakable hollow depth
  const cavityShadowMat = new THREE.MeshStandardMaterial({
    color: 0x0b0a09,
    transparent: true,
    opacity: 0.36,
    roughness: 1.0,
    metalness: 0.0,
    depthWrite: false,
  });
  const ironMat = new THREE.MeshStandardMaterial({
    color: 0x353c45,
    roughness: 0.52,
    metalness: 0.58,
    side: THREE.DoubleSide,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    emissive: 0x854d0e,
    emissiveIntensity: 0.24,
    roughness: 0.3,
    metalness: 0.72,
  });
  disposables.push(woodOuterMat, woodInnerMat, cavityShadowMat, ironMat, brassMat);

  const W = 0.82;
  const H = 0.4;
  const D = 0.54;
  const wallT = 0.044;

  // --- 1. TRULY HOLLOW BASE (4 wooden plank walls + recessed bottom plank floor) ---
  const frontBackGeo = new THREE.BoxGeometry(W - wallT * 2, H, wallT);
  const leftRightGeo = new THREE.BoxGeometry(wallT, H, D);
  const floorGeo = new THREE.BoxGeometry(W - wallT * 1.8, 0.036, D - wallT * 1.8);
  disposables.push(frontBackGeo, leftRightGeo, floorGeo);

  const frontWall = new THREE.Mesh(frontBackGeo, woodOuterMat);
  frontWall.position.set(0, H / 2, D / 2 - wallT / 2);
  frontWall.castShadow = true;
  frontWall.receiveShadow = true;
  root.add(frontWall);

  const backWall = new THREE.Mesh(frontBackGeo, woodOuterMat);
  backWall.position.set(0, H / 2, -D / 2 + wallT / 2);
  backWall.castShadow = true;
  backWall.receiveShadow = true;
  root.add(backWall);

  const leftWall = new THREE.Mesh(leftRightGeo, woodOuterMat);
  leftWall.position.set(-W / 2 + wallT / 2, H / 2, 0);
  leftWall.castShadow = true;
  leftWall.receiveShadow = true;
  root.add(leftWall);

  const rightWall = new THREE.Mesh(leftRightGeo, woodOuterMat);
  rightWall.position.set(W / 2 - wallT / 2, H / 2, 0);
  rightWall.castShadow = true;
  rightWall.receiveShadow = true;
  root.add(rightWall);

  // Recessed interior bottom floor planks (sunk down at y = 0.045!)
  const innerFloor = new THREE.Mesh(floorGeo, woodInnerMat);
  innerFloor.position.set(0, 0.042, 0);
  innerFloor.receiveShadow = true;
  root.add(innerFloor);

  // Shaded inner plank linings on the 4 interior walls + subtle dark ambient depth shadow on floor
  const innerFrontBackGeo = new THREE.PlaneGeometry(W - wallT * 2.02, H - 0.055);
  const innerLeftRightGeo = new THREE.PlaneGeometry(D - wallT * 2.02, H - 0.055);
  const shadowPlaneGeo = new THREE.PlaneGeometry(W - wallT * 2.1, D - wallT * 2.1);
  shadowPlaneGeo.rotateX(-Math.PI / 2);
  disposables.push(innerFrontBackGeo, innerLeftRightGeo, shadowPlaneGeo);

  const inFront = new THREE.Mesh(innerFrontBackGeo, woodInnerMat);
  inFront.position.set(0, H / 2 + 0.015, D / 2 - wallT - 0.002);
  inFront.rotation.y = Math.PI;
  root.add(inFront);

  const inBack = new THREE.Mesh(innerFrontBackGeo, woodInnerMat);
  inBack.position.set(0, H / 2 + 0.015, -D / 2 + wallT + 0.002);
  root.add(inBack);

  const inLeft = new THREE.Mesh(innerLeftRightGeo, woodInnerMat);
  inLeft.position.set(-W / 2 + wallT + 0.002, H / 2 + 0.015, 0);
  inLeft.rotation.y = Math.PI / 2;
  root.add(inLeft);

  const inRight = new THREE.Mesh(innerLeftRightGeo, woodInnerMat);
  inRight.position.set(W / 2 - wallT - 0.002, H / 2 + 0.015, 0);
  inRight.rotation.y = -Math.PI / 2;
  root.add(inRight);

  const cavityShadow = new THREE.Mesh(shadowPlaneGeo, cavityShadowMat);
  cavityShadow.position.set(0, 0.062, 0);
  root.add(cavityShadow);

  // --- 2. DARK IRON STRUCTURAL FRAME ON BASE (corners, top hollow rim, bottom trim & straps) ---
  const cornerPostGeo = new THREE.BoxGeometry(0.054, H + 0.01, 0.054);
  const rimFBGeo = new THREE.BoxGeometry(W + 0.016, 0.036, 0.052);
  const rimLRGeo = new THREE.BoxGeometry(0.052, 0.036, D + 0.016);
  const frontStrapGeo = new THREE.BoxGeometry(0.052, H - 0.02, 0.018);
  disposables.push(cornerPostGeo, rimFBGeo, rimLRGeo, frontStrapGeo);

  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const post = new THREE.Mesh(cornerPostGeo, ironMat);
      post.position.set(sx * (W / 2 - 0.016), H / 2, sz * (D / 2 - 0.016));
      root.add(post);
    }
  }

  // Top & bottom iron frame rails around the hollow base opening
  for (const ry of [0.018, H - 0.012]) {
    for (const sz of [-1, 1]) {
      const barFB = new THREE.Mesh(rimFBGeo, ironMat);
      barFB.position.set(0, ry, sz * (D / 2 - 0.016));
      root.add(barFB);
    }
    for (const sx of [-1, 1]) {
      const barLR = new THREE.Mesh(rimLRGeo, ironMat);
      barLR.position.set(sx * (W / 2 - 0.016), ry, 0);
      root.add(barLR);
    }
  }

  // Vertical iron reinforcement bands on front & back faces
  for (const sx of [-0.23, 0.23]) {
    const fStrap = new THREE.Mesh(frontStrapGeo, ironMat);
    fStrap.position.set(sx, H / 2, D / 2 + 0.002);
    root.add(fStrap);

    const bStrap = new THREE.Mesh(frontStrapGeo, ironMat);
    bStrap.position.set(sx, H / 2, -D / 2 - 0.002);
    root.add(bStrap);
  }

  // --- 3. TRULY HOLLOW ARCHED CURVED LID (hinged along back top edge z = -D/2, y = H) ---
  const lidPivot = new THREE.Group();
  lidPivot.name = 'chestLid';
  lidPivot.position.set(0, H, -D / 2);

  const archR = D / 2; // 0.27m radius spanning from z = 0 (back hinge) to z = +D (front lip)
  const archScaleY = 0.82;
  const lidRimH = 0.036;

  // Lid bottom iron rim frame (4 bars resting flush on base top rim)
  const lidRimFBGeo = new THREE.BoxGeometry(W + 0.018, lidRimH, 0.052);
  const lidRimLRGeo = new THREE.BoxGeometry(0.052, lidRimH, D + 0.018);
  disposables.push(lidRimFBGeo, lidRimLRGeo);

  for (const lz of [0.016, D - 0.016]) {
    const bar = new THREE.Mesh(lidRimFBGeo, ironMat);
    bar.position.set(0, lidRimH / 2, lz);
    lidPivot.add(bar);
  }
  for (const sx of [-1, 1]) {
    const bar = new THREE.Mesh(lidRimLRGeo, ironMat);
    bar.position.set(sx * (W / 2 - 0.016), lidRimH / 2, D / 2);
    lidPivot.add(bar);
  }

  // Hollow curved plank vault: outer shell + inner darker shell so interior of open lid is genuinely hollow!
  const outerArchGeo = new THREE.CylinderGeometry(archR, archR, W - 0.02, 16, 1, true, 0, Math.PI);
  outerArchGeo.rotateZ(Math.PI / 2);
  outerArchGeo.scale(1, archScaleY, 1);
  const outerArch = new THREE.Mesh(outerArchGeo, woodOuterMat);
  outerArch.position.set(0, lidRimH * 0.7, D / 2);
  outerArch.castShadow = true;
  lidPivot.add(outerArch);

  const innerArchGeo = new THREE.CylinderGeometry(
    archR - 0.032,
    archR - 0.032,
    W - 0.05,
    16,
    1,
    true,
    0,
    Math.PI,
  );
  innerArchGeo.rotateZ(Math.PI / 2);
  innerArchGeo.scale(1, archScaleY, 1);
  const innerArch = new THREE.Mesh(innerArchGeo, woodInnerMat);
  innerArch.position.set(0, lidRimH * 0.7, D / 2);
  lidPivot.add(innerArch);

  // Semicircular wooden end-caps closing the left & right sides of the hollow vaulted lid
  const endCapGeo = new THREE.CircleGeometry(archR - 0.004, 16, 0, Math.PI);
  endCapGeo.scale(1, archScaleY, 1);
  endCapGeo.rotateY(Math.PI / 2);
  disposables.push(outerArchGeo, innerArchGeo, endCapGeo);

  for (const sx of [-1, 1]) {
    const outerCap = new THREE.Mesh(endCapGeo, woodOuterMat);
    outerCap.position.set(sx * (W / 2 - 0.014), lidRimH * 0.7, D / 2);
    outerCap.rotation.y = sx > 0 ? 0 : Math.PI;
    lidPivot.add(outerCap);

    const innerCap = new THREE.Mesh(endCapGeo, woodInnerMat);
    innerCap.position.set(sx * (W / 2 - 0.044), lidRimH * 0.7, D / 2);
    innerCap.rotation.y = sx > 0 ? Math.PI : 0;
    lidPivot.add(innerCap);
  }

  // Curved iron arch ribs (outer + inner structural bands matching the reference chest!)
  const outerRibGeo = new THREE.TorusGeometry(archR + 0.002, 0.022, 8, 18, Math.PI);
  outerRibGeo.rotateY(Math.PI / 2);
  outerRibGeo.scale(1, archScaleY, 1);

  const innerRibGeo = new THREE.TorusGeometry(archR - 0.034, 0.015, 8, 18, Math.PI);
  innerRibGeo.rotateY(Math.PI / 2);
  innerRibGeo.scale(1, archScaleY, 1);
  disposables.push(outerRibGeo, innerRibGeo);

  for (const rx of [-W / 2 + 0.018, -0.23, 0.23, W / 2 - 0.018]) {
    const rib = new THREE.Mesh(outerRibGeo, ironMat);
    rib.position.set(rx, lidRimH * 0.7, D / 2);
    lidPivot.add(rib);
  }
  for (const rx of [-0.23, 0.23]) {
    const inRib = new THREE.Mesh(innerRibGeo, ironMat);
    inRib.position.set(rx, lidRimH * 0.7, D / 2);
    lidPivot.add(inRib);
  }

  // Rear metal hinge knuckles
  const hingeGeo = new THREE.CylinderGeometry(0.018, 0.018, 0.09, 10);
  hingeGeo.rotateZ(Math.PI / 2);
  disposables.push(hingeGeo);
  for (const hx of [-0.23, 0.23]) {
    const hinge = new THREE.Mesh(hingeGeo, ironMat);
    hinge.position.set(hx, 0.005, 0);
    lidPivot.add(hinge);
  }

  // Front golden/yellow lock clasp on lip of lid
  const claspTopGeo = new THREE.BoxGeometry(0.11, 0.042, 0.05);
  const claspTabGeo = new THREE.BoxGeometry(0.085, 0.11, 0.035);
  disposables.push(claspTopGeo, claspTabGeo);

  const claspTop = new THREE.Mesh(claspTopGeo, brassMat);
  claspTop.position.set(0, 0.032, D + 0.008);
  lidPivot.add(claspTop);

  const claspTab = new THREE.Mesh(claspTabGeo, brassMat);
  claspTab.position.set(0, -0.018, D + 0.022);
  lidPivot.add(claspTab);

  root.add(lidPivot);

  // Grounded golden halo ring indicating an unopened loot chest
  const ringGeo = new THREE.RingGeometry(0.48, 0.58, 28);
  ringGeo.rotateX(-Math.PI / 2);
  const ringMat = new THREE.MeshBasicMaterial({
    color: 0xfbbf24,
    transparent: true,
    opacity: 0.62,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const glowRing = new THREE.Mesh(ringGeo, ringMat);
  glowRing.position.y = 0.024;
  root.add(glowRing);
  disposables.push(ringGeo, ringMat);

  return {
    group: root,
    lidPivot,
    glowRing,
    dispose: () => disposables.forEach((d) => d.dispose()),
  };
}

/**
 * Roaming 3D goofy-face balloon target for Modo Livre (glossy latex body + knot + hanging string).
 */
export function createBalloonTargetMesh(
  faceTexture: THREE.CanvasTexture,
  knotColorHex: number,
): { group: THREE.Group; mat: THREE.MeshPhysicalMaterial; dispose: () => void } {
  const group = new THREE.Group();
  const disposables: { dispose: () => void }[] = [];

  const bodyGeo = new THREE.SphereGeometry(0.44, 24, 20);
  bodyGeo.scale(0.95, 1.18, 0.95);
  const mat = new THREE.MeshPhysicalMaterial({
    map: faceTexture,
    roughness: 0.24,
    metalness: 0.02,
    clearcoat: 0.7,
    clearcoatRoughness: 0.18,
    emissive: new THREE.Color(0x000000),
    emissiveIntensity: 0,
  });
  const body = new THREE.Mesh(bodyGeo, mat);
  // Rotate sphere so UV center (u=0.5, the drawn goofy face) points straight toward +Z!
  body.rotation.y = -Math.PI / 2;
  body.castShadow = true;
  group.add(body);
  disposables.push(bodyGeo, mat);

  // Pinched rubber neck knot at bottom of balloon
  const knotGeo = new THREE.ConeGeometry(0.075, 0.11, 10);
  const knotMat = new THREE.MeshStandardMaterial({ color: knotColorHex, roughness: 0.45 });
  const knot = new THREE.Mesh(knotGeo, knotMat);
  knot.position.y = -0.54;
  group.add(knot);
  disposables.push(knotGeo, knotMat);

  // Subtle dangling white balloon string
  const stringCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, -0.58, 0),
    new THREE.Vector3(0.03, -0.82, 0.02),
    new THREE.Vector3(-0.025, -1.06, -0.02),
    new THREE.Vector3(0.015, -1.28, 0.01),
  ]);
  const stringGeo = new THREE.TubeGeometry(stringCurve, 10, 0.008, 6, false);
  const stringMat = new THREE.MeshBasicMaterial({ color: 0xe5e7eb });
  const stringMesh = new THREE.Mesh(stringGeo, stringMat);
  group.add(stringMesh);
  disposables.push(stringGeo, stringMat);

  return {
    group,
    mat,
    dispose: () => disposables.forEach((d) => d.dispose()),
  };
}


/**
 * Builds ONLY the articulated 5-finger cartoon hand (no forearm, no arm, no shoulder)
 * cleanly gripping the PVC pipe, curved handle, Karambit, or crafting paper on crates.
 */
export function buildSingleHand(isRight: boolean, mats: WeaponMaterials): THREE.Group {
  return buildArticulatedHand(isRight, mats);
}

export interface FirstPersonHands {
  group: THREE.Group;
  rightHand: THREE.Group;
  leftHand: THREE.Group;
  configureForWeapon: (level: WeaponLevel) => void;
  configureForKarambit: () => void;
  applyKarambitSpinHandPose: (spinT: number) => void;
  applyReloadPose: (
    leftSupportT: number,
    rightPoseT: number,
    rightTargetPos: THREE.Vector3,
    rightTargetRot: THREE.Euler,
  ) => void;
  applyLeftHandTarget: (
    blend: number,
    targetPos: THREE.Vector3,
    targetRot: THREE.Euler,
    pose?: HandPoseName,
  ) => void;
  applySlidePose: (slideT: number, keepLeftHandOnWeapon: boolean) => void;
  resetToRestPose: () => void;
}

export function createFirstPersonHands(mats: WeaponMaterials): FirstPersonHands {
  const group = new THREE.Group();
  const rightHand = new THREE.Group();
  const leftHand = new THREE.Group();

  // Orient anatomical palm-down (-Y) hands vertically so palms face INWARD flush against handle outer surface (r~0.014m)
  const rightHandMesh = buildSingleHand(true, mats);
  rightHandMesh.rotation.z = -Math.PI / 2;
  rightHandMesh.position.set(0.022, 0.0, 0.004);
  rightHand.add(rightHandMesh);

  const leftHandMesh = buildSingleHand(false, mats);
  leftHandMesh.rotation.z = Math.PI / 2;
  leftHandMesh.position.set(-0.022, 0.0, 0.004);
  leftHand.add(leftHandMesh);

  group.add(rightHand);
  group.add(leftHand);

  const restRightPos = new THREE.Vector3();
  const restRightRot = new THREE.Euler();
  const restLeftPos = new THREE.Vector3();
  const restLeftRot = new THREE.Euler();

  // Left hand support position directly underneath the center-bottom of the PVC pipe during reload (palm facing UP, flush against pipe!)
  const supportLeftPos = new THREE.Vector3(-0.004, 0.006, -0.24);
  const supportLeftRot = new THREE.Euler(0.08, -1.05, 1.35);

  // Left hand released off the weapon down & outward left for balance during a slide (non-sniper weapons)
  const slideReleaseLeftPos = new THREE.Vector3(-0.32, -0.24, -0.14);
  const slideReleaseLeftRot = new THREE.Euler(0.58, 0.42, -0.88);

  let restRightPose: HandPoseName = 'grip_pipe';
  let restLeftPose: HandPoseName = 'grip_pipe';

  const resetToRestPose = () => {
    rightHand.position.copy(restRightPos);
    rightHand.rotation.copy(restRightRot);
    leftHand.position.copy(restLeftPos);
    leftHand.rotation.copy(restLeftRot);
    applyHandPose(rightHandMesh, restRightPose, 1);
    applyHandPose(leftHandMesh, restLeftPose, 1);
  };

  const configureForWeapon = (level: WeaponLevel) => {
    leftHand.visible = true;
    rightHand.visible = true;
    if (level === 1) {
      // Raw pipe: right hand wraps around rear pipe from bottom-right, left hand cradles forward pipe flush from UNDERNEATH (palm UP)
      restRightPos.set(0.008, -0.012, -0.115);
      restRightRot.set(0.12, 1.12, -0.52);
      restRightPose = 'grip_pipe';

      restLeftPos.set(-0.004, 0.006, -0.34);
      restLeftRot.set(0.08, -1.05, 1.35);
      restLeftPose = 'grip_pipe';
    } else if (level === 2) {
      // Rear curved handle (mid at y=-0.072, z=-0.106) + bare front barrel cradled flush from underneath
      restRightPos.set(0.003, -0.07, -0.094);
      restRightRot.set(-0.34, -0.04, 0.03);
      restRightPose = 'grip_handle';

      restLeftPos.set(-0.004, 0.006, -0.34);
      restLeftRot.set(0.08, -1.05, 1.35);
      restLeftPose = 'grip_pipe';
    } else if (level === 6) {
      // Sniper: rear curved handle + left hand cradling cleanly UNDER the horizontal forend (clear of Tambor +6 & barrel!)
      restRightPos.set(0.003, -0.07, -0.094);
      restRightRot.set(-0.34, -0.04, 0.03);
      restRightPose = 'grip_handle';

      restLeftPos.set(-0.002, -0.036, -0.435);
      restLeftRot.set(0.06, -0.78, 1.35);
      restLeftPose = 'grip_pipe';
    } else if (level === 7) {
      // 5-Barrel PVC Cluster: rear taped pistol grip (mid y=-0.106, z=-0.084) & front vertical foregrip (y=-0.102, z=-0.365)
      restRightPos.set(0.003, -0.106, -0.076);
      restRightRot.set(-0.36, -0.04, 0.03);
      restRightPose = 'grip_handle';

      restLeftPos.set(-0.003, -0.102, -0.352);
      restLeftRot.set(0.04, 0.04, -0.03);
      restLeftPose = 'grip_handle';
    } else {
      // Dual curved handles (L3, L4, L5): fingers wrap smoothly around outer surface of both taped grips
      restRightPos.set(0.003, -0.07, -0.094);
      restRightRot.set(-0.34, -0.04, 0.03);
      restRightPose = 'grip_handle';

      restLeftPos.set(-0.003, -0.066, -0.333);
      restLeftRot.set(0.2, 0.04, -0.03);
      restLeftPose = 'grip_handle';
    }
    resetToRestPose();
  };

  const configureForKarambit = () => {
    rightHand.visible = true;
    leftHand.visible = false;
    // Right hand seated directly on the arched taped handle (y~+0.036, z~-0.066) next to pommel ring at (0,0,0)
    restRightPos.set(0.0, 0.03, -0.044);
    restRightRot.set(-0.3, -0.14, 0.1);
    restRightPose = 'grip_karambit';
    resetToRestPose();
  };

  /** Extends the real articulated right index finger straight through the Karambit's pommel ring at (0,0,0) while spinning! */
  const applyKarambitSpinHandPose = (spinT: number) => {
    const t = Math.max(0, Math.min(1, spinT));
    const ease = t * t * (3 - 2 * t);
    rightHand.position.set(
      THREE.MathUtils.lerp(restRightPos.x, -0.002, ease),
      THREE.MathUtils.lerp(restRightPos.y, -0.017, ease),
      THREE.MathUtils.lerp(restRightPos.z, 0.032, ease),
    );
    rightHand.rotation.set(
      THREE.MathUtils.lerp(restRightRot.x, -0.04, ease),
      THREE.MathUtils.lerp(restRightRot.y, 0.02, ease),
      THREE.MathUtils.lerp(restRightRot.z, 0.04, ease),
    );
    applyHandPose(rightHandMesh, t > 0.12 ? 'karambit_spin' : 'grip_karambit', 0.45);
  };

  const applyLeftHandTarget = (
    blend: number,
    targetPos: THREE.Vector3,
    targetRot: THREE.Euler,
    pose?: HandPoseName,
  ) => {
    rightHand.position.copy(restRightPos);
    rightHand.rotation.copy(restRightRot);
    leftHand.position.lerpVectors(restLeftPos, targetPos, blend);
    leftHand.rotation.set(
      THREE.MathUtils.lerp(restLeftRot.x, targetRot.x, blend),
      THREE.MathUtils.lerp(restLeftRot.y, targetRot.y, blend),
      THREE.MathUtils.lerp(restLeftRot.z, targetRot.z, blend),
    );
    if (pose) {
      applyHandPose(leftHandMesh, blend > 0.15 ? pose : restLeftPose, 0.45);
    }
  };

  const applyReloadPose = (
    leftSupportT: number,
    rightPoseT: number,
    rightTargetPos: THREE.Vector3,
    rightTargetRot: THREE.Euler,
  ) => {
    // Left hand slides from front grip to cradle the underside of the PVC pipe
    leftHand.position.lerpVectors(restLeftPos, supportLeftPos, leftSupportT);
    leftHand.rotation.set(
      THREE.MathUtils.lerp(restLeftRot.x, supportLeftRot.x, leftSupportT),
      THREE.MathUtils.lerp(restLeftRot.y, supportLeftRot.y, leftSupportT),
      THREE.MathUtils.lerp(restLeftRot.z, supportLeftRot.z, leftSupportT),
    );

    // Right hand leaves rear handle to hold and insert the paper cone dart into the rear breech
    rightHand.position.lerpVectors(restRightPos, rightTargetPos, rightPoseT);
    rightHand.rotation.set(
      THREE.MathUtils.lerp(restRightRot.x, rightTargetRot.x, rightPoseT),
      THREE.MathUtils.lerp(restRightRot.y, rightTargetRot.y, rightPoseT),
      THREE.MathUtils.lerp(restRightRot.z, rightTargetRot.z, rightPoseT),
    );
    applyHandPose(leftHandMesh, leftSupportT > 0.2 ? 'grip_pipe' : restLeftPose, 0.35);
    applyHandPose(rightHandMesh, rightPoseT > 0.2 ? 'reload_pinch' : restRightPose, 0.35);
  };

  const applySlidePose = (slideT: number, keepLeftHandOnWeapon: boolean) => {
    // Right hand ALWAYS stays fixed on the main grip!
    rightHand.position.copy(restRightPos);
    rightHand.rotation.copy(restRightRot);
    applyHandPose(rightHandMesh, restRightPose, 0.35);

    if (keepLeftHandOnWeapon || slideT <= 0.001) {
      leftHand.position.copy(restLeftPos);
      leftHand.rotation.copy(restLeftRot);
      applyHandPose(leftHandMesh, restLeftPose, 0.35);
      return;
    }

    // Release left hand smoothly off the barrel/foregrip toward the lower-left for balance
    const ease = slideT * slideT * (3 - 2 * slideT);
    leftHand.position.lerpVectors(restLeftPos, slideReleaseLeftPos, ease);
    leftHand.rotation.set(
      THREE.MathUtils.lerp(restLeftRot.x, slideReleaseLeftRot.x, ease),
      THREE.MathUtils.lerp(restLeftRot.y, slideReleaseLeftRot.y, ease),
      THREE.MathUtils.lerp(restLeftRot.z, slideReleaseLeftRot.z, ease),
    );
    applyHandPose(leftHandMesh, 'open_flat', 0.28);
  };

  configureForWeapon(1);

  return {
    group,
    rightHand,
    leftHand,
    configureForWeapon,
    configureForKarambit,
    applyKarambitSpinHandPose,
    applyReloadPose,
    applyLeftHandTarget,
    applySlidePose,
    resetToRestPose,
  };
}

/**
 * Builds a 3D floating arrow mesh (pointing UP by default; flipped 180 deg when worse).
 */
function createArrowIndicatorMesh(mats: WeaponMaterials): THREE.Group {
  const arrow = new THREE.Group();
  arrow.name = 'comparisonArrow';

  const head = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.2, 4), mats.arrowBetter);
  head.name = 'arrowHead';
  head.position.y = 0.14;
  arrow.add(head);

  const shaft = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.18, 0.065), mats.arrowBetter);
  shaft.name = 'arrowShaft';
  shaft.position.y = -0.04;
  arrow.add(shaft);

  return arrow;
}

/**
 * Updates a floor weapon pickup's 3D arrow and floor ring color (Green UP = better, Red DOWN = worse).
 */
export function updatePickupComparisonArrow(
  pickupGroup: THREE.Group,
  floorLevel: WeaponLevel,
  equippedLevel: WeaponLevel,
  mats: WeaponMaterials,
) {
  const arrow = pickupGroup.getObjectByName('comparisonArrow');
  const ring = pickupGroup.getObjectByName('pickupRing') as THREE.Mesh | undefined;
  const isBetter = floorLevel > equippedLevel;
  const isSame = floorLevel === equippedLevel;

  if (arrow) {
    arrow.visible = !isSame;
    arrow.rotation.z = isBetter ? 0 : Math.PI;
    const mat = isBetter ? mats.arrowBetter : mats.arrowWorse;
    arrow.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        (child as THREE.Mesh).material = mat;
      }
    });
  }

  if (ring && ring.material instanceof THREE.MeshBasicMaterial) {
    ring.material.color.setHex(isBetter ? 0x22c55e : isSame ? 0x22d3ee : 0xef4444);
  }
}

export type PickupVisualKind =
  | 'weapon'
  | 'quiver'
  | 'drum'
  | 'ammo'
  | 'mouthpiece'
  | 'bag'
  | 'scissors'
  | 'paper_sheet'
  | 'paper_strip'
  | 'boost_stamina'
  | 'boost_combat'
  | 'boost_craft'
  | 'brown_capy'
  | 'pobrickers';

/**
 * Builds just the floating 3D showcase prop for a given item kind (used both in floor pickups and chest reveals!).
 */
export function createItemShowcaseMesh(
  kind: PickupVisualKind,
  mats: WeaponMaterials,
  opts?: {
    weaponLevel?: WeaponLevel;
    mouthpieceLevel?: Exclude<MouthpieceLevel, 0>;
    scissorsLevel?: Exclude<ScissorsLevel, 0>;
    weaponAmmoHolder?: AmmoHolderKind;
    weaponMouthpieceLevel?: MouthpieceLevel;
    weaponHolderDarts?: number;
  },
): THREE.Group {
  const holder = new THREE.Group();

  if (kind === 'weapon' && opts?.weaponLevel) {
    const model = createWeaponModel(
      opts.weaponLevel,
      opts.weaponAmmoHolder ?? 'none',
      mats,
      opts.weaponMouthpieceLevel ?? 0,
      opts.weaponHolderDarts,
    );
    const spec = WEAPON_SPECS[opts.weaponLevel];
    model.scale.setScalar(1.25);
    model.position.z = (spec.lengthMeters * 1.25) / 2;
    model.rotation.set(0.18, 0, 0.14);
    holder.add(model);
  } else if (kind === 'quiver') {
    const quiver = createQuiverMesh(mats, 3);
    quiver.scale.setScalar(2.9);
    quiver.rotation.set(0.25, 0.4, 0.2);
    holder.add(quiver);
  } else if (kind === 'drum') {
    const drum = createDrumHolderMesh(mats, 6);
    drum.scale.setScalar(3.3);
    drum.rotation.set(0.32, 0.55, 0.22);
    holder.add(drum);
  } else if (kind === 'mouthpiece' && opts?.mouthpieceLevel) {
    const bocal = createMouthpieceMesh(opts.mouthpieceLevel, false, mats);
    bocal.scale.setScalar(5.0);
    bocal.rotation.set(0.45, 0.6, 0.22);
    holder.add(bocal);
  } else if (kind === 'scissors') {
    const sLvl = opts?.scissorsLevel ?? 1;
    holder.add(createScissorsPickupMesh(sLvl));
  } else if (kind === 'bag') {
    const bag = createBagPickupMesh(mats);
    bag.scale.setScalar(1.35);
    bag.rotation.set(0.12, 0.35, 0);
    holder.add(bag);
  } else if (kind === 'paper_sheet') {
    const sheet = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.006, 0.36), mats.paper);
    sheet.rotation.set(0.38, 0.25, 0.15);
    holder.add(sheet);
  } else if (kind === 'paper_strip') {
    const bundle = createPaperStripBundleMesh(mats);
    bundle.scale.setScalar(1.35);
    bundle.rotation.set(0.35, 0.2, 0.18);
    holder.add(bundle);
  } else if (kind === 'boost_stamina' || kind === 'boost_combat' || kind === 'boost_craft') {
    const bKind: BoostKind =
      kind === 'boost_stamina' ? 'stamina' : kind === 'boost_combat' ? 'combat' : 'craft';
    const boostMesh = createBoostPickupMesh(bKind, mats);
    boostMesh.scale.setScalar(1.45);
    boostMesh.rotation.set(0.16, 0.3, 0.12);
    holder.add(boostMesh);
  } else if (kind === 'brown_capy') {
    const can = createBrownCapyCanModel();
    can.scale.setScalar(2.35);
    can.rotation.set(0.12, 0.3, 0.08);
    holder.add(can);
  } else if (kind === 'pobrickers') {
    const bar = createPobrickersBarModel();
    bar.scale.setScalar(2.45);
    holder.add(bar);
  } else {
    // Pure white rolled paper cone darts bundle
    for (let i = 0; i < 3; i++) {
      const dart = createPaperDartMesh(mats, 1.9);
      dart.position.set((i - 1) * 0.032, i === 1 ? 0.014 : 0, 0);
      holder.add(dart);
    }
    holder.rotation.set(0.3, 0, 0.2);
  }

  return holder;
}

/**
 * Updates the ground tier aura (Nv.1 blue, Nv.2 incandescent yellow, Nv.3 vivid lilac) on a 3-tier pickup.
 */
export function updatePickupTierAura(pickupGroup: THREE.Group, tier: 1 | 2 | 3) {
  const aura = TIER_AURA_SPECS[tier];
  const ring = pickupGroup.getObjectByName('pickupRing') as THREE.Mesh | undefined;
  if (ring) {
    const mat = ring.material as THREE.MeshBasicMaterial;
    mat.color.setHex(aura.hex);
    mat.opacity = aura.opacity;
  }
  const disc = pickupGroup.getObjectByName('pickupAuraDisc') as THREE.Mesh | undefined;
  if (disc) {
    disc.scale.setScalar(aura.glowScale);
    const mat = disc.material as THREE.MeshBasicMaterial;
    mat.color.setHex(aura.hex);
    mat.opacity = aura.opacity * 0.34;
  }
}

/**
 * Builds a grounded floor pickup display (weapon upgrade, Porta-Dardos +3, Tambor +6, Bolsa, Bocal, Tesoura, paper, or ammo).
 */
export function createPickupDisplay(
  kind: PickupVisualKind,
  weaponLevel: WeaponLevel | undefined,
  mats: WeaponMaterials,
  currentEquippedLevel: WeaponLevel = 1,
  mouthpieceLevel?: Exclude<MouthpieceLevel, 0>,
  weaponAmmoHolder: AmmoHolderKind = 'none',
  weaponMouthpieceLevel: MouthpieceLevel = 0,
  weaponHolderDarts?: number,
  scissorsLevel?: Exclude<ScissorsLevel, 0>,
  bagNextTier?: 1 | 2 | 3,
): THREE.Group {
  const root = new THREE.Group();

  const itemTier: (1 | 2 | 3) | null =
    kind === 'mouthpiece'
      ? mouthpieceLevel ?? 1
      : kind === 'scissors'
        ? scissorsLevel ?? 1
        : kind === 'bag'
          ? bagNextTier ?? 1
          : null;

  // Subtle floor ring halo grounded cleanly above floor (y = 0.025 to avoid Z-fighting)
  const haloColor =
    itemTier !== null
      ? TIER_AURA_SPECS[itemTier].hex
      : kind === 'weapon'
        ? (weaponLevel ?? 1) > currentEquippedLevel
          ? 0x22c55e
          : 0xef4444
        : kind === 'quiver'
          ? 0x10b981
          : kind === 'drum'
            ? 0xf59e0b
            : kind === 'paper_strip'
              ? 0xfde68a
              : kind === 'brown_capy'
                ? 0x22c55e
                : kind === 'pobrickers'
                  ? 0xd97706
                  : 0xe2e8f0;
  const ringGeo = new THREE.RingGeometry(0.3, 0.39, 28);
  ringGeo.rotateX(-Math.PI / 2);
  const ringMat = new THREE.MeshBasicMaterial({
    color: haloColor,
    transparent: true,
    opacity: itemTier !== null ? TIER_AURA_SPECS[itemTier].opacity : 0.65,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const ring = new THREE.Mesh(ringGeo, ringMat);
  ring.name = 'pickupRing';
  ring.position.y = 0.025;
  root.add(ring);

  // Soft glowing inner aura disc for 3-tier items (Bocal, Tesoura, Bolsa)
  if (itemTier !== null) {
    const aura = TIER_AURA_SPECS[itemTier];
    const discGeo = new THREE.CircleGeometry(0.31, 24);
    discGeo.rotateX(-Math.PI / 2);
    const discMat = new THREE.MeshBasicMaterial({
      color: aura.hex,
      transparent: true,
      opacity: aura.opacity * 0.34,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const disc = new THREE.Mesh(discGeo, discMat);
    disc.name = 'pickupAuraDisc';
    disc.position.y = 0.022;
    disc.scale.setScalar(aura.glowScale);
    root.add(disc);
  }

  // Floating inner item container (animated in loop)
  const itemHolder = createItemShowcaseMesh(kind, mats, {
    weaponLevel,
    mouthpieceLevel,
    scissorsLevel,
    weaponAmmoHolder,
    weaponMouthpieceLevel,
    weaponHolderDarts,
  });
  itemHolder.name = 'pickupFloat';
  itemHolder.position.y = 0.58;

  if (kind === 'weapon' && weaponLevel) {
    // Floating 3D green/red comparison arrow above floor weapon
    const arrow = createArrowIndicatorMesh(mats);
    arrow.position.y = 1.24;
    root.add(arrow);
    updatePickupComparisonArrow(root, weaponLevel, currentEquippedLevel, mats);
  }

  root.add(itemHolder);
  return root;
}

/**
 * Intact collectible paper dart dropped from a destroyed floating target (50% chance).
 */
export function createCollectibleDartDrop(mats: WeaponMaterials): THREE.Group {
  const root = new THREE.Group();

  const ringGeo = new THREE.RingGeometry(0.14, 0.21, 22);
  ringGeo.rotateX(-Math.PI / 2);
  const ringMat = new THREE.MeshBasicMaterial({
    color: 0x38f2ff,
    transparent: true,
    opacity: 0.72,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const ring = new THREE.Mesh(ringGeo, ringMat);
  ring.position.y = 0.025;
  root.add(ring);

  const floatGroup = new THREE.Group();
  floatGroup.name = 'dropFloat';
  floatGroup.position.y = 0.32;
  const dart = createPaperDartMesh(mats, 1.95);
  dart.rotation.set(0.28, 0, 0.22);
  floatGroup.add(dart);
  root.add(floatGroup);

  return root;
}

/**
 * Loose pure white A4 paper sheet lying naturally on the stone labyrinth floor (hidden from radar).
 */
export function createFloorPaperSheetMesh(mats: WeaponMaterials): THREE.Group {
  const root = new THREE.Group();

  // Slightly curled A4-proportioned sheet resting just above floor flagstones
  const geo = new THREE.PlaneGeometry(0.34, 0.46, 5, 6);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const px = pos.getX(i);
    const py = pos.getY(i);
    // Subtle natural corner curl so the sheet catches light and reads unmistakably as paper
    const curl = Math.max(0, (px + 0.1) * (py + 0.14)) * 0.42 + Math.sin(py * 9) * 0.004;
    pos.setZ(i, curl);
  }
  geo.computeVertexNormals();
  geo.rotateX(-Math.PI / 2);

  const sheet = new THREE.Mesh(geo, mats.paper);
  sheet.position.y = 0.022;
  sheet.receiveShadow = true;
  sheet.castShadow = true;
  root.add(sheet);

  // Subtle dark ambient shadow plane underneath sheet so it grounds crisply on light stones
  const shadowGeo = new THREE.PlaneGeometry(0.37, 0.49);
  shadowGeo.rotateX(-Math.PI / 2);
  const shadowMat = new THREE.MeshBasicMaterial({
    color: 0x111316,
    transparent: true,
    opacity: 0.22,
    depthWrite: false,
  });
  const shadow = new THREE.Mesh(shadowGeo, shadowMat);
  shadow.position.y = 0.014;
  root.add(shadow);

  return root;
}

/** Helper: Crumpled paper ball (folha embolada em bolinha) */
function createCrumpledPaperBall(mats: WeaponMaterials, radius = 0.036, seed = 1): THREE.Mesh {
  const geo = new THREE.IcosahedronGeometry(radius, 1);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const vx = pos.getX(i);
    const vy = pos.getY(i);
    const vz = pos.getZ(i);
    const n = 0.78 + 0.38 * Math.abs(Math.sin(vx * 37 + vy * 53 + vz * 29 + seed * 4.1));
    pos.setXYZ(i, vx * n, vy * n * 0.86, vz * n);
  }
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, mats.paper);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

/**
 * Foreground Bar Table diorama placed exclusively in the Main Menu hero shot:
 * holds a Level 3 Blowgun + 6-Dart Drum, Scissors Lv.3 & Lv.2, paper strips,
 * crumpled paper balls, electrical tape roll, and pure white darts!
 */
export function createMenuCrateDiorama(
  _crateTexture: THREE.CanvasTexture,
  mats: WeaponMaterials,
): THREE.Group {
  const root = new THREE.Group();
  const tableHeight = 0.86;
  const topY = tableHeight + 0.004;

  // Lightweight fallback tabletop until mesa-bar.glb finishes loading
  const fallbackTop = new THREE.Mesh(
    new THREE.BoxGeometry(0.92, 0.06, 0.92),
    new THREE.MeshStandardMaterial({ color: 0x5c3c24, roughness: 0.78, metalness: 0.04 }),
  );
  fallbackTop.position.y = tableHeight - 0.03;
  root.add(fallbackTop);

  loadBarTableTemplate().then((template) => {
    if (!template) return;
    fallbackTop.visible = false;
    const table = template.clone(true);
    table.scale.setScalar(tableHeight);
    root.add(table);
  });

  // 1. Level 3 Blowgun (Dois Cabos) equipped with 6-Dart Drum resting diagonally on the bar table
  const blowgun = createWeaponModel(3, 'drum', mats, 0, 6);
  blowgun.scale.setScalar(1.25);
  blowgun.position.set(0.28, topY + 0.045, -0.05);
  blowgun.rotation.set(0.04, 1.12, 0.14);
  root.add(blowgun);

  // 2. Scissors Lv.3 (red sewing) & Lv.2 (black blades) resting flat on the table
  const sc3 = createScissorsPickupMesh(3);
  sc3.scale.setScalar(0.55);
  sc3.position.set(-0.24, topY + 0.015, 0.08);
  sc3.rotation.set(Math.PI / 2, 0, 0.42);
  root.add(sc3);

  const sc2 = createScissorsPickupMesh(2);
  sc2.scale.setScalar(0.52);
  sc2.position.set(-0.18, topY + 0.015, -0.18);
  sc2.rotation.set(Math.PI / 2, 0, -0.68);
  root.add(sc2);

  // 3. Paper strips scattered across the tabletop
  const stripBundle = createPaperStripBundleMesh(mats);
  stripBundle.scale.setScalar(0.75);
  stripBundle.position.set(-0.04, topY + 0.008, 0.14);
  stripBundle.rotation.y = 0.35;
  root.add(stripBundle);

  for (let i = 0; i < 3; i++) {
    const looseStrip = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.003, 0.21), mats.paper);
    looseStrip.position.set(-0.28 + i * 0.11, topY + 0.004 + i * 0.002, -0.04 + (i % 2) * 0.12);
    looseStrip.rotation.y = 0.25 - i * 0.55;
    root.add(looseStrip);
  }

  // 4. Crumpled paper balls (folhas emboladas em bolinhas)
  const ballSpots = [
    { x: -0.32, z: 0.22, r: 0.036, s: 1 },
    { x: -0.06, z: -0.24, r: 0.041, s: 2 },
    { x: 0.08, z: 0.24, r: 0.032, s: 3 },
    { x: -0.26, z: -0.26, r: 0.034, s: 4 },
  ];
  for (const b of ballSpots) {
    const ball = createCrumpledPaperBall(mats, b.r, b.s);
    ball.position.set(b.x, topY + b.r * 0.78, b.z);
    root.add(ball);
  }

  // 5. Pure white paper cone darts fanned cleanly on the right side
  const dartOffsets = [
    { x: 0.15, z: 0.17, ry: -0.52 },
    { x: 0.23, z: 0.12, ry: -0.78 },
    { x: 0.29, z: 0.20, ry: -0.38 },
    { x: 0.09, z: 0.13, ry: -0.24 },
  ];
  for (const d of dartOffsets) {
    const dart = createPaperDartMesh(mats, 1.9);
    dart.position.set(d.x, topY + 0.018, d.z);
    dart.rotation.set(0.05, d.ry, 0);
    root.add(dart);
  }

  return root;
}

/**
 * Hand-crafted corrugated Cardboard Karambit (slot [1] melee weapon) matching the reference illustration
 * without any printed text: layered kraft cardboard claw blade & bolster with fluted corrugated cut edges,
 * criss-crossed black electrical tape grip, and pommel finger ring pivoted at `karambitSpinPivot`!
 */
export function createCardboardKarambitModel(mats: WeaponMaterials): THREE.Group {
  const root = new THREE.Group();
  root.name = 'cardboardKarambit';

  // Spin pivot centered on the finger ring so spinning rotates naturally around the player's finger!
  const spinPivot = new THREE.Group();
  spinPivot.name = 'karambitSpinPivot';
  root.add(spinPivot);

  // Inner mesh group shifted so the pommel ring sits right at (0, 0, 0) of spinPivot
  // Orient blade along -Z (pointing forward/downward in first-person view), plane in Y-Z with thickness along X.
  const body = new THREE.Group();
  // Coordinates below are authored in 2D (x = forward toward tip, y = up), extruded along Z,
  // then rotated so 2D +x -> -Z (forward) and extrusion thickness lies along X.
  body.rotation.y = Math.PI / 2;
  spinPivot.add(body);

  const thickness = 0.011;
  const extrudeSettings: THREE.ExtrudeGeometryOptions = {
    depth: thickness,
    bevelEnabled: true,
    bevelThickness: 0.0012,
    bevelSize: 0.0012,
    bevelSegments: 1,
    curveSegments: 18,
  };

  // 1. Pommel Finger Ring (centered at 2D origin (0, 0))
  const ringOuterR = 0.0235;
  const ringInnerR = 0.0145;
  const ringShape = new THREE.Shape();
  ringShape.absarc(0, 0, ringOuterR, 0, Math.PI * 2, false);
  const ringHole = new THREE.Path();
  ringHole.absarc(0, 0, ringInnerR, 0, Math.PI * 2, true);
  ringShape.holes.push(ringHole);

  const ringGeo = new THREE.ExtrudeGeometry(ringShape, extrudeSettings);
  ringGeo.translate(0, 0, -thickness / 2);
  const ringMesh = new THREE.Mesh(ringGeo, [mats.cardboard, mats.cardboardEdge]);
  ringMesh.castShadow = true;
  body.add(ringMesh);

  // 3 small black electrical tape bands wrapping the cardboard finger ring (matching reference)
  const ringTapeAngles = [-2.2, -0.55, 0.95];
  for (const ang of ringTapeAngles) {
    const band = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.0125, thickness + 0.0042), mats.tape);
    const midR = (ringOuterR + ringInnerR) * 0.5;
    band.position.set(Math.cos(ang) * midR, Math.sin(ang) * midR, 0);
    band.rotation.z = ang;
    body.add(band);
  }

  // 2. Curved Handle + Bolster + Claw Blade (single continuous corrugated cardboard silhouette, NO text!)
  // Starts attached to upper-front of ring (~(0.015, 0.016)) -> arches up/forward -> curves downward to sharp claw tip
  const bladeShape = new THREE.Shape();
  bladeShape.moveTo(0.012, 0.019);
  // Upper spine of handle rising forward
  bladeShape.quadraticCurveTo(0.056, 0.058, 0.108, 0.068);
  // Bolster thumb-rest hump with subtle jimping step
  bladeShape.lineTo(0.122, 0.075);
  bladeShape.lineTo(0.136, 0.074);
  bladeShape.lineTo(0.146, 0.067);
  // Outer sweeping back curve of the Karambit claw blade curving forward & down to the tip
  bladeShape.bezierCurveTo(0.185, 0.065, 0.226, 0.044, 0.248, 0.002);
  // Inner concave cutting edge sweeping back toward finger choil
  bladeShape.bezierCurveTo(0.214, 0.022, 0.178, 0.029, 0.146, 0.025);
  // Lower finger-guard notch
  bladeShape.lineTo(0.136, 0.015);
  bladeShape.lineTo(0.118, 0.025);
  // Lower ergonomic grip curve back to finger ring
  bladeShape.quadraticCurveTo(0.072, 0.022, 0.022, -0.004);
  bladeShape.lineTo(0.012, 0.019);

  const bladeGeo = new THREE.ExtrudeGeometry(bladeShape, extrudeSettings);
  bladeGeo.translate(0, 0, -thickness / 2);
  const bladeMesh = new THREE.Mesh(bladeGeo, [mats.cardboard, mats.cardboardEdge]);
  bladeMesh.castShadow = true;
  bladeMesh.receiveShadow = true;
  body.add(bladeMesh);

  // 3. Raised layered cardboard cheek/bolster plates on both sides (matching reference cutout)
  const bolsterShape = new THREE.Shape();
  bolsterShape.moveTo(0.104, 0.067);
  bolsterShape.lineTo(0.124, 0.075);
  bolsterShape.lineTo(0.143, 0.066);
  bolsterShape.lineTo(0.138, 0.022);
  bolsterShape.lineTo(0.117, 0.024);
  bolsterShape.lineTo(0.102, 0.036);
  bolsterShape.closePath();

  const bolsterGeo = new THREE.ExtrudeGeometry(bolsterShape, {
    depth: thickness + 0.0055,
    bevelEnabled: false,
    curveSegments: 8,
  });
  bolsterGeo.translate(0, 0, -(thickness + 0.0055) / 2);
  const bolsterMesh = new THREE.Mesh(bolsterGeo, [mats.cardboard, mats.cardboardEdge]);
  body.add(bolsterMesh);

  // Tiny dark marker-drawn rivet dots on both bolster faces (from reference)
  const rivetMat = new THREE.MeshStandardMaterial({ color: 0x2b1d12, roughness: 0.9 });
  const rivetPositions: [number, number][] = [
    [0.126, 0.061],
    [0.126, 0.035],
  ];
  for (const [rx, ry] of rivetPositions) {
    for (const side of [-1, 1]) {
      const dot = new THREE.Mesh(new THREE.CylinderGeometry(0.0032, 0.0032, 0.001, 10), rivetMat);
      dot.rotation.x = Math.PI / 2;
      dot.position.set(rx, ry, side * (thickness * 0.5 + 0.0031));
      body.add(dot);
    }
  }

  // 4. Criss-crossed black vinyl electrical tape wraps along the curved handle
  const tapeWraps = [
    { x: 0.036, y: 0.017, h: 0.033, rot: -0.45 },
    { x: 0.052, y: 0.029, h: 0.036, rot: 0.38 },
    { x: 0.066, y: 0.036, h: 0.038, rot: -0.32 },
    { x: 0.080, y: 0.042, h: 0.038, rot: 0.34 },
    { x: 0.094, y: 0.047, h: 0.037, rot: -0.28 },
    { x: 0.105, y: 0.051, h: 0.035, rot: 0.22 },
  ];
  for (const tw of tapeWraps) {
    const wrap = new THREE.Mesh(
      new THREE.BoxGeometry(0.0145, tw.h, thickness + 0.0046),
      mats.tape,
    );
    wrap.position.set(tw.x, tw.y, 0);
    wrap.rotation.z = tw.rot;
    wrap.castShadow = true;
    body.add(wrap);
  }

  return root;
}

/**
 * Tactical flying quadcopter drone target patrolling high above the arena:
 * matte charcoal chassis, bright cyan/amber optical eye, 4 angled boom arms,
 * 4 spinning rotor blades, and glowing nav LEDs.
 */
export function createFlyingDroneMesh(): {
  group: THREE.Group;
  rotors: THREE.Object3D[];
  dispose: () => void;
} {
  const group = new THREE.Group();
  const disposables: { dispose: () => void }[] = [];

  const bodyMat = new THREE.MeshStandardMaterial({
    color: 0x262c34,
    roughness: 0.45,
    metalness: 0.52,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    roughness: 0.35,
    metalness: 0.3,
  });
  const eyeMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0ea5e9,
    emissiveIntensity: 1.5,
    roughness: 0.15,
  });
  const rotorMat = new THREE.MeshStandardMaterial({
    color: 0x111519,
    roughness: 0.5,
    metalness: 0.3,
    transparent: true,
    opacity: 0.88,
  });
  const ledRedMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
  const ledGreenMat = new THREE.MeshBasicMaterial({ color: 0x22c55e });
  disposables.push(bodyMat, accentMat, eyeMat, rotorMat, ledRedMat, ledGreenMat);

  // Central octagonal/compact quadcopter chassis
  const coreGeo = new THREE.BoxGeometry(0.36, 0.14, 0.42);
  const topCapGeo = new THREE.BoxGeometry(0.28, 0.06, 0.32);
  const eyeGeo = new THREE.SphereGeometry(0.062, 14, 12);
  const armGeo = new THREE.BoxGeometry(0.055, 0.036, 0.42);
  const motorGeo = new THREE.CylinderGeometry(0.048, 0.052, 0.065, 12);
  const guardGeo = new THREE.TorusGeometry(0.165, 0.012, 8, 22);
  guardGeo.rotateX(Math.PI / 2);
  const bladeGeo = new THREE.BoxGeometry(0.29, 0.008, 0.036);
  const ledGeo = new THREE.SphereGeometry(0.022, 8, 8);
  disposables.push(coreGeo, topCapGeo, eyeGeo, armGeo, motorGeo, guardGeo, bladeGeo, ledGeo);

  const core = new THREE.Mesh(coreGeo, bodyMat);
  core.castShadow = true;
  group.add(core);

  const topCap = new THREE.Mesh(topCapGeo, accentMat);
  topCap.position.y = 0.09;
  group.add(topCap);

  // Glowing front camera gimbal eye
  const eye = new THREE.Mesh(eyeGeo, eyeMat);
  eye.position.set(0, -0.02, 0.21);
  group.add(eye);

  // 4 Diagonal arms + motor pods + rotor guards + spinning twin-blade rotors
  const rotors: THREE.Object3D[] = [];
  const corners: [number, number][] = [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
  ];

  corners.forEach(([sx, sz], idx) => {
    const angle = Math.atan2(sx, sz);
    const arm = new THREE.Mesh(armGeo, bodyMat);
    arm.position.set(sx * 0.24, 0.01, sz * 0.24);
    arm.rotation.y = angle;
    group.add(arm);

    const mx = sx * 0.39;
    const mz = sz * 0.39;

    const motor = new THREE.Mesh(motorGeo, bodyMat);
    motor.position.set(mx, 0.03, mz);
    group.add(motor);

    const guard = new THREE.Mesh(guardGeo, accentMat);
    guard.position.set(mx, 0.055, mz);
    group.add(guard);

    const rotorGroup = new THREE.Group();
    rotorGroup.position.set(mx, 0.068, mz);
    const b1 = new THREE.Mesh(bladeGeo, rotorMat);
    const b2 = new THREE.Mesh(bladeGeo, rotorMat);
    b2.rotation.y = Math.PI / 2;
    rotorGroup.add(b1, b2);
    group.add(rotorGroup);
    rotors.push(rotorGroup);

    const led = new THREE.Mesh(ledGeo, sz > 0 ? ledGreenMat : ledRedMat);
    led.position.set(mx, -0.015, mz);
    group.add(led);
    void idx;
  });

  return {
    group,
    rotors,
    dispose: () => disposables.forEach((d) => d.dispose()),
  };
}
