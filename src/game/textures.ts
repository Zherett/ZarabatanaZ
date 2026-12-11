import * as THREE from 'three';

export interface ProceduralTextures {
  wallMap: THREE.CanvasTexture;
  wallBump: THREE.CanvasTexture;
  redBrickMap: THREE.CanvasTexture;
  redBrickBump: THREE.CanvasTexture;
  floorMap: THREE.CanvasTexture;
  floorBump: THREE.CanvasTexture;
  concreteFloorMap: THREE.CanvasTexture;
  concreteFloorBump: THREE.CanvasTexture;
  targetMap: THREE.CanvasTexture;
  pvcMap: THREE.CanvasTexture;
  tapeMap: THREE.CanvasTexture;
  paperMap: THREE.CanvasTexture;
  crateMap: THREE.CanvasTexture;
  chestMap: THREE.CanvasTexture;
  balloonFaceMaps: THREE.CanvasTexture[];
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
  tex.anisotropy = Math.min(maxAnisotropy, 8);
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

/** Authentic Brazilian red clay brick ("tijolo de barro vermelho") wall + mortar bump map (Modo Livre) */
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

/** Clean seamless poured concrete floor texture + subtle troweled bump (ZERO ceramic tile lines — Modo Livre) */
function generateConcreteFloorTextures(maxAniso: number): {
  map: THREE.CanvasTexture;
  bump: THREE.CanvasTexture;
} {
  const size = 512;
  const [c, ctx] = createCanvas(size, size);
  const [bc, bctx] = createCanvas(size, size);
  const rand = seededRand(6129);

  // Clean smooth matte cement grey
  ctx.fillStyle = '#aeb0ad';
  ctx.fillRect(0, 0, size, size);
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, size, size);

  // Soft seamless troweled cement cloud variations (wrapped cleanly across edges)
  for (let i = 0; i < 75; i++) {
    const cx = rand() * size;
    const cy = rand() * size;
    const r = 28 + rand() * 72;
    const light = rand() > 0.5;
    const col = light ? 'rgba(222, 224, 220, 0.11)' : 'rgba(116, 118, 114, 0.11)';

    for (const ox of [-size, 0, size]) {
      for (const oy of [-size, 0, size]) {
        const px = cx + ox;
        const py = cy + oy;
        if (px + r < 0 || px - r > size || py + r < 0 || py - r > size) continue;
        const grad = ctx.createRadialGradient(px, py, r * 0.1, px, py, r);
        grad.addColorStop(0, col);
        grad.addColorStop(1, 'rgba(174, 176, 173, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(px, py, r, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  // Fine mineral sand micro-speckle for authentic clean poured concrete
  for (let i = 0; i < 4200; i++) {
    const nx = rand() * size;
    const ny = rand() * size;
    const a = 0.03 + rand() * 0.045;
    ctx.fillStyle = rand() > 0.5 ? `rgba(60, 62, 58, ${a})` : `rgba(242, 244, 240, ${a})`;
    ctx.fillRect(nx, ny, 2, 2);

    const bVal = 114 + Math.floor(rand() * 28);
    bctx.fillStyle = `rgb(${bVal},${bVal},${bVal})`;
    bctx.fillRect(nx, ny, 2, 2);
  }

  return {
    map: configureTexture(c, true, maxAniso, 12, 12),
    bump: configureTexture(bc, false, maxAniso, 12, 12),
  };
}

/** Crisp concentric red & white bullseye floating target texture */
function generateTargetTexture(maxAniso: number): THREE.CanvasTexture {
  const size = 512;
  const [c, ctx] = createCanvas(size, size);
  const cx = size / 2;
  const cy = size / 2;
  const maxR = size * 0.49;

  ctx.fillStyle = '#f5f2ea';
  ctx.fillRect(0, 0, size, size);

  const rings: { radius: number; color: string }[] = [
    { radius: 1.0, color: '#c82323' },
    { radius: 0.84, color: '#f6f3ec' },
    { radius: 0.66, color: '#d42626' },
    { radius: 0.48, color: '#f6f3ec' },
    { radius: 0.30, color: '#d92121' },
    { radius: 0.14, color: '#f6f3ec' },
    { radius: 0.08, color: '#e01b1b' },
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
 * Clean, smooth satin-matte brown weldable PVC pipe texture matched closely to the real photo reference
 * (zero visible longitudinal stripe lines!).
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

/** Darker rich walnut/oak plank texture for loot supply chests ("Baús") */
function generateChestTexture(maxAniso: number): THREE.CanvasTexture {
  const [c, ctx] = createCanvas(256, 256);
  ctx.fillStyle = '#5e3b1f';
  ctx.fillRect(0, 0, 256, 256);

  for (let y = 0; y < 256; y += 32) {
    ctx.fillStyle = y % 64 === 0 ? '#694324' : '#57361c';
    ctx.fillRect(0, y, 256, 30);
    ctx.fillStyle = '#2d1a0c';
    ctx.fillRect(0, y + 30, 256, 2);
  }

  // Dark iron reinforcement edges
  ctx.strokeStyle = '#2c2f34';
  ctx.lineWidth = 16;
  ctx.strokeRect(8, 8, 240, 240);

  return configureTexture(c, true, maxAniso, 1, 1);
}

/** 4 goofy / funny cartoon face textures for roaming balloons in Modo Livre */
function generateBalloonFaceTextures(maxAniso: number): THREE.CanvasTexture[] {
  const palette: { bg: string; variant: number }[] = [
    { bg: '#ef4444', variant: 0 }, // Goofy tongue-out red balloon
    { bg: '#f59e0b', variant: 1 }, // Bucktooth cheeky amber balloon
    { bg: '#22c55e', variant: 2 }, // Dizzy spiral-eyes green balloon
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
      // Crossed silly eyes + big grin + sticking-out pink tongue
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = '#18181b';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(cx - 24, cy - 16, 15, 0, Math.PI * 2);
      ctx.arc(cx + 24, cy - 12, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#18181b';
      ctx.beginPath();
      ctx.arc(cx - 18, cy - 14, 6, 0, Math.PI * 2);
      ctx.arc(cx + 18, cy - 14, 6, 0, Math.PI * 2);
      ctx.fill();

      // Wide cheeky mouth
      ctx.beginPath();
      ctx.arc(cx, cy + 12, 26, 0.1 * Math.PI, 0.9 * Math.PI);
      ctx.lineWidth = 6;
      ctx.stroke();

      // Pink silly tongue poking out right side
      ctx.fillStyle = '#fb7185';
      ctx.beginPath();
      ctx.ellipse(cx + 14, cy + 36, 11, 14, 0.25, 0, Math.PI * 2);
      ctx.fill();
      ctx.lineWidth = 3.5;
      ctx.stroke();
    } else if (variant === 1) {
      // Big surprised eyebrows + buckteeth grin
      ctx.strokeStyle = '#18181b';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(cx - 38, cy - 36);
      ctx.lineTo(cx - 12, cy - 28);
      ctx.moveTo(cx + 38, cy - 36);
      ctx.lineTo(cx + 12, cy - 28);
      ctx.stroke();

      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.ellipse(cx - 22, cy - 12, 13, 16, 0, 0, Math.PI * 2);
      ctx.ellipse(cx + 22, cy - 12, 13, 16, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#18181b';
      ctx.beginPath();
      ctx.arc(cx - 20, cy - 8, 6, 0, Math.PI * 2);
      ctx.arc(cx + 24, cy - 14, 6, 0, Math.PI * 2);
      ctx.fill();

      // Grin + two prominent white buckteeth
      ctx.fillStyle = '#18181b';
      ctx.beginPath();
      ctx.arc(cx, cy + 14, 24, 0, Math.PI);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(cx - 12, cy + 14, 11, 13);
      ctx.fillRect(cx + 2, cy + 14, 11, 13);
      ctx.strokeRect(cx - 12, cy + 14, 11, 13);
      ctx.strokeRect(cx + 2, cy + 14, 11, 13);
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

export function createProceduralTextures(maxAnisotropy: number): ProceduralTextures {
  const wall = generateWallTextures(maxAnisotropy);
  const redBrick = generateRedBrickTextures(maxAnisotropy);
  const floor = generateFloorTextures(maxAnisotropy);
  const concreteFloor = generateConcreteFloorTextures(maxAnisotropy);
  const targetMap = generateTargetTexture(maxAnisotropy);
  const pvcMap = generatePvcTexture(maxAnisotropy);
  const tapeMap = generateTapeTexture(maxAnisotropy);
  const paperMap = generatePaperTexture(maxAnisotropy);
  const crateMap = generateCrateTexture(maxAnisotropy);
  const chestMap = generateChestTexture(maxAnisotropy);
  const balloonFaceMaps = generateBalloonFaceTextures(maxAnisotropy);
  const skyMap = generateSkyTexture(maxAnisotropy);
  const puffSprite = generatePuffSprite();

  const all = [
    wall.map,
    wall.bump,
    redBrick.map,
    redBrick.bump,
    floor.map,
    floor.bump,
    concreteFloor.map,
    concreteFloor.bump,
    targetMap,
    pvcMap,
    tapeMap,
    paperMap,
    crateMap,
    chestMap,
    ...balloonFaceMaps,
    skyMap,
    puffSprite,
  ];

  return {
    wallMap: wall.map,
    wallBump: wall.bump,
    redBrickMap: redBrick.map,
    redBrickBump: redBrick.bump,
    floorMap: floor.map,
    floorBump: floor.bump,
    concreteFloorMap: concreteFloor.map,
    concreteFloorBump: concreteFloor.bump,
    targetMap,
    pvcMap,
    tapeMap,
    paperMap,
    crateMap,
    chestMap,
    balloonFaceMaps,
    skyMap,
    puffSprite,
    dispose: () => {
      all.forEach((t) => t.dispose());
    },
  };
}
