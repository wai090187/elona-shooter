import {
  getProjectileDefinitions,
  type LoadedSpriteAtlas,
} from '../player/sprite_atlas';
import type { ActiveProjectile } from './combat';

export function renderArcherSwordProjectile(
  ctx: CanvasRenderingContext2D,
  atlas: LoadedSpriteAtlas,
  proj: ActiveProjectile,
  spriteScale: number
): void {
  if (proj.type === 'sword_wave') {
    const waveAlpha = Math.max(0.25, 1 - proj.age / proj.lifetime);
    ctx.save();
    ctx.translate(Math.round(proj.x), Math.round(proj.y));
    ctx.scale(proj.direction, 1);
    ctx.globalAlpha = waveAlpha;
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(-6, 0, 28, -1.0, 1.0);
    ctx.stroke();
    ctx.strokeStyle = '#e0f2fe';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(-4, 0, 28, -0.85, 0.85);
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

    const segW = frame.width * spriteScale;
    const segH = frame.height * spriteScale;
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
      const sy = 35;
      const sh = 38;
      const singleScale = spriteScale * 0.72;
      const w = singleFrame.width * singleScale;
      const h = sh * singleScale;
      ctx.save();
      ctx.translate(Math.round(proj.x), Math.round(proj.y));
      ctx.scale(proj.direction, 1);
      ctx.rotate(drawRotation);
      ctx.strokeStyle = 'rgba(45, 212, 191, 0.45)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-w * 0.85, -3);
      ctx.lineTo(-w * 0.15, -3);
      ctx.moveTo(-w * 0.75, 3);
      ctx.lineTo(-w * 0.1, 3);
      ctx.stroke();
      ctx.drawImage(singleImg, 0, sy, singleFrame.width, sh, -w / 2, -h / 2, w, h);
      ctx.restore();
    }
    return;
  }

  ctx.save();
  ctx.translate(Math.round(proj.x), Math.round(proj.y));
  const widthScale =
    proj.type === 'ice_rain' ? 1.55 : proj.type === 'fire_phoenix' ? 1.65 : 1;
  const heightScale =
    proj.type === 'ice_rain' ? 1.08 : proj.type === 'fire_phoenix' ? 1.65 : 1;
  ctx.scale(proj.direction * widthScale, heightScale);
  if (proj.kind === 'linear') {
    ctx.rotate(drawRotation);
  }
  const w = frame.width * spriteScale;
  const h = frame.height * spriteScale;
  ctx.drawImage(img, -w / 2, -h / 2, w, h);
  ctx.restore();
}
