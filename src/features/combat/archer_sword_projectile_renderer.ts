import {
  getProjectileDefinitions,
  type LoadedSpriteAtlas,
} from '../player/sprite_atlas';
import type { ActiveProjectile } from './combat';
import { getProjectileHitScale } from './combat_fx_scaling';

export function renderArcherSwordProjectile(
  ctx: CanvasRenderingContext2D,
  atlas: LoadedSpriteAtlas,
  proj: ActiveProjectile,
  spriteScale: number
): void {
  if (proj.type === 'sword_wave') {
    const waveAlpha = Math.max(0.25, 1 - proj.age / proj.lifetime);
    const hitScale = getProjectileHitScale('sword_wave', proj.hitRadius);
    ctx.save();
    ctx.translate(Math.round(proj.x), Math.round(proj.y));
    ctx.scale(proj.direction, 1);
    ctx.globalAlpha = waveAlpha;
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = Math.max(2, 7 * (0.65 + 0.35 * hitScale));
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(-6 * hitScale, 0, 28 * hitScale, -1.0, 1.0);
    ctx.stroke();
    ctx.strokeStyle = '#e0f2fe';
    ctx.lineWidth = Math.max(1.2, 3 * (0.65 + 0.35 * hitScale));
    ctx.beginPath();
    ctx.arc(-4 * hitScale, 0, 28 * hitScale, -0.85, 0.85);
    ctx.stroke();
    ctx.restore();
    return;
  }

  const defs = getProjectileDefinitions();
  const def = defs[proj.type];
  if (!def || def.frames.length === 0) return;

  const frameIdx = Math.floor(proj.age * def.fps) % def.frames.length;
  const frame = def.frames[frameIdx];
  const img = atlas.getFrameImage(frame.file);
  if (!img) return;

  const drawRotation = proj.direction < 0 ? Math.PI - proj.angle : proj.angle;

  if (proj.kind === 'beam') {
    const beamAlpha =
      proj.age > proj.lifetime * 0.72
        ? (proj.lifetime - proj.age) / (proj.lifetime * 0.28)
        : 1;
    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, beamAlpha));
    ctx.translate(Math.round(proj.x), Math.round(proj.y));
    ctx.scale(proj.direction, 1);
    ctx.rotate(drawRotation);

    const hitScale = getProjectileHitScale(proj.type, proj.hitRadius);
    const segW = frame.width * spriteScale;
    const segH = frame.height * spriteScale * hitScale;
    const stepX = Math.max(12, segW * 0.82);
    const beamLength = 1550;
    const effectiveBeamLength = proj.maxRange > 0 ? proj.maxRange : beamLength;
    const segCount = Math.ceil(effectiveBeamLength / stepX) + 1;
    for (let i = 0; i < segCount; i++) {
      ctx.drawImage(img, i * stepX, -segH * 0.5, segW, segH);
    }
    ctx.restore();
    return;
  }

  if (proj.type === 'wind_volley') {
    const singleFrame = def.frames[0];
    const singleImg = atlas.getFrameImage(singleFrame.file);
    if (singleImg) {
      const hitScale = getProjectileHitScale('wind_volley', proj.hitRadius);
      const sy = 35;
      const sh = 38;
      const singleScale = spriteScale * 0.72 * hitScale;
      const w = singleFrame.width * singleScale;
      const h = sh * singleScale;
      ctx.save();
      ctx.translate(Math.round(proj.x), Math.round(proj.y));
      ctx.scale(proj.direction, 1);
      ctx.rotate(drawRotation);
      ctx.strokeStyle = 'rgba(45, 212, 191, 0.45)';
      ctx.lineWidth = Math.max(1, 2 * (0.65 + 0.35 * hitScale));
      ctx.beginPath();
      ctx.moveTo(-w * 0.85, -3 * hitScale);
      ctx.lineTo(-w * 0.15, -3 * hitScale);
      ctx.moveTo(-w * 0.75, 3 * hitScale);
      ctx.lineTo(-w * 0.1, 3 * hitScale);
      ctx.stroke();
      ctx.drawImage(singleImg, 0, sy, singleFrame.width, sh, -w / 2, -h / 2, w, h);
      ctx.restore();
    }
    return;
  }

  ctx.save();
  ctx.translate(Math.round(proj.x), Math.round(proj.y));
  const rawHitScale = getProjectileHitScale(proj.type, proj.hitRadius);
  const hitScale = proj.type === 'ice_rain' ? 0.6 + 0.4 * rawHitScale : rawHitScale;
  const widthScale =
    (proj.type === 'ice_rain' ? 1.55 : proj.type === 'fire_phoenix' ? 1.65 : 1) * hitScale;
  const heightScale =
    (proj.type === 'ice_rain' ? 1.08 : proj.type === 'fire_phoenix' ? 1.65 : 1) * hitScale;
  ctx.scale(proj.direction * widthScale, heightScale);
  if (proj.kind === 'linear') {
    ctx.rotate(drawRotation);
  }
  const w = frame.width * spriteScale;
  const h = frame.height * spriteScale;
  ctx.drawImage(img, -w / 2, -h / 2, w, h);
  ctx.restore();
}
