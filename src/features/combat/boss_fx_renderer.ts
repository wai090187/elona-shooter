import { renderGhostBladeSlashEffect } from './boss_ghost_fx_renderer';
import type { ActiveEffect } from './combat';

export function renderBossAttackEffect(
  ctx: CanvasRenderingContext2D,
  ef: ActiveEffect,
  progress: number,
  alpha: number
): boolean {
  if (ef.type === 'boss_slime_slam') {
    ctx.save();
    ctx.translate(Math.round(ef.x), Math.round(ef.y));

    if (progress < 0.35) {
      const flashAlpha = (1 - progress / 0.35) * 0.85;
      const flashGlow = ctx.createRadialGradient(0, -8, 4, 0, -8, 72);
      flashGlow.addColorStop(0, `rgba(254, 240, 138, ${flashAlpha})`);
      flashGlow.addColorStop(0.45, `rgba(249, 115, 22, ${flashAlpha * 0.75})`);
      flashGlow.addColorStop(1, 'rgba(249, 115, 22, 0)');
      ctx.fillStyle = flashGlow;
      ctx.beginPath();
      ctx.arc(0, -8, 72, 0, Math.PI * 2);
      ctx.fill();
    }

    const outerRx = 22 + progress * 92;
    const outerRy = 9 + progress * 24;
    ctx.strokeStyle = `rgba(249, 115, 22, ${alpha * 0.95})`;
    ctx.lineWidth = Math.max(1.5, 5.5 * (1 - progress * 0.6));
    ctx.beginPath();
    ctx.ellipse(0, 0, outerRx, outerRy, 0, 0, Math.PI * 2);
    ctx.stroke();

    const innerRx = 12 + progress * 64;
    const innerRy = 5 + progress * 17;
    ctx.strokeStyle = `rgba(190, 242, 100, ${alpha * 0.95})`;
    ctx.lineWidth = Math.max(1, 3.5 * (1 - progress * 0.5));
    ctx.beginPath();
    ctx.ellipse(0, 0, innerRx, innerRy, 0, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = `rgba(251, 146, 60, ${alpha * 0.85})`;
    ctx.lineWidth = 2;
    const crackAngles = [-2.5, -1.8, -0.5, 0.35, 1.2, 2.3];
    for (let i = 0; i < crackAngles.length; i++) {
      const ang = crackAngles[i];
      const len = 18 + progress * (38 + (i % 2) * 14);
      ctx.beginPath();
      ctx.moveTo(Math.cos(ang) * 8, Math.sin(ang) * 4);
      ctx.lineTo(Math.cos(ang) * len, Math.sin(ang) * len * 0.34);
      ctx.stroke();
    }

    for (let i = 0; i < 10; i++) {
      const dir = i % 2 === 0 ? 1 : -1;
      const speedX = (18 + ((i * 19) % 54)) * dir;
      const arcPeak = 32 + ((i * 17) % 44);
      const px = speedX * progress;
      const py = -4 * arcPeak * progress * (1 - progress) - 4;
      ctx.fillStyle =
        i % 3 === 0 ? `rgba(254, 240, 138, ${alpha})` : `rgba(163, 230, 53, ${alpha})`;
      ctx.beginPath();
      ctx.arc(px, py, 3.5 - progress * 1.6, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
    return true;
  }

  if (ef.type === 'boss_ghost_slash') {
    renderGhostBladeSlashEffect(ctx, ef, progress, alpha);
    return true;
  }

  return false;
}
