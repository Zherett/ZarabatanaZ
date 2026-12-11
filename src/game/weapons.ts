import * as THREE from 'three';
import { ProceduralTextures } from './textures';
import { MouthpieceLevel, WEAPON_SPECS, WeaponLevel } from './types';

export interface WeaponMaterials {
  pvc: THREE.MeshStandardMaterial;
  pvcInner: THREE.MeshStandardMaterial;
  tape: THREE.MeshPhysicalMaterial;
  paper: THREE.MeshStandardMaterial;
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

  const all = [
    pvc,
    pvcInner,
    tape,
    paper,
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
  ];

  return {
    pvc,
    pvcInner,
    tape,
    paper,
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
 * Curved PVC ergonomic grip handle attached beneath the barrel with overlapping black electrical tape bands.
 */
function createCurvedHandle(
  zPos: number,
  isRear: boolean,
  isDouble: boolean,
  mats: WeaponMaterials,
): THREE.Group {
  const group = new THREE.Group();
  group.position.set(0, -0.008, zPos);

  // Curved PVC grip stub using TubeGeometry
  const curve = isRear
    ? new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0.004, 0),
        new THREE.Vector3(0, -0.025, 0.012),
        new THREE.Vector3(0, -0.068, 0.032),
        new THREE.Vector3(0, -0.105, 0.044),
      ])
    : new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0.004, 0),
        new THREE.Vector3(0, -0.024, -0.005),
        new THREE.Vector3(0, -0.064, -0.016),
        new THREE.Vector3(0, -0.098, -0.022),
      ]);

  const handleGeo = new THREE.TubeGeometry(curve, 14, 0.0125, 14, false);
  const handleMesh = new THREE.Mesh(handleGeo, mats.pvc);
  handleMesh.castShadow = true;
  group.add(handleMesh);

  // End cap on bottom of PVC grip
  const endPt = curve.getPoint(1);
  const capGeo = new THREE.SphereGeometry(0.0125, 12, 8);
  const cap = new THREE.Mesh(capGeo, mats.tape);
  cap.position.copy(endPt);
  group.add(cap);

  // Spiral black electrical tape grip wrap around mid-handle
  const gripTapeCurve = new THREE.CatmullRomCurve3([
    curve.getPoint(0.22),
    curve.getPoint(0.55),
    curve.getPoint(0.88),
  ]);
  const gripTapeGeo = new THREE.TubeGeometry(gripTapeCurve, 10, 0.0138, 14, false);
  const gripTape = new THREE.Mesh(gripTapeGeo, mats.tape);
  group.add(gripTape);

  // Thick black electrical tape collar binding the handle onto the barrel(s)
  if (isDouble) {
    const collarGeo = new THREE.BoxGeometry(0.052, 0.028, 0.046);
    const collar = new THREE.Mesh(collarGeo, mats.tape);
    collar.position.set(0, 0.007, 0);
    group.add(collar);
  } else {
    const collarGeo = new THREE.CylinderGeometry(0.0145, 0.0145, 0.048, 16);
    collarGeo.rotateX(Math.PI / 2);
    const collar = new THREE.Mesh(collarGeo, mats.tape);
    collar.position.set(0, 0.008, 0);
    group.add(collar);
  }

  // Diagonal crossing tape strap
  const crossGeo = new THREE.CylinderGeometry(0.014, 0.014, 0.036, 12);
  const cross = new THREE.Mesh(crossGeo, mats.tape);
  cross.position.set(0, -0.004, isRear ? 0.004 : -0.002);
  cross.rotation.x = isRear ? -0.45 : 0.35;
  group.add(cross);

  return group;
}

/**
 * Paper cone dart mesh (100% pure white rolled paper cone, pointing along -Z).
 */
export function createPaperDartMesh(mats: WeaponMaterials, scale = 1): THREE.Group {
  const group = new THREE.Group();

  // Sharp elongated pure white paper cone: tip at -Z, flared open base at +Z
  const length = 0.088 * scale;
  const baseR = 0.0092 * scale;
  const coneGeo = new THREE.ConeGeometry(baseR, length, 16, 1, true);
  coneGeo.rotateX(-Math.PI / 2);
  const cone = new THREE.Mesh(coneGeo, mats.paper);
  cone.castShadow = true;
  group.add(cone);

  // Closed pure white rolled tip point (completely white dart)
  const tipGeo = new THREE.ConeGeometry(0.0022 * scale, 0.015 * scale, 10);
  tipGeo.rotateX(-Math.PI / 2);
  const tip = new THREE.Mesh(tipGeo, mats.paper);
  tip.position.z = -length * 0.44;
  group.add(tip);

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
 * Side-mounted Porta-Dardos (PVC + black tape dart holder with 5 visible miniature paper darts)
 * oriented for mounting on the LEFT side (-X) of the weapon for clear first-person visibility.
 */
export function createQuiverMesh(mats: WeaponMaterials): THREE.Group {
  const group = new THREE.Group();

  // Base mounting block wrapped in black tape
  const blockGeo = new THREE.BoxGeometry(0.02, 0.024, 0.092);
  const block = new THREE.Mesh(blockGeo, mats.tape);
  group.add(block);

  // 5 small side-by-side dart loops holding visible rolled white paper darts on the outer left face
  for (let i = 0; i < 5; i++) {
    const row = i < 3 ? 0 : 1;
    const col = i < 3 ? i - 1 : i - 3.5;
    const yOff = row === 0 ? 0.008 : -0.009;
    const zOff = col * 0.022;

    // Small brown PVC holder ring
    const ringGeo = new THREE.CylinderGeometry(0.0084, 0.0084, 0.025, 12, 1, true);
    ringGeo.rotateX(Math.PI / 2);
    const ring = new THREE.Mesh(ringGeo, mats.pvc);
    ring.position.set(-0.009, yOff, zOff * 0.5);
    group.add(ring);

    // Paper dart tucked inside holder, angled slightly outward left for unmistakable readability
    const dart = createPaperDartMesh(mats, 0.88);
    dart.position.set(-0.01 - row * 0.006, yOff, zOff * 0.5 - 0.014);
    dart.rotation.y = 0.06;
    group.add(dart);
  }

  return group;
}

/**
 * Flared Mouthpiece ("Bocal") mod fitted over the rear blowing end (z = 0 -> +Z) of the PVC pipe.
 * Wider flared mouth-cup increases blowing seal & launch pressure across 3 progressive variations.
 */
export function createMouthpieceMesh(
  level: Exclude<MouthpieceLevel, 0>,
  isDouble: boolean,
  mats: WeaponMaterials,
): THREE.Group {
  const group = new THREE.Group();
  const trimMat =
    level === 1 ? mats.mouthpieceTrim1 : level === 2 ? mats.mouthpieceTrim2 : mats.mouthpieceTrim3;

  // Coupling sleeve that slides snugly over the brown PVC rear end
  const sleeveLen = 0.022 + level * 0.004;
  if (isDouble) {
    const adapter = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.027, sleeveLen), mats.tape);
    adapter.position.z = -sleeveLen * 0.25;
    group.add(adapter);
  } else {
    const sleeveGeo = new THREE.CylinderGeometry(0.0138, 0.0138, sleeveLen, 18);
    sleeveGeo.rotateX(Math.PI / 2);
    const sleeve = new THREE.Mesh(sleeveGeo, mats.tape);
    sleeve.position.z = -sleeveLen * 0.25;
    group.add(sleeve);
  }

  // Flared ergonomic mouth cup extending rearward (+Z) — wider & deeper with higher tiers
  const cupLen = 0.024 + level * 0.007;
  const frontR = isDouble ? 0.0155 : 0.0128;
  const mouthR = 0.0185 + level * 0.0032; // Clearly wider lip where the mouth seals!

  const outerCupGeo = new THREE.CylinderGeometry(frontR, mouthR, cupLen, 20, 1, true);
  outerCupGeo.rotateX(Math.PI / 2);
  const outerCup = new THREE.Mesh(outerCupGeo, level === 1 ? mats.pvc : mats.tape);
  outerCup.position.z = cupLen * 0.5 + 0.002;
  group.add(outerCup);

  const innerCupGeo = new THREE.CylinderGeometry(frontR * 0.82, mouthR * 0.84, cupLen, 18, 1, true);
  innerCupGeo.rotateX(Math.PI / 2);
  const innerCup = new THREE.Mesh(innerCupGeo, mats.pvcInner);
  innerCup.position.z = cupLen * 0.5 + 0.002;
  group.add(innerCup);

  // Rounded comfort mouth-seal lip ring at the very rear (+Z)
  const lipGeo = new THREE.TorusGeometry(mouthR * 0.94, 0.0024 + level * 0.0004, 10, 22);
  const lip = new THREE.Mesh(lipGeo, mats.tape);
  lip.position.z = cupLen + 0.002;
  group.add(lip);

  // Tier-identifying metallic/pressure trim ring(s) around the funnel neck
  for (let r = 0; r < level; r++) {
    const ringR = THREE.MathUtils.lerp(frontR, mouthR, 0.28 + r * 0.24) + 0.0008;
    const bandGeo = new THREE.TorusGeometry(ringR, 0.0014, 8, 20);
    const band = new THREE.Mesh(bandGeo, trimMat);
    band.position.z = 0.007 + r * 0.0075;
    group.add(band);
  }

  return group;
}

/**
 * Builds one of the 6 authentic PVC blowgun weapon models + optional Porta-Dardos + optional Bocal mod.
 */
export function createWeaponModel(
  level: WeaponLevel,
  hasQuiver: boolean,
  mats: WeaponMaterials,
  mouthpieceLevel: MouthpieceLevel = 0,
): THREE.Group {
  const spec = WEAPON_SPECS[level];
  const root = new THREE.Group();
  const radius = 0.0112; // 22mm OD (matches 20mm Brazilian PVC pipe)
  const len = spec.lengthMeters;

  if (spec.isDoubleBarrel) {
    // Level 5: Two parallel 20mm brown PVC barrels side by side
    const leftPipe = createHollowPvcTube(len, radius, mats);
    leftPipe.position.x = -0.0122;
    root.add(leftPipe);

    const rightPipe = createHollowPvcTube(len, radius, mats);
    rightPipe.position.x = 0.0122;
    root.add(rightPipe);

    // 3 black electrical tape binding bands holding the twin barrels parallel
    const bandPositions = [-0.075, -0.25, -0.435];
    for (const bz of bandPositions) {
      const bandGeo = new THREE.BoxGeometry(0.051, 0.025, 0.038);
      const band = new THREE.Mesh(bandGeo, mats.tape);
      band.position.set(0, 0, bz);
      root.add(band);
    }
  } else {
    // Single 20mm brown PVC pipe (50cm or 70cm Sniper)
    const pipe = createHollowPvcTube(len, radius, mats);
    root.add(pipe);

    // Mouthpiece black tape comfort band on L2+
    if (level >= 2) {
      const mouthTapeGeo = new THREE.CylinderGeometry(radius + 0.0014, radius + 0.0014, 0.032, 18);
      mouthTapeGeo.rotateX(Math.PI / 2);
      const mouthTape = new THREE.Mesh(mouthTapeGeo, mats.tape);
      mouthTape.position.z = -0.018;
      root.add(mouthTape);
    }
  }

  // Handles
  if (level >= 2) {
    const rearGrip = createCurvedHandle(-0.135, true, spec.isDoubleBarrel, mats);
    root.add(rearGrip);
  }
  if (level >= 3) {
    const frontZ = level === 6 ? -0.42 : -0.345;
    const frontGrip = createCurvedHandle(frontZ, false, spec.isDoubleBarrel, mats);
    root.add(frontGrip);
  }

  // Level 4 & 5: Improvised iron sights taped to barrel
  if (spec.hasFrontSight) {
    const muzzleZ = -len + 0.032;
    // Tape wrap at front sight
    const frontBandGeo = spec.isDoubleBarrel
      ? new THREE.BoxGeometry(0.052, 0.026, 0.028)
      : new THREE.CylinderGeometry(radius + 0.002, radius + 0.002, 0.028, 16);
    if (!spec.isDoubleBarrel) frontBandGeo.rotateX(Math.PI / 2);
    const frontBand = new THREE.Mesh(frontBandGeo, mats.tape);
    frontBand.position.set(0, 0, muzzleZ);
    root.add(frontBand);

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
    const rearBandGeo = spec.isDoubleBarrel
      ? new THREE.BoxGeometry(0.052, 0.026, 0.024)
      : new THREE.CylinderGeometry(radius + 0.0018, radius + 0.0018, 0.024, 16);
    if (!spec.isDoubleBarrel) rearBandGeo.rotateX(Math.PI / 2);
    const rearBand = new THREE.Mesh(rearBandGeo, mats.tape);
    rearBand.position.set(0, 0, -0.095);
    root.add(rearBand);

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

  // Optional side-mounted Porta-Dardos accessory on the LEFT side (-X) for clear visibility
  if (hasQuiver) {
    const quiver = createQuiverMesh(mats);
    const xPos = spec.isDoubleBarrel ? -0.036 : -0.024;
    quiver.position.set(xPos, 0.002, -0.235);
    root.add(quiver);

    // Black electrical tape straps binding quiver onto left side of barrel
    for (const tz of [-0.205, -0.265]) {
      const strap = new THREE.Mesh(
        new THREE.BoxGeometry(spec.isDoubleBarrel ? 0.078 : 0.05, 0.027, 0.017),
        mats.tape,
      );
      strap.position.set(-0.011, 0.001, tz);
      root.add(strap);
    }
  }

  // Optional rear-mounted Bocal (Mouthpiece) mod for stronger blow seal & less dart drop
  if (mouthpieceLevel !== 0) {
    const bocal = createMouthpieceMesh(mouthpieceLevel, spec.isDoubleBarrel, mats);
    bocal.position.set(0, 0, 0.001);
    root.add(bocal);
  }

  return root;
}

/**
 * Small composite wooden supply chest ("Baú") grounded flush at y = 0 with hinged lid & brass clasp.
 * Contains randomized ammo, weapons, or attachments when opened with E.
 */
export function createLootChestMesh(
  chestTexture: THREE.CanvasTexture,
  mats: WeaponMaterials,
): { group: THREE.Group; lidPivot: THREE.Group; glowRing: THREE.Mesh; dispose: () => void } {
  const root = new THREE.Group();
  const disposables: { dispose: () => void }[] = [];

  const woodMat = new THREE.MeshStandardMaterial({
    map: chestTexture,
    roughness: 0.82,
    metalness: 0.04,
  });
  const ironMat = new THREE.MeshStandardMaterial({
    color: 0x2c3138,
    roughness: 0.48,
    metalness: 0.72,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xeab308,
    emissive: 0x854d0e,
    emissiveIntensity: 0.28,
    roughness: 0.3,
    metalness: 0.82,
  });
  disposables.push(woodMat, ironMat, brassMat);

  // Base wooden box body (compact small chest: 0.78w x 0.38h x 0.52d)
  const baseGeo = new THREE.BoxGeometry(0.78, 0.38, 0.52);
  const baseMesh = new THREE.Mesh(baseGeo, woodMat);
  baseMesh.position.y = 0.19;
  baseMesh.castShadow = true;
  baseMesh.receiveShadow = true;
  root.add(baseMesh);
  disposables.push(baseGeo);

  // Dark interior cavity visible when lid opens
  const interiorGeo = new THREE.BoxGeometry(0.68, 0.04, 0.42);
  const interior = new THREE.Mesh(interiorGeo, mats.pvcInner);
  interior.position.y = 0.37;
  root.add(interior);
  disposables.push(interiorGeo);

  // Vertical iron reinforcement bands on left & right of base
  const strapGeo = new THREE.BoxGeometry(0.06, 0.39, 0.54);
  for (const sx of [-0.27, 0.27]) {
    const strap = new THREE.Mesh(strapGeo, ironMat);
    strap.position.set(sx, 0.195, 0);
    root.add(strap);
  }
  disposables.push(strapGeo);

  // Hinged lid pivoting cleanly along the back top edge (z = -0.26, y = 0.38)
  const lidPivot = new THREE.Group();
  lidPivot.name = 'chestLid';
  lidPivot.position.set(0, 0.38, -0.26);

  const lidBoxGeo = new THREE.BoxGeometry(0.8, 0.14, 0.54);
  const lidBox = new THREE.Mesh(lidBoxGeo, woodMat);
  lidBox.position.set(0, 0.07, 0.26);
  lidBox.castShadow = true;
  lidPivot.add(lidBox);
  disposables.push(lidBoxGeo);

  // Slightly arched top cap ridge on lid
  const archGeo = new THREE.CylinderGeometry(0.24, 0.24, 0.78, 12, 1, false, 0, Math.PI);
  archGeo.rotateZ(Math.PI / 2);
  archGeo.scale(1, 0.45, 1);
  const arch = new THREE.Mesh(archGeo, woodMat);
  arch.position.set(0, 0.13, 0.26);
  arch.castShadow = true;
  lidPivot.add(arch);
  disposables.push(archGeo);

  // Lid iron bands
  const lidStrapGeo = new THREE.BoxGeometry(0.065, 0.19, 0.56);
  for (const sx of [-0.27, 0.27]) {
    const ls = new THREE.Mesh(lidStrapGeo, ironMat);
    ls.position.set(sx, 0.1, 0.26);
    lidPivot.add(ls);
  }
  disposables.push(lidStrapGeo);

  // Front brass lock clasp
  const lockGeo = new THREE.BoxGeometry(0.11, 0.13, 0.045);
  const lockMesh = new THREE.Mesh(lockGeo, brassMat);
  lockMesh.position.set(0, 0.02, 0.53);
  lidPivot.add(lockMesh);
  disposables.push(lockGeo);

  root.add(lidPivot);

  // Grounded golden halo ring indicating an unopened loot chest
  const ringGeo = new THREE.RingGeometry(0.46, 0.56, 28);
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
 * Builds ONLY the articulated floating hand (no forearm, no arm, no shoulder)
 * cleanly gripping the PVC pipe, curved handle, or crafting paper on crates.
 */
export function buildSingleHand(isRight: boolean, mats: WeaponMaterials): THREE.Group {
  const hand = new THREE.Group();
  const side = isRight ? 1 : -1;

  // Sculpted palm (rounded core + soft palm heel cap — no wrist tube or forearm)
  const palm = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.064, 0.032), mats.skin);
  palm.position.set(side * 0.015, -0.008, 0.01);
  palm.castShadow = true;
  hand.add(palm);

  const heel = new THREE.Mesh(new THREE.SphereGeometry(0.025, 12, 10), mats.skin);
  heel.scale.set(1.0, 1.12, 0.72);
  heel.position.set(side * 0.017, -0.028, 0.017);
  hand.add(heel);

  // 4 Curled fingers wrapping around the PVC handle/pipe
  for (let i = 0; i < 4; i++) {
    const finger = new THREE.Mesh(new THREE.CapsuleGeometry(0.008, 0.028, 6, 8), mats.skin);
    finger.rotation.z = Math.PI / 2;
    finger.position.set(side * -0.004, 0.017 - i * 0.015, -0.006);
    hand.add(finger);

    // Knuckle wrap
    const knuckle = new THREE.Mesh(new THREE.SphereGeometry(0.0085, 8, 8), mats.skin);
    knuckle.position.set(side * 0.017, 0.017 - i * 0.015, -0.004);
    hand.add(knuckle);

    // Fingertip pad curling inward
    const tip = new THREE.Mesh(new THREE.SphereGeometry(0.0072, 8, 8), mats.skin);
    tip.position.set(side * -0.018, 0.017 - i * 0.015, -0.001);
    hand.add(tip);
  }

  // Articulated thumb wrapping cleanly on the opposing side
  const thumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.009, 0.028, 6, 8), mats.skin);
  thumb.position.set(side * 0.008, 0.024, 0.018);
  thumb.rotation.set(0.42, 0, side * 0.72);
  hand.add(thumb);

  return hand;
}

export interface FirstPersonHands {
  group: THREE.Group;
  rightHand: THREE.Group;
  leftHand: THREE.Group;
  configureForWeapon: (level: WeaponLevel) => void;
  applyReloadPose: (
    leftSupportT: number,
    rightPoseT: number,
    rightTargetPos: THREE.Vector3,
    rightTargetRot: THREE.Euler,
  ) => void;
  resetToRestPose: () => void;
}

export function createFirstPersonHands(mats: WeaponMaterials): FirstPersonHands {
  const group = new THREE.Group();
  const rightHand = buildSingleHand(true, mats);
  const leftHand = buildSingleHand(false, mats);

  group.add(rightHand);
  group.add(leftHand);

  const restRightPos = new THREE.Vector3();
  const restRightRot = new THREE.Euler();
  const restLeftPos = new THREE.Vector3();
  const restLeftRot = new THREE.Euler();

  // Left hand support position directly underneath the center-bottom of the PVC weapon during reload
  const supportLeftPos = new THREE.Vector3(-0.006, -0.036, -0.22);
  const supportLeftRot = new THREE.Euler(0.28, 0.14, -0.42);

  const resetToRestPose = () => {
    rightHand.position.copy(restRightPos);
    rightHand.rotation.copy(restRightRot);
    leftHand.position.copy(restLeftPos);
    leftHand.rotation.copy(restLeftRot);
  };

  const configureForWeapon = (level: WeaponLevel) => {
    if (level === 1) {
      // Raw pipe: right hand grips rear pipe, left hand supports forward pipe
      restRightPos.set(0.012, -0.022, -0.14);
      restRightRot.set(0.18, -0.12, 0.15);

      restLeftPos.set(-0.014, -0.02, -0.34);
      restLeftRot.set(0.12, 0.16, -0.18);
    } else if (level === 2) {
      // Rear handle + bare front barrel
      restRightPos.set(0.008, -0.068, -0.115);
      restRightRot.set(-0.18, -0.08, 0.04);

      restLeftPos.set(-0.012, -0.02, -0.34);
      restLeftRot.set(0.12, 0.18, -0.18);
    } else {
      // Dual curved handles (L3, L4, L5, L6): both hands firmly gripping handles from underneath
      const frontZ = level === 6 ? -0.43 : -0.355;
      restRightPos.set(0.008, -0.068, -0.115);
      restRightRot.set(-0.18, -0.08, 0.04);

      restLeftPos.set(-0.008, -0.064, frontZ);
      restLeftRot.set(0.14, 0.1, -0.04);
    }
    resetToRestPose();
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
  };

  configureForWeapon(1);

  return {
    group,
    rightHand,
    leftHand,
    configureForWeapon,
    applyReloadPose,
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

/**
 * Builds a grounded floor pickup display (weapon upgrade, Porta-Dardos, Bocal mod, or scarce dart refill).
 */
export function createPickupDisplay(
  kind: 'weapon' | 'quiver' | 'ammo' | 'mouthpiece',
  weaponLevel: WeaponLevel | undefined,
  mats: WeaponMaterials,
  currentEquippedLevel: WeaponLevel = 1,
  mouthpieceLevel?: Exclude<MouthpieceLevel, 0>,
  weaponHasQuiver = false,
  weaponMouthpieceLevel: MouthpieceLevel = 0,
): THREE.Group {
  const root = new THREE.Group();

  // Subtle floor ring halo grounded cleanly above floor (y = 0.025 to avoid Z-fighting)
  const haloColor =
    kind === 'weapon'
      ? (weaponLevel ?? 1) > currentEquippedLevel
        ? 0x22c55e
        : 0xef4444
      : kind === 'quiver'
        ? 0xf59e0b
        : kind === 'mouthpiece'
          ? mouthpieceLevel === 3
            ? 0x38bdf8
            : mouthpieceLevel === 2
              ? 0xf59e0b
              : 0xcbd5e1
          : 0xe2e8f0;
  const ringGeo = new THREE.RingGeometry(0.3, 0.39, 28);
  ringGeo.rotateX(-Math.PI / 2);
  const ringMat = new THREE.MeshBasicMaterial({
    color: haloColor,
    transparent: true,
    opacity: 0.65,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const ring = new THREE.Mesh(ringGeo, ringMat);
  ring.name = 'pickupRing';
  ring.position.y = 0.025;
  root.add(ring);

  // Floating inner item container (animated in loop)
  const itemHolder = new THREE.Group();
  itemHolder.name = 'pickupFloat';
  itemHolder.position.y = 0.58;

  if (kind === 'weapon' && weaponLevel) {
    const model = createWeaponModel(weaponLevel, weaponHasQuiver, mats, weaponMouthpieceLevel);
    const spec = WEAPON_SPECS[weaponLevel];
    model.scale.setScalar(1.25);
    model.position.z = (spec.lengthMeters * 1.25) / 2;
    model.rotation.set(0.18, 0, 0.14);
    itemHolder.add(model);

    // Floating 3D green/red comparison arrow above floor weapon
    const arrow = createArrowIndicatorMesh(mats);
    arrow.position.y = 1.24;
    root.add(arrow);
    updatePickupComparisonArrow(root, weaponLevel, currentEquippedLevel, mats);
  } else if (kind === 'quiver') {
    const quiver = createQuiverMesh(mats);
    quiver.scale.setScalar(2.6);
    quiver.rotation.set(0.25, 0.4, 0.2);
    itemHolder.add(quiver);
  } else if (kind === 'mouthpiece' && mouthpieceLevel) {
    const bocal = createMouthpieceMesh(mouthpieceLevel, false, mats);
    bocal.scale.setScalar(5.2);
    bocal.rotation.set(0.45, 0.6, 0.22);
    itemHolder.add(bocal);
  } else {
    // Scarce pair of 2 pure white rolled paper cone darts
    for (let i = 0; i < 2; i++) {
      const dart = createPaperDartMesh(mats, 1.95);
      dart.position.set(i === 0 ? -0.028 : 0.028, 0, 0);
      itemHolder.add(dart);
    }
    itemHolder.rotation.set(0.3, 0, 0.2);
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

/**
 * Foreground wooden workbench crate diorama placed exclusively in the Main Menu hero shot:
 * holds a matte PVC blowgun, black electrical tape roll, white paper sheets, scissors, and pure white darts!
 */
export function createMenuCrateDiorama(
  crateTexture: THREE.CanvasTexture,
  mats: WeaponMaterials,
): THREE.Group {
  const root = new THREE.Group();

  // Weathered wooden crate box
  const crateMat = new THREE.MeshStandardMaterial({
    map: crateTexture,
    roughness: 0.85,
    metalness: 0.02,
  });
  const crate = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.72, 0.85), crateMat);
  crate.position.y = 0.36;
  crate.castShadow = true;
  crate.receiveShadow = true;
  root.add(crate);

  const topY = 0.725;

  // White paper sheet lying on top of crate
  const sheet = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.44), mats.paper);
  sheet.rotation.set(-Math.PI / 2, 0, 0.28);
  sheet.position.set(-0.08, topY + 0.002, 0.05);
  root.add(sheet);

  // Matte brown PVC blowgun (Level 2 with rear grip + Bocal Nv.2) resting diagonally across crate
  const blowgun = createWeaponModel(2, false, mats, 2);
  blowgun.scale.setScalar(1.32);
  blowgun.position.set(0.32, topY + 0.035, -0.08);
  blowgun.rotation.set(0, 1.15, 0.14);
  root.add(blowgun);

  // Roll of black vinyl electrical tape
  const tapeRoll = new THREE.Mesh(
    new THREE.TorusGeometry(0.055, 0.022, 12, 24),
    mats.tape,
  );
  tapeRoll.rotation.x = Math.PI / 2;
  tapeRoll.position.set(-0.22, topY + 0.024, -0.18);
  root.add(tapeRoll);

  // 3 pure white paper cone darts fanned cleanly on the right side of the crate
  const dartOffsets = [
    { x: 0.14, z: 0.16, ry: -0.55 },
    { x: 0.22, z: 0.11, ry: -0.78 },
    { x: 0.28, z: 0.19, ry: -0.42 },
  ];
  for (const d of dartOffsets) {
    const dart = createPaperDartMesh(mats, 2.2);
    dart.position.set(d.x, topY + 0.02, d.z);
    dart.rotation.set(0.06, d.ry, 0);
    root.add(dart);
  }

  return root;
}
