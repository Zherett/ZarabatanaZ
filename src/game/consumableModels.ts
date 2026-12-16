import * as THREE from 'three';

let cachedBrownCapyTex: THREE.Texture | null = null;
let cachedPobrickersTex: THREE.CanvasTexture | null = null;

function getBrownCapyLabelTexture(): THREE.Texture {
  if (cachedBrownCapyTex) return cachedBrownCapyTex;
  const loader = new THREE.TextureLoader();
  const tex = loader.load(`${import.meta.env.BASE_URL}assets/brown-capy-label.jpg`);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = 8;
  cachedBrownCapyTex = tex;
  return tex;
}

export function getPobrickersWrapperTexture(): THREE.CanvasTexture {
  if (cachedPobrickersTex) return cachedPobrickersTex;
  const w = 1024;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  // Rich glossy dark-chocolate brown foil background
  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, '#36160c');
  bg.addColorStop(0.2, '#5a2717');
  bg.addColorStop(0.45, '#4c2012');
  bg.addColorStop(0.75, '#602a19');
  bg.addColorStop(1, '#2f1209');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Subtle foil highlight streak across the top face
  const sheen = ctx.createLinearGradient(0, h * 0.14, 0, h * 0.34);
  sheen.addColorStop(0, 'rgba(255,255,255,0)');
  sheen.addColorStop(0.5, 'rgba(255,235,220,0.14)');
  sheen.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = sheen;
  ctx.fillRect(0, h * 0.14, w, h * 0.2);

  // Draw the iconic slanted red-bordered white parallelogram in the upper-center front face
  const drawLogoBlock = (centerY: number, scale: number) => {
    ctx.save();
    ctx.translate(w * 0.52, centerY);
    ctx.scale(scale, scale);

    // Slanted parallelogram (skewed like Snickers / Pobrickers)
    const boxW = 730;
    const boxH = 178;
    const skew = 28;

    // Outer vivid red border
    ctx.fillStyle = '#dc2626';
    ctx.beginPath();
    ctx.moveTo(-boxW / 2 + skew, -boxH / 2);
    ctx.lineTo(boxW / 2 + skew, -boxH / 2);
    ctx.lineTo(boxW / 2 - skew, boxH / 2);
    ctx.lineTo(-boxW / 2 - skew, boxH / 2);
    ctx.closePath();
    ctx.fill();

    // Inner crisp white fill
    const pad = 12;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(-boxW / 2 + skew + pad, -boxH / 2 + pad);
    ctx.lineTo(boxW / 2 + skew - pad, -boxH / 2 + pad);
    ctx.lineTo(boxW / 2 - skew - pad, boxH / 2 - pad);
    ctx.lineTo(-boxW / 2 - skew + pad, boxH / 2 - pad);
    ctx.closePath();
    ctx.fill();

    // Bold italic navy-blue POBRICKERS wordmark
    ctx.fillStyle = '#1e3a8a';
    ctx.font = 'italic 900 108px Impact, "Arial Black", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('POBRICKERS', 0, 6);

    // Subtitle underneath
    ctx.fillStyle = '#f8fafc';
    ctx.font = '700 18px "Segoe UI", Arial, sans-serif';
    ctx.fillText(
      'BARRA RECHEADA COM CARAMELO, AMENDOIM E NOUGAT, COBERTA COM CHOCOLATE',
      0,
      boxH / 2 + 24,
    );

    // Weight tag "45 g" on right
    ctx.font = '800 32px "Segoe UI", Arial, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('45 g', boxW / 2 + 26, boxH / 2 - 16);

    // Left nutrition badge ("216 kcal")
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    ctx.beginPath();
    ctx.roundRect(-boxW / 2 - 110, -52, 72, 92, 14);
    ctx.fill();
    ctx.fillStyle = '#3b180d';
    ctx.font = '700 13px Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('kcal', -boxW / 2 - 74, -26);
    ctx.font = '900 28px Arial, sans-serif';
    ctx.fillText('216', -boxW / 2 - 74, 2);
    ctx.font = '700 12px Arial, sans-serif';
    ctx.fillText('11% VD*', -boxW / 2 - 74, 26);

    ctx.restore();
  };

  drawLogoBlock(h * 0.46, 0.92);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  cachedPobrickersTex = tex;
  return tex;
}

/**
 * Builds the 3D slim aluminum energy drink can "Brown Capy" (355 mL),
 * using the exact unwrapped green/silver capybara label illustration.
 */
export function createBrownCapyCanModel(): THREE.Group {
  const group = new THREE.Group();

  const radius = 0.031;
  const bodyH = 0.146;
  const totalHalf = bodyH / 2;

  const aluminumMat = new THREE.MeshStandardMaterial({
    color: 0xd9dee4,
    metalness: 0.88,
    roughness: 0.22,
  });

  const darkRimMat = new THREE.MeshStandardMaterial({
    color: 0x9aa3ad,
    metalness: 0.85,
    roughness: 0.32,
  });

  const labelMat = new THREE.MeshStandardMaterial({
    map: getBrownCapyLabelTexture(),
    metalness: 0.36,
    roughness: 0.26,
  });

  // Main printed aluminum cylinder (open-ended so UVs map 0..1 around the barrel cleanly)
  const body = new THREE.Mesh(
    new THREE.CylinderGeometry(radius, radius, bodyH, 32, 1, true),
    labelMat,
  );
  // Rotate so the center of the label ("Brown Capy / ENERGY DRINK") faces +Z
  body.rotation.y = -Math.PI / 2;
  group.add(body);

  // Tapered silver top neck / shoulder
  const topShoulder = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 0.84, radius, 0.015, 32),
    aluminumMat,
  );
  topShoulder.position.y = totalHalf + 0.0075;
  group.add(topShoulder);

  // Rolled top rim bead
  const topRim = new THREE.Mesh(
    new THREE.TorusGeometry(radius * 0.835, 0.002, 10, 32),
    aluminumMat,
  );
  topRim.rotation.x = Math.PI / 2;
  topRim.position.y = totalHalf + 0.0155;
  group.add(topRim);

  // Slightly recessed top lid plate
  const topLid = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 0.81, radius * 0.81, 0.002, 28),
    darkRimMat,
  );
  topLid.position.y = totalHalf + 0.0138;
  group.add(topLid);

  // Scored drinking oval + metallic pull-tab on top
  const drinkOval = new THREE.Mesh(
    new THREE.CylinderGeometry(0.0075, 0.0075, 0.001, 16),
    new THREE.MeshStandardMaterial({ color: 0x6b7280, metalness: 0.8, roughness: 0.4 }),
  );
  drinkOval.scale.set(1.0, 1, 1.35);
  drinkOval.position.set(0, totalHalf + 0.015, 0.01);
  group.add(drinkOval);

  const tabGroup = new THREE.Group();
  const tabLoop = new THREE.Mesh(new THREE.TorusGeometry(0.0055, 0.0012, 8, 16), aluminumMat);
  tabLoop.rotation.x = Math.PI / 2;
  tabLoop.position.set(0, 0, -0.005);
  tabGroup.add(tabLoop);
  const tabRivet = new THREE.Mesh(new THREE.CylinderGeometry(0.0022, 0.0022, 0.002, 12), aluminumMat);
  tabRivet.position.set(0, 0, 0.0015);
  tabGroup.add(tabRivet);
  tabGroup.position.set(0, totalHalf + 0.016, -0.002);
  group.add(tabGroup);

  // Tapered bottom foot + rim
  const bottomTaper = new THREE.Mesh(
    new THREE.CylinderGeometry(radius, radius * 0.82, 0.012, 32),
    aluminumMat,
  );
  bottomTaper.position.y = -totalHalf - 0.006;
  group.add(bottomTaper);

  const bottomRim = new THREE.Mesh(
    new THREE.TorusGeometry(radius * 0.81, 0.0018, 10, 32),
    darkRimMat,
  );
  bottomRim.rotation.x = Math.PI / 2;
  bottomRim.position.y = -totalHalf - 0.012;
  group.add(bottomRim);

  return group;
}

/**
 * Builds the 3D half-peeled "POBRICKERS" 45 g chocolate bar:
 * glossy brown/red/blue wrapper with crimped zigzag foil end + exposed bumpy milk chocolate,
 * golden caramel & peanut nuggets peeking out from a metallic silver foil tear!
 */
export function createPobrickersBarModel(): THREE.Group {
  const group = new THREE.Group();

  const wrapperTex = getPobrickersWrapperTexture();
  const wrapperFrontMat = new THREE.MeshStandardMaterial({
    map: wrapperTex,
    roughness: 0.28,
    metalness: 0.16,
  });
  const wrapperBrownMat = new THREE.MeshStandardMaterial({
    color: 0x471f13,
    roughness: 0.3,
    metalness: 0.18,
  });
  const foilSilverMat = new THREE.MeshStandardMaterial({
    color: 0xd8dee6,
    metalness: 0.9,
    roughness: 0.24,
    side: THREE.DoubleSide,
  });
  const chocolateMat = new THREE.MeshStandardMaterial({
    color: 0x5c3018,
    roughness: 0.34,
    metalness: 0.06,
  });
  const caramelMat = new THREE.MeshStandardMaterial({
    color: 0xd97706,
    roughness: 0.22,
    metalness: 0.05,
  });
  const peanutMat = new THREE.MeshStandardMaterial({
    color: 0xc28e5c,
    roughness: 0.55,
    metalness: 0.02,
  });

  // 1. Main wrapped foil body (right 70% of the bar)
  const wrapLen = 0.122;
  const barH = 0.024;
  const barW = 0.044;
  // Apply printed logo texture on top (+Y) and front (+Z) faces, solid brown foil on sides
  const wrapMaterials = [
    wrapperBrownMat, // +X (right)
    wrapperBrownMat, // -X (left)
    wrapperFrontMat, // +Y (top face — main readable POBRICKERS face!)
    wrapperBrownMat, // -Y (bottom)
    wrapperFrontMat, // +Z (front edge)
    wrapperBrownMat, // -Z (back edge)
  ];
  const wrapperBox = new THREE.Mesh(
    new THREE.BoxGeometry(wrapLen, barH, barW),
    wrapMaterials,
  );
  wrapperBox.position.set(0.022, 0, 0);
  group.add(wrapperBox);

  // 2. Crimped zigzag brown foil tail on the right end (+X)
  const crimpGroup = new THREE.Group();
  const crimpBase = new THREE.Mesh(
    new THREE.BoxGeometry(0.02, 0.003, barW * 1.04),
    wrapperBrownMat,
  );
  crimpBase.position.set(0.01, 0, 0);
  crimpGroup.add(crimpBase);

  // Serrated zigzag foil teeth along the right edge
  const teethCount = 9;
  const toothStep = (barW * 1.02) / teethCount;
  const toothGeo = new THREE.ConeGeometry(toothStep * 0.52, 0.006, 3);
  toothGeo.rotateZ(-Math.PI / 2);
  for (let i = 0; i < teethCount; i++) {
    const t = new THREE.Mesh(toothGeo, wrapperBrownMat);
    t.scale.set(1, 0.45, 1);
    t.position.set(0.022, 0, -barW * 0.51 + toothStep * (i + 0.5));
    crimpGroup.add(t);
  }
  crimpGroup.position.set(0.022 + wrapLen / 2, 0, 0);
  group.add(crimpGroup);

  // 3. Peeled metallic silver/brown foil flaps at the tear opening (left side of wrapper)
  const tearX = 0.022 - wrapLen / 2;
  const flapTop = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.002, barW * 1.08), foilSilverMat);
  flapTop.position.set(tearX - 0.004, barH * 0.56, 0);
  flapTop.rotation.z = 0.52;
  group.add(flapTop);

  const flapBot = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.002, barW * 1.06), foilSilverMat);
  flapBot.position.set(tearX - 0.003, -barH * 0.54, 0);
  flapBot.rotation.z = -0.45;
  group.add(flapBot);

  const flapFront = new THREE.Mesh(new THREE.BoxGeometry(0.016, barH * 1.06, 0.002), foilSilverMat);
  flapFront.position.set(tearX - 0.003, 0, barW * 0.54);
  flapFront.rotation.y = 0.48;
  group.add(flapFront);

  const flapBack = new THREE.Mesh(new THREE.BoxGeometry(0.016, barH * 1.06, 0.002), foilSilverMat);
  flapBack.position.set(tearX - 0.003, 0, -barW * 0.54);
  flapBack.rotation.y = -0.48;
  group.add(flapBack);

  // 4. Exposed bumpy milk-chocolate bar peeking out on the left (-X)
  const chocoLen = 0.056;
  const chocoBar = new THREE.Mesh(
    new THREE.BoxGeometry(chocoLen, barH * 0.88, barW * 0.88),
    chocolateMat,
  );
  chocoBar.position.set(tearX - chocoLen / 2 + 0.004, 0, 0);
  group.add(chocoBar);

  // Organic chocolate wave ripples & peanut bumps on top of exposed chocolate
  const rippleOffsets: Array<[number, number, number]> = [
    [-0.012, 0.004, 0.008],
    [-0.026, -0.008, 0.007],
    [-0.038, 0.006, 0.008],
    [-0.02, 0.011, 0.006],
    [-0.044, -0.007, 0.0065],
  ];
  for (const [rx, rz, rr] of rippleOffsets) {
    const bump = new THREE.Mesh(new THREE.SphereGeometry(rr, 10, 8), chocolateMat);
    bump.scale.set(1.3, 0.42, 0.95);
    bump.position.set(tearX + rx, barH * 0.44, rz);
    group.add(bump);
  }

  // Golden caramel ooze & peanut pieces right near the foil tear
  const caramelBlob = new THREE.Mesh(new THREE.SphereGeometry(0.007, 10, 8), caramelMat);
  caramelBlob.scale.set(0.85, 0.55, 1.3);
  caramelBlob.position.set(tearX - 0.005, barH * 0.36, 0.005);
  group.add(caramelBlob);

  const peanut1 = new THREE.Mesh(new THREE.SphereGeometry(0.0042, 8, 8), peanutMat);
  peanut1.scale.set(1.4, 0.5, 0.85);
  peanut1.position.set(tearX - 0.028, barH * 0.45, -0.006);
  group.add(peanut1);

  const peanut2 = new THREE.Mesh(new THREE.SphereGeometry(0.0038, 8, 8), peanutMat);
  peanut2.scale.set(1.2, 0.5, 0.9);
  peanut2.position.set(tearX - 0.016, barH * 0.45, 0.01);
  group.add(peanut2);

  // Slight tilt so the top POBRICKERS face is immediately readable from eye-level and pedestals!
  group.rotation.x = 0.42;

  return group;
}
