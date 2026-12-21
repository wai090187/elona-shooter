import { getMageEffectDefinitions, type LoadedMageAtlas } from '../player/mage_atlas';
import type { ActiveProjectile } from './combat';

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
  const rx = Math.max(24, proj.hitRadius);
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
    const baseScale = spriteScale * 0.54 * Math.max(0.35, Math.min(3.5, rx / 135));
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
