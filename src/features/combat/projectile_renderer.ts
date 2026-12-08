import type { LoadedEnemyAtlas } from '../enemies/enemy_atlas';
import type { LoadedSpriteAtlas } from '../player/sprite_atlas';
import { getProjectileDefinitions } from '../player/sprite_atlas';
import type { ActiveEffect, ActiveProjectile, EnemyProjectile } from './combat';

export function renderCombatProjectiles(
  ctx: CanvasRenderingContext2D,
  atlas: LoadedSpriteAtlas,
  enemyAtlas: LoadedEnemyAtlas,
  projectiles: readonly ActiveProjectile[],
  enemyProjectiles: readonly EnemyProjectile[],
  effects: readonly ActiveEffect[],
  spriteScale: number
): void {
  const defs = getProjectileDefinitions();

  ctx.save();
  ctx.imageSmoothingEnabled = false;

  // Render ranged enemy stone projectiles
  for (const ep of enemyProjectiles) {
    const stoneImg = enemyAtlas.getProjectileImage('monkey_thrower', 'projectile_stone_00.png');
    if (!stoneImg) continue;
    const stoneScale = 0.15;
    const w = stoneImg.naturalWidth * stoneScale;
    const h = stoneImg.naturalHeight * stoneScale;

    ctx.save();
    ctx.translate(Math.round(ep.x), Math.round(ep.y));
    ctx.rotate(ep.rotation);
    ctx.drawImage(stoneImg, -w / 2, -h / 2, w, h);
    ctx.restore();
  }

  for (const proj of projectiles) {
    const def = defs[proj.type];
    if (!def || def.frames.length === 0) continue;

    const frameIdx = Math.floor(proj.age * def.fps) % def.frames.length;
    const frame = def.frames[frameIdx];
    const img = atlas.getFrameImage(frame.file);
    if (!img) continue;

    const drawRotation = Math.PI - proj.angle;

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
      const stepX = segW * 0.84;
      for (let i = 0; i < 6; i++) {
        ctx.drawImage(img, i * stepX, -segH * 0.5, segW, segH);
      }
      ctx.restore();
      continue;
    }

    ctx.save();
    ctx.translate(Math.round(proj.x), Math.round(proj.y));
    ctx.scale(proj.direction, 1);
    if (proj.kind === 'linear') {
      ctx.rotate(drawRotation);
    }
    const w = frame.width * spriteScale;
    const h = frame.height * spriteScale;
    ctx.drawImage(img, -w / 2, -h / 2, w, h);
    ctx.restore();
  }

  for (const ef of effects) {
    const progress = ef.age / ef.lifetime;
    const alpha = progress > 0.65 ? 1 - (progress - 0.65) / 0.35 : 1;

    if (ef.type === 'boss_slime_slam') {
      ctx.save();
      ctx.translate(Math.round(ef.x), Math.round(ef.y));

      // Flash impact burst on contact
      if (progress < 0.35) {
        const flashAlpha = (1 - progress / 0.35) * 0.85;
        const flashGlow = ctx.createRadialGradient(0, -8, 4, 0, -8, 72);
        flashGlow.addColorStop(0, `rgba(254, 240, 138, ${flashAlpha})`);
        flashGlow.addColorStop(0.45, `rgba(249, 115, 22, ${flashAlpha * 0.75})`);
        flashGlow.addColorStop(1, 'rgba(249, 115, 22, 0)');
        ctx.fillStyle = flashGlow;
        ctx.beginPath();
        ctx.arc(0, -8, 72, 0, Math.PI * 2);
        ctx.fill();
      }

      // Dual 2.5D toxic shockwave rings expanding across the barricade
      const outerRx = 22 + progress * 92;
      const outerRy = 9 + progress * 24;
      ctx.strokeStyle = `rgba(249, 115, 22, ${alpha * 0.95})`;
      ctx.lineWidth = Math.max(1.5, 5.5 * (1 - progress * 0.6));
      ctx.beginPath();
      ctx.ellipse(0, 0, outerRx, outerRy, 0, 0, Math.PI * 2);
      ctx.stroke();

      const innerRx = 12 + progress * 64;
      const innerRy = 5 + progress * 17;
      ctx.strokeStyle = `rgba(190, 242, 100, ${alpha * 0.95})`;
      ctx.lineWidth = Math.max(1, 3.5 * (1 - progress * 0.5));
      ctx.beginPath();
      ctx.ellipse(0, 0, innerRx, innerRy, 0, 0, Math.PI * 2);
      ctx.stroke();

      // Ground crack fissures
      ctx.strokeStyle = `rgba(251, 146, 60, ${alpha * 0.85})`;
      ctx.lineWidth = 2;
      const crackAngles = [-2.5, -1.8, -0.5, 0.35, 1.2, 2.3];
      for (let i = 0; i < crackAngles.length; i++) {
        const ang = crackAngles[i];
        const len = 18 + progress * (38 + (i % 2) * 14);
        ctx.beginPath();
        ctx.moveTo(Math.cos(ang) * 8, Math.sin(ang) * 4);
        ctx.lineTo(Math.cos(ang) * len, Math.sin(ang) * len * 0.34);
        ctx.stroke();
      }

      // 10 arcing magma-slime droplets splashing out
      for (let i = 0; i < 10; i++) {
        const dir = i % 2 === 0 ? 1 : -1;
        const speedX = (18 + ((i * 19) % 54)) * dir;
        const arcPeak = 32 + ((i * 17) % 44);
        const px = speedX * progress;
        const py = -4 * arcPeak * progress * (1 - progress) - 4;
        ctx.fillStyle = i % 3 === 0 ? `rgba(254, 240, 138, ${alpha})` : `rgba(163, 230, 53, ${alpha})`;
        ctx.beginPath();
        ctx.arc(px, py, 3.5 - progress * 1.6, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
      continue;
    }

    if (ef.type === 'boss_ghost_slash') {
      ctx.save();
      ctx.translate(Math.round(ef.x), Math.round(ef.y));

      // Spectral cyan aura flash
      if (progress < 0.45) {
        const glowAlpha = (1 - progress / 0.45) * 0.78;
        const slashGlow = ctx.createRadialGradient(8, 0, 4, 8, 0, 84);
        slashGlow.addColorStop(0, `rgba(224, 242, 254, ${glowAlpha})`);
        slashGlow.addColorStop(0.5, `rgba(34, 211, 238, ${glowAlpha * 0.7})`);
        slashGlow.addColorStop(1, 'rgba(14, 165, 233, 0)');
        ctx.fillStyle = slashGlow;
        ctx.beginPath();
        ctx.arc(8, 0, 84, 0, Math.PI * 2);
        ctx.fill();
      }

      // Sweeping giant cyan crescent slash arc
      const sweepScale = 0.8 + progress * 0.55;
      ctx.save();
      ctx.translate(progress * 26, 0);
      ctx.scale(sweepScale, sweepScale);

      ctx.strokeStyle = `rgba(14, 165, 233, ${alpha * 0.9})`;
      ctx.lineWidth = 11 * (1 - progress * 0.45);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(-16, 0, 58, -1.05, 1.05);
      ctx.stroke();

      ctx.strokeStyle = `rgba(34, 211, 238, ${alpha})`;
      ctx.lineWidth = 6 * (1 - progress * 0.35);
      ctx.beginPath();
      ctx.arc(-14, 0, 58, -1.0, 1.0);
      ctx.stroke();

      ctx.strokeStyle = `rgba(240, 249, 255, ${alpha})`;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(-12, 0, 58, -0.85, 0.85);
      ctx.stroke();

      // Secondary X-cross phantom cut
      ctx.strokeStyle = `rgba(125, 211, 252, ${alpha * 0.85})`;
      ctx.lineWidth = 3 * (1 - progress * 0.4);
      ctx.beginPath();
      ctx.moveTo(-22, -44);
      ctx.lineTo(44, 34);
      ctx.moveTo(-18, 36);
      ctx.lineTo(46, -34);
      ctx.stroke();
      ctx.restore();

      // 3 jagged spectral frost-flame spikes erupting from the floor forward
      const spikeHeights = [44, 62, 36];
      for (let s = 0; s < 3; s++) {
        const sx = 6 + s * 22 + progress * 14;
        const sy = 32;
        const rise = Math.sin(Math.min(1, progress * 1.35) * Math.PI) * spikeHeights[s];
        if (rise > 2) {
          ctx.fillStyle = `rgba(34, 211, 238, ${alpha * 0.85})`;
          ctx.beginPath();
          ctx.moveTo(sx - 9, sy);
          ctx.lineTo(sx + 2, sy - rise);
          ctx.lineTo(sx + 11, sy);
          ctx.closePath();
          ctx.fill();

          ctx.fillStyle = `rgba(224, 242, 254, ${alpha * 0.9})`;
          ctx.beginPath();
          ctx.moveTo(sx - 4, sy);
          ctx.lineTo(sx + 2, sy - rise * 0.72);
          ctx.lineTo(sx + 6, sy);
          ctx.closePath();
          ctx.fill();
        }
      }

      // 12 rising cyan soul-sparks
      for (let p = 0; p < 12; p++) {
        const px = -14 + ((p * 13) % 72) + Math.sin(progress * 8 + p) * 6;
        const py = 24 - progress * (52 + ((p * 19) % 48));
        ctx.fillStyle = p % 2 === 0 ? `rgba(224, 242, 254, ${alpha})` : `rgba(34, 211, 238, ${alpha})`;
        ctx.fillRect(Math.round(px), Math.round(py), 3, 3);
      }

      ctx.restore();
      continue;
    }

    let frameMeta = null;
    if (ef.type === 'ice_rain_impact') {
      frameMeta = defs.ice_rain?.impactFrames?.[0] ?? null;
    } else if (ef.type === 'fire_explosion') {
      frameMeta = defs.fire_phoenix?.impactFrames?.[0] ?? null;
    } else if (ef.type === 'light_rain') {
      frameMeta = defs.light_beam?.rainFrames?.[0] ?? null;
    } else if (ef.type === 'light_impact') {
      frameMeta = defs.light_beam?.impactFrames?.[0] ?? null;
    }

    if (!frameMeta) continue;
    const img = atlas.getFrameImage(frameMeta.file);
    if (!img) continue;

    const popScale = ef.type === 'fire_explosion' ? 0.85 + Math.sin(progress * Math.PI) * 0.3 : 1;

    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
    ctx.translate(Math.round(ef.x), Math.round(ef.y));
    ctx.scale(ef.direction * popScale, popScale);
    const w = frameMeta.width * spriteScale;
    const h = frameMeta.height * spriteScale;
    ctx.drawImage(img, -w / 2, -h / 2, w, h);
    ctx.restore();
  }

  ctx.restore();
}
