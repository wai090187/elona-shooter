import type { DamagePopup } from './stage_popups';

export function renderPopupsAndCrosshair(
  ctx: CanvasRenderingContext2D,
  popups: readonly DamagePopup[],
  aimX: number,
  aimY: number,
  gunnerRangeGuide?: { originX: number; originY: number; maxRange: number }
): void {
  let reticleX = aimX;
  let reticleY = aimY;
  let isOutOfRange = false;

  if (gunnerRangeGuide) {
    const { originX, originY, maxRange } = gunnerRangeGuide;
    ctx.save();
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.22)';
    ctx.lineWidth = 1.25;
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.arc(originX, originY, maxRange, Math.PI * 0.58, Math.PI * 1.42);
    ctx.stroke();
    ctx.setLineDash([]);

    const dx = aimX - originX;
    const dy = aimY - originY;
    const dist = Math.hypot(dx, dy);
    if (dist > maxRange && dist > 1e-6) {
      isOutOfRange = true;
      const ratio = maxRange / dist;
      reticleX = originX + dx * ratio;
      reticleY = originY + dy * ratio;

      ctx.strokeStyle = 'rgba(248, 113, 113, 0.36)';
      ctx.lineWidth = 1;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(reticleX, reticleY);
      ctx.lineTo(aimX, aimY);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.restore();
  }

  ctx.save();
  ctx.translate(Math.round(reticleX), Math.round(reticleY));
  ctx.strokeStyle = isOutOfRange
    ? 'rgba(248, 113, 113, 0.9)'
    : gunnerRangeGuide
    ? 'rgba(56, 189, 248, 0.92)'
    : 'rgba(250, 204, 21, 0.85)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(0, 0, 12, 0, Math.PI * 2);
  ctx.moveTo(-17, 0);
  ctx.lineTo(-6, 0);
  ctx.moveTo(6, 0);
  ctx.lineTo(17, 0);
  ctx.moveTo(0, -17);
  ctx.lineTo(0, -6);
  ctx.moveTo(0, 6);
  ctx.lineTo(0, 17);
  ctx.stroke();

  ctx.fillStyle = isOutOfRange ? '#f87171' : '#ef4444';
  ctx.beginPath();
  ctx.arc(0, 0, 2.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.save();
  ctx.textAlign = 'center';
  for (const popup of popups) {
    const alpha = Math.max(0, 1 - popup.age / popup.lifetime);
    ctx.globalAlpha = alpha;
    ctx.font = popup.isCrit
      ? '800 15px "JetBrains Mono", monospace'
      : '700 13px "JetBrains Mono", monospace';
    ctx.fillStyle = popup.isCrit ? '#7f1d1d' : '#0f172a';
    ctx.fillText(popup.text, Math.round(popup.x) + 1.5, Math.round(popup.y) + 1.5);
    ctx.fillStyle = popup.color;
    ctx.fillText(popup.text, Math.round(popup.x), Math.round(popup.y));
  }
  ctx.restore();
}
