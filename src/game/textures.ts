import * as THREE from 'three';

export interface ProceduralTextures {
  wallMap: THREE.CanvasTexture;
  wallBump: THREE.CanvasTexture;
  floorMap: THREE.CanvasTexture;
  floorBump: THREE.CanvasTexture;
  targetMap: THREE.CanvasTexture;
  pvcMap: THREE.CanvasTexture;
  tapeMap: THREE.CanvasTexture;
  paperMap: THREE.CanvasTexture;
  crateMap: THREE.CanvasTexture;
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

/** Weathered mossy brick & concrete labyrinth wall + bump map */
function generateWallTextures(maxAniso: number): { map: THREE.CanvasTexture; bump: THREE.CanvasTexture } {
  const size = 512;
  const [c, ctx] = createCanvas(size, size);
  const [bc, bctx] = createCanvas(size, size);
  const rand = seededRand(4207);

  // Base weathered mortar/concrete
  ctx.fillStyle = '#5c5851';
  ctx.fillRect(0, 0, size, size);
  bctx.fillStyle = '#303030';
  bctx.fillRect(0, 0, size, size);

  // Brick rows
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

      // Subtle warm-grey weathered masonry / terracotta-stone hues
      const baseLum = 92 + Math.floor(rand() * 34);
      const warmShift = Math.floor(rand() * 18) - 4;
      const red = Math.min(255, baseLum + warmShift + 10);
      const green = Math.min(255, baseLum + Math.floor(warmShift * 0.4));
      const blue = Math.max(0, baseLum - 12);

      ctx.fillStyle = `rgb(${red},${green},${blue})`;
      ctx.fillRect(x + mortar * 0.5, y + mortar * 0.5, w, h);

      // Stone surface mottling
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

      // Bump height for each stone block
      const bVal = 175 + Math.floor(rand() * 65);
      bctx.fillStyle = `rgb(${bVal},${bVal},${bVal})`;
      bctx.fillRect(x + mortar * 0.5 + 1, y + mortar * 0.5 + 1, w - 2, h - 2);
    }
  }

  // Concrete plaster patches over portions of the wall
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

  // Creeping moss & damp lichen near top & bottom seams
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

  // Subtle vertical rain streaks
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

  // Fine noise grain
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

/** Flagstone / cobblestone floor texture + bump map */
function generateFloorTextures(maxAniso: number): { map: THREE.CanvasTexture; bump: THREE.CanvasTexture } {
  const size = 512;
  const [c, ctx] = createCanvas(size, size);
  const [bc, bctx] = createCanvas(size, size);
  const rand = seededRand(8813);

  // Mossy dark grout base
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

      // Inner tile bevel highlight
      ctx.strokeStyle = 'rgba(230, 226, 215, 0.18)';
      ctx.lineWidth = 2;
      ctx.strokeRect(x + 2, y + 2, w - 4, h - 4);

      // Subtle cracks & speckles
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

  // Moss tufts along grout joints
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

  // Subtle fine paper/cardboard ring dividers
  ctx.strokeStyle = 'rgba(20, 15, 15, 0.25)';
  ctx.lineWidth = 2;
  for (const ring of rings) {
    ctx.beginPath();
    ctx.arc(cx, cy, maxR * ring.radius, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Subtle center crosshair ticks on bullseye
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

/** Authentic matte taupe-brown weldable PVC pipe micro-extrusion texture (matched to reference photo) */
function generatePvcTexture(maxAniso: number): THREE.CanvasTexture {
  const [c, ctx] = createCanvas(256, 256);
  const rand = seededRand(1234);

  // Exact muted warm cocoa-taupe PVC brown sampled from reference photo (no reddish/orange cast)
  ctx.fillStyle = '#9b7a63';
  ctx.fillRect(0, 0, 256, 256);

  // Subtle matte polymer micro-grain & longitudinal extrusion lines
  for (let i = 0; i < 95; i++) {
    const x = rand() * 256;
    const alpha = 0.02 + rand() * 0.028;
    ctx.fillStyle = rand() > 0.5 ? `rgba(202, 180, 162, ${alpha})` : `rgba(88, 66, 51, ${alpha})`;
    ctx.fillRect(x, 0, 1 + rand() * 3, 256);
  }
  // Very subtle surface handling scuffs along the matte pipe
  for (let i = 0; i < 28; i++) {
    const sx = rand() * 256;
    const sy = rand() * 256;
    ctx.fillStyle = `rgba(212, 194, 178, ${0.025 + rand() * 0.03})`;
    ctx.fillRect(sx, sy, 2 + rand() * 14, 1 + rand() * 2);
  }
  // Faint industrial print mark along pipe
  ctx.fillStyle = 'rgba(62, 44, 33, 0.16)';
  ctx.font = 'bold 10px monospace';
  ctx.fillText('PVC 20MM SOLDAVEL NBR', 18, 128);

  return configureTexture(c, true, maxAniso, 1, 1);
}

/** Matte black vinyl electrical tape wrapped diagonal ridges */
function generateTapeTexture(maxAniso: number): THREE.CanvasTexture {
  const [c, ctx] = createCanvas(256, 256);
  ctx.fillStyle = '#17191c';
  ctx.fillRect(0, 0, 256, 256);

  // Subtle spiral wrap overlap edges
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

  // Clean pure white matte bond paper
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, 256, 256);

  // Ultra-subtle white paper fiber grain (remains visually pure white)
  for (let i = 0; i < 650; i++) {
    const x = rand() * 256;
    const y = rand() * 256;
    ctx.fillStyle = rand() > 0.5 ? 'rgba(244, 245, 247, 0.35)' : 'rgba(235, 237, 240, 0.22)';
    ctx.fillRect(x, y, 2, 2);
  }
  // Very delicate overlap seam highlight so rolled white cone reads clearly in 3D lighting
  ctx.fillStyle = 'rgba(218, 222, 226, 0.25)';
  ctx.fillRect(126, 0, 2, 256);

  return configureTexture(c, true, maxAniso, 1, 1);
}

/** Weathered wooden crate texture for labyrinth props */
function generateCrateTexture(maxAniso: number): THREE.CanvasTexture {
  const [c, ctx] = createCanvas(256, 256);
  ctx.fillStyle = '#7e5a39';
  ctx.fillRect(0, 0, 256, 256);

  // Wood planks
  for (let y = 0; y < 256; y += 42) {
    ctx.fillStyle = y % 84 === 0 ? '#775333' : '#855f3c';
    ctx.fillRect(0, y, 256, 40);
    ctx.fillStyle = '#47301b';
    ctx.fillRect(0, y + 40, 256, 2);
  }
  // Outer crate frame
  ctx.strokeStyle = '#5c3f24';
  ctx.lineWidth = 22;
  ctx.strokeRect(11, 11, 234, 234);

  // Diagonal brace
  ctx.beginPath();
  ctx.moveTo(18, 18);
  ctx.lineTo(238, 238);
  ctx.lineWidth = 16;
  ctx.stroke();

  return configureTexture(c, true, maxAniso, 1, 1);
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

  // Warm sun glow
  const sunGrad = ctx.createRadialGradient(260, 150, 8, 260, 150, 160);
  sunGrad.addColorStop(0, 'rgba(255, 252, 235, 0.95)');
  sunGrad.addColorStop(0.28, 'rgba(255, 240, 200, 0.45)');
  sunGrad.addColorStop(1, 'rgba(255, 240, 200, 0)');
  ctx.fillStyle = sunGrad;
  ctx.fillRect(0, 0, 1024, 512);

  // Soft cumulus clouds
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
  const floor = generateFloorTextures(maxAnisotropy);
  const targetMap = generateTargetTexture(maxAnisotropy);
  const pvcMap = generatePvcTexture(maxAnisotropy);
  const tapeMap = generateTapeTexture(maxAnisotropy);
  const paperMap = generatePaperTexture(maxAnisotropy);
  const crateMap = generateCrateTexture(maxAnisotropy);
  const skyMap = generateSkyTexture(maxAnisotropy);
  const puffSprite = generatePuffSprite();

  const all = [
    wall.map,
    wall.bump,
    floor.map,
    floor.bump,
    targetMap,
    pvcMap,
    tapeMap,
    paperMap,
    crateMap,
    skyMap,
    puffSprite,
  ];

  return {
    wallMap: wall.map,
    wallBump: wall.bump,
    floorMap: floor.map,
    floorBump: floor.bump,
    targetMap,
    pvcMap,
    tapeMap,
    paperMap,
    crateMap,
    skyMap,
    puffSprite,
    dispose: () => {
      all.forEach((t) => t.dispose());
    },
  };
}
