import type { ActiveEffect } from './combat';

function drawHexOutline(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number
): void {
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const angle = (Math.PI / 3) * i - Math.PI / 6;
    const px = cx + Math.cos(angle) * radius;
    const py = cy + Math.sin(angle) * radius;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

export function renderPaladinCleavesAndBuffs(
  ctx: CanvasRenderingContext2D,
  ef: ActiveEffect,
  progress: number,
  alpha: number
): boolean {
  if (ef.type === 'pala_normal_cleave') {
    const maxR = Math.max(18, ef.radius ?? 78);
    const rx = maxR * (0.52 + progress * 0.48);
    const ry = rx * 0.32;
    ctx.save();
    ctx.translate(Math.round(ef.x), Math.round(ef.y + 18));
    ctx.strokeStyle = `rgba(96, 165, 250, ${alpha * 0.78})`;
    ctx.lineWidth = 2.6 * (1 - progress * 0.45);
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = `rgba(253, 224, 71, ${alpha * 0.65})`;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.ellipse(0, 0, rx * 0.64, ry * 0.64, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
    return true;
  }

  if (ef.type === 'pala_shield_aura') {
    const s = Math.max(0.35, Math.min(3.5, (ef.radius ?? 48) / 48));
    const r = (34 + progress * 24) * s;
    ctx.save();
    ctx.translate(Math.round(ef.x), Math.round(ef.y - 6));
    ctx.strokeStyle = `rgba(125, 211, 252, ${alpha * 0.85})`;
    ctx.lineWidth = 2.5 * (1 - progress * 0.4);
    drawHexOutline(ctx, 0, 0, r);
    ctx.stroke();

    ctx.strokeStyle = `rgba(253, 224, 71, ${alpha * 0.7})`;
    ctx.lineWidth = 1.6;
    drawHexOutline(ctx, 0, 0, r * 0.84);
    ctx.stroke();
    ctx.restore();
    return true;
  }

  if (ef.type === 'pala_shield_bash_fx') {
    const reach = Math.max(24, ef.length ?? 157);
    const arcScale = Math.max(0.4, Math.min(3.0, reach / 157));
    ctx.save();
    ctx.translate(Math.round(ef.x), Math.round(ef.y));
    ctx.scale(ef.direction, 1);

    const tipX = reach * 0.75;
    ctx.strokeStyle = `rgba(254, 240, 138, ${alpha * 0.92})`;
    ctx.lineWidth = 2.4 * (1 - progress * 0.45);
    ctx.beginPath();
    ctx.arc(tipX, 0, (14 + progress * 16) * arcScale, -0.9, 0.9);
    ctx.stroke();

    ctx.strokeStyle = `rgba(253, 224, 71, ${alpha * 0.7})`;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(tipX - 10 * arcScale, -8 * arcScale);
    ctx.lineTo(tipX + (10 + progress * 12) * arcScale, -14 * arcScale);
    ctx.moveTo(tipX - 8 * arcScale, 8 * arcScale);
    ctx.lineTo(tipX + (12 + progress * 12) * arcScale, 13 * arcScale);
    ctx.stroke();
    ctx.restore();
    return true;
  }

  if (ef.type === 'pala_immortal_fx') {
    const s = Math.max(0.35, Math.min(3.5, (ef.radius ?? 56) / 56));
    ctx.save();
    ctx.translate(Math.round(ef.x), Math.round(ef.y));
    const rx = (26 + progress * 34) * s;
    const ry = (9 + progress * 12) * s;
    ctx.strokeStyle = `rgba(250, 204, 21, ${alpha * 0.95})`;
    ctx.lineWidth = 3 * (1 - progress * 0.4);
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = `rgba(254, 249, 195, ${alpha * 0.75})`;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.ellipse(0, 0, rx * 0.7, ry * 0.7, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
    return true;
  }

  return false;
}
