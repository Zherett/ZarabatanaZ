import * as THREE from 'three';

export interface PbrTextureSet {
  map: THREE.CanvasTexture;
  normal: THREE.CanvasTexture;
  roughness?: THREE.CanvasTexture;
}

export interface ProceduralTextures {
  wallMap: THREE.CanvasTexture;
  wallBump: THREE.CanvasTexture;
  redBrickMap: THREE.CanvasTexture;
  redBrickBump: THREE.CanvasTexture;
  redBrickNormal?: THREE.CanvasTexture;
  redBrickRoughness?: THREE.CanvasTexture;
  redBrickVariants?: PbrTextureSet[];
  floorMap: THREE.CanvasTexture;
  floorBump: THREE.CanvasTexture;
  concreteFloorMap: THREE.CanvasTexture;
  concreteFloorBump: THREE.CanvasTexture;
  concreteFloorNormal?: THREE.CanvasTexture;
  concreteFloorRoughness?: THREE.CanvasTexture;
  concreteWallMap: THREE.CanvasTexture;
  concreteWallBump: THREE.CanvasTexture;
  concretePillarMap: THREE.CanvasTexture;
  concretePillarBump: THREE.CanvasTexture;
  rebarMap: THREE.CanvasTexture;
  rebarBump: THREE.CanvasTexture;
  woodPlankMap: THREE.CanvasTexture;
  woodPlankBump: THREE.CanvasTexture;
  sandPileMap: THREE.CanvasTexture;
  sandPileBump: THREE.CanvasTexture;
  pebblePileMap: THREE.CanvasTexture;
  pebblePileBump: THREE.CanvasTexture;
  cementDryMap: THREE.CanvasTexture;
  cementDryBump: THREE.CanvasTexture;
  wetCementMap: THREE.CanvasTexture;
  targetMap: THREE.CanvasTexture;
  targetMapMedium: THREE.CanvasTexture;
  targetMapSmall: THREE.CanvasTexture;
  pvcMap: THREE.CanvasTexture;
  tapeMap: THREE.CanvasTexture;
  paperMap: THREE.CanvasTexture;
  cardboardMap: THREE.CanvasTexture;
  cardboardEdgeMap: THREE.CanvasTexture;
  crateMap: THREE.CanvasTexture;
  chestMap: THREE.CanvasTexture;
  balloonFaceMaps: THREE.CanvasTexture[];
  vantBalloonFaceMap: THREE.CanvasTexture;
  skyMap: THREE.CanvasTexture;
  puffSprite: THREE.CanvasTexture;
  dispose: () => void;
}

function seededRand(seed: number) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function createCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

function configureTexture(
  canvas: HTMLCanvasElement,
  isColor: boolean,
  maxAnisotropy: number,
  repeatX = 1,
  repeatY = 1,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = Math.min(maxAnisotropy, isColor ? 8 : 4);
  tex.needsUpdate = true;
  return tex;
}

/** Weathered mossy brick & concrete labyrinth wall + bump map (Modo Tempo) */
function generateWallTextures(maxAniso: number): { map: THREE.CanvasTexture; bump: THREE.CanvasTexture } {
  const size = 512;
  const [c, ctx] = createCanvas(size, size);
  const [bc, bctx] = createCanvas(size, size);
  const rand = seededRand(4207);

  ctx.fillStyle = '#5c5851';
  ctx.fillRect(0, 0, size, size);
  bctx.fillStyle = '#303030';
  bctx.fillRect(0, 0, size, size);

  const rows = 10;
  const cols = 5;
  const rowH = size / rows;
  const colW = size / cols;
  const mortar = 5;

  for (let r = 0; r < rows; r++) {
    const offset = (r % 2) * (colW * 0.5);
    for (let col = -1; col <= cols; col++) {
      const x = col * colW + offset;
      const y = r * rowH;
      const w = colW - mortar;
      const h = rowH - mortar;

      const baseLum = 92 + Math.floor(rand() * 34);
      const warmShift = Math.floor(rand() * 18) - 4;
      const red = Math.min(255, baseLum + warmShift + 10);
      const green = Math.min(255, baseLum + Math.floor(warmShift * 0.4));
      const blue = Math.max(0, baseLum - 12);

      ctx.fillStyle = `rgb(${red},${green},${blue})`;
      ctx.fillRect(x + mortar * 0.5, y + mortar * 0.5, w, h);

      for (let s = 0; s < 14; s++) {
        const sx = x + mortar + rand() * (w - 6);
        const sy = y + mortar + rand() * (h - 6);
        const sr = 3 + rand() * 10;
        const dark = rand() > 0.5;
        ctx.fillStyle = dark ? 'rgba(28, 25, 22, 0.14)' : 'rgba(215, 208, 192, 0.11)';
        ctx.beginPath();
        ctx.arc(sx, sy, sr, 0, Math.PI * 2);
        ctx.fill();
      }

      const bVal = 175 + Math.floor(rand() * 65);
      bctx.fillStyle = `rgb(${bVal},${bVal},${bVal})`;
      bctx.fillRect(x + mortar * 0.5 + 1, y + mortar * 0.5 + 1, w - 2, h - 2);
    }
  }

  for (let p = 0; p < 5; p++) {
    const px = rand() * size;
    const py = rand() * size;
    const pr = 42 + rand() * 58;
    const grad = ctx.createRadialGradient(px, py, pr * 0.2, px, py, pr);
    grad.addColorStop(0, 'rgba(136, 134, 126, 0.55)');
    grad.addColorStop(0.7, 'rgba(116, 114, 108, 0.28)');
    grad.addColorStop(1, 'rgba(116, 114, 108, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(px, py, pr, 0, Math.PI * 2);
    ctx.fill();
  }

  for (let m = 0; m < 120; m++) {
    const mx = rand() * size;
    const edgeBias = rand() < 0.45 ? rand() * 95 : rand() < 0.78 ? size - rand() * 115 : rand() * size;
    const mr = 5 + rand() * 18;
    const g = 74 + Math.floor(rand() * 44);
    const rCol = 44 + Math.floor(rand() * 24);
    const bCol = 32 + Math.floor(rand() * 16);
    ctx.fillStyle = `rgba(${rCol}, ${g}, ${bCol}, ${0.22 + rand() * 0.36})`;
    ctx.beginPath();
    ctx.arc(mx, edgeBias, mr, 0, Math.PI * 2);
    ctx.fill();
  }

  for (let i = 0; i < 24; i++) {
    const sx = rand() * size;
    const sy = rand() * size * 0.4;
    const sh = 90 + rand() * 260;
    const grad = ctx.createLinearGradient(sx, sy, sx, sy + sh);
    grad.addColorStop(0, 'rgba(24, 30, 22, 0.22)');
    grad.addColorStop(1, 'rgba(24, 30, 22, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(sx, sy, 3 + rand() * 6, sh);
  }

  for (let i = 0; i < 1800; i++) {
    const nx = rand() * size;
    const ny = rand() * size;
    const a = 0.08 + rand() * 0.08;
    ctx.fillStyle = rand() > 0.5 ? `rgba(0,0,0,${a})` : `rgba(255,255,255,${a * 0.6})`;
    ctx.fillRect(nx, ny, 2, 2);
  }

  return {
    map: configureTexture(c, true, maxAniso, 1, 1),
    bump: configureTexture(bc, false, maxAniso, 1, 1),
  };
}

/**
 * Toggles for photorealistic PBR environment textures (`public/assets/textures/*`).
 * Set any flag to `false` to immediately restore the saved legacy procedural texture.
 */
export const USE_PBR_ENV_TEXTURES = {
  redBrick: true,
  concreteFloor: true,
} as const;

function getBaseUrl(): string {
  const raw =
    (import.meta as unknown as { env?: { BASE_URL?: string } }).env?.BASE_URL ?? '/';
  return raw.endsWith('/') ? raw : `${raw}/`;
}

/**
 * Loads an external seamless texture into a power-of-two CanvasTexture with an immediate fallback fill
 * (either a solid neutral color or a legacy procedural canvas) so surfaces never flash while loading
 * and automatically stay on the legacy texture if the file fails to load.
 */
function loadPhotoTextureIntoCanvas(
  relativeAssetPath: string,
  size: number,
  isColor: boolean,
  maxAniso: number,
  repeatX: number,
  repeatY: number,
  fallbackFill: string | HTMLCanvasElement,
): THREE.CanvasTexture {
  const [c, ctx] = createCanvas(size, size);
  if (typeof fallbackFill === 'string') {
    ctx.fillStyle = fallbackFill;
    ctx.fillRect(0, 0, size, size);
  } else {
    ctx.drawImage(fallbackFill, 0, 0, size, size);
  }

  const tex = configureTexture(c, isColor, maxAniso, repeatX, repeatY);

  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.onload = () => {
    ctx.drawImage(img, 0, 0, size, size);
    tex.needsUpdate = true;
  };
  img.onerror = () => {
    console.warn(`[textures] Failed to load ${relativeAssetPath} — keeping fallback texture.`);
  };
  img.src = `${getBaseUrl()}${relativeAssetPath}`;

  return tex;
}

/**
 * [LEGACY / BACKUP] Authentic Brazilian red clay brick ("tijolo de barro vermelho") wall + mortar bump map (Modo Livre).
 * Kept intact so we can revert at any time via USE_PBR_ENV_TEXTURES.redBrick = false.
 */
function generateRedBrickTextures(maxAniso: number): { map: THREE.CanvasTexture; bump: THREE.CanvasTexture } {
  const size = 512;
  const [c, ctx] = createCanvas(size, size);
  const [bc, bctx] = createCanvas(size, size);
  const rand = seededRand(7331);

  // Clean cement-grey mortar base
  ctx.fillStyle = '#9a948c';
  ctx.fillRect(0, 0, size, size);
  bctx.fillStyle = '#282828';
  bctx.fillRect(0, 0, size, size);

  const rows = 12;
  const cols = 6;
  const rowH = size / rows;
  const colW = size / cols;
  const mortar = 5;

  for (let r = 0; r < rows; r++) {
    const offset = (r % 2) * (colW * 0.5);
    for (let col = -1; col <= cols; col++) {
      const x = col * colW + offset;
      const y = r * rowH;
      const w = colW - mortar;
      const h = rowH - mortar;

      // Kiln-fired red clay / terracotta brick variations
      const red = 152 + Math.floor(rand() * 38);
      const green = 66 + Math.floor(rand() * 24);
      const blue = 44 + Math.floor(rand() * 18);

      ctx.fillStyle = `rgb(${red},${green},${blue})`;
      ctx.fillRect(x + mortar * 0.5, y + mortar * 0.5, w, h);

      // Subtle kiln shading & clay grain on each brick
      const grad = ctx.createLinearGradient(x, y, x + w, y + h);
      grad.addColorStop(0, 'rgba(255, 224, 196, 0.12)');
      grad.addColorStop(1, 'rgba(54, 18, 10, 0.16)');
      ctx.fillStyle = grad;
      ctx.fillRect(x + mortar * 0.5, y + mortar * 0.5, w, h);

      for (let s = 0; s < 10; s++) {
        const sx = x + mortar + rand() * (w - 6);
        const sy = y + mortar + rand() * (h - 6);
        const sr = 2 + rand() * 6;
        ctx.fillStyle = rand() > 0.5 ? 'rgba(65, 22, 12, 0.14)' : 'rgba(220, 130, 95, 0.11)';
        ctx.beginPath();
        ctx.arc(sx, sy, sr, 0, Math.PI * 2);
        ctx.fill();
      }

      const bVal = 185 + Math.floor(rand() * 55);
      bctx.fillStyle = `rgb(${bVal},${bVal},${bVal})`;
      bctx.fillRect(x + mortar * 0.5 + 1, y + mortar * 0.5 + 1, w - 2, h - 2);
    }
  }

  // Fine mineral grain across bricks and mortar
  for (let i = 0; i < 1600; i++) {
    const nx = rand() * size;
    const ny = rand() * size;
    const a = 0.04 + rand() * 0.05;
    ctx.fillStyle = rand() > 0.5 ? `rgba(0,0,0,${a})` : `rgba(255,245,235,${a * 0.6})`;
    ctx.fillRect(nx, ny, 2, 2);
  }

  return {
    map: configureTexture(c, true, maxAniso, 1, 1),
    bump: configureTexture(bc, false, maxAniso, 1, 1),
  };
}

/**
 * Loads the photorealistic PBR red clay brick set (`public/assets/textures/brick-red-*.jpg`)
 * with instant legacy procedural fallback while streaming in.
 * Set `USE_PBR_ENV_TEXTURES.redBrick = false` to revert immediately to the legacy procedural brick.
 */
function createRedBrickTextures(maxAniso: number): {
  map: THREE.CanvasTexture;
  bump: THREE.CanvasTexture;
  normal?: THREE.CanvasTexture;
  roughness?: THREE.CanvasTexture;
  variants?: PbrTextureSet[];
} {
  const legacy = generateRedBrickTextures(maxAniso);
  if (!USE_PBR_ENV_TEXTURES.redBrick) {
    return legacy;
  }

  // Repeat 2x2 across each 3.8m x 4.2m wall block -> realistic ~17.5cm x 31cm Brazilian ceramic bricks
  const repeatX = 2;
  const repeatY = 2;
  const legacyCanvas = legacy.map.image as HTMLCanvasElement;

  const loadBrickVariant = (prefix: string, rx: number, ry: number, detailSize = 1024): PbrTextureSet => ({
    map: loadPhotoTextureIntoCanvas(
      `assets/textures/${prefix}-albedo.jpg`,
      1024,
      true,
      maxAniso,
      rx,
      ry,
      legacyCanvas,
    ),
    normal: loadPhotoTextureIntoCanvas(
      `assets/textures/${prefix}-normal.jpg`,
      detailSize,
      false,
      maxAniso,
      rx,
      ry,
      '#8080ff',
    ),
  });

  // Base clean brick repeats 2x2 across each 3.8m x 4.2m wall block (1024 albedo + crisp 512 stylized normal)
  const base = loadBrickVariant('brick-red', repeatX, repeatY, 512);

  // 12 full-wall 2x2 mosaic variants use 1024 albedo + 512 normal/roughness to cut GPU VRAM & sampler pressure in Firefox
  const variantPrefixes = [
    // Category 1: Broken bricks with holes
    'brick-red-broken-1',
    'brick-red-broken-2',
    'brick-red-broken-3',
    // Category 2: Broken bricks + dampness + moss
    'brick-red-moss-1',
    'brick-red-moss-2',
    'brick-red-moss-3',
    // Category 3: Partial cement plaster (reboco)
    'brick-red-plaster-1',
    'brick-red-plaster-2',
    'brick-red-plaster-3',
    // Category 4: Plaster + chapisco + moss
    'brick-red-plaster-moss-1',
    'brick-red-plaster-moss-2',
    'brick-red-plaster-moss-3',
  ];
  const variants: PbrTextureSet[] = variantPrefixes.map((prefix) => loadBrickVariant(prefix, 1, 1, 512));

  // Dispose unused legacy wrapper textures (their pixels were already copied into the fallback canvases)
  legacy.map.dispose();

  return {
    map: base.map,
    bump: legacy.bump,
    normal: base.normal,
    roughness: base.roughness,
    variants,
  };
}

/** Flagstone / cobblestone floor texture + bump map (Modo Tempo) */
function generateFloorTextures(maxAniso: number): { map: THREE.CanvasTexture; bump: THREE.CanvasTexture } {
  const size = 512;
  const [c, ctx] = createCanvas(size, size);
  const [bc, bctx] = createCanvas(size, size);
  const rand = seededRand(8813);

  ctx.fillStyle = '#3b4237';
  ctx.fillRect(0, 0, size, size);
  bctx.fillStyle = '#252525';
  bctx.fillRect(0, 0, size, size);

  const tiles = 4;
  const step = size / tiles;
  const gap = 7;

  for (let ty = 0; ty < tiles; ty++) {
    for (let tx = 0; tx < tiles; tx++) {
      const x = tx * step + gap * 0.5;
      const y = ty * step + gap * 0.5;
      const w = step - gap;
      const h = step - gap;

      const base = 108 + Math.floor(rand() * 28);
      const r = base + Math.floor(rand() * 8);
      const g = base + Math.floor(rand() * 6);
      const b = base - 4 + Math.floor(rand() * 6);

      ctx.fillStyle = `rgb(${r},${g},${b})`;
      ctx.fillRect(x, y, w, h);

      ctx.strokeStyle = 'rgba(230, 226, 215, 0.18)';
      ctx.lineWidth = 2;
      ctx.strokeRect(x + 2, y + 2, w - 4, h - 4);

      for (let s = 0; s < 25; s++) {
        ctx.fillStyle = rand() > 0.5 ? 'rgba(30, 32, 28, 0.13)' : 'rgba(235, 232, 224, 0.1)';
        ctx.beginPath();
        ctx.arc(x + rand() * w, y + rand() * h, 2 + rand() * 11, 0, Math.PI * 2);
        ctx.fill();
      }

      const bVal = 190 + Math.floor(rand() * 55);
      bctx.fillStyle = `rgb(${bVal},${bVal},${bVal})`;
      bctx.fillRect(x + 2, y + 2, w - 4, h - 4);
    }
  }

  for (let m = 0; m < 65; m++) {
    const horizontal = rand() > 0.5;
    const lineIdx = Math.floor(rand() * tiles) * step;
    const mx = horizontal ? rand() * size : lineIdx + (rand() - 0.5) * 10;
    const my = horizontal ? lineIdx + (rand() - 0.5) * 10 : rand() * size;
    ctx.fillStyle = `rgba(54, ${88 + Math.floor(rand() * 32)}, 40, ${0.32 + rand() * 0.35})`;
    ctx.beginPath();
    ctx.arc(mx, my, 3 + rand() * 8, 0, Math.PI * 2);
    ctx.fill();
  }

  return {
    map: configureTexture(c, true, maxAniso, 16, 16),
    bump: configureTexture(bc, false, maxAniso, 16, 16),
  };
}

/**
 * [LEGACY / BACKUP] Weathered, aged & slightly cracked poured concrete floor texture + bump (seamless, ZERO tile lines — Modo Livre).
 * Kept intact so we can revert at any time via USE_PBR_ENV_TEXTURES.concreteFloor = false.
 */
function generateConcreteFloorTextures(maxAniso: number): {
  map: THREE.CanvasTexture;
  bump: THREE.CanvasTexture;
} {
  const size = 512;
  const [c, ctx] = createCanvas(size, size);
  const [bc, bctx] = createCanvas(size, size);
  const rand = seededRand(6129);

  // Helper to draw across periodic 3x3 wrap offsets so texture tiles seamlessly with zero seams
  const wrapDraw = (drawFn: (ox: number, oy: number) => void) => {
    for (const ox of [-size, 0, size]) {
      for (const oy of [-size, 0, size]) {
        drawFn(ox, oy);
      }
    }
  };

  // Base aged matte concrete grey (slightly warmer weathered tone)
  ctx.fillStyle = '#9c9e9a';
  ctx.fillRect(0, 0, size, size);
  bctx.fillStyle = '#9a9a9a';
  bctx.fillRect(0, 0, size, size);

  // 1. Large weathered tonal patches (damp/aged dark spots & dusty pale efflorescence)
  for (let i = 0; i < 64; i++) {
    const cx = rand() * size;
    const cy = rand() * size;
    const r = 34 + rand() * 88;
    const kind = rand();
    const col =
      kind < 0.45
        ? `rgba(74, 73, 68, ${0.14 + rand() * 0.14})` // aged grime / damp stain
        : kind < 0.8
          ? `rgba(214, 214, 208, ${0.13 + rand() * 0.14})` // dusty light cement wear
          : `rgba(128, 118, 102, ${0.1 + rand() * 0.1})`; // subtle warm earthy age stain

    wrapDraw((ox, oy) => {
      const px = cx + ox;
      const py = cy + oy;
      if (px + r < 0 || px - r > size || py + r < 0 || py - r > size) return;
      const grad = ctx.createRadialGradient(px, py, r * 0.08, px, py, r);
      grad.addColorStop(0, col);
      grad.addColorStop(1, 'rgba(156, 158, 154, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(px, py, r, 0, Math.PI * 2);
      ctx.fill();
    });

    // Matching subtle undulation in bump map
    const bTone = kind < 0.45 ? 128 : 172;
    wrapDraw((ox, oy) => {
      const px = cx + ox;
      const py = cy + oy;
      if (px + r < 0 || px - r > size || py + r < 0 || py - r > size) return;
      const bGrad = bctx.createRadialGradient(px, py, r * 0.1, px, py, r);
      bGrad.addColorStop(0, `rgba(${bTone},${bTone},${bTone}, 0.25)`);
      bGrad.addColorStop(1, 'rgba(154,154,154, 0)');
      bctx.fillStyle = bGrad;
      bctx.beginPath();
      bctx.arc(px, py, r, 0, Math.PI * 2);
      bctx.fill();
    });
  }

  // 2. Subtle trowel streaks & surface scuff marks
  for (let i = 0; i < 42; i++) {
    const sx = rand() * size;
    const sy = rand() * size;
    const ang = rand() * Math.PI * 2;
    const len = 36 + rand() * 95;
    const ex = sx + Math.cos(ang) * len;
    const ey = sy + Math.sin(ang) * len;
    const light = rand() > 0.5;

    wrapDraw((ox, oy) => {
      ctx.strokeStyle = light ? 'rgba(225, 226, 220, 0.12)' : 'rgba(62, 63, 60, 0.13)';
      ctx.lineWidth = 3 + rand() * 8;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(sx + ox, sy + oy);
      ctx.lineTo(ex + ox, ey + oy);
      ctx.stroke();
    });
  }

  // 3. Chipped / spalled broken concrete patches exposing darker rough gravel aggregate underneath
  for (let p = 0; p < 11; p++) {
    const cx = rand() * size;
    const cy = rand() * size;
    const baseR = 9 + rand() * 19;
    const verts = 7 + Math.floor(rand() * 5);
    const pts: { x: number; y: number }[] = [];
    for (let v = 0; v < verts; v++) {
      const a = (v / verts) * Math.PI * 2;
      const rad = baseR * (0.58 + rand() * 0.58);
      pts.push({ x: cx + Math.cos(a) * rad, y: cy + Math.sin(a) * rad });
    }

    const drawPoly = (targetCtx: CanvasRenderingContext2D, ox: number, oy: number) => {
      targetCtx.beginPath();
      pts.forEach((pt, idx) => {
        if (idx === 0) targetCtx.moveTo(pt.x + ox, pt.y + oy);
        else targetCtx.lineTo(pt.x + ox, pt.y + oy);
      });
      targetCtx.closePath();
    };

    wrapDraw((ox, oy) => {
      // Pale worn rim edge around chipped concrete
      drawPoly(ctx, ox, oy);
      ctx.lineWidth = 3;
      ctx.strokeStyle = 'rgba(218, 218, 212, 0.45)';
      ctx.stroke();

      // Darker recessed aggregate core
      ctx.fillStyle = 'rgba(84, 83, 79, 0.72)';
      ctx.fill();

      // Recessed depression in bump map
      drawPoly(bctx, ox, oy);
      bctx.fillStyle = '#484848';
      bctx.fill();
    });

    // Tiny exposed gravel pebbles inside the broken patch
    for (let g = 0; g < 16; g++) {
      const gx = cx + (rand() - 0.5) * baseR * 1.1;
      const gy = cy + (rand() - 0.5) * baseR * 1.1;
      const gr = 1.2 + rand() * 2.4;
      const shade = 65 + Math.floor(rand() * 75);
      wrapDraw((ox, oy) => {
        ctx.fillStyle = `rgba(${shade},${shade - 2},${shade - 5}, 0.75)`;
        ctx.beginPath();
        ctx.arc(gx + ox, gy + oy, gr, 0, Math.PI * 2);
        ctx.fill();

        bctx.fillStyle = `rgb(${115 + Math.floor(rand() * 55)},${115 + Math.floor(rand() * 55)},${115 + Math.floor(rand() * 55)})`;
        bctx.beginPath();
        bctx.arc(gx + ox, gy + oy, gr, 0, Math.PI * 2);
        bctx.fill();
      });
    }
  }

  // 4. Branching weathered stress cracks across the poured concrete slab
  const drawCrack = (
    startX: number,
    startY: number,
    angle: number,
    segments: number,
    width: number,
    depth: number,
  ) => {
    let x = startX;
    let y = startY;
    let a = angle;
    const poly: { x: number; y: number }[] = [{ x, y }];

    for (let s = 0; s < segments; s++) {
      a += (rand() - 0.5) * 0.85;
      const step = 9 + rand() * 16;
      x += Math.cos(a) * step;
      y += Math.sin(a) * step;
      poly.push({ x, y });

      if (depth === 0 && s > 1 && s < segments - 1 && rand() < 0.34) {
        const branchSign = rand() > 0.5 ? 1 : -1;
        drawCrack(x, y, a + branchSign * (0.45 + rand() * 0.55), 3 + Math.floor(rand() * 4), width * 0.62, 1);
      }
    }

    wrapDraw((ox, oy) => {
      // Subtle pale chipped highlight along one side of the crack
      ctx.strokeStyle = 'rgba(212, 212, 206, 0.28)';
      ctx.lineWidth = width + 1.6;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      poly.forEach((pt, idx) => {
        if (idx === 0) ctx.moveTo(pt.x + ox + 1, pt.y + oy + 1);
        else ctx.lineTo(pt.x + ox + 1, pt.y + oy + 1);
      });
      ctx.stroke();

      // Dark fissure core
      ctx.strokeStyle = `rgba(38, 39, 36, ${depth === 0 ? 0.68 : 0.48})`;
      ctx.lineWidth = width;
      ctx.beginPath();
      poly.forEach((pt, idx) => {
        if (idx === 0) ctx.moveTo(pt.x + ox, pt.y + oy);
        else ctx.lineTo(pt.x + ox, pt.y + oy);
      });
      ctx.stroke();

      // Deep dark groove on bump map
      bctx.strokeStyle = depth === 0 ? '#181818' : '#323232';
      bctx.lineWidth = width + 0.8;
      bctx.lineCap = 'round';
      bctx.lineJoin = 'round';
      bctx.beginPath();
      poly.forEach((pt, idx) => {
        if (idx === 0) bctx.moveTo(pt.x + ox, pt.y + oy);
        else bctx.lineTo(pt.x + ox, pt.y + oy);
      });
      bctx.stroke();
    });
  };

  for (let k = 0; k < 10; k++) {
    drawCrack(rand() * size, rand() * size, rand() * Math.PI * 2, 7 + Math.floor(rand() * 7), 1.4 + rand() * 1.3, 0);
  }

  // 5. Coarse sand grain, aggregate mineral flecks & tiny surface pitting
  for (let i = 0; i < 8500; i++) {
    const nx = rand() * size;
    const ny = rand() * size;
    const sz = rand() < 0.82 ? 2 : 3;
    const dark = rand() > 0.45;
    const a = 0.06 + rand() * 0.13;
    ctx.fillStyle = dark ? `rgba(42, 43, 40, ${a})` : `rgba(236, 238, 232, ${a * 0.9})`;
    ctx.fillRect(nx, ny, sz, sz);

    const bVal = dark ? 92 + Math.floor(rand() * 44) : 162 + Math.floor(rand() * 52);
    bctx.fillStyle = `rgb(${bVal},${bVal},${bVal})`;
    bctx.fillRect(nx, ny, sz, sz);
  }

  // 6. Occasional dark micro-pits (air bubbles in poured concrete)
  for (let i = 0; i < 160; i++) {
    const px = rand() * size;
    const py = rand() * size;
    const pr = 0.9 + rand() * 1.8;
    ctx.fillStyle = 'rgba(34, 35, 33, 0.42)';
    ctx.beginPath();
    ctx.arc(px, py, pr, 0, Math.PI * 2);
    ctx.fill();

    bctx.fillStyle = '#2c2c2c';
    bctx.beginPath();
    bctx.arc(px, py, pr, 0, Math.PI * 2);
    bctx.fill();
  }

  return {
    map: configureTexture(c, true, maxAniso, 11, 11),
    bump: configureTexture(bc, false, maxAniso, 11, 11),
  };
}

/**
 * Loads the photorealistic PBR weathered poured concrete floor set (`public/assets/textures/concrete-floor-*.jpg`)
 * with instant legacy procedural fallback while streaming in.
 * Set `USE_PBR_ENV_TEXTURES.concreteFloor = false` to revert immediately to the legacy procedural concrete.
 */
function createConcreteFloorTextures(maxAniso: number): {
  map: THREE.CanvasTexture;
  bump: THREE.CanvasTexture;
  normal?: THREE.CanvasTexture;
  roughness?: THREE.CanvasTexture;
} {
  const legacy = generateConcreteFloorTextures(maxAniso);
  if (!USE_PBR_ENV_TEXTURES.concreteFloor) {
    return legacy;
  }

  // Repeat 18x18 across the ~68.6m arena -> ~3.8m per tile (crisp cement grain up close)
  const repeatX = 18;
  const repeatY = 18;
  const map = loadPhotoTextureIntoCanvas(
    'assets/textures/concrete-floor-albedo.jpg',
    1024,
    true,
    maxAniso,
    repeatX,
    repeatY,
    legacy.map.image as HTMLCanvasElement,
  );
  const normal = loadPhotoTextureIntoCanvas(
    'assets/textures/concrete-floor-normal.jpg',
    512,
    false,
    maxAniso,
    repeatX,
    repeatY,
    '#8080ff',
  );

  legacy.map.dispose();

  return {
    map,
    bump: legacy.bump,
    normal,
  };
}

/** Crisp concentric bullseye floating target texture (Red = Large, Green = Medium, Blue = Small) */
function generateTargetTexture(
  maxAniso: number,
  palette: [string, string, string, string] = ['#c82323', '#d42626', '#d92121', '#e01b1b'],
): THREE.CanvasTexture {
  const size = 512;
  const [c, ctx] = createCanvas(size, size);
  const cx = size / 2;
  const cy = size / 2;
  const maxR = size * 0.49;

  ctx.fillStyle = '#f5f2ea';
  ctx.fillRect(0, 0, size, size);

  const rings: { radius: number; color: string }[] = [
    { radius: 1.0, color: palette[0] },
    { radius: 0.84, color: '#f6f3ec' },
    { radius: 0.66, color: palette[1] },
    { radius: 0.48, color: '#f6f3ec' },
    { radius: 0.30, color: palette[2] },
    { radius: 0.14, color: '#f6f3ec' },
    { radius: 0.08, color: palette[3] },
  ];

  for (const ring of rings) {
    ctx.beginPath();
    ctx.arc(cx, cy, maxR * ring.radius, 0, Math.PI * 2);
    ctx.fillStyle = ring.color;
    ctx.fill();
  }

  ctx.strokeStyle = 'rgba(20, 15, 15, 0.25)';
  ctx.lineWidth = 2;
  for (const ring of rings) {
    ctx.beginPath();
    ctx.arc(cx, cy, maxR * ring.radius, 0, Math.PI * 2);
    ctx.stroke();
  }

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cx - 10, cy);
  ctx.lineTo(cx + 10, cy);
  ctx.moveTo(cx, cy - 10);
  ctx.lineTo(cx, cy + 10);
  ctx.stroke();

  const tex = configureTexture(c, true, maxAniso, 1, 1);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

/**
 * Toggle to test the real-photo PVC texture (`public/assets/pvc-texture.jpg`).
 * Set to `false` to immediately restore the saved legacy procedural PVC texture (`generatePvcTexture`).
 */
const USE_PHOTO_PVC_TEXTURE = true;

/**
 * [LEGACY / BACKUP] Clean, smooth satin-matte brown weldable PVC pipe texture matched closely to the real photo reference
 * (zero visible longitudinal stripe lines!). Kept intact so we can revert at any time via USE_PHOTO_PVC_TEXTURE = false.
 */
function generatePvcTexture(maxAniso: number): THREE.CanvasTexture {
  const [c, ctx] = createCanvas(256, 256);
  const rand = seededRand(1234);

  // Smooth uniform cocoa-taupe brown PVC sampled directly from the user's reference photo
  ctx.fillStyle = '#937059';
  ctx.fillRect(0, 0, 256, 256);

  // Ultra-soft seamless tonal mottling (no stripes, no lines — natural smooth polymer feel)
  for (let i = 0; i < 36; i++) {
    const cx = rand() * 256;
    const cy = rand() * 256;
    const r = 18 + rand() * 38;
    const grad = ctx.createRadialGradient(cx, cy, 2, cx, cy, r);
    const col = rand() > 0.5 ? 'rgba(182, 152, 130, 0.032)' : 'rgba(98, 70, 52, 0.032)';
    grad.addColorStop(0, col);
    grad.addColorStop(1, 'rgba(147, 112, 89, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
  }

  return configureTexture(c, true, maxAniso, 1, 1);
}

/**
 * Loads the photographic PVC pipe texture (`public/assets/pvc-texture.jpg`) rotated 90° so the
 * longitudinal extrusion streaks & scratches align along the cylinder length (V axis) while the
 * circumference maps around U. Pre-fills with the legacy procedural PVC texture until loaded.
 */
function createPvcTexture(maxAniso: number): THREE.CanvasTexture {
  if (!USE_PHOTO_PVC_TEXTURE) {
    return generatePvcTexture(maxAniso);
  }

  // Power-of-two canvas (512x1024) matching the 90°-rotated 1024x438 photo for crisp mipmaps & anisotropy
  const [c, ctx] = createCanvas(512, 1024);

  // Immediate fallback fill using the saved legacy procedural PVC color so pipes never flash white while loading
  ctx.fillStyle = '#937059';
  ctx.fillRect(0, 0, c.width, c.height);

  const tex = configureTexture(c, true, maxAniso, 1, 1);
  // MirroredRepeatWrapping softens the cylindrical seam where U=0 meets U=1
  tex.wrapS = THREE.MirroredRepeatWrapping;
  tex.wrapT = THREE.MirroredRepeatWrapping;

  const baseUrl =
    (import.meta as unknown as { env?: { BASE_URL?: string } }).env?.BASE_URL ?? '/';
  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.onload = () => {
    ctx.save();
    // Rotate 90° clockwise: horizontal 1024px pipe length -> vertical V axis; 438px circumference -> horizontal U axis
    ctx.translate(c.width, 0);
    ctx.rotate(Math.PI / 2);
    ctx.drawImage(img, 0, 0, c.height, c.width);
    ctx.restore();
    tex.needsUpdate = true;
  };
  img.onerror = () => {
    console.warn('[textures] Failed to load assets/pvc-texture.jpg — keeping legacy procedural PVC texture.');
  };
  img.src = `${baseUrl}assets/pvc-texture.jpg`;

  return tex;
}

/** Matte black vinyl electrical tape wrapped diagonal ridges */
function generateTapeTexture(maxAniso: number): THREE.CanvasTexture {
  const [c, ctx] = createCanvas(256, 256);
  ctx.fillStyle = '#17191c';
  ctx.fillRect(0, 0, 256, 256);

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.06)';
  ctx.lineWidth = 3;
  for (let y = -64; y < 320; y += 26) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(256, y + 36);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(0, 0, 0, 0.45)';
    ctx.beginPath();
    ctx.moveTo(0, y + 3);
    ctx.lineTo(256, y + 39);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.06)';
  }

  return configureTexture(c, true, maxAniso, 1, 2);
}

/** Pure white blank paper texture for sheets, cut strips, and completely white paper cone darts */
function generatePaperTexture(maxAniso: number): THREE.CanvasTexture {
  const [c, ctx] = createCanvas(256, 256);
  const rand = seededRand(5519);

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 650; i++) {
    const x = rand() * 256;
    const y = rand() * 256;
    ctx.fillStyle = rand() > 0.5 ? 'rgba(244, 245, 247, 0.35)' : 'rgba(235, 237, 240, 0.22)';
    ctx.fillRect(x, y, 2, 2);
  }
  ctx.fillStyle = 'rgba(218, 222, 226, 0.25)';
  ctx.fillRect(126, 0, 2, 256);

  return configureTexture(c, true, maxAniso, 1, 1);
}

/** Weathered wooden crate texture for crafting workbenches */
function generateCrateTexture(maxAniso: number): THREE.CanvasTexture {
  const [c, ctx] = createCanvas(256, 256);
  ctx.fillStyle = '#7e5a39';
  ctx.fillRect(0, 0, 256, 256);

  for (let y = 0; y < 256; y += 42) {
    ctx.fillStyle = y % 84 === 0 ? '#775333' : '#855f3c';
    ctx.fillRect(0, y, 256, 40);
    ctx.fillStyle = '#47301b';
    ctx.fillRect(0, y + 40, 256, 2);
  }
  ctx.strokeStyle = '#5c3f24';
  ctx.lineWidth = 22;
  ctx.strokeRect(11, 11, 234, 234);

  ctx.beginPath();
  ctx.moveTo(18, 18);
  ctx.lineTo(238, 238);
  ctx.lineWidth = 16;
  ctx.stroke();

  return configureTexture(c, true, maxAniso, 1, 1);
}

/** Clean horizontal walnut/oak wood plank texture for hollow loot supply chests ("Baús") */
function generateChestTexture(maxAniso: number): THREE.CanvasTexture {
  const [c, ctx] = createCanvas(256, 256);
  const rand = seededRand(3391);
  ctx.fillStyle = '#7c4d2b';
  ctx.fillRect(0, 0, 256, 256);

  const plankShades = ['#8b5630', '#794926', '#975f37', '#6f4222', '#87532e', '#754625'];
  const plankH = 42;
  for (let i = 0; i < 7; i++) {
    const y = i * plankH;
    ctx.fillStyle = plankShades[i % plankShades.length];
    ctx.fillRect(0, y, 256, plankH - 3);

    // Subtle horizontal wood grain streaks
    for (let g = 0; g < 8; g++) {
      const gy = y + 3 + rand() * (plankH - 9);
      ctx.fillStyle = rand() > 0.5 ? 'rgba(255, 224, 185, 0.07)' : 'rgba(38, 18, 6, 0.11)';
      ctx.fillRect(0, gy, 256, 1.5 + rand() * 2);
    }

    // Crisp dark plank groove seam
    ctx.fillStyle = '#331c0d';
    ctx.fillRect(0, y + plankH - 3, 256, 3);
  }

  return configureTexture(c, true, maxAniso, 1, 1);
}

/** 4 goofy / funny cartoon face textures for roaming balloons in Modo Livre */
function generateBalloonFaceTextures(maxAniso: number): THREE.CanvasTexture[] {
  const palette: { bg: string; variant: number }[] = [
    { bg: '#ef4444', variant: 0 }, // Goofy tongue-out red balloon
    { bg: '#f59e0b', variant: 1 }, // Bucktooth cheeky amber balloon
    { bg: '#a855f7', variant: 2 }, // Dizzy spiral-eyes purple balloon (reserves green for VANT!)
    { bg: '#3b82f6', variant: 3 }, // Wink & silly grin blue balloon
  ];

  return palette.map(({ bg, variant }) => {
    const [c, ctx] = createCanvas(256, 256);
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 256, 256);

    // Subtle balloon highlight gradient
    const sheen = ctx.createRadialGradient(90, 78, 8, 128, 128, 140);
    sheen.addColorStop(0, 'rgba(255,255,255,0.28)');
    sheen.addColorStop(0.6, 'rgba(255,255,255,0)');
    sheen.addColorStop(1, 'rgba(0,0,0,0.18)');
    ctx.fillStyle = sheen;
    ctx.fillRect(0, 0, 256, 256);

    // Face sits centered around UV (0.5, 0.48) -> front of sphere
    const cx = 128;
    const cy = 122;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    if (variant === 0) {
      // Crossed silly eyes + big grin + sticking-out pink tongue (each eye in its own path!)
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = '#18181b';
      ctx.lineWidth = 4;
      // Left eye
      ctx.beginPath();
      ctx.arc(cx - 24, cy - 16, 15, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Right eye
      ctx.beginPath();
      ctx.arc(cx + 24, cy - 12, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Pupils (separate paths)
      ctx.fillStyle = '#18181b';
      ctx.beginPath();
      ctx.arc(cx - 18, cy - 14, 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(cx + 18, cy - 12, 5.5, 0, Math.PI * 2);
      ctx.fill();

      // Pink silly tongue hanging ONLY below the smile arc (exact lip anchor points, zero overhang above!)
      const mouthCx = cx;
      const mouthCy = cy + 12;
      const mouthR = 25;
      const a1 = 0.2 * Math.PI;
      const a2 = 0.48 * Math.PI;
      const p1x = mouthCx + mouthR * Math.cos(a1);
      const p1y = mouthCy + mouthR * Math.sin(a1);
      const p2x = mouthCx + mouthR * Math.cos(a2);
      const p2y = mouthCy + mouthR * Math.sin(a2);
      const midA = (a1 + a2) * 0.5;
      const nx = Math.cos(midA);
      const ny = Math.sin(midA);

      ctx.fillStyle = '#fb7185';
      ctx.strokeStyle = '#18181b';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(p1x, p1y);
      ctx.bezierCurveTo(
        p1x + nx * 19,
        p1y + ny * 19,
        p2x + nx * 19,
        p2y + ny * 19,
        p2x,
        p2y,
      );
      ctx.arc(mouthCx, mouthCy, mouthR, a2, a1, true);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Subtle center crease inside the tongue
      ctx.beginPath();
      ctx.moveTo(mouthCx + (mouthR + 2) * nx, mouthCy + (mouthR + 2) * ny);
      ctx.lineTo(mouthCx + (mouthR + 10) * nx, mouthCy + (mouthR + 10) * ny);
      ctx.lineWidth = 2.2;
      ctx.stroke();

      // Wide cheeky mouth drawn cleanly on top so the tongue emerges naturally from under the lip
      ctx.beginPath();
      ctx.arc(mouthCx, mouthCy, mouthR, 0.12 * Math.PI, 0.88 * Math.PI);
      ctx.lineWidth = 5.5;
      ctx.stroke();
    } else if (variant === 1) {
      // Big surprised eyebrows + buckteeth grin (each eye isolated, teeth cleanly clipped inside mouth!)
      ctx.strokeStyle = '#18181b';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(cx - 38, cy - 36);
      ctx.lineTo(cx - 12, cy - 28);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx + 38, cy - 36);
      ctx.lineTo(cx + 12, cy - 28);
      ctx.stroke();

      ctx.fillStyle = '#ffffff';
      ctx.lineWidth = 4;
      // Left eye
      ctx.beginPath();
      ctx.ellipse(cx - 22, cy - 12, 13, 15, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Right eye
      ctx.beginPath();
      ctx.ellipse(cx + 22, cy - 12, 13, 15, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#18181b';
      ctx.beginPath();
      ctx.arc(cx - 20, cy - 9, 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(cx + 24, cy - 14, 5.5, 0, Math.PI * 2);
      ctx.fill();

      // Grin + two prominent white buckteeth neatly clipped INSIDE the mouth cavity
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy + 14, 24, 0, Math.PI);
      ctx.closePath();
      ctx.fillStyle = '#18181b';
      ctx.fill();
      ctx.clip();

      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = '#18181b';
      ctx.lineWidth = 2.5;
      ctx.fillRect(cx - 11, cy + 15, 10, 12);
      ctx.fillRect(cx + 1, cy + 15, 10, 12);
      ctx.strokeRect(cx - 11, cy + 15, 10, 12);
      ctx.strokeRect(cx + 1, cy + 15, 10, 12);
      ctx.restore();

      // Crisp mouth outline
      ctx.strokeStyle = '#18181b';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(cx, cy + 14, 24, 0, Math.PI);
      ctx.closePath();
      ctx.stroke();
    } else if (variant === 2) {
      // Goofy X-O eyes + squiggly mouth
      ctx.strokeStyle = '#18181b';
      ctx.lineWidth = 6;
      // Left X eye
      ctx.beginPath();
      ctx.moveTo(cx - 34, cy - 26);
      ctx.lineTo(cx - 12, cy - 4);
      ctx.moveTo(cx - 12, cy - 26);
      ctx.lineTo(cx - 34, cy - 4);
      ctx.stroke();
      // Right giant O eye
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(cx + 24, cy - 15, 16, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#18181b';
      ctx.beginPath();
      ctx.arc(cx + 24, cy - 15, 5, 0, Math.PI * 2);
      ctx.fill();

      // Wavy goofy mouth
      ctx.beginPath();
      ctx.moveTo(cx - 28, cy + 20);
      ctx.quadraticCurveTo(cx - 14, cy + 8, cx, cy + 20);
      ctx.quadraticCurveTo(cx + 14, cy + 32, cx + 28, cy + 18);
      ctx.lineWidth = 6;
      ctx.stroke();
    } else {
      // Cheeky wink + crooked smirk
      ctx.strokeStyle = '#18181b';
      ctx.lineWidth = 5;
      // Left winking arc
      ctx.beginPath();
      ctx.arc(cx - 22, cy - 12, 13, Math.PI * 1.1, Math.PI * 1.9);
      ctx.stroke();
      // Right wide eye
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(cx + 22, cy - 14, 15, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#18181b';
      ctx.beginPath();
      ctx.arc(cx + 19, cy - 14, 6.5, 0, Math.PI * 2);
      ctx.fill();

      // Crooked cheeky grin
      ctx.beginPath();
      ctx.moveTo(cx - 24, cy + 18);
      ctx.quadraticCurveTo(cx + 4, cy + 36, cx + 28, cy + 10);
      ctx.lineWidth = 6;
      ctx.stroke();
    }

    const tex = configureTexture(c, true, maxAniso, 1, 1);
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    return tex;
  });
}

/** Special VANT neon-green balloon with an unmistakable crazy/maniacal cartoon face */
function generateVantBalloonFaceTexture(maxAniso: number): THREE.CanvasTexture {
  const [c, ctx] = createCanvas(256, 256);

  // Vivid radioactive-green latex base
  ctx.fillStyle = '#16a34a';
  ctx.fillRect(0, 0, 256, 256);

  // Bright lime radial glow for instant visibility across the maze
  const sheen = ctx.createRadialGradient(96, 82, 10, 128, 128, 148);
  sheen.addColorStop(0, '#bef264');
  sheen.addColorStop(0.32, '#4ade80');
  sheen.addColorStop(0.72, '#16a34a');
  sheen.addColorStop(1, '#14532d');
  ctx.fillStyle = sheen;
  ctx.fillRect(0, 0, 256, 256);

  // Subtle radar ring accent around the face
  const cx = 128;
  const cy = 124;
  ctx.strokeStyle = 'rgba(220, 252, 231, 0.35)';
  ctx.lineWidth = 2.5;
  ctx.setLineDash([8, 6]);
  ctx.beginPath();
  ctx.arc(cx, cy, 74, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Wild asymmetrical crazy eyebrows
  ctx.strokeStyle = '#052e16';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(cx - 46, cy - 42);
  ctx.lineTo(cx - 10, cy - 28);
  ctx.moveTo(cx + 46, cy - 30);
  ctx.lineTo(cx + 12, cy - 44);
  ctx.stroke();

  // Giant bulging left eye (huge white sclera + bloodshot/crazy spiral + pinpoint pupil)
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#09090b';
  ctx.lineWidth = 4.5;
  ctx.beginPath();
  ctx.arc(cx - 25, cy - 12, 21, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Crazy spiral ring inside left eye
  ctx.strokeStyle = '#dc2626';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  for (let a = 0; a < Math.PI * 3.8; a += 0.25) {
    const r = 3 + a * 1.25;
    const sx = cx - 25 + Math.cos(a) * r;
    const sy = cy - 12 + Math.sin(a) * r;
    if (a === 0) ctx.moveTo(sx, sy);
    else ctx.lineTo(sx, sy);
  }
  ctx.stroke();

  ctx.fillStyle = '#09090b';
  ctx.beginPath();
  ctx.arc(cx - 25, cy - 12, 4.5, 0, Math.PI * 2);
  ctx.fill();

  // Smaller twitchy wide-open right eye with off-center crazy pupil
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#09090b';
  ctx.lineWidth = 4.5;
  ctx.beginPath();
  ctx.arc(cx + 25, cy - 16, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#09090b';
  ctx.beginPath();
  ctx.arc(cx + 28, cy - 19, 3.8, 0, Math.PI * 2);
  ctx.fill();

  // Huge maniacal jagged toothy grin
  ctx.fillStyle = '#18181b';
  ctx.strokeStyle = '#09090b';
  ctx.lineWidth = 4.5;
  ctx.beginPath();
  ctx.moveTo(cx - 44, cy + 12);
  ctx.quadraticCurveTo(cx, cy + 56, cx + 44, cy + 10);
  ctx.quadraticCurveTo(cx, cy + 26, cx - 44, cy + 12);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Jagged crazy white teeth inside the grin
  ctx.fillStyle = '#f8fafc';
  ctx.beginPath();
  ctx.moveTo(cx - 34, cy + 16);
  ctx.lineTo(cx - 26, cy + 31);
  ctx.lineTo(cx - 17, cy + 19);
  ctx.lineTo(cx - 7, cy + 36);
  ctx.lineTo(cx + 4, cy + 21);
  ctx.lineTo(cx + 15, cy + 35);
  ctx.lineTo(cx + 24, cy + 19);
  ctx.lineTo(cx + 34, cy + 29);
  ctx.lineTo(cx + 38, cy + 14);
  ctx.closePath();
  ctx.fill();

  const tex = configureTexture(c, true, maxAniso, 1, 1);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

/** Sunlit open-air daytime sky dome gradient + soft clouds */
function generateSkyTexture(maxAniso: number): THREE.CanvasTexture {
  const [c, ctx] = createCanvas(1024, 512);
  const rand = seededRand(9001);

  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0.0, '#2a6bb3');
  grad.addColorStop(0.32, '#5a9bd4');
  grad.addColorStop(0.56, '#9fc7e4');
  grad.addColorStop(0.74, '#d9e7ee');
  grad.addColorStop(1.0, '#c6d1cf');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1024, 512);

  const sunGrad = ctx.createRadialGradient(260, 150, 8, 260, 150, 160);
  sunGrad.addColorStop(0, 'rgba(255, 252, 235, 0.95)');
  sunGrad.addColorStop(0.28, 'rgba(255, 240, 200, 0.45)');
  sunGrad.addColorStop(1, 'rgba(255, 240, 200, 0)');
  ctx.fillStyle = sunGrad;
  ctx.fillRect(0, 0, 1024, 512);

  for (let i = 0; i < 34; i++) {
    const cx = rand() * 1024;
    const cy = 70 + rand() * 195;
    const rw = 42 + rand() * 90;
    const rh = 14 + rand() * 26;
    const cGrad = ctx.createRadialGradient(cx, cy, rw * 0.1, cx, cy, rw);
    cGrad.addColorStop(0, 'rgba(255, 255, 255, 0.42)');
    cGrad.addColorStop(0.6, 'rgba(244, 248, 252, 0.16)');
    cGrad.addColorStop(1, 'rgba(244, 248, 252, 0)');
    ctx.save();
    ctx.scale(1, rh / rw);
    ctx.fillStyle = cGrad;
    ctx.beginPath();
    ctx.arc(cx, cy * (rw / rh), rw, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  return configureTexture(c, true, maxAniso, 1, 1);
}

/** Warm kraft corrugated cardboard face texture (no text, subtle kraft fibers & faint fluting) */
function generateCardboardTexture(maxAniso: number): THREE.CanvasTexture {
  const size = 256;
  const [c, ctx] = createCanvas(size, size);
  const rand = seededRand(8821);

  ctx.fillStyle = '#c59660';
  ctx.fillRect(0, 0, size, size);

  // Subtle vertical corrugation shadow lines beneath kraft liner
  for (let x = 0; x < size; x += 6) {
    ctx.fillStyle = 'rgba(92, 58, 28, 0.08)';
    ctx.fillRect(x, 0, 2, size);
    ctx.fillStyle = 'rgba(244, 214, 174, 0.06)';
    ctx.fillRect(x + 2, 0, 2, size);
  }

  // Recycled kraft paper speckles & organic fibers
  for (let i = 0; i < 650; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const dark = rand() > 0.35;
    ctx.fillStyle = dark ? 'rgba(72, 46, 22, 0.16)' : 'rgba(242, 216, 180, 0.14)';
    ctx.fillRect(x, y, 1 + rand() * 3, 1 + rand() * 1.6);
  }

  // Soft tonal variation patches
  for (let i = 0; i < 8; i++) {
    const px = rand() * size;
    const py = rand() * size;
    const pr = 24 + rand() * 44;
    const g = ctx.createRadialGradient(px, py, 2, px, py, pr);
    g.addColorStop(0, rand() > 0.5 ? 'rgba(110, 72, 34, 0.12)' : 'rgba(235, 200, 152, 0.12)');
    g.addColorStop(1, 'rgba(197, 150, 96, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(px, py, pr, 0, Math.PI * 2);
    ctx.fill();
  }

  return configureTexture(c, true, maxAniso, 1, 1);
}

/** Corrugated cardboard cut edge (zig-zag fluted inner cavities between kraft liners) */
function generateCardboardEdgeTexture(maxAniso: number): THREE.CanvasTexture {
  const w = 256;
  const h = 64;
  const [c, ctx] = createCanvas(w, h);

  // Outer kraft liner borders
  ctx.fillStyle = '#ad7c48';
  ctx.fillRect(0, 0, w, h);

  // Dark corrugated interior strip
  ctx.fillStyle = '#53351c';
  ctx.fillRect(0, 10, w, h - 20);

  // Alternating corrugated wave flute triangles
  ctx.strokeStyle = '#c89a64';
  ctx.lineWidth = 4;
  ctx.beginPath();
  const step = 12;
  for (let x = 0; x <= w + step; x += step) {
    const top = ((x / step) | 0) % 2 === 0;
    const y = top ? 14 : h - 14;
    if (x === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();

  return configureTexture(c, true, maxAniso, 6, 1);
}

/** Soft radial dust / blow-puff cloud sprite */
function generatePuffSprite(): THREE.CanvasTexture {
  const [c, ctx] = createCanvas(64, 64);
  const grad = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
  grad.addColorStop(0, 'rgba(255, 255, 255, 0.95)');
  grad.addColorStop(0.45, 'rgba(240, 246, 252, 0.5)');
  grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/** Architectural poured concrete wall texture + bump with panel formwork seams & tie-rod holes (Modo Latas) */
function generateConcreteWallTextures(maxAniso: number): {
  map: THREE.CanvasTexture;
  bump: THREE.CanvasTexture;
} {
  const size = 512;
  const [c, ctx] = createCanvas(size, size);
  const [bc, bctx] = createCanvas(size, size);
  const rand = seededRand(8419);

  // Neutral raw concrete grey
  ctx.fillStyle = '#929593';
  ctx.fillRect(0, 0, size, size);
  bctx.fillStyle = '#909090';
  bctx.fillRect(0, 0, size, size);

  // Subtle horizontal formwork board tonal bands
  const panelsY = 4;
  const panelsX = 2;
  const ph = size / panelsY;
  const pw = size / panelsX;

  for (let r = 0; r < panelsY; r++) {
    for (let col = 0; col < panelsX; col++) {
      const shade = 136 + Math.floor(rand() * 20);
      const warm = Math.floor(rand() * 6) - 2;
      ctx.fillStyle = `rgb(${shade + warm}, ${shade + 1}, ${shade - 2})`;
      ctx.fillRect(col * pw, r * ph, pw, ph);

      const bVal = 138 + Math.floor(rand() * 22);
      bctx.fillStyle = `rgb(${bVal},${bVal},${bVal})`;
      bctx.fillRect(col * pw + 2, r * ph + 2, pw - 4, ph - 4);
    }
  }

  // Broad weathered concrete clouds & vertical rain streaks
  for (let i = 0; i < 48; i++) {
    const px = rand() * size;
    const py = rand() * size;
    const pr = 28 + rand() * 75;
    const dark = rand() < 0.52;
    const grad = ctx.createRadialGradient(px, py, pr * 0.1, px, py, pr);
    grad.addColorStop(0, dark ? 'rgba(60, 62, 60, 0.16)' : 'rgba(220, 222, 218, 0.14)');
    grad.addColorStop(1, 'rgba(146, 149, 147, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(px, py, pr, 0, Math.PI * 2);
    ctx.fill();
  }

  for (let i = 0; i < 28; i++) {
    const sx = rand() * size;
    const sy = rand() * size * 0.5;
    const sh = 90 + rand() * 240;
    const grad = ctx.createLinearGradient(sx, sy, sx, sy + sh);
    grad.addColorStop(0, 'rgba(52, 54, 52, 0.18)');
    grad.addColorStop(1, 'rgba(52, 54, 52, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(sx, sy, 2 + rand() * 6, sh);
  }

  // Fine aggregate grit
  for (let i = 0; i < 3600; i++) {
    const gx = rand() * size;
    const gy = rand() * size;
    const gSize = 1 + rand() * 2.2;
    const dark = rand() < 0.55;
    ctx.fillStyle = dark ? 'rgba(42, 44, 44, 0.14)' : 'rgba(235, 236, 232, 0.12)';
    ctx.fillRect(gx, gy, gSize, gSize);
    bctx.fillStyle = dark ? 'rgba(90, 90, 90, 0.25)' : 'rgba(195, 195, 195, 0.25)';
    bctx.fillRect(gx, gy, gSize, gSize);
  }

  // Formwork panel seams + recessed tie-rod bolt holes
  ctx.strokeStyle = 'rgba(44, 46, 46, 0.55)';
  ctx.lineWidth = 2.5;
  bctx.strokeStyle = '#383838';
  bctx.lineWidth = 3;
  for (let r = 0; r <= panelsY; r++) {
    const y = r * ph;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(size, y);
    ctx.stroke();
    bctx.beginPath();
    bctx.moveTo(0, y);
    bctx.lineTo(size, y);
    bctx.stroke();
  }
  for (let col = 0; col <= panelsX; col++) {
    const x = col * pw;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, size);
    ctx.stroke();
    bctx.beginPath();
    bctx.moveTo(x, 0);
    bctx.lineTo(x, size);
    bctx.stroke();
  }

  for (let r = 0; r < panelsY; r++) {
    for (let col = 0; col < panelsX; col++) {
      for (const fx of [0.22, 0.78]) {
        const hx = col * pw + pw * fx;
        const hy = r * ph + ph * 0.5;
        ctx.fillStyle = 'rgba(38, 40, 40, 0.65)';
        ctx.beginPath();
        ctx.arc(hx, hy, 4.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(215, 218, 214, 0.32)';
        ctx.lineWidth = 1.2;
        ctx.stroke();

        bctx.fillStyle = '#242424';
        bctx.beginPath();
        bctx.arc(hx, hy, 4.5, 0, Math.PI * 2);
        bctx.fill();
      }
    }
  }

  return {
    map: configureTexture(c, true, maxAniso, 1, 1),
    bump: configureTexture(bc, false, maxAniso, 1, 1),
  };
}

/** Smooth raw poured concrete texture for structural pillars & top ring beams (no ceramic-like seams, minimal pinholes) */
function generateConcretePillarTextures(maxAniso: number): {
  map: THREE.CanvasTexture;
  bump: THREE.CanvasTexture;
} {
  const size = 512;
  const [c, ctx] = createCanvas(size, size);
  const [bc, bctx] = createCanvas(size, size);
  const rand = seededRand(61423);

  // Clean uniform poured cement base matching raw reinforced concrete
  ctx.fillStyle = '#bab8b2';
  ctx.fillRect(0, 0, size, size);
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, size, size);

  // Very soft, seamless cloudy curing mottling (continuous in both X and Y so vertical & horizontal beams flow together!)
  for (let i = 0; i < 64; i++) {
    const px = rand() * size;
    const py = rand() * size;
    const pr = 28 + rand() * 72;
    const dark = rand() > 0.48;
    for (const ox of [-size, 0, size]) {
      for (const oy of [-size, 0, size]) {
        const cx = px + ox;
        const cy = py + oy;
        if (cx + pr < 0 || cx - pr > size || cy + pr < 0 || cy - pr > size) continue;
        const g = ctx.createRadialGradient(cx, cy, 2, cx, cy, pr);
        g.addColorStop(0, dark ? 'rgba(104,102,96,0.12)' : 'rgba(232,230,224,0.11)');
        g.addColorStop(1, 'rgba(184,182,176,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(cx, cy, pr, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  // Fine mineral sand grain & only very subtle, sparse micro-pores (no distracting dark dots)
  for (let i = 0; i < 2400; i++) {
    const nx = rand() * size;
    const ny = rand() * size;
    const isPore = rand() < 0.012;
    if (isPore) {
      const r = 0.8 + rand() * 1.1;
      ctx.fillStyle = 'rgba(82, 80, 76, 0.22)';
      ctx.beginPath();
      ctx.arc(nx, ny, r, 0, Math.PI * 2);
      ctx.fill();
      bctx.fillStyle = '#585858';
      bctx.beginPath();
      bctx.arc(nx, ny, r, 0, Math.PI * 2);
      bctx.fill();
    } else {
      const a = 0.045 + rand() * 0.055;
      ctx.fillStyle = rand() > 0.5 ? `rgba(52,50,46,${a})` : `rgba(242,240,236,${a})`;
      ctx.fillRect(nx, ny, 2, 2);
      bctx.fillStyle = rand() > 0.5 ? 'rgba(108,108,108,0.18)' : 'rgba(148,148,148,0.18)';
      bctx.fillRect(nx, ny, 2, 2);
    }
  }

  return {
    map: configureTexture(c, true, maxAniso, 1, 1),
    bump: configureTexture(bc, false, maxAniso, 1, 1),
  };
}

/** Ribbed oxidized construction steel rebar ("vergalhão") texture + bump map */
function generateRebarTextures(maxAniso: number): {
  map: THREE.CanvasTexture;
  bump: THREE.CanvasTexture;
} {
  const size = 256;
  const [c, ctx] = createCanvas(size, size);
  const [bc, bctx] = createCanvas(size, size);
  const rand = seededRand(88317);

  ctx.fillStyle = '#4a3d36';
  ctx.fillRect(0, 0, size, size);
  bctx.fillStyle = '#555555';
  bctx.fillRect(0, 0, size, size);

  // Diagonal raised steel ribs
  const ribSpacing = 16;
  for (let y = -size; y < size * 2; y += ribSpacing) {
    ctx.strokeStyle = 'rgba(98, 72, 56, 0.55)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(size, y + 36);
    ctx.stroke();

    bctx.strokeStyle = '#d8d8d8';
    bctx.lineWidth = 4;
    bctx.beginPath();
    bctx.moveTo(0, y);
    bctx.lineTo(size, y + 36);
    bctx.stroke();
  }

  // Subtle rust mottling & dark mill-scale speckles
  for (let i = 0; i < 420; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 1.5 + rand() * 5;
    ctx.fillStyle =
      rand() < 0.48 ? 'rgba(138, 74, 38, 0.24)' : 'rgba(34, 32, 30, 0.26)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  return {
    map: configureTexture(c, true, maxAniso, 1, 3),
    bump: configureTexture(bc, false, maxAniso, 1, 3),
  };
}

/** Simple stylized construction pine wood plank texture for boarded-up exterior windows */
function generateWoodPlankTextures(maxAniso: number): {
  map: THREE.CanvasTexture;
  bump: THREE.CanvasTexture;
} {
  const w = 512;
  const h = 128;
  const [c, ctx] = createCanvas(w, h);
  const [bc, bctx] = createCanvas(w, h);
  const rand = seededRand(33791);

  // Warm raw construction pine wood base
  const baseGrad = ctx.createLinearGradient(0, 0, 0, h);
  baseGrad.addColorStop(0, '#a87d4c');
  baseGrad.addColorStop(0.5, '#ba8f5c');
  baseGrad.addColorStop(1, '#966c3e');
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, w, h);

  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, w, h);

  // Clean horizontal wood grain lines
  for (let i = 0; i < 42; i++) {
    const y = rand() * h;
    const thick = 1 + rand() * 3.2;
    const dark = rand() > 0.35;
    ctx.strokeStyle = dark
      ? `rgba(74, 48, 22, ${0.14 + rand() * 0.18})`
      : `rgba(226, 194, 146, ${0.12 + rand() * 0.14})`;
    ctx.lineWidth = thick;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.bezierCurveTo(
      w * 0.33,
      y + (rand() - 0.5) * 9,
      w * 0.66,
      y + (rand() - 0.5) * 9,
      w,
      y + (rand() - 0.5) * 5,
    );
    ctx.stroke();

    bctx.strokeStyle = dark ? 'rgba(95,95,95,0.4)' : 'rgba(160,160,160,0.35)';
    bctx.lineWidth = thick;
    bctx.stroke();
  }

  // 2 subtle wood knots
  for (let k = 0; k < 2; k++) {
    const kx = 90 + rand() * (w - 180);
    const ky = 28 + rand() * (h - 56);
    const rx = 14 + rand() * 14;
    const ry = 6 + rand() * 6;
    const g = ctx.createRadialGradient(kx, ky, 1, kx, ky, rx);
    g.addColorStop(0, 'rgba(62, 38, 16, 0.55)');
    g.addColorStop(0.6, 'rgba(90, 58, 28, 0.25)');
    g.addColorStop(1, 'rgba(90, 58, 28, 0)');
    ctx.save();
    ctx.translate(kx, ky);
    ctx.scale(1, ry / rx);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, rx, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Slight darkened edge outline so individual nailed planks read crisply against brick & sky
  ctx.strokeStyle = 'rgba(54, 34, 16, 0.42)';
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, w - 4, h - 4);

  return {
    map: configureTexture(c, true, maxAniso, 1, 1),
    bump: configureTexture(bc, false, maxAniso, 1, 1),
  };
}

function generateConstructionPileTextures(maxAniso: number) {
  // 1. Golden-ochre construction sand
  const sandRand = seededRand(8101);
  const [sc, sctx] = createCanvas(256, 256);
  const [sbc, sbctx] = createCanvas(256, 256);
  sctx.fillStyle = '#c49652';
  sctx.fillRect(0, 0, 256, 256);
  sbctx.fillStyle = '#808080';
  sbctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 4200; i++) {
    const x = sandRand() * 256;
    const y = sandRand() * 256;
    const r = 0.8 + sandRand() * 2.1;
    const shade = sandRand();
    sctx.fillStyle =
      shade > 0.65
        ? 'rgba(228,192,126,0.34)'
        : shade > 0.3
          ? 'rgba(176,130,68,0.32)'
          : 'rgba(128,88,42,0.28)';
    sctx.beginPath();
    sctx.arc(x, y, r, 0, Math.PI * 2);
    sctx.fill();
    const bVal = Math.floor(105 + shade * 110);
    sbctx.fillStyle = `rgb(${bVal},${bVal},${bVal})`;
    sbctx.fillRect(x, y, r + 0.5, r + 0.5);
  }

  // 2. River pebble / gravel mix (warm tan, brown, grey)
  const pebRand = seededRand(8202);
  const [pc, pctx] = createCanvas(256, 256);
  const [pbc, pbctx] = createCanvas(256, 256);
  pctx.fillStyle = '#4c4338';
  pctx.fillRect(0, 0, 256, 256);
  pbctx.fillStyle = '#303030';
  pbctx.fillRect(0, 0, 256, 256);
  const pebblePalette = ['#9e8970', '#847462', '#b59d7e', '#6f665d', '#a9875b', '#7b7874'];
  for (let i = 0; i < 380; i++) {
    const x = pebRand() * 256;
    const y = pebRand() * 256;
    const rx = 4 + pebRand() * 7;
    const ry = 3 + pebRand() * 5.5;
    const rot = pebRand() * Math.PI;
    const col = pebblePalette[Math.floor(pebRand() * pebblePalette.length)];
    for (const ox of [-256, 0, 256]) {
      for (const oy of [-256, 0, 256]) {
        if (x + ox < -16 || x + ox > 272 || y + oy < -16 || y + oy > 272) continue;
        pctx.save();
        pctx.translate(x + ox, y + oy);
        pctx.rotate(rot);
        pctx.fillStyle = col;
        pctx.beginPath();
        pctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
        pctx.fill();
        pctx.strokeStyle = 'rgba(30,25,20,0.45)';
        pctx.lineWidth = 1;
        pctx.stroke();
        pctx.fillStyle = 'rgba(255,245,230,0.16)';
        pctx.beginPath();
        pctx.ellipse(-rx * 0.22, -ry * 0.24, rx * 0.45, ry * 0.35, 0, 0, Math.PI * 2);
        pctx.fill();
        pctx.restore();

        pbctx.save();
        pbctx.translate(x + ox, y + oy);
        pbctx.rotate(rot);
        const bv = Math.floor(155 + pebRand() * 85);
        pbctx.fillStyle = `rgb(${bv},${bv},${bv})`;
        pbctx.beginPath();
        pbctx.ellipse(0, 0, rx * 0.92, ry * 0.92, 0, 0, Math.PI * 2);
        pbctx.fill();
        pbctx.restore();
      }
    }
  }

  // 3. Dry cement/sand volcano ring
  const cemRand = seededRand(8303);
  const [cc, cctx] = createCanvas(256, 256);
  const [cbc, cbctx] = createCanvas(256, 256);
  cctx.fillStyle = '#9b9e9a';
  cctx.fillRect(0, 0, 256, 256);
  cbctx.fillStyle = '#808080';
  cbctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 3600; i++) {
    const x = cemRand() * 256;
    const y = cemRand() * 256;
    const s = 1 + cemRand() * 2.5;
    const v = cemRand();
    cctx.fillStyle =
      v > 0.6
        ? 'rgba(210,214,208,0.28)'
        : v > 0.25
          ? 'rgba(130,134,128,0.28)'
          : 'rgba(92,95,90,0.25)';
    cctx.fillRect(x, y, s, s);
    const bv = Math.floor(95 + v * 125);
    cbctx.fillStyle = `rgb(${bv},${bv},${bv})`;
    cbctx.fillRect(x, y, s, s);
  }

  // 4. Wet cement mortar crater pool
  const wetRand = seededRand(8404);
  const [wc, wctx] = createCanvas(256, 256);
  const radGrad = wctx.createRadialGradient(128, 128, 12, 128, 128, 128);
  radGrad.addColorStop(0, '#787d76');
  radGrad.addColorStop(0.7, '#6b7069');
  radGrad.addColorStop(1, '#585c56');
  wctx.fillStyle = radGrad;
  wctx.fillRect(0, 0, 256, 256);
  for (let r = 18; r < 120; r += 11) {
    wctx.strokeStyle = 'rgba(185,192,182,0.12)';
    wctx.lineWidth = 2 + wetRand() * 2;
    wctx.beginPath();
    wctx.arc(128 + (wetRand() - 0.5) * 8, 128 + (wetRand() - 0.5) * 8, r, 0, Math.PI * 2);
    wctx.stroke();
  }
  for (let i = 0; i < 650; i++) {
    wctx.fillStyle = wetRand() > 0.5 ? 'rgba(210,215,205,0.08)' : 'rgba(40,44,40,0.08)';
    wctx.fillRect(wetRand() * 256, wetRand() * 256, 2, 2);
  }

  return {
    sandMap: configureTexture(sc, true, maxAniso, 2, 2),
    sandBump: configureTexture(sbc, false, maxAniso, 2, 2),
    pebbleMap: configureTexture(pc, true, maxAniso, 2, 2),
    pebbleBump: configureTexture(pbc, false, maxAniso, 2, 2),
    cementDryMap: configureTexture(cc, true, maxAniso, 2, 2),
    cementDryBump: configureTexture(cbc, false, maxAniso, 2, 2),
    wetCementMap: configureTexture(wc, true, maxAniso, 1, 1),
  };
}

export function createProceduralTextures(maxAnisotropy: number): ProceduralTextures {
  const wall = generateWallTextures(maxAnisotropy);
  const redBrick = createRedBrickTextures(maxAnisotropy);
  const floor = generateFloorTextures(maxAnisotropy);
  const concreteFloor = createConcreteFloorTextures(maxAnisotropy);
  const concreteWall = generateConcreteWallTextures(maxAnisotropy);
  const concretePillar = generateConcretePillarTextures(maxAnisotropy);
  const rebar = generateRebarTextures(maxAnisotropy);
  const woodPlank = generateWoodPlankTextures(maxAnisotropy);
  const constructionPiles = generateConstructionPileTextures(maxAnisotropy);
  const targetMap = generateTargetTexture(maxAnisotropy, ['#c82323', '#d42626', '#d92121', '#e01b1b']);
  const targetMapMedium = generateTargetTexture(maxAnisotropy, ['#15803d', '#16a34a', '#22c55e', '#16a34a']);
  const targetMapSmall = generateTargetTexture(maxAnisotropy, ['#1d4ed8', '#2563eb', '#3b82f6', '#2563eb']);
  const pvcMap = createPvcTexture(maxAnisotropy);
  const tapeMap = generateTapeTexture(maxAnisotropy);
  const paperMap = generatePaperTexture(maxAnisotropy);
  const cardboardMap = generateCardboardTexture(maxAnisotropy);
  const cardboardEdgeMap = generateCardboardEdgeTexture(maxAnisotropy);
  const crateMap = generateCrateTexture(maxAnisotropy);
  const chestMap = generateChestTexture(maxAnisotropy);
  const balloonFaceMaps = generateBalloonFaceTextures(maxAnisotropy);
  const vantBalloonFaceMap = generateVantBalloonFaceTexture(maxAnisotropy);
  const skyMap = generateSkyTexture(maxAnisotropy);
  const puffSprite = generatePuffSprite();

  const all = [
    wall.map,
    wall.bump,
    redBrick.map,
    redBrick.bump,
    ...(redBrick.normal ? [redBrick.normal] : []),
    ...(redBrick.roughness ? [redBrick.roughness] : []),
    ...(redBrick.variants
      ? redBrick.variants.flatMap((v) => (v.roughness ? [v.map, v.normal, v.roughness] : [v.map, v.normal]))
      : []),
    floor.map,
    floor.bump,
    concreteFloor.map,
    concreteFloor.bump,
    ...(concreteFloor.normal ? [concreteFloor.normal] : []),
    ...(concreteFloor.roughness ? [concreteFloor.roughness] : []),
    concreteWall.map,
    concreteWall.bump,
    concretePillar.map,
    concretePillar.bump,
    rebar.map,
    rebar.bump,
    woodPlank.map,
    woodPlank.bump,
    constructionPiles.sandMap,
    constructionPiles.sandBump,
    constructionPiles.pebbleMap,
    constructionPiles.pebbleBump,
    constructionPiles.cementDryMap,
    constructionPiles.cementDryBump,
    constructionPiles.wetCementMap,
    targetMap,
    targetMapMedium,
    targetMapSmall,
    pvcMap,
    tapeMap,
    paperMap,
    cardboardMap,
    cardboardEdgeMap,
    crateMap,
    chestMap,
    ...balloonFaceMaps,
    vantBalloonFaceMap,
    skyMap,
    puffSprite,
  ];

  return {
    wallMap: wall.map,
    wallBump: wall.bump,
    redBrickMap: redBrick.map,
    redBrickBump: redBrick.bump,
    redBrickNormal: redBrick.normal,
    redBrickRoughness: redBrick.roughness,
    redBrickVariants: redBrick.variants,
    floorMap: floor.map,
    floorBump: floor.bump,
    concreteFloorMap: concreteFloor.map,
    concreteFloorBump: concreteFloor.bump,
    concreteFloorNormal: concreteFloor.normal,
    concreteFloorRoughness: concreteFloor.roughness,
    concreteWallMap: concreteWall.map,
    concreteWallBump: concreteWall.bump,
    concretePillarMap: concretePillar.map,
    concretePillarBump: concretePillar.bump,
    rebarMap: rebar.map,
    rebarBump: rebar.bump,
    woodPlankMap: woodPlank.map,
    woodPlankBump: woodPlank.bump,
    sandPileMap: constructionPiles.sandMap,
    sandPileBump: constructionPiles.sandBump,
    pebblePileMap: constructionPiles.pebbleMap,
    pebblePileBump: constructionPiles.pebbleBump,
    cementDryMap: constructionPiles.cementDryMap,
    cementDryBump: constructionPiles.cementDryBump,
    wetCementMap: constructionPiles.wetCementMap,
    targetMap,
    targetMapMedium,
    targetMapSmall,
    pvcMap,
    tapeMap,
    paperMap,
    cardboardMap,
    cardboardEdgeMap,
    crateMap,
    chestMap,
    balloonFaceMaps,
    vantBalloonFaceMap,
    skyMap,
    puffSprite,
    dispose: () => {
      all.forEach((t) => t.dispose());
    },
  };
}
