import type { ActiveEffect } from './combat';

export function renderSwordEffect(
  ctx: CanvasRenderingContext2D,
  ef: ActiveEffect,
  progress: number,
  alpha: number
): boolean {
  if (ef.type === 'sword_slash_arc' || ef.type === 'sword_fire_arc') {
    const isFire = ef.type === 'sword_fire_arc';
    const rScale = Math.max(0.35, Math.min(3.5, (ef.radius ?? (isFire ? 60 : 58)) / (isFire ? 60 : 58)));
    ctx.save();
    ctx.translate(Math.round(ef.x), Math.round(ef.y));
    ctx.scale(ef.direction, 1);
    const r = ((isFire ? 30 : 28) + progress * 16) * rScale;
    ctx.strokeStyle = isFire
      ? `rgba(249, 115, 22, ${alpha})`
      : `rgba(125, 211, 252, ${alpha * 0.9})`;
    ctx.lineWidth = Math.max(1.8, (isFire ? 7 : 5) * (1 - progress * 0.45) * (0.65 + 0.35 * rScale));
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(-2, 0, r, -1.05, 1.05);
    ctx.stroke();
    ctx.strokeStyle = isFire
      ? `rgba(254, 240, 138, ${alpha})`
      : `rgba(240, 249, 255, ${alpha})`;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(-2, 0, r, -0.85, 0.85);
    ctx.stroke();
    ctx.restore();
    return true;
  }

  if (ef.type === 'sword_tornado_ring') {
    ctx.save();
    ctx.translate(Math.round(ef.x), Math.round(ef.y));
    const baseR = Math.max(20, ef.length ?? 105);
    const rx = baseR * (0.55 + progress * 0.62);
    const ry = rx * 0.36;
    const spin = progress * Math.PI * 5;

    ctx.strokeStyle = `rgba(34, 211, 238, ${alpha * 0.88})`;
    ctx.lineWidth = 5 * (1 - progress * 0.45);
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = `rgba(224, 242, 254, ${alpha * 0.9})`;
    ctx.lineWidth = 2.6 * (1 - progress * 0.4);
    ctx.beginPath();
    ctx.ellipse(0, -14 - progress * 24, rx * 0.72, ry * 0.72, 0, spin, spin + Math.PI * 1.45);
    ctx.stroke();

    ctx.strokeStyle = `rgba(94, 234, 212, ${alpha * 0.78})`;
    ctx.lineWidth = 3 * (1 - progress * 0.45);
    ctx.beginPath();
    ctx.ellipse(0, -28 - progress * 42, rx * 0.48, ry * 0.5, 0, -spin, -spin + Math.PI * 1.3);
    ctx.stroke();

    ctx.restore();
    return true;
  }

  if (ef.type === 'sword_lightning_bolt') {
    const boltLen = Math.max(20, ef.length ?? 60);
    ctx.save();
    ctx.translate(Math.round(ef.x), Math.round(ef.y));
    ctx.scale(ef.direction, 1);
    ctx.strokeStyle = `rgba(253, 224, 71, ${alpha})`;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(-12, -6);
    ctx.lineTo(boltLen * 0.25, 7);
    ctx.lineTo(boltLen * 0.52, -9);
    ctx.lineTo(boltLen * 0.78, 5);
    ctx.lineTo(boltLen, -2);
    ctx.stroke();
    ctx.strokeStyle = `rgba(254, 249, 195, ${alpha})`;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-8, -3);
    ctx.lineTo(boltLen * 0.3, 4);
    ctx.lineTo(boltLen * 0.65, -5);
    ctx.lineTo(boltLen, -1);
    ctx.stroke();
    ctx.restore();
    return true;
  }

  if (ef.type === 'sword_combo_slash') {
    const step = ef.comboStep ?? 1;
    const tilt = step === 1 ? -0.38 : step === 2 ? 0.36 : 0;
    const rScale = Math.max(0.35, Math.min(3.5, (ef.radius ?? 64) / 64));
    const radius = ((step === 3 ? 40 : 32) + progress * 16) * rScale;
    const outerColor =
      step === 3
        ? `rgba(250, 204, 21, ${alpha})`
        : `rgba(56, 189, 248, ${alpha * 0.95})`;
    const innerColor =
      step === 3
        ? `rgba(254, 249, 195, ${alpha})`
        : `rgba(224, 242, 254, ${alpha})`;
    ctx.save();
    ctx.translate(Math.round(ef.x), Math.round(ef.y));
    ctx.scale(ef.direction, 1);
    ctx.rotate(tilt);
    ctx.strokeStyle = outerColor;
    ctx.lineWidth = Math.max(2, (step === 3 ? 8 : 6) * (1 - progress * 0.45) * (0.65 + 0.35 * rScale));
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(-4, 0, radius, -1.1, 1.1);
    ctx.stroke();
    ctx.strokeStyle = innerColor;
    ctx.lineWidth = step === 3 ? 3.2 : 2.4;
    ctx.beginPath();
    ctx.arc(-2, 0, radius, -0.88, 0.88);
    ctx.stroke();
    ctx.restore();
    return true;
  }

  if (ef.type === 'sword_pillar_shock') {
    const rScale = Math.max(0.35, Math.min(3.5, (ef.radius ?? 60) / 60));
    ctx.save();
    ctx.translate(Math.round(ef.x), Math.round(ef.y));
    const rx = (22 + progress * 38) * rScale;
    const ry = (8 + progress * 14) * rScale;
    ctx.strokeStyle = `rgba(56, 189, 248, ${alpha * 0.95})`;
    ctx.lineWidth = Math.max(1.5, 4.5 * (1 - progress * 0.5) * (0.65 + 0.35 * rScale));
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = `rgba(224, 242, 254, ${alpha})`;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.ellipse(0, 0, rx * 0.72, ry * 0.72, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
    return true;
  }

  return false;
}
