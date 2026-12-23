import type { LoadedGunnerAtlas } from '../player/gunner_atlas';
import type { LoadedSpriteAtlas } from '../player/sprite_atlas';
import type { ActiveEffect } from './combat';
import { getEffectRadiusScale } from './combat_fx_scaling';
import { renderExplosionAndRainEffect } from './combat_explosion_fx_renderer';

export function renderCombatBurstEffect(
  ctx: CanvasRenderingContext2D,
  atlas: LoadedSpriteAtlas,
  gunnerAtlas: LoadedGunnerAtlas,
  ef: ActiveEffect,
  spriteScale: number,
  progress: number,
  alpha: number
): boolean {
  if (ef.type === 'muzzle_gun_burst' || ef.type === 'muzzle_shotgun') {
    ctx.save();
    ctx.translate(Math.round(ef.x), Math.round(ef.y));
    ctx.scale(-ef.direction, 1);
    const coneLen = ef.type === 'muzzle_shotgun' ? 32 : 16;
    const coneHalf = ef.type === 'muzzle_shotgun' ? 14 : 6;
    ctx.fillStyle = `rgba(254, 240, 138, ${alpha})`;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(-coneLen, -coneHalf);
    ctx.lineTo(-coneLen * 0.75, 0);
    ctx.lineTo(-coneLen, coneHalf);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    return true;
  }

  if (ef.type === 'muzzle_pierce_rail') {
    ctx.save();
    ctx.translate(Math.round(ef.x), Math.round(ef.y));
    ctx.scale(ef.direction, 1);
    ctx.strokeStyle = `rgba(56, 189, 248, ${alpha * 0.92})`;
    ctx.lineWidth = 3 * (1 - progress * 0.5);
    ctx.beginPath();
    ctx.ellipse(6, 0, 5 + progress * 10, 10 + progress * 20, 0, 0, Math.PI * 2);
    ctx.stroke();

    const lanceLen = 46 * (1 - progress * 0.35);
    ctx.fillStyle = `rgba(125, 211, 252, ${alpha * 0.85})`;
    ctx.beginPath();
    ctx.moveTo(0, -7);
    ctx.lineTo(lanceLen, 0);
    ctx.lineTo(0, 7);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = `rgba(240, 249, 255, ${alpha})`;
    ctx.beginPath();
    ctx.moveTo(0, -3);
    ctx.lineTo(lanceLen * 0.78, 0);
    ctx.lineTo(0, 3);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    return true;
  }

  if (ef.type === 'pierce_hit_spark') {
    const s = getEffectRadiusScale('gun_pierce_small', ef.radius, 7, 0.5, 3.0);
    ctx.save();
    ctx.translate(Math.round(ef.x), Math.round(ef.y));
    ctx.scale(ef.direction, 1);
    ctx.strokeStyle = `rgba(56, 189, 248, ${alpha * 0.9})`;
    ctx.lineWidth = 2.4 * (1 - progress * 0.5);
    ctx.beginPath();
    ctx.arc(0, 0, (7 + progress * 22) * s, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = `rgba(224, 242, 254, ${alpha})`;
    ctx.lineWidth = 2;
    for (const dy of [-8 * s, 0, 8 * s]) {
      ctx.beginPath();
      ctx.moveTo(-6 * s, dy * 0.4);
      ctx.lineTo((14 + progress * 18) * s, dy * (1 + progress));
      ctx.stroke();
    }
    ctx.restore();
    return true;
  }

  if (ef.type === 'bullet_crosshair_impact' || ef.type === 'weak_spot_crit') {
    const isCrit = ef.type === 'weak_spot_crit';
    const s = isCrit ? 1 : getEffectRadiusScale('bullet', ef.radius, 12, 0.45, 3.5);
    ctx.save();
    ctx.translate(Math.round(ef.x), Math.round(ef.y));
    ctx.strokeStyle = `rgba(253, 224, 71, ${isCrit ? alpha : alpha * 0.9})`;
    ctx.lineWidth = (isCrit ? 2.5 : 2) * (1 - progress * (isCrit ? 0.5 : 0.45));
    ctx.beginPath();
    ctx.arc(0, 0, ((isCrit ? 6 : 5) + progress * (isCrit ? 18 : 16)) * s, 0, Math.PI * 2);
    ctx.stroke();

    const ray = isCrit ? (1 - progress * 0.4) * 18 : (7 + progress * 8) * s;
    ctx.strokeStyle = `rgba(254, 249, 195, ${alpha})`;
    ctx.lineWidth = isCrit ? 2.2 : 1.6;
    ctx.beginPath();
    ctx.moveTo(-ray, 0);
    ctx.lineTo(ray, 0);
    ctx.moveTo(0, -ray);
    ctx.lineTo(0, ray);
    ctx.stroke();

    if (isCrit) {
      ctx.strokeStyle = `rgba(244, 63, 94, ${alpha * 0.9})`;
      ctx.lineWidth = 1.6;
      const diag = ray * 0.62;
      ctx.beginPath();
      ctx.moveTo(-diag, -diag);
      ctx.lineTo(diag, diag);
      ctx.moveTo(-diag, diag);
      ctx.lineTo(diag, -diag);
      ctx.stroke();
    }
    ctx.restore();
    return true;
  }

  return renderExplosionAndRainEffect(ctx, atlas, gunnerAtlas, ef, spriteScale, progress, alpha);
}
