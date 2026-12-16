import type { ActiveEffect } from './combat';

export function renderGhostBladeSlashEffect(
  ctx: CanvasRenderingContext2D,
  ef: ActiveEffect,
  progress: number,
  alpha: number
): void {
  ctx.save();
  ctx.translate(Math.round(ef.x), Math.round(ef.y));

  if (progress < 0.45) {
    const glowAlpha = (1 - progress / 0.45) * 0.78;
    const slashGlow = ctx.createRadialGradient(8, 0, 4, 8, 0, 84);
    slashGlow.addColorStop(0, `rgba(224, 242, 254, ${glowAlpha})`);
    slashGlow.addColorStop(0.5, `rgba(34, 211, 238, ${glowAlpha * 0.7})`);
    slashGlow.addColorStop(1, 'rgba(14, 165, 233, 0)');
    ctx.fillStyle = slashGlow;
    ctx.beginPath();
    ctx.arc(8, 0, 84, 0, Math.PI * 2);
    ctx.fill();
  }

  const sweepScale = 0.8 + progress * 0.55;
  ctx.save();
  ctx.translate(progress * 26, 0);
  ctx.scale(sweepScale, sweepScale);

  ctx.strokeStyle = `rgba(14, 165, 233, ${alpha * 0.9})`;
  ctx.lineWidth = 11 * (1 - progress * 0.45);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(-16, 0, 58, -1.05, 1.05);
  ctx.stroke();

  ctx.strokeStyle = `rgba(34, 211, 238, ${alpha})`;
  ctx.lineWidth = 6 * (1 - progress * 0.35);
  ctx.beginPath();
  ctx.arc(-14, 0, 58, -1.0, 1.0);
  ctx.stroke();

  ctx.strokeStyle = `rgba(240, 249, 255, ${alpha})`;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.arc(-12, 0, 58, -0.85, 0.85);
  ctx.stroke();

  ctx.strokeStyle = `rgba(125, 211, 252, ${alpha * 0.85})`;
  ctx.lineWidth = 3 * (1 - progress * 0.4);
  ctx.beginPath();
  ctx.moveTo(-22, -44);
  ctx.lineTo(44, 34);
  ctx.moveTo(-18, 36);
  ctx.lineTo(46, -34);
  ctx.stroke();
  ctx.restore();

  const spikeHeights = [44, 62, 36];
  for (let s = 0; s < 3; s++) {
    const sx = 6 + s * 22 + progress * 14;
    const sy = 32;
    const rise = Math.sin(Math.min(1, progress * 1.35) * Math.PI) * spikeHeights[s];
    if (rise > 2) {
      ctx.fillStyle = `rgba(34, 211, 238, ${alpha * 0.85})`;
      ctx.beginPath();
      ctx.moveTo(sx - 9, sy);
      ctx.lineTo(sx + 2, sy - rise);
      ctx.lineTo(sx + 11, sy);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = `rgba(224, 242, 254, ${alpha * 0.9})`;
      ctx.beginPath();
      ctx.moveTo(sx - 4, sy);
      ctx.lineTo(sx + 2, sy - rise * 0.72);
      ctx.lineTo(sx + 6, sy);
      ctx.closePath();
      ctx.fill();
    }
  }

  for (let p = 0; p < 12; p++) {
    const px = -14 + ((p * 13) % 72) + Math.sin(progress * 8 + p) * 6;
    const py = 24 - progress * (52 + ((p * 19) % 48));
    ctx.fillStyle = p % 2 === 0 ? `rgba(224, 242, 254, ${alpha})` : `rgba(34, 211, 238, ${alpha})`;
    ctx.fillRect(Math.round(px), Math.round(py), 3, 3);
  }

  ctx.restore();
}
