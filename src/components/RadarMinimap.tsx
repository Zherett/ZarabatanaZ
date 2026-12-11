import React, { useEffect, useRef } from 'react';
import { RadarSnapshot } from '../game/types';

interface RadarMinimapProps {
  radar: RadarSnapshot | null;
}

/**
 * Stylized circular semi-transparent blue/cyan radar minimap ("LABIRINTO - ÁREA 1")
 * positioned in the bottom-left corner. Shows maze walls, player arrow + vision cone,
 * active floating targets, and nearby weapon/ammo pickups.
 */
export const RadarMinimap: React.FC<RadarMinimapProps> = ({ radar }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !radar) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const size = canvas.width;
    const half = size / 2;
    const radarRangeWorld = 24; // meters visible from center to edge
    const scale = (half - 8) / radarRangeWorld;

    ctx.clearRect(0, 0, size, size);

    ctx.save();
    // Circular radar clip
    ctx.beginPath();
    ctx.arc(half, half, half - 4, 0, Math.PI * 2);
    ctx.clip();

    // Deep translucent cyan-navy radar background
    const bgGrad = ctx.createRadialGradient(half, half, 6, half, half, half);
    bgGrad.addColorStop(0, 'rgba(8, 52, 74, 0.78)');
    bgGrad.addColorStop(1, 'rgba(4, 22, 34, 0.84)');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, size, size);

    // Subtle concentric range rings & crosshair grid
    ctx.strokeStyle = 'rgba(56, 217, 245, 0.16)';
    ctx.lineWidth = 1;
    for (const frac of [0.33, 0.66, 0.96]) {
      ctx.beginPath();
      ctx.arc(half, half, (half - 4) * frac, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(half, 4);
    ctx.lineTo(half, size - 4);
    ctx.moveTo(4, half);
    ctx.lineTo(size - 4, half);
    ctx.stroke();

    // Rotate maze & blips relative to player heading so UP on radar = player's forward look direction
    // Camera forward in XZ is (-sin(yaw), -cos(yaw)).
    // Transforming world delta (dx, dz) into player-up radar coordinates:
    // right = dx * cos(yaw) - dz * sin(yaw)
    // forward = -dx * sin(yaw) - dz * cos(yaw) => canvasY = half - forward * scale
    const cosY = Math.cos(radar.playerYaw);
    const sinY = Math.sin(radar.playerYaw);

    const worldToRadar = (wx: number, wz: number) => {
      const dx = wx - radar.playerX;
      const dz = wz - radar.playerZ;
      const rx = dx * cosY - dz * sinY;
      const fwd = -dx * sinY - dz * cosY;
      return {
        x: half + rx * scale,
        y: half - fwd * scale,
      };
    };

    // Draw maze wall cells in rotated radar space
    ctx.save();
    ctx.translate(half, half);
    ctx.rotate(radar.playerYaw);

    const rows = radar.grid.length;
    const cols = radar.grid[0].length;
    const cs = radar.cellSize;
    const px = radar.playerX;
    const pz = radar.playerZ;

    ctx.fillStyle = 'rgba(56, 217, 245, 0.34)';
    ctx.strokeStyle = 'rgba(125, 240, 255, 0.52)';
    ctx.lineWidth = 0.8;

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const cell = radar.grid[r][c];
        if (cell !== 1 && cell !== 2) continue;
        const wx = c * cs - px;
        const wz = r * cs - pz;
        if (Math.abs(wx) > radarRangeWorld + cs || Math.abs(wz) > radarRangeWorld + cs) continue;
        const sx = wx * scale;
        const sy = wz * scale;
        const sw = cs * scale;
        if (cell === 2) {
          // Half-height brick cover wall: lighter translucent teal-amber outline so players can distinguish low walls
          ctx.fillStyle = 'rgba(251, 191, 36, 0.18)';
          ctx.strokeStyle = 'rgba(251, 191, 36, 0.55)';
          ctx.fillRect(sx, sy, sw, sw);
          ctx.strokeRect(sx, sy, sw, sw);
        } else {
          ctx.fillStyle = 'rgba(56, 217, 245, 0.34)';
          ctx.strokeStyle = 'rgba(125, 240, 255, 0.52)';
          ctx.fillRect(sx, sy, sw, sw);
          ctx.strokeRect(sx, sy, sw, sw);
        }
      }
    }
    ctx.restore();

    // Player FOV vision cone pointing straight up
    const coneGrad = ctx.createRadialGradient(half, half, 2, half, half, half * 0.62);
    coneGrad.addColorStop(0, 'rgba(103, 232, 249, 0.42)');
    coneGrad.addColorStop(1, 'rgba(103, 232, 249, 0)');
    ctx.fillStyle = coneGrad;
    ctx.beginPath();
    ctx.moveTo(half, half);
    ctx.arc(half, half, half * 0.62, -Math.PI / 2 - 0.52, -Math.PI / 2 + 0.52);
    ctx.closePath();
    ctx.fill();

    // Draw blips (active floating targets in Modo Tempo + wooden crafting crates in Modo Livre)
    for (const blip of radar.blips) {
      if (blip.type !== 'target' && blip.type !== 'crate') continue;
      const p = worldToRadar(blip.x, blip.z);
      const dist = Math.hypot(p.x - half, p.y - half);
      if (dist > half - 7) continue;

      if (blip.type === 'crate') {
        // Wooden crafting crate: crisp warm amber square with dark wood frame & diagonal brace
        const s = 6.6;
        const x0 = p.x - s / 2;
        const y0 = p.y - s / 2;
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
        // Floating target: crisp red dot with white bullseye core
        ctx.fillStyle = '#ef4444';
        ctx.beginPath();
        ctx.arc(p.x, p.y, 4.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(p.x, p.y, 1.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Center player directional arrow pointing UP
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(half, half - 6.5);
    ctx.lineTo(half + 4.8, half + 5);
    ctx.lineTo(half, half + 2.2);
    ctx.lineTo(half - 4.8, half + 5);
    ctx.closePath();
    ctx.fill();

    ctx.restore();

    // Crisp outer circular cyan radar bezel
    ctx.strokeStyle = 'rgba(56, 217, 245, 0.78)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(half, half, half - 4, 0, Math.PI * 2);
    ctx.stroke();

    // Cardinal tick marks on outer bezel
    ctx.strokeStyle = 'rgba(165, 243, 252, 0.85)';
    ctx.lineWidth = 1.5;
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2;
      ctx.beginPath();
      ctx.moveTo(half + Math.cos(a) * (half - 9), half + Math.sin(a) * (half - 9));
      ctx.lineTo(half + Math.cos(a) * (half - 3), half + Math.sin(a) * (half - 3));
      ctx.stroke();
    }
  }, [radar]);

  return (
    <div className="pointer-events-none select-none flex flex-col items-center gap-1.5">
      <div className="relative w-[166px] h-[166px]">
        <canvas
          ref={canvasRef}
          width={166}
          height={166}
          className="block w-full h-full"
        />
      </div>
      <div className="px-2.5 py-0.5 bg-[rgba(4,22,34,0.72)] border border-cyan-400/35 text-[11px] font-display font-semibold tracking-wider text-cyan-200/95">
        {radar?.areaLabel ?? 'LABIRINTO'}
      </div>
    </div>
  );
};
