import { getMageEffectDefinitions, type LoadedMageAtlas } from '../player/mage_atlas';
import type { ActiveEffect } from './combat';
import { getEffectRadiusScale } from './combat_fx_scaling';
import {
  buildArcPoints,
  drawGoldSparkArcs,
  drawLightningStrand,
  hashNoise,
} from './mage_lightning_geometry';

function drawImpactStarburst(
  ctx: CanvasRenderingContext2D,
  mageAtlas: LoadedMageAtlas,
  x: number,
  y: number,
  spriteScale: number,
  alpha: number,
  flash: number,
  snapStep: number,
  nodeIdx: number,
  radiusScale: number
): void {
  const glowR = (30 + flash * 16) * (spriteScale / 0.48) * radiusScale;
  const glow = ctx.createRadialGradient(x, y, 2, x, y, glowR);
  glow.addColorStop(0, `rgba(255, 255, 255, ${Math.min(1, alpha * (0.85 + flash * 0.15))})`);
  glow.addColorStop(0.38, `rgba(125, 211, 252, ${alpha * 0.72})`);
  glow.addColorStop(1, 'rgba(14, 165, 233, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(x, y, glowR, 0, Math.PI * 2);
  ctx.fill();

  const frames = getMageEffectDefinitions().mage_lightning_chain?.frames ?? [];
  if (frames.length > 0) {
    const fr = frames[(snapStep + nodeIdx) % frames.length];
    const img = mageAtlas.getFrameImage(fr.file);
    if (img) {
      const cScale = spriteScale * (0.68 + flash * 0.22) * radiusScale;
      const w = fr.width * cScale;
      const h = fr.height * cScale;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(((nodeIdx * 1.15 + (snapStep % 3) * 0.18) % (Math.PI * 2)));
      ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
      ctx.drawImage(img, -w * 0.5, -h * 0.5, w, h);
      ctx.restore();
    }
  }

  drawGoldSparkArcs(ctx, x, y, glowR * 0.95, alpha, snapStep * 5.1 + nodeIdx * 17, 4);
}

export function renderMageChainLightningEffect(
  ctx: CanvasRenderingContext2D,
  mageAtlas: LoadedMageAtlas,
  ef: ActiveEffect,
  spriteScale: number
): void {
  const pts = ef.chainPoints ?? [{ x: ef.x, y: ef.y }];
  const progress = Math.max(0, Math.min(1, ef.age / Math.max(0.05, ef.lifetime)));
  const fadeAlpha = progress > 0.68 ? Math.max(0, (1 - progress) / 0.32) : 1;
  const snapStep = Math.floor(ef.age * 24);
  const hopCount = Math.max(1, pts.length - 1);
  const hopInterval = Math.min(0.045, 0.16 / hopCount);
  const radiusScale = 0.55 + 0.45 * getEffectRadiusScale('mage_lightning_chain', ef.radius, 260);

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  if (pts.length >= 1) {
    const originR = 22 * (spriteScale / 0.48);
    const originGlow = ctx.createRadialGradient(pts[0].x, pts[0].y, 2, pts[0].x, pts[0].y, originR);
    originGlow.addColorStop(0, `rgba(240, 249, 255, ${fadeAlpha * 0.95})`);
    originGlow.addColorStop(0.45, `rgba(56, 189, 248, ${fadeAlpha * 0.65})`);
    originGlow.addColorStop(1, 'rgba(14, 165, 233, 0)');
    ctx.fillStyle = originGlow;
    ctx.beginPath();
    ctx.arc(pts[0].x, pts[0].y, originR, 0, Math.PI * 2);
    ctx.fill();
  }

  for (let i = 1; i < pts.length; i++) {
    const linkDelay = (i - 1) * hopInterval;
    if (ef.age < linkDelay) continue;

    const a = pts[i - 1];
    const b = pts[i];
    const dist = Math.hypot(b.x - a.x, b.y - a.y);
    const flash = Math.max(0, 1 - (ef.age - linkDelay) / 0.16);
    const segAlpha = fadeAlpha * (0.84 + flash * 0.16);
    const widthScale = (1 - progress * 0.32) * (0.95 + flash * 0.3);
    const bow = Math.min(34, Math.max(12, dist * 0.17));
    const steps = Math.max(5, Math.min(9, Math.round(dist / 36)));
    const seed = snapStep * 19.3 + i * 41.7;

    const upperArc = buildArcPoints(a.x, a.y, b.x, b.y, bow, seed, steps);
    const lowerArc = buildArcPoints(a.x, a.y, b.x, b.y, -bow, seed + 97.1, steps);
    drawLightningStrand(ctx, upperArc, segAlpha, widthScale);
    drawLightningStrand(ctx, lowerArc, segAlpha * 0.94, widthScale * 0.9);

    for (let f = 0; f < 2; f++) {
      const source = f === 0 ? upperArc : lowerArc;
      const anchor = source[Math.min(source.length - 2, Math.max(1, Math.floor(source.length * 0.45)))];
      const forkAngle = Math.atan2(b.y - a.y, b.x - a.x) + (f === 0 ? -0.85 : 0.85) + hashNoise(seed + f * 53) * 0.4;
      const forkLen = Math.min(48, Math.max(20, dist * 0.24));
      const forkArc = buildArcPoints(
        anchor.x,
        anchor.y,
        anchor.x + Math.cos(forkAngle) * forkLen,
        anchor.y + Math.sin(forkAngle) * forkLen,
        6,
        seed + 150 + f * 29,
        3
      );
      drawLightningStrand(ctx, forkArc, segAlpha * 0.72, widthScale * 0.56);
    }

    drawGoldSparkArcs(
      ctx,
      (a.x + b.x) * 0.5,
      (a.y + b.y) * 0.5,
      Math.max(16, bow),
      segAlpha * 0.9,
      seed + 211,
      2
    );
    drawImpactStarburst(ctx, mageAtlas, b.x, b.y, spriteScale, segAlpha, flash, snapStep, i, radiusScale);
  }

  ctx.restore();
}
