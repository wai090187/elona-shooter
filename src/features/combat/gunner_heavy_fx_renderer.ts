import { getGunnerProjectileDefinitions, type LoadedGunnerAtlas } from '../player/gunner_atlas';
import type { ActiveProjectile } from './combat';
import { clampFxScale, getProjectileHitScale } from './combat_fx_scaling';

export function renderGunnerHeavyProjectile(
  ctx: CanvasRenderingContext2D,
  gunnerAtlas: LoadedGunnerAtlas,
  proj: ActiveProjectile,
  spriteScale: number
): boolean {
  const gunnerDefs = getGunnerProjectileDefinitions();

  if (proj.type === 'flamethrower_flame') {
    const progress = Math.min(1, proj.age / proj.lifetime);
    const hs = getProjectileHitScale('flamethrower_flame', proj.hitRadius);
    const r = (11 + progress * 27) * hs;
    const alpha = Math.max(0.35, 1 - progress * 0.55);
    ctx.save();
    ctx.translate(Math.round(proj.x), Math.round(proj.y));

    const outerGrad = ctx.createRadialGradient(0, 0, 2, 0, 0, r);
    outerGrad.addColorStop(0, `rgba(249, 115, 22, ${Math.min(1, alpha)})`);
    outerGrad.addColorStop(0.5, `rgba(220, 38, 38, ${Math.min(1, alpha * 0.95)})`);
    outerGrad.addColorStop(0.82, `rgba(153, 27, 27, ${Math.min(1, alpha * 0.65)})`);
    outerGrad.addColorStop(1, 'rgba(127, 29, 29, 0)');
    ctx.fillStyle = outerGrad;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();

    const coreR = r * 0.62;
    const coreGrad = ctx.createRadialGradient(0, 0, 1, 0, 0, coreR);
    coreGrad.addColorStop(0, `rgba(253, 224, 71, ${Math.min(1, alpha * 0.95)})`);
    coreGrad.addColorStop(0.55, `rgba(234, 88, 12, ${Math.min(1, alpha * 0.92)})`);
    coreGrad.addColorStop(1, 'rgba(220, 38, 38, 0)');
    ctx.fillStyle = coreGrad;
    ctx.beginPath();
    ctx.arc(0, 0, coreR, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return true;
  }

  if (proj.type === 'grenade') {
    const frame = gunnerDefs.grenade?.frames?.[0];
    const img = frame ? gunnerAtlas.getFrameImage(frame.file) : null;
    ctx.save();
    ctx.translate(Math.round(proj.x), Math.round(proj.y));
    if (proj.landed) {
      const fuseFrac = Math.max(0, proj.fuseTimer);
      const pulse = Math.sin(proj.age * 24) * 0.5 + 0.5;
      const splashScale = proj.splashRadius > 0 ? clampFxScale(proj.splashRadius / 96, 0.25, 4) : 0.35;
      ctx.strokeStyle = `rgba(239, 68, 68, ${0.45 + pulse * 0.45})`;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.ellipse(0, 4, 28 * splashScale, 10 * splashScale, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.font = '700 10px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#fecaca';
      ctx.fillText(`${fuseFrac.toFixed(1)}s`, 0, -14);
    }

    const hitScale = getProjectileHitScale('grenade', proj.hitRadius);
    if (img && frame) {
      const gScale = spriteScale * 1.15 * hitScale;
      const w = frame.width * gScale;
      const h = frame.height * gScale;
      if (!proj.landed) ctx.rotate(-proj.age * 11);
      ctx.drawImage(img, -w / 2, -h / 2, w, h);
    } else {
      ctx.fillStyle = '#3f6212';
      ctx.beginPath();
      ctx.arc(0, 0, 5.5 * hitScale, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    return true;
  }

  return false;
}
