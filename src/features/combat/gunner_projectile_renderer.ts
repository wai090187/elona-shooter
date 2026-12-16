import {
  getGunnerProjectileDefinitions,
  type LoadedGunnerAtlas,
} from '../player/gunner_atlas';
import type { ActiveProjectile } from './combat';

export function renderGunnerProjectile(
  ctx: CanvasRenderingContext2D,
  gunnerAtlas: LoadedGunnerAtlas,
  proj: ActiveProjectile,
  spriteScale: number
): boolean {
  const gunnerDefs = getGunnerProjectileDefinitions();

  if (proj.type === 'bullet') {
    ctx.save();
    ctx.translate(Math.round(proj.x), Math.round(proj.y));
    ctx.rotate(proj.angle);
    const tracerGrad = ctx.createLinearGradient(-34, 0, 8, 0);
    tracerGrad.addColorStop(0, 'rgba(251, 191, 36, 0)');
    tracerGrad.addColorStop(0.55, 'rgba(251, 191, 36, 0.55)');
    tracerGrad.addColorStop(1, 'rgba(254, 249, 195, 0.96)');
    ctx.fillStyle = tracerGrad;
    ctx.fillRect(-34, -1.6, 40, 3.2);
    ctx.fillStyle = '#fef9c3';
    ctx.fillRect(-2, -1.5, 8, 3);
    ctx.restore();
    return true;
  }

  if (proj.type === 'gun_pierce_small') {
    const pierceDef = gunnerDefs.gun_pierce_small;
    const frame = pierceDef?.frames?.[0];
    const img = frame ? gunnerAtlas.getFrameImage(frame.file) : null;
    ctx.save();
    ctx.translate(Math.round(proj.x), Math.round(proj.y));
    ctx.rotate(proj.angle);
    const trailGrad = ctx.createLinearGradient(-64, 0, 12, 0);
    trailGrad.addColorStop(0, 'rgba(14, 165, 233, 0)');
    trailGrad.addColorStop(0.55, 'rgba(56, 189, 248, 0.68)');
    trailGrad.addColorStop(1, 'rgba(224, 242, 254, 0.95)');
    ctx.fillStyle = trailGrad;
    ctx.fillRect(-64, -3.5, 72, 7);
    ctx.fillStyle = 'rgba(240, 249, 255, 0.95)';
    ctx.fillRect(-28, -1.3, 38, 2.6);
    ctx.restore();

    if (img && frame) {
      const pScale = spriteScale * 0.95;
      ctx.save();
      ctx.translate(Math.round(proj.x), Math.round(proj.y));
      ctx.scale(proj.direction, 1);
      ctx.rotate(Math.PI - proj.angle);
      const w = frame.width * pScale;
      const h = frame.height * pScale;
      ctx.drawImage(img, -w * 0.65, -h * 0.5, w, h);
      ctx.restore();
    }
    return true;
  }

  if (proj.type === 'shotgun_pellet') {
    ctx.save();
    ctx.translate(Math.round(proj.x), Math.round(proj.y));
    ctx.rotate(proj.angle);
    ctx.fillStyle = 'rgba(253, 186, 116, 0.55)';
    ctx.fillRect(-9, -1.5, 9, 3);
    ctx.fillStyle = '#fff7ed';
    ctx.fillRect(-2, -1.5, 4, 3);
    ctx.restore();
    return true;
  }

  if (proj.type === 'bazooka_rocket') {
    const rocketDef = gunnerDefs.bazooka_rocket;
    const frame = rocketDef?.frames?.[0];
    const img = frame ? gunnerAtlas.getFrameImage(frame.file) : null;
    if (img && frame) {
      const rScale = spriteScale * 0.95;
      ctx.save();
      ctx.translate(Math.round(proj.x), Math.round(proj.y));
      ctx.scale(proj.direction, 1);
      ctx.rotate(Math.PI - proj.angle);
      const w = frame.width * rScale;
      const h = frame.height * rScale;
      ctx.drawImage(img, -w * 0.5, -h * 0.5, w, h);
      ctx.restore();
    }
    return true;
  }

  if (proj.type === 'flamethrower_flame') {
    const progress = Math.min(1, proj.age / proj.lifetime);
    const r = 11 + progress * 27;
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
    const grenadeDef = gunnerDefs.grenade;
    const frame = grenadeDef?.frames?.[0];
    const img = frame ? gunnerAtlas.getFrameImage(frame.file) : null;

    ctx.save();
    ctx.translate(Math.round(proj.x), Math.round(proj.y));
    if (proj.landed) {
      const fuseFrac = Math.max(0, proj.fuseTimer);
      const pulse = Math.sin(proj.age * 24) * 0.5 + 0.5;
      ctx.strokeStyle = `rgba(239, 68, 68, ${0.45 + pulse * 0.45})`;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.ellipse(0, 4, 28, 10, 0, 0, Math.PI * 2);
      ctx.stroke();

      ctx.font = '700 10px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#fecaca';
      ctx.fillText(`${fuseFrac.toFixed(1)}s`, 0, -14);
    }

    if (img && frame) {
      const gScale = spriteScale * 1.15;
      const w = frame.width * gScale;
      const h = frame.height * gScale;
      if (!proj.landed) ctx.rotate(-proj.age * 11);
      ctx.drawImage(img, -w / 2, -h / 2, w, h);
    } else {
      ctx.fillStyle = '#3f6212';
      ctx.beginPath();
      ctx.arc(0, 0, 5.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    return true;
  }

  return false;
}
