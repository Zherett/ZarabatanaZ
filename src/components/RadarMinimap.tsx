import React, { useEffect, useRef } from 'react';
import { CELL_SIZE, getHalfWallBoxes, getWallBoxes } from '../game/maze';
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
      if (cell !== 1 && cell !== 2 && cell !== 3 && cell !== 4) continue;
      if (cell === 2) {
        ctx.fillStyle = 'rgba(251, 191, 36, 0.34)';
        ctx.strokeStyle = 'rgba(251, 191, 36, 0.72)';
        const boxes = getHalfWallBoxes(col, r, grid);
        for (const b of boxes) {
          const bx = (b.minX / CELL_SIZE) * cellPx + 1;
          const by = (b.minZ / CELL_SIZE) * cellPx + 1;
          const bw = Math.max(2, ((b.maxX - b.minX) / CELL_SIZE) * cellPx);
          const bh = Math.max(2, ((b.maxZ - b.minZ) / CELL_SIZE) * cellPx);
          ctx.fillRect(bx, by, bw, bh);
          ctx.strokeRect(bx, by, bw, bh);
        }
      } else {
        ctx.fillStyle = cell === 3 ? 'rgba(125, 240, 255, 0.22)' : 'rgba(56, 217, 245, 0.52)';
        ctx.strokeStyle = cell === 3 ? 'rgba(186, 230, 253, 0.85)' : 'rgba(125, 240, 255, 0.75)';
        const boxes = getWallBoxes(col, r, grid);
        for (const b of boxes) {
          const bx = (b.minX / CELL_SIZE) * cellPx + 1;
          const by = (b.minZ / CELL_SIZE) * cellPx + 1;
          const bw = Math.max(2, ((b.maxX - b.minX) / CELL_SIZE) * cellPx);
          const bh = Math.max(2, ((b.maxZ - b.minZ) / CELL_SIZE) * cellPx);
          ctx.fillRect(bx, by, bw, bh);
          ctx.strokeRect(bx, by, bw, bh);
        }
      }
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
  const vantBadgeRef = useRef<HTMLDivElement | null>(null);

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
      const nowSec = performance.now() * 0.001;
      const vantSec = radar.vantRemainingSeconds ?? 0;

      // Subtle expanding green sonar wave when VANT is active
      if (vantSec > 0) {
        const waveFrac = (nowSec * 0.75) % 1;
        const waveR = 8 + waveFrac * (HALF - 12);
        ctx.save();
        ctx.strokeStyle = `rgba(74, 222, 128, ${(1 - waveFrac) * 0.55})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(HALF, HALF, waveR, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      for (const blip of radar.blips) {
        if (
          blip.type !== 'target' &&
          blip.type !== 'crate' &&
          blip.type !== 'drone' &&
          blip.type !== 'enemy' &&
          blip.type !== 'boss'
        ) {
          continue;
        }
        const dx = blip.x - radar.playerX;
        const dz = blip.z - radar.playerZ;
        const rx = dx * cosY - dz * sinY;
        const fwd = -dx * sinY - dz * cosY;
        let px = HALF + rx * SCALE;
        let py = HALF - fwd * SCALE;
        const maxR = HALF - 7;
        const distSq = (px - HALF) * (px - HALF) + (py - HALF) * (py - HALF);
        if (distSq > maxR * maxR) {
          if (blip.type === 'enemy' || blip.type === 'boss') {
            // Clamp VANT-revealed distant enemies to the radar rim so player knows their direction!
            const d = Math.sqrt(distSq);
            px = HALF + ((px - HALF) / d) * (maxR - 1);
            py = HALF + ((py - HALF) / d) * (maxR - 1);
          } else {
            continue;
          }
        }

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
        } else if (blip.type === 'drone') {
          // Cyan diamond blip for patrolling flying drones
          ctx.fillStyle = '#38bdf8';
          ctx.beginPath();
          ctx.moveTo(px, py - 5);
          ctx.lineTo(px + 5, py);
          ctx.lineTo(px, py + 5);
          ctx.lineTo(px - 5, py);
          ctx.closePath();
          ctx.fill();
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 1;
          ctx.stroke();
        } else if (blip.type === 'boss') {
          // Pulsing crimson diamond with gold core for Boss revealed by VANT
          const pulse = 1 + Math.sin(nowSec * 8) * 0.2;
          ctx.strokeStyle = 'rgba(239, 68, 68, 0.65)';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.arc(px, py, 8 * pulse, 0, Math.PI * 2);
          ctx.stroke();

          ctx.fillStyle = '#dc2626';
          ctx.beginPath();
          ctx.moveTo(px, py - 6.5);
          ctx.lineTo(px + 6.5, py);
          ctx.lineTo(px, py + 6.5);
          ctx.lineTo(px - 6.5, py);
          ctx.closePath();
          ctx.fill();
          ctx.strokeStyle = '#fde047';
          ctx.lineWidth = 1.4;
          ctx.stroke();
        } else if (blip.type === 'enemy') {
          // Pulsing bright red dot for VANT-revealed enemy robots / arena opponents
          const pulse = 1 + Math.sin(nowSec * 9) * 0.25;
          ctx.strokeStyle = 'rgba(248, 113, 113, 0.55)';
          ctx.lineWidth = 1.3;
          ctx.beginPath();
          ctx.arc(px, py, 6.2 * pulse, 0, Math.PI * 2);
          ctx.stroke();

          ctx.fillStyle = '#ef4444';
          ctx.beginPath();
          ctx.arc(px, py, 4.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 1.1;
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

      // Expanding acoustic sound wave ripples (shows exact real-world hearing radius!)
      if (radar.soundRipples && radar.soundRipples.length > 0) {
        for (const sr of radar.soundRipples) {
          const dx = sr.x - radar.playerX;
          const dz = sr.z - radar.playerZ;
          const rx = dx * cosY - dz * sinY;
          const fwd = -dx * sinY - dz * cosY;
          const px = HALF + rx * SCALE;
          const py = HALF - fwd * SCALE;

          const p = Math.max(0, Math.min(1, sr.progress));
          const eased = 1 - (1 - p) * (1 - p);
          const curR = Math.max(2, sr.maxRadius * SCALE * (0.12 + 0.88 * eased));
          const alpha = (1 - p) * (sr.kind === 'balloon' ? 0.85 : sr.maxRadius >= 7.0 ? 0.78 : 0.62);
          if (alpha <= 0.02) continue;

          const rgb =
            sr.kind === 'balloon'
              ? '251, 146, 60'
              : sr.maxRadius >= 7.0
                ? '250, 204, 21'
                : '125, 211, 252';

          ctx.strokeStyle = `rgba(${rgb}, ${alpha.toFixed(3)})`;
          ctx.lineWidth = sr.maxRadius >= 7.0 ? 1.8 : 1.3;
          ctx.beginPath();
          ctx.arc(px, py, curR, 0, Math.PI * 2);
          ctx.stroke();

          if (curR > 6) {
            ctx.strokeStyle = `rgba(${rgb}, ${(alpha * 0.35).toFixed(3)})`;
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.arc(px, py, curR * 0.68, 0, Math.PI * 2);
            ctx.stroke();
          }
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

      // 3. Static outer bezel + dynamic stealth perception border (Blue=Oculto, Yellow Arc=Percebendo, Red=Localizado)
      ctx.drawImage(bezel, 0, 0);
      const st = radar.stealthState ?? 'hidden';
      const stLvl = Math.max(0, Math.min(1, radar.stealthLevel ?? 0));
      if (st === 'detected') {
        ctx.save();
        ctx.strokeStyle = '#ef4444';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(HALF, HALF, HALF - 3.5, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      } else if (st === 'suspicious' && stLvl > 0.01) {
        ctx.save();
        ctx.strokeStyle = '#facc15';
        ctx.lineWidth = 4;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(HALF, HALF, HALF - 3.5, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * stLvl);
        ctx.stroke();
        ctx.restore();
      }

      if (labelRef.current) {
        if (radar.areaLabel.includes('INVASÃO')) {
          if (st === 'detected') {
            labelRef.current.textContent = 'LOCALIZADO';
            labelRef.current.className =
              'px-2.5 py-0.5 bg-[rgba(48,8,10,0.88)] border border-red-400 text-[11px] font-display font-extrabold tracking-widest text-red-300';
          } else if (st === 'suspicious') {
            labelRef.current.textContent = `PERCEBENDO · ${Math.round(stLvl * 100)}%`;
            labelRef.current.className =
              'px-2.5 py-0.5 bg-[rgba(42,32,6,0.88)] border border-yellow-400 text-[11px] font-display font-extrabold tracking-widest text-yellow-300';
          } else {
            labelRef.current.textContent = 'OCULTO';
            labelRef.current.className =
              'px-2.5 py-0.5 bg-[rgba(4,22,34,0.82)] border border-cyan-400/65 text-[11px] font-display font-extrabold tracking-widest text-cyan-200';
          }
        } else {
          labelRef.current.textContent = radar.areaLabel;
        }
      }
      if (vantBadgeRef.current) {
        if (vantSec > 0) {
          vantBadgeRef.current.style.display = 'inline-flex';
          vantBadgeRef.current.textContent = `VANT ATIVO · ${vantSec}s`;
        } else {
          vantBadgeRef.current.style.display = 'none';
        }
      }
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
      <div
        ref={vantBadgeRef}
        style={{ display: 'none' }}
        className="px-2.5 py-0.5 bg-[rgba(6,44,22,0.88)] border border-emerald-400 text-[10px] font-display font-extrabold tracking-widest text-emerald-300 shadow-[0_0_10px_rgba(34,197,94,0.35)]"
      />
    </div>
  );
};

interface FullArenaMapOverlayProps {
  onRegisterDraw: (drawFn: ((snapshot: RadarSnapshot) => void) | null) => void;
  areaLabel: string;
}

const FULL_MAP_SIZE = 440;

/**
 * Full-arena tactical map overlay toggled via [M]:
 * shows the entire 17x17 labyrinth (tall & low jumpable walls), live player position/direction,
 * crafting crates, active targets (Modo Tempo), and patrolling flying drones!
 */
export const FullArenaMapOverlay: React.FC<FullArenaMapOverlayProps> = ({
  onRegisterDraw,
  areaLabel,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const draw = (radar: RadarSnapshot) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const rows = radar.grid.length;
      const cols = radar.grid[0].length;
      const pad = 16;
      const usable = FULL_MAP_SIZE - pad * 2;
      const cellPx = usable / Math.max(rows, cols);
      const worldToMap = (wx: number, wz: number) => ({
        x: pad + (wx / radar.cellSize) * cellPx,
        y: pad + (wz / radar.cellSize) * cellPx,
      });

      ctx.clearRect(0, 0, FULL_MAP_SIZE, FULL_MAP_SIZE);
      ctx.fillStyle = 'rgba(5, 16, 24, 0.92)';
      ctx.fillRect(0, 0, FULL_MAP_SIZE, FULL_MAP_SIZE);

      // Subtle tactical grid lines
      ctx.strokeStyle = 'rgba(56, 217, 245, 0.08)';
      ctx.lineWidth = 1;
      for (let i = 0; i <= cols; i++) {
        const x = pad + i * cellPx;
        ctx.beginPath();
        ctx.moveTo(x, pad);
        ctx.lineTo(x, pad + rows * cellPx);
        ctx.stroke();
      }
      for (let r = 0; r <= rows; r++) {
        const y = pad + r * cellPx;
        ctx.beginPath();
        ctx.moveTo(pad, y);
        ctx.lineTo(pad + cols * cellPx, y);
        ctx.stroke();
      }

      // Draw slim tall walls (1), window walls (3), and low jumpable slim walls (2)
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const cell = radar.grid[r][c];
          if (cell !== 1 && cell !== 2 && cell !== 3 && cell !== 4) continue;
          ctx.lineWidth = 1;
          if (cell === 2) {
            ctx.fillStyle = 'rgba(251, 191, 36, 0.42)';
            ctx.strokeStyle = 'rgba(251, 191, 36, 0.85)';
            const boxes = getHalfWallBoxes(c, r, radar.grid);
            for (const b of boxes) {
              const bx = pad + (b.minX / CELL_SIZE) * cellPx;
              const by = pad + (b.minZ / CELL_SIZE) * cellPx;
              const bw = Math.max(3, ((b.maxX - b.minX) / CELL_SIZE) * cellPx);
              const bh = Math.max(3, ((b.maxZ - b.minZ) / CELL_SIZE) * cellPx);
              ctx.fillRect(bx, by, bw, bh);
              ctx.strokeRect(bx, by, bw, bh);
            }
          } else {
            ctx.fillStyle = cell === 3 ? 'rgba(186, 230, 253, 0.28)' : 'rgba(56, 217, 245, 0.52)';
            ctx.strokeStyle = cell === 3 ? 'rgba(224, 242, 254, 0.9)' : 'rgba(125, 240, 255, 0.82)';
            const boxes = getWallBoxes(c, r, radar.grid);
            for (const b of boxes) {
              const bx = pad + (b.minX / CELL_SIZE) * cellPx;
              const by = pad + (b.minZ / CELL_SIZE) * cellPx;
              const bw = Math.max(3, ((b.maxX - b.minX) / CELL_SIZE) * cellPx);
              const bh = Math.max(3, ((b.maxZ - b.minZ) / CELL_SIZE) * cellPx);
              ctx.fillRect(bx, by, bw, bh);
              ctx.strokeRect(bx, by, bw, bh);
            }
          }
        }
      }

      // Draw blips (targets, crates, flying drones)
      for (const blip of radar.blips) {
        const p = worldToMap(blip.x, blip.z);
        if (blip.type === 'crate') {
          ctx.fillStyle = '#f59e0b';
          ctx.fillRect(p.x - 5, p.y - 5, 10, 10);
          ctx.strokeStyle = '#1f1205';
          ctx.lineWidth = 1.2;
          ctx.strokeRect(p.x - 5, p.y - 5, 10, 10);
        } else if (blip.type === 'drone') {
          ctx.fillStyle = '#38bdf8';
          ctx.beginPath();
          ctx.moveTo(p.x, p.y - 6.5);
          ctx.lineTo(p.x + 6.5, p.y);
          ctx.lineTo(p.x, p.y + 6.5);
          ctx.lineTo(p.x - 6.5, p.y);
          ctx.closePath();
          ctx.fill();
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 1.2;
          ctx.stroke();
        } else if (blip.type === 'boss') {
          ctx.fillStyle = '#dc2626';
          ctx.beginPath();
          ctx.moveTo(p.x, p.y - 8);
          ctx.lineTo(p.x + 8, p.y);
          ctx.lineTo(p.x, p.y + 8);
          ctx.lineTo(p.x - 8, p.y);
          ctx.closePath();
          ctx.fill();
          ctx.strokeStyle = '#fde047';
          ctx.lineWidth = 1.6;
          ctx.stroke();
        } else if (blip.type === 'enemy') {
          ctx.fillStyle = '#ef4444';
          ctx.beginPath();
          ctx.arc(p.x, p.y, 5.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 1.4;
          ctx.stroke();
        } else if (blip.type === 'target') {
          ctx.fillStyle = '#ef4444';
          ctx.beginPath();
          ctx.arc(p.x, p.y, 5, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.arc(p.x, p.y, 1.8, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Draw live player vision cone & directional arrow
      const pp = worldToMap(radar.playerX, radar.playerZ);
      const lookX = -Math.sin(radar.playerYaw);
      const lookZ = -Math.cos(radar.playerYaw);
      const ang = Math.atan2(lookZ, lookX);

      ctx.save();
      ctx.translate(pp.x, pp.y);
      ctx.rotate(ang);
      const cone = ctx.createRadialGradient(0, 0, 2, 0, 0, 44);
      cone.addColorStop(0, 'rgba(103, 232, 249, 0.45)');
      cone.addColorStop(1, 'rgba(103, 232, 249, 0)');
      ctx.fillStyle = cone;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, 44, -0.5, 0.5);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(9, 0);
      ctx.lineTo(-6, 5.5);
      ctx.lineTo(-3, 0);
      ctx.lineTo(-6, -5.5);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    };

    onRegisterDraw(draw);
    return () => {
      onRegisterDraw(null);
    };
  }, [onRegisterDraw]);

  return (
    <div className="fixed inset-0 z-25 pointer-events-none flex items-center justify-center bg-[rgba(4,8,12,0.52)] p-4">
      <div className="bg-[rgba(6,16,24,0.95)] border-2 border-cyan-400/65 shadow-2xl p-4 flex flex-col items-center gap-3">
        <div className="w-full flex items-center justify-between gap-4 border-b border-cyan-400/25 pb-2">
          <div>
            <div className="font-display text-[10px] font-bold tracking-[0.18em] text-cyan-300">
              MAPA TÁTICO COMPLETO
            </div>
            <div className="font-display text-sm font-extrabold tracking-wider text-white">
              {areaLabel}
            </div>
          </div>
          <span className="px-2.5 py-1 bg-cyan-500/15 border border-cyan-400/45 font-mono-num text-[11px] font-bold text-cyan-200">
            [M] FECHAR
          </span>
        </div>

        <canvas
          ref={canvasRef}
          width={FULL_MAP_SIZE}
          height={FULL_MAP_SIZE}
          className="block w-[min(440px,76vmin)] h-[min(440px,76vmin)] border border-cyan-400/30"
        />

        <div className="w-full flex flex-wrap items-center justify-center gap-3.5 text-[10px] font-display tracking-wider text-white/80">
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 bg-white inline-block" /> VOCÊ
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 bg-cyan-400/65 border border-cyan-300 inline-block" /> MURO ALTO
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 bg-amber-400/50 border border-amber-300 inline-block" /> MURO BAIXO
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 bg-sky-400 rotate-45 inline-block" /> DRONE
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 bg-amber-500 inline-block" /> CAIXOTE
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-red-500 inline-block" /> ALVO / INIMIGO (VANT)
          </span>
        </div>
      </div>
    </div>
  );
};
