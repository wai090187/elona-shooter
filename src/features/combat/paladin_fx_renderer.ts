import { runtimeConfig } from '../../shared/runtime_config';
import { getPaladinEffectDefinitions, type LoadedPaladinAtlas } from '../player/paladin_atlas';
import type { ActiveEffect, ActiveProjectile } from './combat';
import { getProjectileHitScale } from './combat_fx_scaling';
import { renderPaladinCleavesAndBuffs } from './paladin_melee_fx_renderer';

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
  const frames = defs.pala_earth_wave?.frames ?? [];
  const fIdx =
    frames.length > 0 ? Math.min(frames.length - 1, Math.floor(progress * frames.length)) : 0;
  const frame = frames[fIdx];
  const img = frame ? paladinAtlas.getFrameImage(frame.file) : null;

  ctx.save();
  ctx.globalAlpha = fade;
  ctx.translate(Math.round(proj.x), Math.round(proj.y));
  ctx.scale(proj.direction, 1);

  const hitScale = getProjectileHitScale('pala_earth_wave', proj.hitRadius);
  if (img && frame) {
    const fxScale = runtimeConfig.paladin.spriteScale * hitScale;
    const w = frame.width * fxScale;
    const h = frame.height * fxScale;
    ctx.drawImage(img, -frame.anchorX * fxScale, -frame.anchorY * fxScale, w, h);
    ctx.restore();
    return true;
  }

  const rise = Math.min(1, proj.age / 0.14);
  const h1 = 44 * rise * hitScale;
  ctx.fillStyle = '#78716c';
  ctx.strokeStyle = '#1c1917';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-14 * hitScale, 3 * hitScale);
  ctx.lineTo(4 * hitScale, -h1);
  ctx.lineTo(22 * hitScale, 3 * hitScale);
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

  if (renderPaladinCleavesAndBuffs(ctx, ef, progress, alpha)) {
    return true;
  }

  if (ef.type === 'pala_holy_jump_fx') {
    ctx.save();
    ctx.translate(Math.round(ef.x), Math.round(ef.y));
    const isLanding = (ef.comboStep ?? 2) >= 2;
    const maxR = isLanding ? Math.max(24, ef.length ?? 145) : 44;
    const landingScale = isLanding ? Math.max(0.35, Math.min(3.5, maxR / 145)) : 1;
    const rx = 20 * landingScale + progress * maxR;
    const ry = rx * 0.32;

    if (isLanding) {
      ctx.strokeStyle = `rgba(253, 224, 71, ${alpha * 0.9})`;
      ctx.lineWidth = Math.max(1.5, 3.5 * (1 - progress * 0.45) * (0.65 + 0.35 * landingScale));
      ctx.beginPath();
      ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
      ctx.stroke();

      const jumpDef = getPaladinEffectDefinitions().pala_holy_jump;
      const frame = jumpDef?.frames?.[0];
      const img = frame ? paladinAtlas.getFrameImage(frame.file) : null;
      if (img && frame) {
        const fxScale = palaScale * (1.02 + Math.sin(progress * Math.PI) * 0.12) * landingScale;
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

  return false;
}
