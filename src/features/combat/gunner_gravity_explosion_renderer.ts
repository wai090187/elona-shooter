import type { ActiveEffect } from './combat';

/** Renders the accretion-disk black hole vortex + orbiting debris + crater (frames 5–7). */
export function renderGravityExplosionEffect(
  ctx: CanvasRenderingContext2D,
  ef: ActiveEffect,
  progress: number,
  alpha: number
): void {
  const cx = Math.round(ef.x);
  const cy = Math.round(ef.y);
  const maxR = Math.max(58, (ef.radius ?? 150) * 0.72);
  ctx.save();
  ctx.translate(cx, cy);

  if (progress < 0.72) {
    const p = progress / 0.72;
    const grow = Math.sin(p * Math.PI * 0.92);
    const holeR = Math.max(10, maxR * 0.28 * grow);
    const diskR = maxR * (0.45 + 0.55 * grow);
    ctx.globalAlpha = Math.min(1, alpha * 1.15);

    const glow = ctx.createRadialGradient(0, 0, holeR * 0.6, 0, 0, diskR * 1.15);
    glow.addColorStop(0, '#020008');
    glow.addColorStop(0.32, 'rgba(126, 34, 206, 0.85)');
    glow.addColorStop(0.68, 'rgba(56, 189, 248, 0.35)');
    glow.addColorStop(1, 'rgba(88, 28, 135, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, diskR * 1.15, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.rotate(p * 6.5);
    for (let i = 0; i < 6; i++) {
      ctx.rotate(Math.PI / 3);
      ctx.strokeStyle = i % 2 === 0 ? 'rgba(216, 180, 254, 0.7)' : 'rgba(125, 211, 252, 0.6)';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(diskR * 0.14, 0, diskR * 0.56, 0.1, Math.PI * 0.85);
      ctx.stroke();
    }
    ctx.restore();

    ctx.save();
    ctx.rotate(-0.32 + p * 0.25);
    ctx.strokeStyle = 'rgba(125, 211, 252, 0.9)';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.ellipse(0, 0, diskR * 0.95, diskR * 0.26, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(232, 121, 249, 0.85)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, 0, diskR * 0.78, diskR * 0.2, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    for (let r = 0; r < 8; r++) {
      const ang = p * 4.5 + r * ((Math.PI * 2) / 8);
      const dist = diskR * (0.68 + (r % 3) * 0.15);
      const rx = Math.cos(ang) * dist;
      const ry = Math.sin(ang) * dist * 0.82;
      ctx.fillStyle = r % 2 === 0 ? '#785a46' : '#574030';
      ctx.beginPath();
      ctx.moveTo(rx - 6, ry);
      ctx.lineTo(rx - 2, ry - 5);
      ctx.lineTo(rx + 6, ry - 2);
      ctx.lineTo(rx + 3, ry + 5);
      ctx.closePath();
      ctx.fill();
    }

    ctx.fillStyle = '#020007';
    ctx.beginPath();
    ctx.arc(0, 0, holeR, 0, Math.PI * 2);
    ctx.fill();
  }

  if (progress > 0.45) {
    const c = (progress - 0.45) / 0.55;
    ctx.globalAlpha = Math.max(0, 1 - c * 0.85);
    ctx.fillStyle = 'rgba(30, 10, 48, 0.78)';
    ctx.beginPath();
    ctx.ellipse(0, 14, maxR * 0.52, 15, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(192, 132, 252, 0.8)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = `rgba(180, 165, 145, ${0.58 * (1 - c)})`;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.arc(side * (maxR * 0.46 + c * 22), 8 - c * 18, 16 + c * 12, 0, Math.PI * 2);
      ctx.arc(side * (maxR * 0.34 + c * 14), 2 - c * 26, 12 + c * 8, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#e879f9';
    for (let e = 0; e < 6; e++) {
      ctx.beginPath();
      ctx.arc((e - 2.5) * 14, 6 - c * (22 + (e % 3) * 14), 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}
