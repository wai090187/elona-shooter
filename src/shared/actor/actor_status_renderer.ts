import type { TargetSnapshot } from '../types';

export interface TargetStatusOverlayOpts {
  x: number;
  y: number;
  drawY: number;
  drawW: number;
  drawH: number;
  headY: number;
  shadowRadiusX: number;
  isBoss?: boolean;
}

export function renderTargetStatusOverlays(
  ctx: CanvasRenderingContext2D,
  target: TargetSnapshot,
  opts: TargetStatusOverlayOpts
): void {
  const { x, y, drawY, drawW, drawH, headY, shadowRadiusX, isBoss = false } = opts;
  if (!target.alive) return;

  if (target.burning) {
    const t = Date.now() * 0.012;
    const count = isBoss ? 4 : 3;
    for (let i = 0; i < count; i++) {
      const fx = x + (i - (count - 1) / 2) * (isBoss ? 14 : 9) + Math.sin(t + i * 1.7) * (isBoss ? 4 : 3);
      const fy = drawY - (isBoss ? 18 : 12) - ((t * (isBoss ? 7 : 6) + i * 9) % (isBoss ? 26 : 18));
      ctx.fillStyle = i % 2 === 0 ? 'rgba(254, 240, 138, 0.88)' : 'rgba(249, 115, 22, 0.85)';
      ctx.beginPath();
      ctx.arc(fx, fy, isBoss ? 5.5 : 4.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  if (target.slowed) {
    const t = Date.now() * 0.008;
    ctx.strokeStyle = isBoss ? 'rgba(45, 212, 191, 0.86)' : 'rgba(45, 212, 191, 0.82)';
    ctx.lineWidth = isBoss ? 2 : 1.6;
    ctx.beginPath();
    ctx.ellipse(x, y + 2, shadowRadiusX + (isBoss ? 5 : 3), isBoss ? 11.5 : 6.5, 0, 0, Math.PI * 2);
    ctx.stroke();
    const count = isBoss ? 3 : 2;
    for (let i = 0; i < count; i++) {
      const ang = t + (i * Math.PI * 2) / count;
      const sx = x + Math.cos(ang) * (shadowRadiusX * 0.72);
      const sy = drawY - (isBoss ? 18 : 10) + Math.sin(ang) * (isBoss ? 6 : 4);
      ctx.fillStyle = 'rgba(153, 246, 228, 0.86)';
      ctx.fillRect(Math.round(sx) - 1, Math.round(sy) - 1, isBoss ? 3.5 : 3, isBoss ? 3.5 : 3);
    }
  }

  if (target.frozen) {
    const iceW = Math.max(isBoss ? 58 : 26, Math.round(drawW * 0.85));
    const iceH = Math.max(isBoss ? 66 : 32, Math.round(drawH * 0.92));
    ctx.fillStyle = 'rgba(103, 232, 249, 0.28)';
    ctx.strokeStyle = 'rgba(207, 250, 254, 0.93)';
    ctx.lineWidth = isBoss ? 2 : 1.6;
    ctx.beginPath();
    ctx.moveTo(x - iceW * 0.48, drawY + 2);
    ctx.lineTo(x - iceW * 0.54, drawY - iceH * 0.78);
    ctx.lineTo(x - iceW * 0.16, drawY - iceH);
    ctx.lineTo(x + iceW * 0.22, drawY - iceH * 0.96);
    ctx.lineTo(x + iceW * 0.52, drawY - iceH * 0.72);
    ctx.lineTo(x + iceW * 0.46, drawY + 2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  if (target.stunned) {
    const t = Date.now() * 0.008;
    const rx = isBoss ? 22 : 14;
    const ry = isBoss ? 6.5 : 4.5;
    ctx.strokeStyle = isBoss ? 'rgba(250, 204, 21, 0.9)' : 'rgba(250, 204, 21, 0.85)';
    ctx.lineWidth = isBoss ? 1.8 : 1.4;
    ctx.beginPath();
    ctx.ellipse(x, headY, rx, ry, 0, 0, Math.PI * 2);
    ctx.stroke();
    for (let i = 0; i < 3; i++) {
      const ang = t + (i * Math.PI * 2) / 3;
      ctx.fillStyle = i === 0 ? '#fef08a' : '#facc15';
      ctx.beginPath();
      ctx.arc(x + Math.cos(ang) * rx, headY + Math.sin(ang) * ry, isBoss ? 3.2 : 2.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}
