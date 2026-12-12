import React, { useEffect, useRef } from 'react';
import { RadarSnapshot } from '../game/types';

interface RadarMinimapProps {
  /** Registers an imperative high-FPS draw callback directly with GameEngine (zero React re-renders!) */
  onRegisterDraw: (drawFn: ((snapshot: RadarSnapshot) => void) | null) => void;
  initialLabel?: string;
}

const RADAR_SIZE = 166;
const HALF = RADAR_SIZE / 2;
const RADAR_RANGE_WORLD = 24; // meters visible from center to edge
const SCALE = (HALF - 8) / RADAR_RANGE_WORLD;

/** Pre-renders the static circular radar backdrop, range rings & vision cone once */
function buildStaticBackdrop(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = RADAR_SIZE;
  c.height = RADAR_SIZE;
  const ctx = c.getContext('2d')!;

  ctx.save();
  ctx.beginPath();
  ctx.arc(HALF, HALF, HALF - 4, 0, Math.PI * 2);
  ctx.clip();

  const bgGrad = ctx.createRadialGradient(HALF, HALF, 6, HALF, HALF, HALF);
  bgGrad.addColorStop(0, 'rgba(8, 52, 74, 0.78)');
  bgGrad.addColorStop(1, 'rgba(4, 22, 34, 0.84)');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, RADAR_SIZE, RADAR_SIZE);

  ctx.strokeStyle = 'rgba(56, 217, 245, 0.16)';
  ctx.lineWidth = 1;
  for (const frac of [0.33, 0.66, 0.96]) {
    ctx.beginPath();
    ctx.arc(HALF, HALF, (HALF - 4) * frac, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(HALF, 4);
  ctx.lineTo(HALF, RADAR_SIZE - 4);
  ctx.moveTo(4, HALF);
  ctx.lineTo(RADAR_SIZE - 4, HALF);
  ctx.stroke();

  // Player FOV vision cone pointing straight UP
  const coneGrad = ctx.createRadialGradient(HALF, HALF, 2, HALF, HALF, HALF * 0.62);
  coneGrad.addColorStop(0, 'rgba(103, 232, 249, 0.42)');
  coneGrad.addColorStop(1, 'rgba(103, 232, 249, 0)');
  ctx.fillStyle = coneGrad;
  ctx.beginPath();
  ctx.moveTo(HALF, HALF);
  ctx.arc(HALF, HALF, HALF * 0.62, -Math.PI / 2 - 0.52, -Math.PI / 2 + 0.52);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  return c;
}

/** Pre-renders the outer circular cyan bezel & cardinal ticks once */
function buildStaticBezel(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = RADAR_SIZE;
  c.height = RADAR_SIZE;
  const ctx = c.getContext('2d')!;

  ctx.strokeStyle = 'rgba(56, 217, 245, 0.78)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(HALF, HALF, HALF - 4, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(165, 243, 252, 0.85)';
  ctx.lineWidth = 1.5;
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    ctx.beginPath();
    ctx.moveTo(HALF + Math.cos(a) * (HALF - 9), HALF + Math.sin(a) * (HALF - 9));
    ctx.lineTo(HALF + Math.cos(a) * (HALF - 3), HALF + Math.sin(a) * (HALF - 3));
    ctx.stroke();
  }

  return c;
}

/** Pre-renders the entire static maze wall grid onto a single offscreen canvas so per-frame draw is 1 drawImage! */
function buildMazeGridCache(grid: number[][], cellSize: number): HTMLCanvasElement {
  const rows = grid.length;
  const cols = grid[0].length;
  const cellPx = cellSize * SCALE;
  const w = Math.ceil(cols * cellPx) + 2;
  const h = Math.ceil(rows * cellPx) + 2;

  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  ctx.lineWidth = 0.85;

  for (let r = 0; r < rows; r++) {
    for (let col = 0; col < cols; col++) {
      const cell = grid[r][col];
      if (cell !== 1 && cell !== 2) continue;
      const sx = col * cellPx + 1;
      const sy = r * cellPx + 1;
      if (cell === 2) {
        ctx.fillStyle = 'rgba(251, 191, 36, 0.20)';
        ctx.strokeStyle = 'rgba(251, 191, 36, 0.58)';
      } else {
        ctx.fillStyle = 'rgba(56, 217, 245, 0.36)';
        ctx.strokeStyle = 'rgba(125, 240, 255, 0.56)';
      }
      ctx.fillRect(sx, sy, cellPx, cellPx);
      ctx.strokeRect(sx, sy, cellPx, cellPx);
    }
  }

  return c;
}

/**
 * High-FPS circular semi-transparent cyan radar minimap ("LABIRINTO").
 * Uses pre-rendered offscreen maze & bezel layers and direct per-frame canvas draws
 * from GameEngine with ZERO React re-renders during movement or fast mouse flicks!
 */
export const RadarMinimap: React.FC<RadarMinimapProps> = ({
  onRegisterDraw,
  initialLabel = 'LABIRINTO',
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const labelRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const backdrop = buildStaticBackdrop();
    const bezel = buildStaticBezel();
    let cachedGridRef: number[][] | null = null;
    let cachedGridCanvas: HTMLCanvasElement | null = null;
    let lastLabel = '';

    const draw = (radar: RadarSnapshot) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      if (cachedGridRef !== radar.grid || !cachedGridCanvas) {
        cachedGridRef = radar.grid;
        cachedGridCanvas = buildMazeGridCache(radar.grid, radar.cellSize);
      }

      if (labelRef.current && radar.areaLabel !== lastLabel) {
        lastLabel = radar.areaLabel;
        labelRef.current.textContent = radar.areaLabel;
      }

      ctx.clearRect(0, 0, RADAR_SIZE, RADAR_SIZE);

      // 1. Static backdrop + rings + vision cone (1 blit)
      ctx.drawImage(backdrop, 0, 0);

      // 2. Clipped interior: rotated cached maze grid (1 blit!) + dynamic blips + center arrow
      ctx.save();
      ctx.beginPath();
      ctx.arc(HALF, HALF, HALF - 4, 0, Math.PI * 2);
      ctx.clip();

      ctx.save();
      ctx.translate(HALF, HALF);
      ctx.rotate(radar.playerYaw);
      ctx.drawImage(cachedGridCanvas, -radar.playerX * SCALE - 1, -radar.playerZ * SCALE - 1);
      ctx.restore();

      const cosY = Math.cos(radar.playerYaw);
      const sinY = Math.sin(radar.playerYaw);

      for (const blip of radar.blips) {
        if (blip.type !== 'target' && blip.type !== 'crate') continue;
        const dx = blip.x - radar.playerX;
        const dz = blip.z - radar.playerZ;
        const rx = dx * cosY - dz * sinY;
        const fwd = -dx * sinY - dz * cosY;
        const px = HALF + rx * SCALE;
        const py = HALF - fwd * SCALE;
        const distSq = (px - HALF) * (px - HALF) + (py - HALF) * (py - HALF);
        if (distSq > (HALF - 7) * (HALF - 7)) continue;

        if (blip.type === 'crate') {
          const s = 6.6;
          const x0 = px - s / 2;
          const y0 = py - s / 2;
          ctx.fillStyle = '#f59e0b';
          ctx.fillRect(x0, y0, s, s);
          ctx.strokeStyle = '#2a1808';
          ctx.lineWidth = 1.1;
          ctx.strokeRect(x0, y0, s, s);
          ctx.beginPath();
          ctx.moveTo(x0 + 1, y0 + s - 1);
          ctx.lineTo(x0 + s - 1, y0 + 1);
          ctx.stroke();
        } else {
          ctx.fillStyle = '#ef4444';
          ctx.beginPath();
          ctx.arc(px, py, 4.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.arc(px, py, 1.5, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Center player directional arrow pointing UP
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(HALF, HALF - 6.5);
      ctx.lineTo(HALF + 4.8, HALF + 5);
      ctx.lineTo(HALF, HALF + 2.2);
      ctx.lineTo(HALF - 4.8, HALF + 5);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      // 3. Static outer bezel + ticks (1 blit)
      ctx.drawImage(bezel, 0, 0);
    };

    onRegisterDraw(draw);
    return () => {
      onRegisterDraw(null);
    };
  }, [onRegisterDraw]);

  return (
    <div className="pointer-events-none select-none flex flex-col items-center gap-1.5">
      <div className="relative w-[166px] h-[166px]">
        <canvas
          ref={canvasRef}
          width={RADAR_SIZE}
          height={RADAR_SIZE}
          className="block w-full h-full"
        />
      </div>
      <div
        ref={labelRef}
        className="px-2.5 py-0.5 bg-[rgba(4,22,34,0.72)] border border-cyan-400/35 text-[11px] font-display font-semibold tracking-wider text-cyan-200/95"
      >
        {initialLabel}
      </div>
    </div>
  );
};
