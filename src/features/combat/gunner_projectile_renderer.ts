import { getGunnerProjectileDefinitions, type LoadedGunnerAtlas } from '../player/gunner_atlas';
import type { ActiveProjectile } from './combat';
import { renderGunnerHeavyProjectile } from './gunner_heavy_fx_renderer';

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

  return renderGunnerHeavyProjectile(ctx, gunnerAtlas, proj, spriteScale);
}
