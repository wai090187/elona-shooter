import { runtimeConfig } from '../../shared/runtime_config';
import { getPaladinEffectDefinitions, type LoadedPaladinAtlas } from '../player/paladin_atlas';
import type { ActiveEffect, ActiveProjectile } from './combat';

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

export function renderPaladinProjectile(
  ctx: CanvasRenderingContext2D,
  paladinAtlas: LoadedPaladinAtlas,
  proj: ActiveProjectile,
  _spriteScale: number
): boolean {
  if (proj.type !== 'pala_earth_wave') return false;

  const progress = Math.min(1, proj.age / Math.max(0.1, proj.lifetime));
  const fade = progress > 0.82 ? Math.max(0, (1 - progress) / 0.18) : 1;
  const defs = getPaladinEffectDefinitions();
  const earthDef = defs.pala_earth_wave;
  const frames = earthDef?.frames ?? [];
  const fIdx =
    frames.length > 0 ? Math.min(frames.length - 1, Math.floor(progress * frames.length)) : 0;
  const frame = frames[fIdx];
  const img = frame ? paladinAtlas.getFrameImage(frame.file) : null;

  ctx.save();
  ctx.globalAlpha = fade;
  ctx.translate(Math.round(proj.x), Math.round(proj.y));
  ctx.scale(proj.direction, 1);

  if (img && frame) {
    const fxScale = runtimeConfig.paladin.spriteScale;
    const w = frame.width * fxScale;
    const h = frame.height * fxScale;
    ctx.drawImage(img, -frame.anchorX * fxScale, -frame.anchorY * fxScale, w, h);
    ctx.restore();
    return true;
  }

  const rise = Math.min(1, proj.age / 0.14);
  const h1 = 44 * rise;
  ctx.fillStyle = '#78716c';
  ctx.strokeStyle = '#1c1917';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-14, 3);
  ctx.lineTo(4, -h1);
  ctx.lineTo(22, 3);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.restore();
  return true;
}

export function renderPaladinEffect(
  ctx: CanvasRenderingContext2D,
  paladinAtlas: LoadedPaladinAtlas,
  ef: ActiveEffect,
  _spriteScale: number
): boolean {
  const progress = ef.age / ef.lifetime;
  const alpha = progress > 0.65 ? 1 - (progress - 0.65) / 0.35 : 1;
  const palaScale = runtimeConfig.paladin.spriteScale;

  if (ef.type === 'pala_normal_cleave') {
    const maxR = Math.max(48, ef.radius ?? 76);
    const rx = maxR * (0.42 + progress * 0.45);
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
    const r = 34 + progress * 24;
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
    const reach = Math.max(64, ef.length ?? 110);
    ctx.save();
    ctx.translate(Math.round(ef.x), Math.round(ef.y));
    ctx.scale(ef.direction, 1);

    // Subtle lightning spark burst at the lance impact front (leaves Frame 4 sprite clear)
    const tipX = reach * 0.75;
    ctx.strokeStyle = `rgba(254, 240, 138, ${alpha * 0.92})`;
    ctx.lineWidth = 2.4 * (1 - progress * 0.45);
    ctx.beginPath();
    ctx.arc(tipX, 0, 14 + progress * 16, -0.9, 0.9);
    ctx.stroke();

    ctx.strokeStyle = `rgba(253, 224, 71, ${alpha * 0.7})`;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(tipX - 10, -8);
    ctx.lineTo(tipX + 10 + progress * 12, -14);
    ctx.moveTo(tipX - 8, 8);
    ctx.lineTo(tipX + 12 + progress * 12, 13);
    ctx.stroke();
    ctx.restore();
    return true;
  }

  if (ef.type === 'pala_holy_jump_fx') {
    ctx.save();
    ctx.translate(Math.round(ef.x), Math.round(ef.y));
    const isLanding = (ef.comboStep ?? 2) >= 2;
    const maxR = isLanding ? Math.max(100, ef.length ?? 145) : 44;
    const rx = 20 + progress * maxR;
    const ry = rx * 0.32;

    if (isLanding) {
      ctx.strokeStyle = `rgba(253, 224, 71, ${alpha * 0.9})`;
      ctx.lineWidth = 3.5 * (1 - progress * 0.45);
      ctx.beginPath();
      ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
      ctx.stroke();

      const jumpDef = getPaladinEffectDefinitions().pala_holy_jump;
      const frame = jumpDef?.frames?.[0];
      const img = frame ? paladinAtlas.getFrameImage(frame.file) : null;
      if (img && frame) {
        const fxScale = palaScale * (1.02 + Math.sin(progress * Math.PI) * 0.12);
        ctx.globalAlpha = alpha;
        ctx.drawImage(
          img,
          -frame.anchorX * fxScale,
          -frame.anchorY * fxScale,
          frame.width * fxScale,
          frame.height * fxScale
        );
      }
    } else {
      ctx.strokeStyle = `rgba(253, 224, 71, ${alpha * 0.72})`;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
    return true;
  }

  if (ef.type === 'pala_immortal_fx') {
    ctx.save();
    ctx.translate(Math.round(ef.x), Math.round(ef.y));
    const rx = 26 + progress * 34;
    const ry = 9 + progress * 12;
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
