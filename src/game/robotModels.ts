import * as THREE from 'three';
import { ProceduralTextures } from './textures';

export type RobotVariant = 'single' | 'five' | 'boss';

export interface RobotModelInstance {
  group: THREE.Group;
  headPivot: THREE.Group;
  targetMesh: THREE.Mesh;
  targetMat: THREE.MeshStandardMaterial;
  wheelMeshes: THREE.Mesh[];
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

  // 1. TANK CHASSIS (y = 0.14..1.18 — tall enough so turret cannon fires cleanly OVER 1.54m half-walls!)
  const chassisGeo = new THREE.BoxGeometry(0.98, 1.04, 1.16);
  const chassis = new THREE.Mesh(chassisGeo, cardboardMat);
  chassis.position.set(0, 0.66, 0);
  chassis.castShadow = true;
  chassis.receiveShadow = true;
  group.add(chassis);
  disposables.push(chassisGeo);

  // Packing tape strips sealing the chassis edges
  const tapeTopGeo = new THREE.BoxGeometry(0.14, 0.015, 1.18);
  const tapeTop = new THREE.Mesh(tapeTopGeo, tapeMat);
  tapeTop.position.set(0, 1.185, 0);
  const tapeFrontGeo = new THREE.BoxGeometry(0.14, 1.05, 0.015);
  const tapeFront = new THREE.Mesh(tapeFrontGeo, tapeMat);
  tapeFront.position.set(0, 0.66, 0.585);
  group.add(tapeTop, tapeFront);
  disposables.push(tapeTopGeo, tapeFrontGeo);

  // 2. LEFT & RIGHT CARDBOARD TANK TREADS + ROTATING GEAR WHEELS
  const treadTrackGeo = new THREE.BoxGeometry(0.24, 0.34, 1.32);
  const bigWheelGeo = new THREE.CylinderGeometry(0.19, 0.19, 0.27, 14);
  bigWheelGeo.rotateZ(Math.PI / 2);
  const smallWheelGeo = new THREE.CylinderGeometry(0.12, 0.12, 0.27, 12);
  smallWheelGeo.rotateZ(Math.PI / 2);
  const lugGeo = new THREE.BoxGeometry(0.26, 0.045, 0.07);
  disposables.push(treadTrackGeo, bigWheelGeo, smallWheelGeo, lugGeo);

  for (const side of [-1, 1]) {
    const tx = side * 0.56;
    const trackFrame = new THREE.Mesh(treadTrackGeo, cardboardDarkMat);
    trackFrame.position.set(tx, 0.22, 0);
    trackFrame.castShadow = true;
    trackFrame.receiveShadow = true;
    group.add(trackFrame);

    // Front & rear large drive wheels + 2 middle idler rollers
    const wheelSpecs = [
      { z: 0.48, y: 0.21, big: true },
      { z: -0.48, y: 0.21, big: true },
      { z: 0.16, y: 0.15, big: false },
      { z: -0.16, y: 0.15, big: false },
    ];
    for (const ws of wheelSpecs) {
      const wMesh = new THREE.Mesh(ws.big ? bigWheelGeo : smallWheelGeo, cardboardMat);
      wMesh.position.set(tx, ws.y, ws.z);
      wMesh.castShadow = true;
      group.add(wMesh);
      wheelMeshes.push(wMesh);
    }

    // Corrugated cardboard tread cleats along top & front slope
    for (let i = 0; i < 8; i++) {
      const lz = -0.56 + i * 0.16;
      const lug = new THREE.Mesh(lugGeo, cardboardMat);
      lug.position.set(tx, 0.4, lz);
      group.add(lug);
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

  // Tape across head seams
  const headTapeGeo = new THREE.BoxGeometry(0.11, 0.015, 0.82);
  const headTape = new THREE.Mesh(headTapeGeo, tapeMat);
  headTape.position.set(0, 0.705, 0);
  headPivot.add(headTape);
  disposables.push(headTapeGeo);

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

  // Rear corrugated flex hose connecting back of head down to chassis
  const hoseSegGeo = new THREE.TorusGeometry(0.085, 0.028, 8, 14);
  for (let s = 0; s < 9; s++) {
    const t = s / 8;
    const angle = t * Math.PI * 0.92;
    const seg = new THREE.Mesh(hoseSegGeo, cardboardDarkMat);
    seg.position.set(0, 0.34 - Math.sin(angle) * 0.32 - t * 0.24, -0.42 - Math.sin(angle) * 0.26);
    seg.rotation.x = angle;
    headPivot.add(seg);
  }
  disposables.push(hoseSegGeo);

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

  if (scale !== 1.0) {
    group.scale.setScalar(scale);
  }

  return {
    group,
    headPivot,
    targetMesh: frontTarget,
    targetMat,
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

/** 15-Dart Ammo Crate dropped by defeated cardboard robots */
export function createRobotAmmoCrateMesh(textures: ProceduralTextures): THREE.Group {
  const root = new THREE.Group();
  const floatGroup = new THREE.Group();
  floatGroup.name = 'pickupFloat';
  floatGroup.position.y = 0.45;
  root.add(floatGroup);

  const boxMat = new THREE.MeshStandardMaterial({
    map: textures.crateMap,
    color: 0xd8b27c,
    roughness: 0.82,
    metalness: 0.05,
  });
  const bandMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    emissive: new THREE.Color(0xd97706),
    emissiveIntensity: 0.32,
    roughness: 0.45,
  });
  const dartMat = new THREE.MeshStandardMaterial({
    map: textures.paperMap,
    color: 0xfefce8,
    roughness: 0.72,
  });

  const crate = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.28, 0.34), boxMat);
  floatGroup.add(crate);

  const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.47, 0.06, 0.35), bandMat);
  floatGroup.add(stripe);

  // Cluster of paper dart tips poking out the top of the ammo box
  const coneGeo = new THREE.ConeGeometry(0.022, 0.16, 8);
  for (let i = 0; i < 6; i++) {
    const col = i % 3;
    const row = Math.floor(i / 3);
    const cone = new THREE.Mesh(coneGeo, dartMat);
    cone.position.set(-0.12 + col * 0.12, 0.2, -0.06 + row * 0.12);
    cone.rotation.z = (col - 1) * 0.18;
    floatGroup.add(cone);
  }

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

  return root;
}
