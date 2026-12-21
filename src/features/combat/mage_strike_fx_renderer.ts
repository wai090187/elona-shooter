import { getMageEffectDefinitions, type LoadedMageAtlas } from '../player/mage_atlas';
import type { ActiveEffect } from './combat';

export function renderMageLightningStrikeEffect(
  ctx: CanvasRenderingContext2D,
  mageAtlas: LoadedMageAtlas,
  ef: ActiveEffect,
  spriteScale: number,
  progress: number,
  alpha: number
): void {
  const mageDefs = getMageEffectDefinitions();
  const maxR = Math.max(20, ef.radius ?? 150);
  const scaleRatio = Math.max(0.35, Math.min(3.5, maxR / 150));
  const rx = 20 * scaleRatio + progress * maxR * 0.85;
  const ry = rx * 0.36;
  const skyTopY = -Math.max(760, ef.y + 80);
  const descentRatio = Math.min(1, progress / 0.22);
  const boltBottomY = skyTopY + (24 - skyTopY) * descentRatio;

  ctx.save();
  ctx.translate(Math.round(ef.x), Math.round(ef.y));

  if (descentRatio >= 0.82) {
    const groundAlpha = alpha * Math.min(1, (descentRatio - 0.82) / 0.18);
    const glowR = 96 * scaleRatio;
    const glowY = -28 * scaleRatio;
    const coreGlow = ctx.createRadialGradient(0, glowY, 6 * scaleRatio, 0, glowY, glowR);
    coreGlow.addColorStop(0, `rgba(254, 249, 195, ${groundAlpha * 0.84})`);
    coreGlow.addColorStop(0.55, `rgba(250, 204, 21, ${groundAlpha * 0.45})`);
    coreGlow.addColorStop(1, 'rgba(234, 179, 8, 0)');
    ctx.fillStyle = coreGlow;
    ctx.beginPath();
    ctx.arc(0, glowY, glowR, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = `rgba(250, 204, 21, ${groundAlpha * 0.9})`;
    ctx.lineWidth = Math.max(1.5, 3.5 * (1 - progress * 0.45) * (0.65 + 0.35 * scaleRatio));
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
      const sScale = spriteScale * 1.9 * scaleRatio;
      const w = fr.width * sScale;
      const h = fr.height * sScale;
      const dstX = -fr.anchorX * sScale;
      const fullTopY = -fr.anchorY * sScale;

      ctx.save();
      ctx.beginPath();
      ctx.rect(dstX - 80 * scaleRatio, skyTopY, w + 160 * scaleRatio, Math.max(12, boltBottomY - skyTopY));
      ctx.clip();

      if (progress < 0.78) {
        const shaftGlowAlpha = alpha * (1 - progress / 0.95);
        const colHalf = 44 * scaleRatio;
        const colGrad = ctx.createLinearGradient(-colHalf, 0, colHalf, 0);
        colGrad.addColorStop(0, 'rgba(250, 204, 21, 0)');
        colGrad.addColorStop(0.5, `rgba(254, 249, 195, ${shaftGlowAlpha * 0.38})`);
        colGrad.addColorStop(1, 'rgba(250, 204, 21, 0)');
        ctx.fillStyle = colGrad;
        ctx.fillRect(-colHalf, skyTopY, colHalf * 2, boltBottomY - skyTopY);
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
