import * as THREE from 'three';
import { ProceduralTextures } from './textures';

export type RobotVariant = 'single' | 'five' | 'boss' | 'spider';

export interface RobotModelInstance {
  group: THREE.Group;
  headPivot: THREE.Group;
  targetMesh: THREE.Mesh;
  targetMat: THREE.MeshStandardMaterial;
  alertLedMat?: THREE.MeshStandardMaterial;
  wheelMeshes: THREE.Mesh[];
  legPivots?: THREE.Group[];
  muzzleLocalPos: THREE.Vector3; // Local to headPivot (+Z forward)
  targetLocalCenter: THREE.Vector3; // Local to headPivot
  targetRadius: number;
  eyeHeight: number;
  bodyRadius: number;
  bodyHeight: number;
  dispose: () => void;
}

function createRobotEyeTexture(isBoss: boolean): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 256, 128);

  // Hand-drawn black marker "X  X" eyes (boss has menacing dark crimson glow outline)
  ctx.lineCap = 'round';
  if (isBoss) {
    ctx.strokeStyle = 'rgba(220, 38, 38, 0.72)';
    ctx.lineWidth = 18;
    for (const cx of [74, 182]) {
      ctx.beginPath();
      ctx.moveTo(cx - 24, 38);
      ctx.lineTo(cx + 24, 90);
      ctx.moveTo(cx + 24, 38);
      ctx.lineTo(cx - 24, 90);
      ctx.stroke();
    }
  }
  ctx.strokeStyle = isBoss ? '#180c0c' : '#262320';
  ctx.lineWidth = 12;
  for (const cx of [74, 182]) {
    ctx.beginPath();
    ctx.moveTo(cx - 22, 40);
    ctx.lineTo(cx + 22, 88);
    ctx.moveTo(cx + 22, 40);
    ctx.lineTo(cx - 22, 88);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Creates a procedural 3D Cardboard Tank Robot matching the reference design:
 * - Corrugated cardboard tank chassis + left/right treads with rotating wheels
 * - Rotating turret head (±45° yaw) with hand-drawn "X X" eyes & rear corrugated flex hose
 * - Single-barrel OR 5-barrel taped blowgun cannon (+ darker corrugated cardboard for the final Boss)
 * - Circular bullseye target mounted on a cardboard stem on TOP of the head (weak point!)
 *
 * Forward direction is +Z. Origin (0,0,0) is on the ground plane at the center of the treads.
 */
export function createCardboardRobotModel(
  variant: RobotVariant,
  textures: ProceduralTextures,
): RobotModelInstance {
  if (variant === 'spider') {
    return createCardboardSpiderModel(textures);
  }
  const isBoss = variant === 'boss';
  const isFive = variant === 'five' || isBoss;
  const scale = isBoss ? 1.12 : 1.0;

  const group = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];
  const wheelMeshes: THREE.Mesh[] = [];

  // Cardboard materials (darker heavy kraft for the Boss!)
  const cardboardMat = new THREE.MeshStandardMaterial({
    map: textures.cardboardMap,
    color: isBoss ? 0x62432e : 0xcfa574,
    roughness: 0.88,
    metalness: 0.02,
  });
  const cardboardDarkMat = new THREE.MeshStandardMaterial({
    map: textures.cardboardEdgeMap,
    color: isBoss ? 0x452d1e : 0xa57e52,
    roughness: 0.92,
    metalness: 0.02,
  });
  const tapeMat = new THREE.MeshStandardMaterial({
    map: textures.tapeMap,
    color: isBoss ? 0x9c8b70 : 0xdfd0b0,
    roughness: 0.56,
    metalness: 0.04,
  });
  const blackTapeMat = new THREE.MeshStandardMaterial({
    color: isBoss ? 0x7f1d1d : 0x1e2024,
    roughness: 0.48,
    metalness: 0.1,
  });
  const tubeMat = new THREE.MeshStandardMaterial({
    map: textures.cardboardMap,
    color: isBoss ? 0x523624 : 0xb58c5e,
    roughness: 0.84,
    metalness: 0.02,
  });
  const targetMat = new THREE.MeshStandardMaterial({
    map: textures.targetMap,
    roughness: 0.55,
    metalness: 0.02,
    emissive: new THREE.Color(0x000000),
    emissiveIntensity: 0,
  });
  disposables.push(cardboardMat, cardboardDarkMat, tapeMat, blackTapeMat, tubeMat, targetMat);

  // 1. TANK CHASSIS (y = 0.16..1.18 — tall enough so turret cannon fires cleanly OVER 1.54m half-walls!)
  const chassisGeo = new THREE.BoxGeometry(0.96, 1.02, 1.14);
  const chassis = new THREE.Mesh(chassisGeo, cardboardMat);
  chassis.position.set(0, 0.67, 0);
  chassis.castShadow = true;
  chassis.receiveShadow = true;
  group.add(chassis);
  disposables.push(chassisGeo);

  // Handcrafted packing tape strips & corrugated box seams on ALL 4 sides of chassis
  const tapeTopGeo = new THREE.BoxGeometry(0.14, 0.015, 1.16);
  const tapeTop = new THREE.Mesh(tapeTopGeo, tapeMat);
  tapeTop.position.set(0, 1.185, 0);
  const tapeFBGeo = new THREE.BoxGeometry(0.14, 1.03, 0.016);
  const tapeFront = new THREE.Mesh(tapeFBGeo, tapeMat);
  tapeFront.position.set(0, 0.67, 0.575);
  const tapeBack = new THREE.Mesh(tapeFBGeo, tapeMat);
  tapeBack.position.set(0, 0.67, -0.575);
  const sideSeamGeo = new THREE.BoxGeometry(0.016, 0.09, 1.15);
  const tapeSideL = new THREE.Mesh(sideSeamGeo, tapeMat);
  tapeSideL.position.set(-0.486, 0.88, 0);
  const tapeSideR = new THREE.Mesh(sideSeamGeo, tapeMat);
  tapeSideR.position.set(0.486, 0.88, 0);
  const rimFrameGeo = new THREE.BoxGeometry(0.99, 0.055, 1.17);
  const topRim = new THREE.Mesh(rimFrameGeo, cardboardDarkMat);
  topRim.position.set(0, 1.15, 0);
  const botRim = new THREE.Mesh(rimFrameGeo, cardboardDarkMat);
  botRim.position.set(0, 0.19, 0);
  group.add(tapeTop, tapeFront, tapeBack, tapeSideL, tapeSideR, topRim, botRim);
  disposables.push(tapeTopGeo, tapeFBGeo, sideSeamGeo, rimFrameGeo);

  // 2. LEFT & RIGHT CARDBOARD TANK TREADS + SPOKED ROTATING GEAR WHEELS
  const treadCoreGeo = new THREE.BoxGeometry(0.24, 0.28, 1.04);
  const treadBeltTopGeo = new THREE.BoxGeometry(0.27, 0.04, 1.08);
  const treadEndCapGeo = new THREE.CylinderGeometry(0.185, 0.185, 0.27, 16);
  treadEndCapGeo.rotateZ(Math.PI / 2);

  const bigWheelGeo = new THREE.CylinderGeometry(0.175, 0.175, 0.29, 16);
  bigWheelGeo.rotateZ(Math.PI / 2);
  const hubGeo = new THREE.CylinderGeometry(0.068, 0.068, 0.31, 12);
  hubGeo.rotateZ(Math.PI / 2);
  const spokeGeo = new THREE.BoxGeometry(0.305, 0.27, 0.032);
  const smallWheelGeo = new THREE.CylinderGeometry(0.11, 0.11, 0.29, 14);
  smallWheelGeo.rotateZ(Math.PI / 2);
  const smallHubGeo = new THREE.CylinderGeometry(0.045, 0.045, 0.31, 10);
  smallHubGeo.rotateZ(Math.PI / 2);
  const lugGeo = new THREE.BoxGeometry(0.285, 0.032, 0.055);
  disposables.push(
    treadCoreGeo,
    treadBeltTopGeo,
    treadEndCapGeo,
    bigWheelGeo,
    hubGeo,
    spokeGeo,
    smallWheelGeo,
    smallHubGeo,
    lugGeo,
  );

  for (const side of [-1, 1]) {
    const tx = side * 0.56;

    // Rounded-end tank track belt silhouette (core + front/rear rounded wheel housings)
    const core = new THREE.Mesh(treadCoreGeo, cardboardDarkMat);
    core.position.set(tx, 0.20, 0);
    core.castShadow = true;
    core.receiveShadow = true;
    group.add(core);

    const topBelt = new THREE.Mesh(treadBeltTopGeo, cardboardDarkMat);
    topBelt.position.set(tx, 0.365, 0);
    const botBelt = new THREE.Mesh(treadBeltTopGeo, cardboardDarkMat);
    botBelt.position.set(tx, 0.035, 0);
    group.add(topBelt, botBelt);

    for (const endZ of [-0.52, 0.52]) {
      const cap = new THREE.Mesh(treadEndCapGeo, cardboardDarkMat);
      cap.position.set(tx, 0.20, endZ);
      cap.castShadow = true;
      group.add(cap);
    }

    // Spoked front/rear drive wheels + 2 middle idler rollers (all rotate when driving!)
    const wheelSpecs = [
      { z: 0.50, y: 0.20, big: true },
      { z: -0.50, y: 0.20, big: true },
      { z: 0.16, y: 0.145, big: false },
      { z: -0.16, y: 0.145, big: false },
    ];
    for (const ws of wheelSpecs) {
      const wMesh = new THREE.Mesh(ws.big ? bigWheelGeo : smallWheelGeo, cardboardMat);
      wMesh.position.set(tx, ws.y, ws.z);
      wMesh.castShadow = true;
      const hub = new THREE.Mesh(ws.big ? hubGeo : smallHubGeo, cardboardDarkMat);
      wMesh.add(hub);
      if (ws.big) {
        const sp1 = new THREE.Mesh(spokeGeo, cardboardDarkMat);
        const sp2 = new THREE.Mesh(spokeGeo, cardboardDarkMat);
        sp2.rotation.x = Math.PI / 2;
        wMesh.add(sp1, sp2);
      }
      group.add(wMesh);
      wheelMeshes.push(wMesh);
    }

    // Evenly spaced corrugated cardboard tread cleats along top belt & wrapping front/rear arcs
    for (let i = 0; i < 9; i++) {
      const lz = -0.48 + i * 0.12;
      const lug = new THREE.Mesh(lugGeo, cardboardMat);
      lug.position.set(tx, 0.39, lz);
      group.add(lug);
    }
    for (const endSign of [-1, 1]) {
      for (const deg of [25, 65, 115, 155]) {
        const rad = (deg * Math.PI) / 180;
        const lug = new THREE.Mesh(lugGeo, cardboardMat);
        lug.position.set(tx, 0.20 + Math.cos(rad) * 0.195, endSign * (0.52 + Math.sin(rad) * 0.195));
        lug.rotation.x = endSign * rad;
        group.add(lug);
      }
    }
  }

  // 3. SWIVEL TURRET NECK RING (y = 1.18..1.34)
  const swivelGeo = new THREE.CylinderGeometry(0.32, 0.36, 0.16, 20);
  const swivel = new THREE.Mesh(swivelGeo, cardboardDarkMat);
  swivel.position.set(0, 1.26, 0.02);
  swivel.castShadow = true;
  group.add(swivel);
  disposables.push(swivelGeo);

  // 4. ROTATING HEAD PIVOT (rotates ±45° around Y! Cannon sits at y=1.68m, cleanly above 1.54m half-walls!)
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 1.34, 0.02);
  group.add(headPivot);

  // Head cardboard cube (local y = 0..0.72 -> world y = 1.04..1.76, eyes at ~1.58m!)
  const headGeo = new THREE.BoxGeometry(0.76, 0.7, 0.8);
  const headBox = new THREE.Mesh(headGeo, cardboardMat);
  headBox.position.set(0, 0.35, 0);
  headBox.castShadow = true;
  headBox.receiveShadow = true;
  headPivot.add(headBox);
  disposables.push(headGeo);

  // Tape & corrugated flap edges across head seams (top, back & sides)
  const headTapeGeo = new THREE.BoxGeometry(0.11, 0.015, 0.82);
  const headTape = new THREE.Mesh(headTapeGeo, tapeMat);
  headTape.position.set(0, 0.705, 0);
  const headBackTapeGeo = new THREE.BoxGeometry(0.11, 0.71, 0.015);
  const headBackTape = new THREE.Mesh(headBackTapeGeo, tapeMat);
  headBackTape.position.set(0, 0.35, -0.405);
  const headRimGeo = new THREE.BoxGeometry(0.79, 0.045, 0.83);
  const headTopRim = new THREE.Mesh(headRimGeo, cardboardDarkMat);
  headTopRim.position.set(0, 0.68, 0);
  const headBotRim = new THREE.Mesh(headRimGeo, cardboardDarkMat);
  headBotRim.position.set(0, 0.025, 0);
  headPivot.add(headTape, headBackTape, headTopRim, headBotRim);
  disposables.push(headTapeGeo, headBackTapeGeo, headRimGeo);

  // Hand-drawn "X  X" eyes on front face (+Z)
  const eyeTex = createRobotEyeTexture(isBoss);
  const eyeMat = new THREE.MeshBasicMaterial({
    map: eyeTex,
    transparent: true,
    depthWrite: false,
  });
  const eyeGeo = new THREE.PlaneGeometry(0.62, 0.3);
  const eyeMesh = new THREE.Mesh(eyeGeo, eyeMat);
  eyeMesh.position.set(0, 0.5, 0.406);
  headPivot.add(eyeMesh);
  disposables.push(eyeTex, eyeMat, eyeGeo);

  // Continuous curved corrugated flex hose connecting back of head smoothly into top-rear of chassis!
  const hoseCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.36, -0.38),
    new THREE.Vector3(0, 0.34, -0.60),
    new THREE.Vector3(0, 0.14, -0.69),
    new THREE.Vector3(0, -0.08, -0.62),
    new THREE.Vector3(0, -0.18, -0.44),
  ]);
  const hoseTubeGeo = new THREE.TubeGeometry(hoseCurve, 22, 0.072, 12, false);
  const hoseTube = new THREE.Mesh(hoseTubeGeo, tubeMat);
  hoseTube.castShadow = true;
  headPivot.add(hoseTube);

  // Tightly-spaced accordion corrugation ribs aligned perpendicular to the tube tangent
  const hoseRibGeo = new THREE.TorusGeometry(0.078, 0.015, 7, 14);
  const zAxis = new THREE.Vector3(0, 0, 1);
  const ribCount = 16;
  for (let s = 1; s < ribCount; s++) {
    const t = s / ribCount;
    const pt = hoseCurve.getPoint(t);
    const tan = hoseCurve.getTangent(t).normalize();
    const rib = new THREE.Mesh(hoseRibGeo, cardboardDarkMat);
    rib.position.copy(pt);
    rib.quaternion.setFromUnitVectors(zAxis, tan);
    headPivot.add(rib);
  }
  disposables.push(hoseTubeGeo, hoseRibGeo);

  // 5. FRONT BLOWGUN CANNON (1 barrel OR 5-barrel taped cluster — world Y = 1.68m, clears 1.54m half-walls!)
  const barrelOriginY = 0.34;
  const barrelLen = isFive ? 0.84 : 0.78;
  const barrelStartZ = 0.4;

  // Collar ring where cannon enters the cardboard head
  const collarGeo = new THREE.CylinderGeometry(isFive ? 0.14 : 0.085, isFive ? 0.15 : 0.09, 0.1, 16);
  collarGeo.rotateX(Math.PI / 2);
  const collar = new THREE.Mesh(collarGeo, blackTapeMat);
  collar.position.set(0, barrelOriginY, barrelStartZ + 0.03);
  headPivot.add(collar);
  disposables.push(collarGeo);

  if (isFive) {
    // 5-barrel circular cluster matching the photo!
    const singleTubeGeo = new THREE.CylinderGeometry(0.042, 0.042, barrelLen, 12);
    singleTubeGeo.rotateX(Math.PI / 2);
    const ringRadius = 0.068;
    for (let b = 0; b < 5; b++) {
      const ang = (b / 5) * Math.PI * 2 + Math.PI / 10;
      const tube = new THREE.Mesh(singleTubeGeo, tubeMat);
      tube.position.set(
        Math.cos(ang) * ringRadius,
        barrelOriginY + Math.sin(ang) * ringRadius,
        barrelStartZ + barrelLen * 0.5,
      );
      tube.castShadow = true;
      headPivot.add(tube);
    }

    // Two wide black tape straps around the 5-barrel bundle
    const bandGeo = new THREE.CylinderGeometry(0.118, 0.118, 0.07, 16);
    bandGeo.rotateX(Math.PI / 2);
    const band1 = new THREE.Mesh(bandGeo, blackTapeMat);
    band1.position.set(0, barrelOriginY, barrelStartZ + 0.3);
    const band2 = new THREE.Mesh(bandGeo, blackTapeMat);
    band2.position.set(0, barrelOriginY, barrelStartZ + 0.62);
    headPivot.add(band1, band2);

    // Lower cardboard support rod + vertical front bracket (exact match to photo!)
    const supportGeo = new THREE.CylinderGeometry(0.028, 0.028, barrelLen * 0.84, 10);
    supportGeo.rotateX(Math.PI / 2);
    const supportRod = new THREE.Mesh(supportGeo, tubeMat);
    supportRod.position.set(0, barrelOriginY - 0.14, barrelStartZ + barrelLen * 0.42);
    const bracketGeo = new THREE.BoxGeometry(0.04, 0.13, 0.04);
    const bracket = new THREE.Mesh(bracketGeo, cardboardDarkMat);
    bracket.position.set(0, barrelOriginY - 0.08, barrelStartZ + barrelLen * 0.8);
    headPivot.add(supportRod, bracket);

    // Tiny front sight pin on top of the front band
    const sightGeo = new THREE.BoxGeometry(0.022, 0.065, 0.022);
    const sight = new THREE.Mesh(sightGeo, blackTapeMat);
    sight.position.set(0, barrelOriginY + 0.14, barrelStartZ + 0.62);
    headPivot.add(sight);

    disposables.push(singleTubeGeo, bandGeo, supportGeo, bracketGeo, sightGeo);
  } else {
    // 1-barrel cardboard tube + black tape rings + front sight
    const tubeGeo = new THREE.CylinderGeometry(0.062, 0.062, barrelLen, 14);
    tubeGeo.rotateX(Math.PI / 2);
    const tube = new THREE.Mesh(tubeGeo, tubeMat);
    tube.position.set(0, barrelOriginY, barrelStartZ + barrelLen * 0.5);
    tube.castShadow = true;
    headPivot.add(tube);

    const bandGeo = new THREE.CylinderGeometry(0.07, 0.07, 0.065, 14);
    bandGeo.rotateX(Math.PI / 2);
    const band = new THREE.Mesh(bandGeo, blackTapeMat);
    band.position.set(0, barrelOriginY, barrelStartZ + 0.52);
    headPivot.add(band);

    const sightGeo = new THREE.BoxGeometry(0.02, 0.055, 0.02);
    const sight = new THREE.Mesh(sightGeo, blackTapeMat);
    sight.position.set(0, barrelOriginY + 0.085, barrelStartZ + barrelLen - 0.08);
    headPivot.add(sight);

    disposables.push(tubeGeo, bandGeo, sightGeo);
  }

  // 6. BULLSEYE TARGET MOUNTED ON TOP OF THE HEAD (WEAK POINT!)
  const stemGeo = new THREE.BoxGeometry(0.075, 0.18, 0.045);
  const stem = new THREE.Mesh(stemGeo, cardboardDarkMat);
  stem.position.set(0, 0.78, 0);
  headPivot.add(stem);

  const targetRadius = 0.25;
  const targetCenterY = 1.05; // local to headPivot -> world y = 2.09m (2.34m for Boss)
  const rimGeo = new THREE.CylinderGeometry(targetRadius + 0.025, targetRadius + 0.025, 0.055, 24);
  rimGeo.rotateX(Math.PI / 2);
  const rim = new THREE.Mesh(rimGeo, cardboardDarkMat);
  rim.position.set(0, targetCenterY, 0);
  rim.castShadow = true;
  headPivot.add(rim);

  const faceGeo = new THREE.CircleGeometry(targetRadius, 24);
  const frontTarget = new THREE.Mesh(faceGeo, targetMat);
  frontTarget.position.set(0, targetCenterY, 0.03);
  const backTarget = new THREE.Mesh(faceGeo, targetMat);
  backTarget.position.set(0, targetCenterY, -0.03);
  backTarget.rotation.y = Math.PI;
  headPivot.add(frontTarget, backTarget);
  disposables.push(stemGeo, rimGeo, faceGeo);

  // Subtle stealth/alert status LED bulb on the upper front head bezel (dim = patrol, yellow = investigate, red = detected)
  const alertLedMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x000000,
    emissiveIntensity: 0,
    roughness: 0.25,
    metalness: 0.1,
  });
  const alertLedGeo = new THREE.SphereGeometry(0.048, 12, 10);
  const alertLed = new THREE.Mesh(alertLedGeo, alertLedMat);
  alertLed.position.set(0, targetCenterY + targetRadius + 0.055, 0.02);
  headPivot.add(alertLed);
  disposables.push(alertLedMat, alertLedGeo);

  if (scale !== 1.0) {
    group.scale.setScalar(scale);
  }

  return {
    group,
    headPivot,
    targetMesh: frontTarget,
    targetMat,
    alertLedMat,
    wheelMeshes,
    muzzleLocalPos: new THREE.Vector3(0, barrelOriginY, barrelStartZ + barrelLen + 0.05),
    targetLocalCenter: new THREE.Vector3(0, targetCenterY, 0),
    targetRadius: targetRadius * scale,
    eyeHeight: 1.84 * scale,
    bodyRadius: 0.7 * scale,
    bodyHeight: 2.08 * scale,
    dispose: () => {
      disposables.forEach((d) => d.dispose());
    },
  };
}

/**
 * Creates the 6-legged Articulated Cardboard Spider Robot matching the reference design:
 * - Corrugated cardboard body + front head block with 2 faceted red origami eyes + central camera lens
 * - Twin parallel black-taped blowgun barrels (+Z forward)
 * - 6 articulated corrugated cardboard legs with circular knee discs & triangular feet (animated tripod gait!)
 * - Circular bullseye target mounted on a cardboard stem on TOP OF ITS BACK (weak point — 2 shots to defeat!)
 */
function createCardboardSpiderModel(textures: ProceduralTextures): RobotModelInstance {
  const group = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];
  const legPivots: THREE.Group[] = [];

  const cardboardMat = new THREE.MeshStandardMaterial({
    map: textures.cardboardMap,
    color: 0xcfa574,
    roughness: 0.88,
    metalness: 0.02,
  });
  const cardboardDarkMat = new THREE.MeshStandardMaterial({
    map: textures.cardboardEdgeMap,
    color: 0xa1794e,
    roughness: 0.92,
    metalness: 0.02,
  });
  const tapeMat = new THREE.MeshStandardMaterial({
    map: textures.tapeMap,
    color: 0xdfd0b0,
    roughness: 0.56,
    metalness: 0.04,
  });
  const blackTapeMat = new THREE.MeshStandardMaterial({
    color: 0x1b1d21,
    roughness: 0.45,
    metalness: 0.12,
  });
  const redGemMat = new THREE.MeshStandardMaterial({
    color: 0xdc2626,
    emissive: new THREE.Color(0x991b1b),
    emissiveIntensity: 0.35,
    roughness: 0.35,
    metalness: 0.1,
    flatShading: true,
  });
  const lensMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.15,
    metalness: 0.85,
  });
  const targetMat = new THREE.MeshStandardMaterial({
    map: textures.targetMap,
    roughness: 0.55,
    metalness: 0.02,
    emissive: new THREE.Color(0x000000),
    emissiveIntensity: 0,
  });
  disposables.push(cardboardMat, cardboardDarkMat, tapeMat, blackTapeMat, redGemMat, lensMat, targetMat);

  // Use headPivot as the main body pivot at y=0 so targetLocalCenter & muzzleLocalPos work uniformly!
  const headPivot = new THREE.Group();
  group.add(headPivot);

  // 1. MAIN CARDBOARD ABDOMEN / BODY BOX (suspended at y = 0.54)
  const bodyGeo = new THREE.BoxGeometry(0.68, 0.42, 0.78);
  const body = new THREE.Mesh(bodyGeo, cardboardMat);
  body.position.set(0, 0.56, -0.06);
  body.castShadow = true;
  body.receiveShadow = true;
  headPivot.add(body);

  const bodyTapeGeo = new THREE.BoxGeometry(0.1, 0.015, 0.8);
  const bodyTape = new THREE.Mesh(bodyTapeGeo, tapeMat);
  bodyTape.position.set(0, 0.775, -0.06);
  headPivot.add(bodyTape);
  disposables.push(bodyGeo, bodyTapeGeo);

  // 2. FRONT HEAD BLOCK (+Z) WITH 2 FACETED RED EYES, CAMERA LENS & TWIN BARRELS
  const headGeo = new THREE.BoxGeometry(0.46, 0.34, 0.34);
  const head = new THREE.Mesh(headGeo, cardboardMat);
  head.position.set(0, 0.52, 0.46);
  head.castShadow = true;
  head.receiveShadow = true;
  headPivot.add(head);

  // 2 Faceted Red Origami Gem Eyes
  const eyeGeo = new THREE.OctahedronGeometry(0.062, 0);
  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(eyeGeo, redGemMat);
    eye.position.set(side * 0.135, 0.61, 0.635);
    eye.scale.set(1.1, 0.9, 0.55);
    headPivot.add(eye);
  }

  // Central Circular Camera Lens
  const lensRingGeo = new THREE.CylinderGeometry(0.088, 0.095, 0.06, 18);
  lensRingGeo.rotateX(Math.PI / 2);
  const lensRing = new THREE.Mesh(lensRingGeo, cardboardDarkMat);
  lensRing.position.set(0, 0.535, 0.645);
  const lensGlassGeo = new THREE.CylinderGeometry(0.056, 0.056, 0.072, 16);
  lensGlassGeo.rotateX(Math.PI / 2);
  const lensGlass = new THREE.Mesh(lensGlassGeo, lensMat);
  lensGlass.position.set(0, 0.535, 0.652);
  headPivot.add(lensRing, lensGlass);

  // Twin Parallel Blowgun Barrels with Black Tape Bands
  const barrelLen = 0.48;
  const barrelGeo = new THREE.CylinderGeometry(0.032, 0.032, barrelLen, 12);
  barrelGeo.rotateX(Math.PI / 2);
  const bandGeo = new THREE.CylinderGeometry(0.037, 0.037, 0.055, 12);
  bandGeo.rotateX(Math.PI / 2);
  for (const side of [-1, 1]) {
    const bx = side * 0.125;
    const barrel = new THREE.Mesh(barrelGeo, cardboardDarkMat);
    barrel.position.set(bx, 0.415, 0.62 + barrelLen * 0.5);
    barrel.castShadow = true;
    const band1 = new THREE.Mesh(bandGeo, blackTapeMat);
    band1.position.set(bx, 0.415, 0.78);
    const band2 = new THREE.Mesh(bandGeo, blackTapeMat);
    band2.position.set(bx, 0.415, 0.96);
    headPivot.add(barrel, band1, band2);
  }
  disposables.push(headGeo, eyeGeo, lensRingGeo, lensGlassGeo, barrelGeo, bandGeo);

  // 3. BULLSEYE TARGET MOUNTED ON TOP OF THE BACK (WEAK POINT — 2 SHOTS TO DEFEAT!)
  const stemGeo = new THREE.BoxGeometry(0.07, 0.2, 0.045);
  const stem = new THREE.Mesh(stemGeo, cardboardDarkMat);
  stem.position.set(0, 0.86, -0.02);
  headPivot.add(stem);

  const targetRadius = 0.24;
  const targetCenterY = 1.15;
  const rimGeo = new THREE.CylinderGeometry(targetRadius + 0.024, targetRadius + 0.024, 0.05, 24);
  rimGeo.rotateX(Math.PI / 2);
  const rim = new THREE.Mesh(rimGeo, cardboardDarkMat);
  rim.position.set(0, targetCenterY, -0.02);
  rim.castShadow = true;
  headPivot.add(rim);

  const faceGeo = new THREE.CircleGeometry(targetRadius, 24);
  const frontTarget = new THREE.Mesh(faceGeo, targetMat);
  frontTarget.position.set(0, targetCenterY, 0.008);
  const backTarget = new THREE.Mesh(faceGeo, targetMat);
  backTarget.position.set(0, targetCenterY, -0.048);
  backTarget.rotation.y = Math.PI;
  headPivot.add(frontTarget, backTarget);
  disposables.push(stemGeo, rimGeo, faceGeo);

  // 4. 6 ARTICULATED CARDBOARD SPIDER LEGS (3 left, 3 right) WITH KNEE DISCS & TRIANGULAR FEET
  const femurGeo = new THREE.BoxGeometry(0.36, 0.12, 0.09);
  const kneeGeo = new THREE.CylinderGeometry(0.11, 0.11, 0.12, 16);
  kneeGeo.rotateX(Math.PI / 2);
  const kneePinGeo = new THREE.CylinderGeometry(0.038, 0.038, 0.135, 10);
  kneePinGeo.rotateX(Math.PI / 2);
  const tibiaGeo = new THREE.BoxGeometry(0.11, 0.62, 0.09);
  const footGeo = new THREE.ConeGeometry(0.095, 0.12, 4);
  footGeo.rotateY(Math.PI / 4);
  disposables.push(femurGeo, kneeGeo, kneePinGeo, tibiaGeo, footGeo);

  const legZPositions = [0.22, -0.08, -0.36];
  for (const side of [-1, 1]) {
    for (let idx = 0; idx < 3; idx++) {
      const lz = legZPositions[idx];
      const legPivot = new THREE.Group();
      legPivot.position.set(side * 0.33, 0.56, lz);
      // Slight fan-out angle for front & rear legs
      const yawFan = idx === 0 ? side * -0.26 : idx === 2 ? side * 0.28 : 0;
      legPivot.rotation.y = yawFan;

      // Upper femur angling outward & slightly upward to the knee joint
      const femur = new THREE.Mesh(femurGeo, cardboardMat);
      femur.position.set(side * 0.17, 0.10, 0);
      femur.rotation.z = side * 0.42;
      femur.castShadow = true;
      legPivot.add(femur);

      // Circular corrugated cardboard knee joint disc
      const knee = new THREE.Mesh(kneeGeo, cardboardDarkMat);
      knee.position.set(side * 0.33, 0.18, 0);
      knee.castShadow = true;
      const pin = new THREE.Mesh(kneePinGeo, cardboardMat);
      knee.add(pin);
      legPivot.add(knee);

      // Lower tibia angling down to ground (y = 0 -> local y = -0.56)
      const tibia = new THREE.Mesh(tibiaGeo, cardboardMat);
      tibia.position.set(side * 0.43, -0.18, 0);
      tibia.rotation.z = side * 0.24;
      tibia.castShadow = true;
      legPivot.add(tibia);

      // Triangular cardboard foot pad flush on the ground
      const foot = new THREE.Mesh(footGeo, cardboardDarkMat);
      foot.position.set(side * 0.50, -0.50, 0);
      legPivot.add(foot);

      headPivot.add(legPivot);
      legPivots.push(legPivot);
    }
  }

  const spiderLedMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x000000,
    emissiveIntensity: 0,
    roughness: 0.25,
    metalness: 0.1,
  });
  const spiderLedGeo = new THREE.SphereGeometry(0.036, 10, 8);
  const spiderLed = new THREE.Mesh(spiderLedGeo, spiderLedMat);
  spiderLed.position.set(0, targetCenterY + targetRadius + 0.042, 0.0);
  headPivot.add(spiderLed);
  disposables.push(spiderLedMat, spiderLedGeo);

  return {
    group,
    headPivot,
    targetMesh: frontTarget,
    targetMat,
    alertLedMat: spiderLedMat,
    wheelMeshes: [],
    legPivots,
    muzzleLocalPos: new THREE.Vector3(0, 0.415, 1.12),
    targetLocalCenter: new THREE.Vector3(0, targetCenterY, -0.02),
    targetRadius,
    eyeHeight: 0.72,
    bodyRadius: 0.56,
    bodyHeight: 0.82,
    dispose: () => {
      disposables.forEach((d) => d.dispose());
    },
  };
}

/** Glowing RED Health Boost Canister (+20 HP) — only spawns in modes with Health mechanic! */
export function createHealthBoostPickupMesh(): THREE.Group {
  const root = new THREE.Group();
  const floatGroup = new THREE.Group();
  floatGroup.name = 'pickupFloat';
  floatGroup.position.y = 0.58;
  root.add(floatGroup);

  const bodyMat = new THREE.MeshStandardMaterial({
    color: 0xdc2626,
    emissive: new THREE.Color(0xef4444),
    emissiveIntensity: 0.55,
    roughness: 0.3,
    metalness: 0.25,
  });
  const capMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    roughness: 0.35,
    metalness: 0.2,
  });
  const crossMat = new THREE.MeshBasicMaterial({ color: 0xffffff });

  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.34, 16), bodyMat);
  floatGroup.add(body);

  const capTop = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 0.06, 16), capMat);
  capTop.position.y = 0.2;
  const capBot = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.11, 0.06, 16), capMat);
  capBot.position.y = -0.2;
  floatGroup.add(capTop, capBot);

  // White medical cross on front & back
  for (const s of [-1, 1]) {
    const vBar = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.17, 0.02), crossMat);
    vBar.position.set(0, 0, s * 0.145);
    const hBar = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.05, 0.02), crossMat);
    hBar.position.set(0, 0, s * 0.145);
    floatGroup.add(vBar, hBar);
  }

  // Glowing crimson floor ring
  const aura = new THREE.Mesh(
    new THREE.RingGeometry(0.24, 0.38, 24),
    new THREE.MeshBasicMaterial({
      color: 0xef4444,
      transparent: true,
      opacity: 0.55,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  aura.rotation.x = -Math.PI / 2;
  aura.position.y = 0.025;
  root.add(aura);

  return root;
}

/** 15-Dart Ammo Crate dropped by defeated cardboard robots (or placed statically on a counter) */
export function createRobotAmmoCrateMesh(
  textures: ProceduralTextures,
  options?: { staticSurface?: boolean },
): THREE.Group {
  const staticSurface = Boolean(options?.staticSurface);
  const root = new THREE.Group();
  const floatGroup = new THREE.Group();
  floatGroup.name = 'pickupFloat';
  floatGroup.position.y = staticSurface ? 0.07 : 0.44;
  root.add(floatGroup);

  const cardboardOuterMat = new THREE.MeshStandardMaterial({
    map: textures.crateMap,
    color: 0xc29562,
    roughness: 0.88,
    metalness: 0.02,
  });
  const cardboardInnerMat = new THREE.MeshStandardMaterial({
    map: textures.crateMap,
    color: 0x9c7244,
    roughness: 0.92,
    metalness: 0.01,
  });
  const corrugatedEdgeMat = new THREE.MeshStandardMaterial({
    color: 0x7d5832,
    roughness: 0.94,
    metalness: 0.0,
  });
  const dartPaperMat = new THREE.MeshStandardMaterial({
    map: textures.paperMap,
    color: 0xf8fafc,
    roughness: 0.72,
    metalness: 0.02,
    side: THREE.DoubleSide,
  });
  const dartShadowMat = new THREE.MeshStandardMaterial({
    color: 0xdbe2ea,
    roughness: 0.82,
    metalness: 0.0,
  });

  // Open corrugated cardboard box (width 0.44, depth 0.30, height 0.14, wall thickness 0.014)
  const boxGroup = new THREE.Group();
  boxGroup.rotation.x = staticSurface ? 0 : 0.24; // Flat on counters; slight tilt when floating as pickup
  floatGroup.add(boxGroup);

  const W = 0.44;
  const D = 0.30;
  const H = 0.14;
  const T = 0.014;

  // Bottom slab
  const bottom = new THREE.Mesh(new THREE.BoxGeometry(W, T, D), cardboardInnerMat);
  bottom.position.set(0, -H * 0.5 + T * 0.5, 0);
  boxGroup.add(bottom);

  // Front & back walls
  const frontWall = new THREE.Mesh(new THREE.BoxGeometry(W, H, T), [
    corrugatedEdgeMat,
    corrugatedEdgeMat,
    corrugatedEdgeMat,
    cardboardOuterMat,
    cardboardOuterMat,
    cardboardInnerMat,
  ]);
  frontWall.position.set(0, 0, D * 0.5 - T * 0.5);
  boxGroup.add(frontWall);

  const backWall = new THREE.Mesh(new THREE.BoxGeometry(W, H, T), [
    corrugatedEdgeMat,
    corrugatedEdgeMat,
    corrugatedEdgeMat,
    cardboardOuterMat,
    cardboardInnerMat,
    cardboardOuterMat,
  ]);
  backWall.position.set(0, 0, -D * 0.5 + T * 0.5);
  boxGroup.add(backWall);

  // Left & right walls
  const sideGeo = new THREE.BoxGeometry(T, H, D - T * 2);
  const leftWall = new THREE.Mesh(sideGeo, cardboardOuterMat);
  leftWall.position.set(-W * 0.5 + T * 0.5, 0, 0);
  boxGroup.add(leftWall);

  const rightWall = new THREE.Mesh(sideGeo, cardboardOuterMat);
  rightWall.position.set(W * 0.5 - T * 0.5, 0, 0);
  boxGroup.add(rightWall);

  // Subtle folded inner corner tabs (like the cardboard box reference)
  const tabGeo = new THREE.BoxGeometry(0.012, H * 0.86, 0.042);
  const tabL = new THREE.Mesh(tabGeo, cardboardInnerMat);
  tabL.position.set(-W * 0.5 + T + 0.005, -0.004, D * 0.5 - 0.036);
  const tabR = new THREE.Mesh(tabGeo, cardboardInnerMat);
  tabR.position.set(W * 0.5 - T - 0.005, -0.004, D * 0.5 - 0.036);
  boxGroup.add(tabL, tabR);

  // Hinged cardboard lid opened backward (~110 degrees) with side flaps
  const lidPivot = new THREE.Group();
  lidPivot.position.set(0, H * 0.5, -D * 0.5 + T * 0.5);
  lidPivot.rotation.x = -1.92;
  const lidPanel = new THREE.Mesh(new THREE.BoxGeometry(W, T * 0.85, D), cardboardOuterMat);
  lidPanel.position.set(0, 0, D * 0.5);
  lidPivot.add(lidPanel);

  // Lid side tuck flaps
  const lidFlapGeo = new THREE.BoxGeometry(T * 0.75, 0.036, D * 0.88);
  const lidFlapL = new THREE.Mesh(lidFlapGeo, cardboardInnerMat);
  lidFlapL.position.set(-W * 0.5 + T * 0.4, -0.02, D * 0.48);
  const lidFlapR = new THREE.Mesh(lidFlapGeo, cardboardInnerMat);
  lidFlapR.position.set(W * 0.5 - T * 0.4, -0.02, D * 0.48);
  lidPivot.add(lidFlapL, lidFlapR);
  boxGroup.add(lidPivot);

  // 10 crisp white rolled-paper blowgun dart cones scattered naturally inside the open box!
  const coneGeo = new THREE.ConeGeometry(0.021, 0.30, 14, 1, true);
  coneGeo.rotateZ(-Math.PI / 2); // Tip points +X, wide base at -X
  const basePlugGeo = new THREE.CircleGeometry(0.019, 12);
  basePlugGeo.rotateY(-Math.PI / 2);

  const dartLayouts: Array<{ x: number; y: number; z: number; ry: number; rz: number; rx?: number }> = [
    // Bottom layer lying across the box floor
    { x: -0.01, y: -0.044, z: -0.088, ry: 0.14, rz: 0.02 },
    { x: 0.02, y: -0.044, z: 0.082, ry: -0.08, rz: -0.02 },
    { x: -0.02, y: -0.042, z: 0.106, ry: 0.04, rz: 0.01 },
    { x: 0.01, y: -0.040, z: -0.036, ry: -0.34, rz: 0.03 },
    { x: -0.03, y: -0.038, z: 0.024, ry: 0.46, rz: -0.02 },
    // Middle criss-cross layer
    { x: -0.01, y: -0.022, z: -0.012, ry: 2.86, rz: 0.06 },
    { x: 0.03, y: -0.018, z: 0.014, ry: -2.62, rz: -0.05 },
    { x: -0.02, y: -0.014, z: -0.054, ry: 0.22, rz: 0.08 },
    // Top hero darts resting diagonally across the pile
    { x: 0.02, y: 0.006, z: -0.008, ry: -2.28, rz: 0.11 },
    { x: -0.01, y: 0.012, z: 0.022, ry: 2.68, rz: -0.10 },
  ];

  for (const d of dartLayouts) {
    const dartObj = new THREE.Group();
    const cone = new THREE.Mesh(coneGeo, dartPaperMat);
    const plug = new THREE.Mesh(basePlugGeo, dartShadowMat);
    plug.position.set(-0.148, 0, 0);
    dartObj.add(cone, plug);
    dartObj.position.set(d.x, d.y, d.z);
    dartObj.rotation.set(d.rx ?? 0, d.ry, d.rz);
    boxGroup.add(dartObj);
  }

  if (!staticSurface) {
    const aura = new THREE.Mesh(
      new THREE.RingGeometry(0.32, 0.46, 24),
      new THREE.MeshBasicMaterial({
        color: 0xfbbf24,
        transparent: true,
        opacity: 0.45,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    aura.rotation.x = -Math.PI / 2;
    aura.position.y = 0.025;
    root.add(aura);
  }

  return root;
}
