import { getGunnerProjectileDefinitions, type LoadedGunnerAtlas } from '../player/gunner_atlas';
import { getProjectileDefinitions, type LoadedSpriteAtlas } from '../player/sprite_atlas';
import type { ActiveEffect } from './combat';
import { clampFxScale, getEffectRadiusScale } from './combat_fx_scaling';
import { renderGravityExplosionEffect } from './gunner_gravity_fx_renderer';

export function renderExplosionAndRainEffect(
  ctx: CanvasRenderingContext2D,
  atlas: LoadedSpriteAtlas,
  gunnerAtlas: LoadedGunnerAtlas,
  ef: ActiveEffect,
  spriteScale: number,
  progress: number,
  alpha: number
): boolean {
  if (ef.type === 'enemy_bomb_explosion' || ef.type === 'enemy_fireball_impact') {
    const r = 8 + progress * (ef.type === 'enemy_bomb_explosion' ? 38 : 24);
    ctx.save();
    ctx.translate(Math.round(ef.x), Math.round(ef.y));
    const blast = ctx.createRadialGradient(0, 0, 2, 0, 0, r);
    blast.addColorStop(0, `rgba(254, 240, 138, ${alpha * 0.9})`);
    blast.addColorStop(0.55, `rgba(249, 115, 22, ${alpha * 0.75})`);
    blast.addColorStop(1, 'rgba(220, 38, 38, 0)');
    ctx.fillStyle = blast;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = `rgba(251, 146, 60, ${alpha * 0.85})`;
    ctx.lineWidth = 2.4 * (1 - progress * 0.5);
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.88, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
    return true;
  }

  if (ef.type === 'gravity_explosion') {
    renderGravityExplosionEffect(ctx, ef, progress, alpha);
    return true;
  }

  if (ef.type === 'bazooka_explosion' || ef.type === 'grenade_explosion') {
    const gunnerDefs = getGunnerProjectileDefinitions();
    const impactFrames =
      ef.type === 'bazooka_explosion' ? gunnerDefs.bazooka_rocket?.impactFrames : gunnerDefs.grenade?.impactFrames;
    if (impactFrames && impactFrames.length > 0) {
      const frame = impactFrames[Math.min(impactFrames.length - 1, Math.floor(progress * impactFrames.length))];
      const img = gunnerAtlas.getFrameImage(frame.file);
      if (img) {
        const defaultR = ef.type === 'bazooka_explosion' ? 112 : 96;
        const rScale = ef.radius && ef.radius > 0 ? clampFxScale(ef.radius / defaultR) : 0.35;
        const eScale = spriteScale * (ef.type === 'bazooka_explosion' ? 1.25 : 1.15) * rScale;
        const w = frame.width * eScale;
        const h = frame.height * eScale;
        ctx.save();
        ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
        ctx.translate(Math.round(ef.x), Math.round(ef.y));
        ctx.scale(ef.direction, 1);
        ctx.drawImage(img, -w / 2, -h * 0.62, w, h);
        ctx.restore();
      }
    }
    return true;
  }

  const defs = getProjectileDefinitions();
  const frameMeta =
    ef.type === 'ice_rain_impact' ? defs.ice_rain?.impactFrames?.[0] ?? null
    : ef.type === 'fire_explosion' ? defs.fire_phoenix?.impactFrames?.[0] ?? null
    : ef.type === 'light_rain' ? defs.light_beam?.rainFrames?.[0] ?? null
    : ef.type === 'light_impact' ? defs.light_beam?.impactFrames?.[0] ?? null
    : null;
  if (!frameMeta) return false;
  const img = atlas.getFrameImage(frameMeta.file);
  if (!img) return true;

  if (ef.type === 'fire_explosion') {
    const s = getEffectRadiusScale('fire_phoenix', ef.radius, 144, 0.35, 4.0);
    ctx.save();
    ctx.strokeStyle = `rgba(251, 146, 60, ${alpha * 0.85})`;
    ctx.lineWidth = Math.max(1.5, 4.5 * (1 - progress * 0.5) * (0.65 + 0.35 * s));
    ctx.beginPath();
    ctx.arc(Math.round(ef.x), Math.round(ef.y), (36 + progress * 140) * s, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  } else if (ef.type === 'ice_rain_impact') {
    const s = getEffectRadiusScale('ice_rain', ef.radius, 104, 0.3, 4.0);
    ctx.save();
    ctx.strokeStyle = `rgba(125, 211, 252, ${alpha * 0.78})`;
    ctx.lineWidth = Math.max(1.2, 2.6 * (1 - progress * 0.45) * (0.65 + 0.35 * s));
    ctx.beginPath();
    ctx.ellipse(Math.round(ef.x), Math.round(ef.y), (28 + progress * 68) * s, (10 + progress * 18) * s, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  const fxScale =
    ef.type === 'fire_explosion' ? getEffectRadiusScale('fire_phoenix', ef.radius, 144, 0.35, 4.0)
    : ef.type === 'ice_rain_impact' ? getEffectRadiusScale('ice_rain', ef.radius, 104, 0.3, 4.0)
    : getEffectRadiusScale('light_beam', ef.radius, 52);
  const popScaleX = (ef.type === 'fire_explosion' ? (0.85 + Math.sin(progress * Math.PI) * 0.3) * 2.15 : ef.type === 'ice_rain_impact' ? 2 : 1) * fxScale;
  const popScaleY = (ef.type === 'fire_explosion' ? (0.85 + Math.sin(progress * Math.PI) * 0.3) * 2.15 : ef.type === 'ice_rain_impact' ? 1.15 : 1) * fxScale;
  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
  ctx.translate(Math.round(ef.x), Math.round(ef.y));
  ctx.scale(ef.direction * popScaleX, popScaleY);
  const w = frameMeta.width * spriteScale;
  const h = frameMeta.height * spriteScale;
  ctx.drawImage(img, -w / 2, -h / 2, w, h);
  ctx.restore();
  return true;
}
