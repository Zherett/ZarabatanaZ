import * as THREE from 'three';

export type ShoeboxColorVariant = 'red' | 'lightblue' | 'green' | 'black';

export const SHOEBOX_COLOR_ORDER: ReadonlyArray<ShoeboxColorVariant> = [
  'red',
  'lightblue',
  'green',
  'black',
];

interface PaletteSpec {
  base: string;
  dark: string;
  highlight: string;
  ringHex: number;
}

const PALETTES: Record<ShoeboxColorVariant, PaletteSpec> = {
  red: {
    base: '#cc2629',
    dark: '#9c191c',
    highlight: '#e03e41',
    ringHex: 0xfbbf24,
  },
  lightblue: {
    base: '#3b9be0',
    dark: '#2570a8',
    highlight: '#5cb3ef',
    ringHex: 0x38bdf8,
  },
  green: {
    base: '#2b8a4e',
    dark: '#1c6336',
    highlight: '#3ea463',
    ringHex: 0x4ade80,
  },
  black: {
    base: '#23262b',
    dark: '#14161a',
    highlight: '#353942',
    ringHex: 0xfbbf24,
  },
};

function seededRand(seed: number) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

/**
 * Draws the exact circular stylized "Z" emblem (with barbed horizontal bars and split outer ring)
 * centered at (cx, cy) with given radius, in crisp white.
 */
function drawZarabatanaZLogo(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  color = '#f8f7f4',
) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = color;
  ctx.strokeStyle = color;

  // Outer broken circular ring (4 clean arc segments leaving gaps around the Z tips)
  const ringR = radius * 0.86;
  const ringW = radius * 0.105;
  ctx.lineWidth = ringW;
  ctx.lineCap = 'butt';

  const drawArc = (startDeg: number, endDeg: number) => {
    ctx.beginPath();
    ctx.arc(0, 0, ringR, (startDeg * Math.PI) / 180, (endDeg * Math.PI) / 180);
    ctx.stroke();
  };
  // Top arc, right arc, bottom arc, left arc
  drawArc(-126, -54);
  drawArc(-28, 30);
  drawArc(54, 126);
  drawArc(150, 208);

  // Stylized sharp "Z" with inward barbed serifs matching the reference emblem
  const s = radius;
  ctx.beginPath();
  // Top-left tip
  ctx.moveTo(-s * 0.82, -s * 0.48);
  // Top bar to top-right outer corner
  ctx.lineTo(s * 0.74, -s * 0.48);
  // Outer diagonal down to bottom-left inner notch
  ctx.lineTo(-s * 0.24, s * 0.34);
  // Bottom inner bar toward bottom-right barb
  ctx.lineTo(s * 0.44, s * 0.34);
  // Upward pointed barb on right side of bottom bar
  ctx.lineTo(s * 0.31, s * 0.13);
  ctx.lineTo(s * 0.82, s * 0.48);
  // Bottom outer edge back to bottom-left tip
  ctx.lineTo(-s * 0.74, s * 0.48);
  // Inner diagonal back up to top-right inner corner
  ctx.lineTo(s * 0.24, -s * 0.34);
  // Top inner bar toward top-left barb
  ctx.lineTo(-s * 0.44, -s * 0.34);
  // Downward pointed barb on left side of top bar
  ctx.lineTo(-s * 0.31, -s * 0.13);
  ctx.closePath();
  ctx.fill();

  ctx.restore();
}

/**
 * Generates weathered colored cardboard texture with vertical corrugation, fine scratches,
 * scuffed kraft-brown edges/corners, and optional centered white "Z" logo.
 */
function createWeatheredExteriorTexture(
  variant: ShoeboxColorVariant,
  withLogo: boolean,
  logoAspectX = 1,
  seedOffset = 0,
): THREE.CanvasTexture {
  const size = 512;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const pal = PALETTES[variant];
  const rand = seededRand(
    (variant.charCodeAt(0) * 1337 + variant.charCodeAt(1) * 73 + seedOffset) | 0,
  );

  // Base painted cardboard gradient
  const grad = ctx.createLinearGradient(0, 0, size, size);
  grad.addColorStop(0, pal.highlight);
  grad.addColorStop(0.55, pal.base);
  grad.addColorStop(1, pal.dark);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Subtle corrugated cardboard ribbing lines
  for (let x = 0; x < size; x += 6) {
    ctx.fillStyle = x % 12 === 0 ? 'rgba(0,0,0,0.045)' : 'rgba(255,255,255,0.032)';
    ctx.fillRect(x, 0, 2, size);
  }

  // Soft handling grime / aged mottling
  for (let i = 0; i < 36; i++) {
    const px = rand() * size;
    const py = rand() * size;
    const pr = 24 + rand() * 72;
    const g = ctx.createRadialGradient(px, py, 2, px, py, pr);
    const dark = rand() > 0.45;
    g.addColorStop(0, dark ? 'rgba(18,12,8,0.12)' : 'rgba(255,245,230,0.06)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(px, py, pr, 0, Math.PI * 2);
    ctx.fill();
  }

  // Printed white "Z" emblem (before final wear pass so scratches & scuffs naturally age the print!)
  if (withLogo) {
    ctx.save();
    ctx.translate(size * 0.5, size * 0.5);
    ctx.scale(logoAspectX, 1);
    drawZarabatanaZLogo(ctx, 0, 0, size * 0.28, '#f6f4ef');
    ctx.restore();
  }

  // Fine cardboard surface creases & micro-scratches
  for (let i = 0; i < 65; i++) {
    const x1 = rand() * size;
    const y1 = rand() * size;
    const len = 18 + rand() * 76;
    const ang = rand() * Math.PI * 2;
    ctx.strokeStyle =
      rand() < 0.55 ? 'rgba(215, 186, 148, 0.22)' : 'rgba(22, 16, 12, 0.16)';
    ctx.lineWidth = 0.8 + rand() * 1.4;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x1 + Math.cos(ang) * len, y1 + Math.sin(ang) * len);
    ctx.stroke();
  }

  // Worn kraft-brown scuffed borders & corners (authentic aged shoebox wear from reference!)
  const borderW = 14;
  ctx.fillStyle = 'rgba(182, 142, 96, 0.42)';
  ctx.fillRect(0, 0, size, 4);
  ctx.fillRect(0, size - 4, size, 4);
  ctx.fillRect(0, 0, 4, size);
  ctx.fillRect(size - 4, 0, 4, size);

  for (let i = 0; i < 160; i++) {
    const edge = Math.floor(rand() * 4);
    let sx = 0;
    let sy = 0;
    if (edge === 0) {
      sx = rand() * size;
      sy = rand() * borderW;
    } else if (edge === 1) {
      sx = rand() * size;
      sy = size - rand() * borderW;
    } else if (edge === 2) {
      sx = rand() * borderW;
      sy = rand() * size;
    } else {
      sx = size - rand() * borderW;
      sy = rand() * size;
    }
    const rx = 2 + rand() * 10;
    const ry = 1.5 + rand() * 6;
    ctx.fillStyle =
      rand() < 0.72
        ? `rgba(196, 156, 108, ${0.22 + rand() * 0.44})`
        : `rgba(232, 214, 188, ${0.18 + rand() * 0.28})`;
    ctx.fillRect(sx - rx * 0.5, sy - ry * 0.5, rx, ry);
  }

  // Extra corner scuffing
  for (const [cx, cy] of [
    [0, 0],
    [size, 0],
    [0, size],
    [size, size],
  ]) {
    const cg = ctx.createRadialGradient(cx, cy, 2, cx, cy, 34);
    cg.addColorStop(0, 'rgba(192, 152, 104, 0.75)');
    cg.addColorStop(0.5, 'rgba(176, 136, 88, 0.28)');
    cg.addColorStop(1, 'rgba(176, 136, 88, 0)');
    ctx.fillStyle = cg;
    ctx.beginPath();
    ctx.arc(cx, cy, 34, 0, Math.PI * 2);
    ctx.fill();
  }

  // Paper grain speckle
  for (let i = 0; i < 1400; i++) {
    const x = rand() * size;
    const y = rand() * size;
    ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.045)';
    ctx.fillRect(x, y, 2, 2);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

/** Natural warm kraft cardboard interior texture (unpainted inner walls, floor & underside of lid) */
function createKraftInteriorTexture(): THREE.CanvasTexture {
  const size = 512;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const rand = seededRand(50911);

  const grad = ctx.createLinearGradient(0, 0, size, size);
  grad.addColorStop(0, '#c69a66');
  grad.addColorStop(0.5, '#b68955');
  grad.addColorStop(1, '#9e7343');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Kraft fiber streaks & subtle corrugation
  for (let x = 0; x < size; x += 7) {
    ctx.fillStyle = x % 14 === 0 ? 'rgba(60,36,14,0.045)' : 'rgba(255,235,200,0.035)';
    ctx.fillRect(x, 0, 2, size);
  }

  // Aged water-ring / crease mottling
  for (let i = 0; i < 34; i++) {
    const px = rand() * size;
    const py = rand() * size;
    const pr = 20 + rand() * 68;
    const g = ctx.createRadialGradient(px, py, 2, px, py, pr);
    g.addColorStop(0, rand() > 0.45 ? 'rgba(72,46,20,0.14)' : 'rgba(235,205,160,0.1)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(px, py, pr, 0, Math.PI * 2);
    ctx.fill();
  }

  // Subtle folded inner crease darkening around edges
  const edgeGrad = ctx.createRadialGradient(
    size * 0.5,
    size * 0.5,
    size * 0.24,
    size * 0.5,
    size * 0.5,
    size * 0.7,
  );
  edgeGrad.addColorStop(0, 'rgba(0,0,0,0)');
  edgeGrad.addColorStop(1, 'rgba(58,36,16,0.34)');
  ctx.fillStyle = edgeGrad;
  ctx.fillRect(0, 0, size, size);

  // Fine brown kraft fibers
  for (let i = 0; i < 1600; i++) {
    const x = rand() * size;
    const y = rand() * size;
    ctx.fillStyle = rand() > 0.5 ? 'rgba(65,40,18,0.09)' : 'rgba(245,222,185,0.07)';
    ctx.fillRect(x, y, 2 + rand() * 4, 1.2);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

interface SharedVariantMaterials {
  extPlain: THREE.MeshStandardMaterial;
  extFrontLogo: THREE.MeshStandardMaterial;
  extTopLogo: THREE.MeshStandardMaterial;
  kraftInner: THREE.MeshStandardMaterial;
  kraftEdge: THREE.MeshStandardMaterial;
}

let sharedKraftTex: THREE.CanvasTexture | null = null;
const variantMatCache = new Map<ShoeboxColorVariant, SharedVariantMaterials>();

function getVariantMaterials(variant: ShoeboxColorVariant): SharedVariantMaterials {
  const existing = variantMatCache.get(variant);
  if (existing) return existing;

  if (!sharedKraftTex) {
    sharedKraftTex = createKraftInteriorTexture();
  }

  const plainTex = createWeatheredExteriorTexture(variant, false, 1, 11);
  // Front wall aspect is W/H (~0.84 / 0.36 ≈ 2.33), so pre-compress X so the Z logo renders perfectly circular!
  const frontLogoTex = createWeatheredExteriorTexture(variant, true, 0.44, 29);
  // Lid top aspect is W/D (~0.87 / 0.57 ≈ 1.53), so pre-compress X so the Z logo renders perfectly circular!
  const topLogoTex = createWeatheredExteriorTexture(variant, true, 0.66, 53);

  const extPlain = new THREE.MeshStandardMaterial({
    map: plainTex,
    roughness: 0.84,
    metalness: 0.02,
  });
  const extFrontLogo = new THREE.MeshStandardMaterial({
    map: frontLogoTex,
    roughness: 0.84,
    metalness: 0.02,
  });
  const extTopLogo = new THREE.MeshStandardMaterial({
    map: topLogoTex,
    roughness: 0.84,
    metalness: 0.02,
  });
  const kraftInner = new THREE.MeshStandardMaterial({
    map: sharedKraftTex,
    roughness: 0.92,
    metalness: 0.0,
    side: THREE.DoubleSide,
  });
  const kraftEdge = new THREE.MeshStandardMaterial({
    color: 0xa67c4e,
    roughness: 0.94,
    metalness: 0.0,
  });

  const bundle: SharedVariantMaterials = {
    extPlain,
    extFrontLogo,
    extTopLogo,
    kraftInner,
    kraftEdge,
  };
  variantMatCache.set(variant, bundle);
  return bundle;
}

/**
 * Builds an optimized (~220 tris), articulated weathered cardboard shoebox loot container
 * with Z logo, natural kraft interior, and a hinged lid that closes snugly over the base
 * (`lidPivot.rotation.x = 0`) and swings open smoothly (`-Math.PI * 0.62`) on interaction.
 */
export function createCardboardLootBoxMesh(
  variant: ShoeboxColorVariant = 'red',
): { group: THREE.Group; lidPivot: THREE.Group; glowRing: THREE.Mesh; dispose: () => void } {
  const root = new THREE.Group();
  const disposables: { dispose: () => void }[] = [];
  const mats = getVariantMaterials(variant);

  // Classic shoebox proportions matching the chest footprint (fits rooms & half-walls cleanly!)
  const W = 0.84;
  const H = 0.36;
  const D = 0.54;
  const T = 0.016; // Realistic corrugated cardboard wall thickness

  // --- 1. HOLLOW CARDBOARD BASE (exterior painted + interior kraft + scuffed cardboard rims) ---
  // BoxGeometry face material order: [+X, -X, +Y, -Y, +Z, -Z]
  const frontWallGeo = new THREE.BoxGeometry(W, H, T);
  const backWallGeo = new THREE.BoxGeometry(W, H, T);
  const sideWallGeo = new THREE.BoxGeometry(T, H, D - T * 2);
  const floorGeo = new THREE.BoxGeometry(W - T * 1.4, T, D - T * 1.4);
  const cavityShadowGeo = new THREE.PlaneGeometry(W - T * 2.2, D - T * 2.2);
  cavityShadowGeo.rotateX(-Math.PI / 2);
  const cavityShadowMat = new THREE.MeshBasicMaterial({
    color: 0x1a1008,
    transparent: true,
    opacity: 0.28,
    depthWrite: false,
  });
  disposables.push(
    frontWallGeo,
    backWallGeo,
    sideWallGeo,
    floorGeo,
    cavityShadowGeo,
    cavityShadowMat,
  );

  // Front wall (+Z exterior has the centered white "Z" logo, -Z interior is kraft!)
  const frontWall = new THREE.Mesh(frontWallGeo, [
    mats.kraftEdge,
    mats.kraftEdge,
    mats.kraftEdge,
    mats.kraftEdge,
    mats.extFrontLogo,
    mats.kraftInner,
  ]);
  frontWall.position.set(0, H * 0.5, D * 0.5 - T * 0.5);
  frontWall.castShadow = true;
  frontWall.receiveShadow = true;
  root.add(frontWall);

  // Back wall (-Z exterior plain weathered color, +Z interior kraft)
  const backWall = new THREE.Mesh(backWallGeo, [
    mats.kraftEdge,
    mats.kraftEdge,
    mats.kraftEdge,
    mats.kraftEdge,
    mats.kraftInner,
    mats.extPlain,
  ]);
  backWall.position.set(0, H * 0.5, -D * 0.5 + T * 0.5);
  backWall.castShadow = true;
  backWall.receiveShadow = true;
  root.add(backWall);

  // Left wall (-X exterior plain weathered color, +X interior kraft)
  const leftWall = new THREE.Mesh(sideWallGeo, [
    mats.kraftInner,
    mats.extPlain,
    mats.kraftEdge,
    mats.kraftEdge,
    mats.kraftEdge,
    mats.kraftEdge,
  ]);
  leftWall.position.set(-W * 0.5 + T * 0.5, H * 0.5, 0);
  leftWall.castShadow = true;
  leftWall.receiveShadow = true;
  root.add(leftWall);

  // Right wall (+X exterior plain weathered color, -X interior kraft)
  const rightWall = new THREE.Mesh(sideWallGeo, [
    mats.extPlain,
    mats.kraftInner,
    mats.kraftEdge,
    mats.kraftEdge,
    mats.kraftEdge,
    mats.kraftEdge,
  ]);
  rightWall.position.set(W * 0.5 - T * 0.5, H * 0.5, 0);
  rightWall.castShadow = true;
  rightWall.receiveShadow = true;
  root.add(rightWall);

  // Recessed kraft floor panel
  const baseFloor = new THREE.Mesh(floorGeo, [
    mats.kraftEdge,
    mats.kraftEdge,
    mats.kraftInner,
    mats.kraftEdge,
    mats.kraftEdge,
    mats.kraftEdge,
  ]);
  baseFloor.position.set(0, T * 0.5 + 0.004, 0);
  baseFloor.receiveShadow = true;
  root.add(baseFloor);

  const cavityShadow = new THREE.Mesh(cavityShadowGeo, cavityShadowMat);
  cavityShadow.position.set(0, T + 0.008, 0);
  root.add(cavityShadow);

  // --- 2. ARTICULATED HINGED SHOEBOX LID (closes cleanly OVER the base rim, swings open ~112°) ---
  const lidPivot = new THREE.Group();
  lidPivot.name = 'chestLid';
  // Hinge sits cleanly along the top-rear edge of the base
  lidPivot.position.set(0, H, -D * 0.5);

  const clearance = 0.012; // Fits slightly outside base walls so zero z-fighting when closed!
  const lidW = W + clearance * 2;
  const lidD = D + clearance * 2;
  const lidSkirtH = 0.092; // Classic overhanging shoebox lid rim

  const lidTopGeo = new THREE.BoxGeometry(lidW, T, lidD);
  const lidFrontSkirtGeo = new THREE.BoxGeometry(lidW, lidSkirtH, T);
  const lidSideSkirtGeo = new THREE.BoxGeometry(T, lidSkirtH, lidD - T);
  disposables.push(lidTopGeo, lidFrontSkirtGeo, lidSideSkirtGeo);

  // Lid top panel (+Y exterior has the big white "Z" logo, -Y underside is warm kraft cardboard!)
  const lidTop = new THREE.Mesh(lidTopGeo, [
    mats.extPlain,
    mats.extPlain,
    mats.extTopLogo,
    mats.kraftInner,
    mats.extPlain,
    mats.extPlain,
  ]);
  lidTop.position.set(0, T * 0.5 + 0.002, D * 0.5 + clearance * 0.35);
  lidTop.castShadow = true;
  lidTop.receiveShadow = true;
  lidPivot.add(lidTop);

  // Front overhanging skirt lip (+Z exterior colored, -Z interior kraft)
  const lidFrontSkirt = new THREE.Mesh(lidFrontSkirtGeo, [
    mats.extPlain,
    mats.extPlain,
    mats.extPlain,
    mats.kraftEdge,
    mats.extPlain,
    mats.kraftInner,
  ]);
  lidFrontSkirt.position.set(
    0,
    -lidSkirtH * 0.5 + 0.003,
    D + clearance * 1.35 - T * 0.5,
  );
  lidFrontSkirt.castShadow = true;
  lidFrontSkirt.receiveShadow = true;
  lidPivot.add(lidFrontSkirt);

  // Left overhanging skirt lip
  const lidLeftSkirt = new THREE.Mesh(lidSideSkirtGeo, [
    mats.kraftInner,
    mats.extPlain,
    mats.extPlain,
    mats.kraftEdge,
    mats.extPlain,
    mats.extPlain,
  ]);
  lidLeftSkirt.position.set(
    -lidW * 0.5 + T * 0.5,
    -lidSkirtH * 0.5 + 0.003,
    D * 0.5 + clearance * 0.35 - T * 0.5,
  );
  lidLeftSkirt.castShadow = true;
  lidLeftSkirt.receiveShadow = true;
  lidPivot.add(lidLeftSkirt);

  // Right overhanging skirt lip
  const lidRightSkirt = new THREE.Mesh(lidSideSkirtGeo, [
    mats.extPlain,
    mats.kraftInner,
    mats.extPlain,
    mats.kraftEdge,
    mats.extPlain,
    mats.extPlain,
  ]);
  lidRightSkirt.position.set(
    lidW * 0.5 - T * 0.5,
    -lidSkirtH * 0.5 + 0.003,
    D * 0.5 + clearance * 0.35 - T * 0.5,
  );
  lidRightSkirt.castShadow = true;
  lidRightSkirt.receiveShadow = true;
  lidPivot.add(lidRightSkirt);

  root.add(lidPivot);

  // Grounded halo ring indicating an unopened supply box
  const ringGeo = new THREE.RingGeometry(0.48, 0.58, 28);
  ringGeo.rotateX(-Math.PI / 2);
  const ringMat = new THREE.MeshBasicMaterial({
    color: PALETTES[variant].ringHex,
    transparent: true,
    opacity: 0.58,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const glowRing = new THREE.Mesh(ringGeo, ringMat);
  glowRing.position.y = 0.022;
  root.add(glowRing);
  disposables.push(ringGeo, ringMat);

  return {
    group: root,
    lidPivot,
    glowRing,
    dispose: () => disposables.forEach((d) => d.dispose()),
  };
}
