import { getMageEffectDefinitions, type LoadedMageAtlas } from '../player/mage_atlas';
import type { ActiveEffect, ActiveProjectile } from './combat';

function drawFlameCarpet(
  ctx: CanvasRenderingContext2D,
  mageAtlas: LoadedMageAtlas,
  proj: ActiveProjectile,
  spriteScale: number
): void {
  const mageDefs = getMageEffectDefinitions();
  const def = mageDefs.mage_flame;
  const frames = def?.frames ?? [];
  const fadeOut =
    proj.age > proj.lifetime - 0.6
      ? Math.max(0, (proj.lifetime - proj.age) / 0.6)
      : Math.min(1, proj.age / 0.2);
  const rx = Math.max(70, proj.hitRadius);
  const ry = rx * 0.34;
  const pulse = 0.86 + 0.14 * Math.sin(proj.age * 11);

  ctx.save();
  ctx.globalAlpha = fadeOut;
  ctx.translate(Math.round(proj.targetX), Math.round(proj.targetY));

  ctx.save();
  ctx.scale(1, ry / rx);
  const carpetGrad = ctx.createRadialGradient(0, 0, rx * 0.12, 0, 0, rx);
  carpetGrad.addColorStop(0, `rgba(253, 224, 71, ${0.48 * pulse})`);
  carpetGrad.addColorStop(0.55, `rgba(249, 115, 22, ${0.56 * pulse})`);
  carpetGrad.addColorStop(0.82, `rgba(234, 88, 12, ${0.44 * pulse})`);
  carpetGrad.addColorStop(0.95, `rgba(220, 38, 38, ${0.22 * pulse})`);
  carpetGrad.addColorStop(1, 'rgba(153, 27, 27, 0)');
  ctx.fillStyle = carpetGrad;
  ctx.beginPath();
  ctx.arc(0, 0, rx, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  if (frames.length > 0) {
    const baseScale = spriteScale * 0.54;
    const anchors = [
      { ox: -rx * 0.84, oy: ry * 0.06, phase: 1, scale: 0.96 },
      { ox: -rx * 0.68, oy: -ry * 0.16, phase: 0, scale: 0.98 },
      { ox: -rx * 0.44, oy: ry * 0.24, phase: 2, scale: 0.98 },
      { ox: -rx * 0.24, oy: -ry * 0.3, phase: 1, scale: 0.96 },
      { ox: -rx * 0.06, oy: ry * 0.12, phase: 4, scale: 1.08 },
      { ox: rx * 0.18, oy: -ry * 0.26, phase: 3, scale: 0.98 },
      { ox: rx * 0.36, oy: ry * 0.26, phase: 1, scale: 0.96 },
      { ox: rx * 0.64, oy: -ry * 0.14, phase: 2, scale: 0.98 },
      { ox: rx * 0.82, oy: ry * 0.08, phase: 4, scale: 0.96 },
      { ox: -rx * 0.54, oy: -ry * 0.32, phase: 3, scale: 0.88 },
      { ox: rx * 0.52, oy: -ry * 0.3, phase: 0, scale: 0.9 },
    ];
    for (const node of anchors) {
      const idx = (Math.floor(proj.age * (def?.fps ?? 10)) + node.phase) % frames.length;
      const fr = frames[idx];
      const img = mageAtlas.getFrameImage(fr.file);
      if (!img) continue;
      const fScale = baseScale * node.scale;
      const w = fr.width * fScale;
      const h = fr.height * fScale;
      ctx.drawImage(img, node.ox - fr.anchorX * fScale, node.oy - fr.anchorY * fScale, w, h);
    }
  }

  for (let i = 0; i < 14; i++) {
    const cycle = (proj.age * (0.9 + (i % 3) * 0.25) + i * 0.19) % 1;
    const angle = i * 2.39996 + Math.sin(proj.age * 2 + i) * 0.12;
    const radial = 0.25 + ((i * 37) % 68) / 100;
    const ex = Math.cos(angle) * rx * radial;
    const ey = Math.sin(angle) * ry * radial - cycle * 26;
    const emberAlpha = (1 - cycle) * (0.6 + 0.4 * Math.sin(proj.age * 16 + i));
    const emberRadius = (1.9 + (i % 3) * 0.9) * (1 - cycle * 0.45);
    ctx.fillStyle =
      i % 3 === 0
        ? `rgba(254, 240, 138, ${Math.max(0, emberAlpha)})`
        : `rgba(251, 146, 60, ${Math.max(0, emberAlpha)})`;
    ctx.beginPath();
    ctx.arc(ex, ey, emberRadius, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

export function renderMageGroundZones(
  ctx: CanvasRenderingContext2D,
  mageAtlas: LoadedMageAtlas,
  projectiles: readonly ActiveProjectile[],
  spriteScale: number
): void {
  for (const proj of projectiles) {
    if (proj.type === 'mage_flame') {
      drawFlameCarpet(ctx, mageAtlas, proj, spriteScale);
    }
  }
}

export function renderMageProjectile(
  ctx: CanvasRenderingContext2D,
  mageAtlas: LoadedMageAtlas,
  proj: ActiveProjectile,
  spriteScale: number
): boolean {
  const mageDefs = getMageEffectDefinitions();

  if (proj.type === 'mage_bolt') {
    const def = mageDefs.mage_bolt;
    const frame = def?.frames?.[0];
    const img = frame ? mageAtlas.getFrameImage(frame.file) : null;
    ctx.save();
    ctx.translate(Math.round(proj.x), Math.round(proj.y));
    const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, 18);
    glow.addColorStop(0, 'rgba(224, 242, 254, 0.9)');
    glow.addColorStop(0.5, 'rgba(56, 189, 248, 0.6)');
    glow.addColorStop(1, 'rgba(14, 165, 233, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, 18, 0, Math.PI * 2);
    ctx.fill();

    if (img && frame) {
      const bScale = spriteScale * 0.42;
      const w = frame.width * bScale;
      const h = frame.height * bScale;
      ctx.rotate(proj.angle);
      ctx.drawImage(img, -w * 0.55, -h * 0.5, w, h);
    }
    ctx.restore();
    return true;
  }

  if (proj.type === 'mage_beam') {
    const def = mageDefs.mage_beam;
    const frame = def?.frames?.[0];
    const img = frame ? mageAtlas.getFrameImage(frame.file) : null;
    const beamAlpha =
      proj.age > proj.lifetime * 0.72
        ? (proj.lifetime - proj.age) / (proj.lifetime * 0.28)
        : 1;
    const beamLen = proj.maxRange > 0 ? proj.maxRange : 1450;

    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, beamAlpha));
    ctx.translate(Math.round(proj.x), Math.round(proj.y));
    ctx.rotate(proj.angle);

    const beamGrad = ctx.createLinearGradient(0, -18, 0, 18);
    beamGrad.addColorStop(0, 'rgba(56, 189, 248, 0)');
    beamGrad.addColorStop(0.3, 'rgba(56, 189, 248, 0.72)');
    beamGrad.addColorStop(0.5, 'rgba(240, 249, 255, 0.96)');
    beamGrad.addColorStop(0.7, 'rgba(56, 189, 248, 0.72)');
    beamGrad.addColorStop(1, 'rgba(56, 189, 248, 0)');
    ctx.fillStyle = beamGrad;
    ctx.fillRect(0, -18, beamLen, 36);

    if (img && frame) {
      const bScale = spriteScale * 0.65;
      const segW = frame.width * bScale;
      const segH = frame.height * bScale;
      const stepX = Math.max(24, segW * 0.72);
      const count = Math.ceil(beamLen / stepX) + 1;
      for (let i = 0; i < count; i++) {
        ctx.drawImage(img, i * stepX, -segH * 0.5, segW, segH);
      }
    }
    ctx.restore();
    return true;
  }

  if (proj.type === 'mage_flame') {
    return true;
  }

  return false;
}

export function renderMageEffect(
  ctx: CanvasRenderingContext2D,
  mageAtlas: LoadedMageAtlas,
  ef: ActiveEffect,
  spriteScale: number
): boolean {
  const progress = ef.age / ef.lifetime;
  const alpha = progress > 0.65 ? 1 - (progress - 0.65) / 0.35 : 1;
  const mageDefs = getMageEffectDefinitions();

  if (ef.type === 'mage_bolt_splash') {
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
    return true;
  }

  if (ef.type === 'mage_lightning_chain') {
    const pts = ef.chainPoints ?? [{ x: ef.x, y: ef.y }];
    ctx.save();
    if (pts.length >= 2) {
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      for (let pass = 0; pass < 2; pass++) {
        ctx.strokeStyle =
          pass === 0 ? `rgba(56, 189, 248, ${alpha * 0.88})` : `rgba(240, 249, 255, ${alpha})`;
        ctx.lineWidth = pass === 0 ? 6 * (1 - progress * 0.4) : 2.2;
        ctx.beginPath();
        ctx.moveTo(pts[0].x, pts[0].y);
        for (let i = 1; i < pts.length; i++) {
          const ax = pts[i - 1].x;
          const ay = pts[i - 1].y;
          const bx = pts[i].x;
          const by = pts[i].y;
          const midX = (ax + bx) * 0.5;
          const midY = (ay + by) * 0.5;
          const jitter = Math.sin(ef.age * 45 + i * 2.1) * 14;
          ctx.lineTo(midX + jitter * 0.35, midY - jitter);
          ctx.lineTo(bx, by);
        }
        ctx.stroke();
      }
    }

    const frames = mageDefs.mage_lightning_chain?.frames ?? [];
    if (frames.length > 0) {
      const fIdx = Math.floor(ef.age * 12) % frames.length;
      const fr = frames[fIdx];
      const img = mageAtlas.getFrameImage(fr.file);
      if (img) {
        const cScale = spriteScale * 0.42;
        const w = fr.width * cScale;
        const h = fr.height * cScale;
        ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
        for (let i = 1; i < pts.length; i++) {
          ctx.drawImage(img, pts[i].x - w * 0.5, pts[i].y - h * 0.5, w, h);
        }
      }
    }
    ctx.restore();
    return true;
  }

  if (ef.type === 'mage_frozen_impact') {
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
    return true;
  }

  if (ef.type === 'mage_lightning_strike_impact') {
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
    return true;
  }

  return false;
}
