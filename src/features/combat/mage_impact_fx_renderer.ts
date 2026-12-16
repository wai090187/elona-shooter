import { getMageEffectDefinitions, type LoadedMageAtlas } from '../player/mage_atlas';
import type { ActiveEffect } from './combat';

export function renderMageBoltSplashEffect(
  ctx: CanvasRenderingContext2D,
  ef: ActiveEffect,
  progress: number,
  alpha: number
): void {
  const maxR = Math.max(26, ef.radius ?? 68);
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
  const maxR = Math.max(90, ef.radius ?? 220);
  const rx = 28 + Math.min(1, progress * 1.4) * maxR;
  const ry = rx * 0.36;
  ctx.save();
  ctx.translate(Math.round(ef.x), Math.round(ef.y));

  const frostGlow = ctx.createRadialGradient(0, 0, 8, 0, 0, rx);
  frostGlow.addColorStop(0, `rgba(224, 242, 254, ${alpha * 0.72})`);
  frostGlow.addColorStop(0.55, `rgba(34, 211, 238, ${alpha * 0.4})`);
  frostGlow.addColorStop(1, 'rgba(6, 182, 212, 0)');
  ctx.fillStyle = frostGlow;
  ctx.beginPath();
  ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = `rgba(165, 243, 252, ${alpha * 0.92})`;
  ctx.lineWidth = 3.5 * (1 - progress * 0.4);
  ctx.beginPath();
  ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
  ctx.stroke();

  const coreBurst = ctx.createRadialGradient(0, -34, 6, 0, -34, 88);
  coreBurst.addColorStop(0, `rgba(240, 249, 255, ${alpha * 0.78})`);
  coreBurst.addColorStop(0.55, `rgba(103, 232, 249, ${alpha * 0.42})`);
  coreBurst.addColorStop(1, 'rgba(6, 182, 212, 0)');
  ctx.fillStyle = coreBurst;
  ctx.beginPath();
  ctx.arc(0, -34, 88, 0, Math.PI * 2);
  ctx.fill();

  const frames = mageDefs.mage_frozen?.frames ?? [];
  if (frames.length > 0) {
    const fIdx = Math.min(frames.length - 1, Math.floor(progress * frames.length));
    const fr = frames[fIdx];
    const img = mageAtlas.getFrameImage(fr.file);
    if (img) {
      const fScale = spriteScale * 1.7;
      const w = fr.width * fScale;
      const h = fr.height * fScale;
      ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
      ctx.drawImage(img, -fr.anchorX * fScale, -fr.anchorY * fScale, w, h);
    }
  }
  ctx.restore();
}

export function renderMageLightningStrikeEffect(
  ctx: CanvasRenderingContext2D,
  mageAtlas: LoadedMageAtlas,
  ef: ActiveEffect,
  spriteScale: number,
  progress: number,
  alpha: number
): void {
  const mageDefs = getMageEffectDefinitions();
  const maxR = Math.max(70, ef.radius ?? 150);
  const rx = 20 + progress * maxR * 0.85;
  const ry = rx * 0.36;
  const skyTopY = -Math.max(760, ef.y + 80);
  const descentRatio = Math.min(1, progress / 0.22);
  const boltBottomY = skyTopY + (24 - skyTopY) * descentRatio;

  ctx.save();
  ctx.translate(Math.round(ef.x), Math.round(ef.y));

  if (descentRatio >= 0.82) {
    const groundAlpha = alpha * Math.min(1, (descentRatio - 0.82) / 0.18);
    const coreGlow = ctx.createRadialGradient(0, -28, 6, 0, -28, 96);
    coreGlow.addColorStop(0, `rgba(254, 249, 195, ${groundAlpha * 0.84})`);
    coreGlow.addColorStop(0.55, `rgba(250, 204, 21, ${groundAlpha * 0.45})`);
    coreGlow.addColorStop(1, 'rgba(234, 179, 8, 0)');
    ctx.fillStyle = coreGlow;
    ctx.beginPath();
    ctx.arc(0, -28, 96, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = `rgba(250, 204, 21, ${groundAlpha * 0.9})`;
    ctx.lineWidth = 3.5 * (1 - progress * 0.45);
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  const frames = mageDefs.mage_lightning_strike?.frames ?? [];
  if (frames.length > 0) {
    const fIdx = Math.min(frames.length - 1, Math.floor(progress * frames.length));
    const fr = frames[fIdx];
    const img = mageAtlas.getFrameImage(fr.file);
    if (img) {
      const sScale = spriteScale * 1.9;
      const w = fr.width * sScale;
      const h = fr.height * sScale;
      const dstX = -fr.anchorX * sScale;
      const fullTopY = -fr.anchorY * sScale;

      ctx.save();
      ctx.beginPath();
      ctx.rect(dstX - 80, skyTopY, w + 160, Math.max(12, boltBottomY - skyTopY));
      ctx.clip();

      if (progress < 0.78) {
        const shaftGlowAlpha = alpha * (1 - progress / 0.95);
        const colGrad = ctx.createLinearGradient(-44, 0, 44, 0);
        colGrad.addColorStop(0, 'rgba(250, 204, 21, 0)');
        colGrad.addColorStop(0.5, `rgba(254, 249, 195, ${shaftGlowAlpha * 0.38})`);
        colGrad.addColorStop(1, 'rgba(250, 204, 21, 0)');
        ctx.fillStyle = colGrad;
        ctx.fillRect(-44, skyTopY, 88, boltBottomY - skyTopY);
      }

      ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
      if (fIdx < frames.length - 1) {
        const splitFrac = 0.46;
        const srcSplitY = Math.max(8, Math.floor(img.height * splitFrac));
        const splitCanvasY = fullTopY + h * splitFrac;
        const upperDstH = Math.max(12, splitCanvasY - skyTopY);
        ctx.drawImage(img, 0, 0, img.width, srcSplitY, dstX, skyTopY, w, upperDstH);
        ctx.drawImage(
          img,
          0,
          srcSplitY,
          img.width,
          img.height - srcSplitY,
          dstX,
          splitCanvasY,
          w,
          h * (1 - splitFrac)
        );
      } else {
        ctx.drawImage(img, dstX, fullTopY, w, h);
      }
      ctx.restore();
    }
  }
  ctx.restore();
}
