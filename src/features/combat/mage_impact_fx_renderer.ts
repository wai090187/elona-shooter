import { getMageEffectDefinitions, type LoadedMageAtlas } from '../player/mage_atlas';
import type { ActiveEffect } from './combat';

export function renderMageBoltSplashEffect(
  ctx: CanvasRenderingContext2D,
  ef: ActiveEffect,
  progress: number,
  alpha: number
): void {
  const maxR = Math.max(12, ef.radius ?? 68);
  const r = 10 + progress * maxR * 0.78;
  ctx.save();
  ctx.translate(Math.round(ef.x), Math.round(ef.y));
  const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, r);
  glow.addColorStop(0, `rgba(224, 242, 254, ${alpha * 0.75})`);
  glow.addColorStop(0.55, `rgba(56, 189, 248, ${alpha * 0.48})`);
  glow.addColorStop(1, 'rgba(14, 165, 233, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = `rgba(125, 211, 252, ${alpha * 0.85})`;
  ctx.lineWidth = 2.2 * (1 - progress * 0.45);
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.85, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

export function renderMageFrozenImpactEffect(
  ctx: CanvasRenderingContext2D,
  mageAtlas: LoadedMageAtlas,
  ef: ActiveEffect,
  spriteScale: number,
  progress: number,
  alpha: number
): void {
  const mageDefs = getMageEffectDefinitions();
  const maxR = Math.max(24, ef.radius ?? 220);
  const scaleRatio = Math.max(0.35, Math.min(3.5, maxR / 220));
  const rx = 28 * scaleRatio + Math.min(1, progress * 1.4) * maxR;
  const ry = rx * 0.36;
  ctx.save();
  ctx.translate(Math.round(ef.x), Math.round(ef.y));

  const frostGlow = ctx.createRadialGradient(0, 0, 8 * scaleRatio, 0, 0, rx);
  frostGlow.addColorStop(0, `rgba(224, 242, 254, ${alpha * 0.72})`);
  frostGlow.addColorStop(0.55, `rgba(34, 211, 238, ${alpha * 0.4})`);
  frostGlow.addColorStop(1, 'rgba(6, 182, 212, 0)');
  ctx.fillStyle = frostGlow;
  ctx.beginPath();
  ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = `rgba(165, 243, 252, ${alpha * 0.92})`;
  ctx.lineWidth = Math.max(1.5, 3.5 * (1 - progress * 0.4) * (0.65 + 0.35 * scaleRatio));
  ctx.beginPath();
  ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
  ctx.stroke();

  const burstR = 88 * scaleRatio;
  const burstY = -34 * scaleRatio;
  const coreBurst = ctx.createRadialGradient(0, burstY, 6 * scaleRatio, 0, burstY, burstR);
  coreBurst.addColorStop(0, `rgba(240, 249, 255, ${alpha * 0.78})`);
  coreBurst.addColorStop(0.55, `rgba(103, 232, 249, ${alpha * 0.42})`);
  coreBurst.addColorStop(1, 'rgba(6, 182, 212, 0)');
  ctx.fillStyle = coreBurst;
  ctx.beginPath();
  ctx.arc(0, burstY, burstR, 0, Math.PI * 2);
  ctx.fill();

  const frames = mageDefs.mage_frozen?.frames ?? [];
  if (frames.length > 0) {
    const fIdx = Math.min(frames.length - 1, Math.floor(progress * frames.length));
    const fr = frames[fIdx];
    const img = mageAtlas.getFrameImage(fr.file);
    if (img) {
      const fScale = spriteScale * 1.7 * scaleRatio;
      const w = fr.width * fScale;
      const h = fr.height * fScale;
      ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
      ctx.drawImage(img, -fr.anchorX * fScale, -fr.anchorY * fScale, w, h);
    }
  }
  ctx.restore();
}

export { renderMageLightningStrikeEffect } from './mage_strike_fx_renderer';
