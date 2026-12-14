import type { LoadedEnemyAtlas } from '../enemies/enemy_atlas';
import type { LoadedGunnerAtlas } from '../player/gunner_atlas';
import { getGunnerProjectileDefinitions } from '../player/gunner_atlas';
import type { LoadedMageAtlas } from '../player/mage_atlas';
import type { LoadedPaladinAtlas } from '../player/paladin_atlas';
import type { LoadedSpriteAtlas } from '../player/sprite_atlas';
import { getProjectileDefinitions } from '../player/sprite_atlas';
import type { ActiveEffect, ActiveProjectile, EnemyProjectile } from './combat';
import { renderMageEffect, renderMageProjectile } from './mage_fx_renderer';
import { renderPaladinEffect, renderPaladinProjectile } from './paladin_fx_renderer';

export function renderCombatProjectiles(
  ctx: CanvasRenderingContext2D,
  atlas: LoadedSpriteAtlas,
  gunnerAtlas: LoadedGunnerAtlas,
  mageAtlas: LoadedMageAtlas,
  paladinAtlas: LoadedPaladinAtlas,
  enemyAtlas: LoadedEnemyAtlas,
  projectiles: readonly ActiveProjectile[],
  enemyProjectiles: readonly EnemyProjectile[],
  effects: readonly ActiveEffect[],
  spriteScale: number
): void {
  const defs = getProjectileDefinitions();
  const gunnerDefs = getGunnerProjectileDefinitions();

  ctx.save();
  ctx.imageSmoothingEnabled = false;

  // Render ranged enemy projectiles (stone, bomb, pellet, fireball)
  for (const ep of enemyProjectiles) {
    const atlasLookup =
      ep.kind === 'bomb'
        ? { enemy: 'monkey_bomb' as const, file: 'projectile_bomb_00.png', scale: 0.145 }
        : ep.kind === 'pellet'
        ? { enemy: 'cat_shot' as const, file: 'projectile_pellet_00.png', scale: 0.14 }
        : ep.kind === 'fireball'
        ? { enemy: 'dragon_baby' as const, file: 'projectile_fireball_00.png', scale: 0.17 }
        : { enemy: 'monkey_thrower' as const, file: 'projectile_stone_00.png', scale: 0.15 };

    const img = enemyAtlas.getProjectileImage(atlasLookup.enemy, atlasLookup.file);
    if (!img) continue;
    const w = img.naturalWidth * atlasLookup.scale;
    const h = img.naturalHeight * atlasLookup.scale;

    ctx.save();
    ctx.translate(Math.round(ep.x), Math.round(ep.y));
    if (ep.kind === 'fireball') {
      const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, Math.max(w, h) * 0.72);
      glow.addColorStop(0, 'rgba(253, 224, 71, 0.55)');
      glow.addColorStop(0.55, 'rgba(249, 115, 22, 0.32)');
      glow.addColorStop(1, 'rgba(239, 68, 68, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, 0, Math.max(w, h) * 0.72, 0, Math.PI * 2);
      ctx.fill();
      ctx.rotate(Math.atan2(ep.targetY - ep.startY, ep.targetX - ep.startX));
    } else {
      ctx.rotate(ep.rotation);
    }
    ctx.drawImage(img, -w / 2, -h / 2, w, h);
    ctx.restore();
  }

  for (const proj of projectiles) {
    if (renderMageProjectile(ctx, mageAtlas, proj, spriteScale)) {
      continue;
    }
    if (renderPaladinProjectile(ctx, paladinAtlas, proj, spriteScale)) {
      continue;
    }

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
      continue;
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
      continue;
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
      continue;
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
      continue;
    }

    if (proj.type === 'flamethrower_flame') {
      const progress = Math.min(1, proj.age / proj.lifetime);
      const r = 11 + progress * 27;
      const alpha = Math.max(0.35, 1 - progress * 0.55);
      ctx.save();
      ctx.translate(Math.round(proj.x), Math.round(proj.y));

      // Outer deep crimson-orange fire body (doubled saturation & density)
      const outerGrad = ctx.createRadialGradient(0, 0, 2, 0, 0, r);
      outerGrad.addColorStop(0, `rgba(249, 115, 22, ${Math.min(1, alpha)})`);
      outerGrad.addColorStop(0.5, `rgba(220, 38, 38, ${Math.min(1, alpha * 0.95)})`);
      outerGrad.addColorStop(0.82, `rgba(153, 27, 27, ${Math.min(1, alpha * 0.65)})`);
      outerGrad.addColorStop(1, 'rgba(127, 29, 29, 0)');
      ctx.fillStyle = outerGrad;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();

      // Inner blazing amber-orange core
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
      continue;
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
        if (!proj.landed) {
          ctx.rotate(-proj.age * 11);
        }
        ctx.drawImage(img, -w / 2, -h / 2, w, h);
      } else {
        ctx.fillStyle = '#3f6212';
        ctx.beginPath();
        ctx.arc(0, 0, 5.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
      continue;
    }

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
      continue;
    }

    const def = defs[proj.type];
    if (!def || def.frames.length === 0) continue;

    const frameIdx = Math.floor(proj.age * def.fps) % def.frames.length;
    const frame = def.frames[frameIdx];
    const img = atlas.getFrameImage(frame.file);
    if (!img) continue;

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
      continue;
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
      continue;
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

  for (const ef of effects) {
    if (renderMageEffect(ctx, mageAtlas, ef, spriteScale)) {
      continue;
    }
    if (renderPaladinEffect(ctx, paladinAtlas, ef, spriteScale)) {
      continue;
    }

    const progress = ef.age / ef.lifetime;
    const alpha = progress > 0.65 ? 1 - (progress - 0.65) / 0.35 : 1;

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
      continue;
    }

    if (ef.type === 'muzzle_pierce_rail') {
      ctx.save();
      ctx.translate(Math.round(ef.x), Math.round(ef.y));
      ctx.scale(ef.direction, 1);
      const ringRx = 5 + progress * 10;
      const ringRy = 10 + progress * 20;
      ctx.strokeStyle = `rgba(56, 189, 248, ${alpha * 0.92})`;
      ctx.lineWidth = 3 * (1 - progress * 0.5);
      ctx.beginPath();
      ctx.ellipse(6, 0, ringRx, ringRy, 0, 0, Math.PI * 2);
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
      continue;
    }

    if (ef.type === 'pierce_hit_spark') {
      ctx.save();
      ctx.translate(Math.round(ef.x), Math.round(ef.y));
      ctx.scale(ef.direction, 1);
      const ringR = 7 + progress * 22;
      ctx.strokeStyle = `rgba(56, 189, 248, ${alpha * 0.9})`;
      ctx.lineWidth = 2.4 * (1 - progress * 0.5);
      ctx.beginPath();
      ctx.arc(0, 0, ringR, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = `rgba(224, 242, 254, ${alpha})`;
      ctx.lineWidth = 2;
      for (const dy of [-8, 0, 8]) {
        ctx.beginPath();
        ctx.moveTo(-6, dy * 0.4);
        ctx.lineTo(14 + progress * 18, dy * (1 + progress));
        ctx.stroke();
      }
      ctx.restore();
      continue;
    }

    if (ef.type === 'bullet_crosshair_impact') {
      ctx.save();
      ctx.translate(Math.round(ef.x), Math.round(ef.y));
      const ringR = 5 + progress * 16;
      ctx.strokeStyle = `rgba(253, 224, 71, ${alpha * 0.9})`;
      ctx.lineWidth = 2 * (1 - progress * 0.45);
      ctx.beginPath();
      ctx.arc(0, 0, ringR, 0, Math.PI * 2);
      ctx.stroke();

      const ray = 7 + progress * 8;
      ctx.strokeStyle = `rgba(254, 249, 195, ${alpha})`;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-ray, 0);
      ctx.lineTo(ray, 0);
      ctx.moveTo(0, -ray);
      ctx.lineTo(0, ray);
      ctx.stroke();
      ctx.restore();
      continue;
    }

    if (
      ef.type === 'bazooka_explosion' ||
      ef.type === 'grenade_explosion' ||
      ef.type === 'enemy_bomb_explosion' ||
      ef.type === 'enemy_fireball_impact'
    ) {
      if (ef.type === 'enemy_bomb_explosion' || ef.type === 'enemy_fireball_impact') {
        const isBomb = ef.type === 'enemy_bomb_explosion';
        const maxR = isBomb ? 38 : 24;
        const r = 8 + progress * maxR;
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
        continue;
      }
      const impactFrames =
        ef.type === 'bazooka_explosion'
          ? gunnerDefs.bazooka_rocket?.impactFrames
          : gunnerDefs.grenade?.impactFrames;
      if (impactFrames && impactFrames.length > 0) {
        const fIdx = Math.min(impactFrames.length - 1, Math.floor(progress * impactFrames.length));
        const frame = impactFrames[fIdx];
        const img = gunnerAtlas.getFrameImage(frame.file);
        if (img) {
          const eScale = spriteScale * (ef.type === 'bazooka_explosion' ? 1.25 : 1.15);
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
      continue;
    }

    if (ef.type === 'boss_slime_slam') {
      ctx.save();
      ctx.translate(Math.round(ef.x), Math.round(ef.y));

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

      ctx.strokeStyle = `rgba(125, 211, 252, ${alpha * 0.85})`;
      ctx.lineWidth = 3 * (1 - progress * 0.4);
      ctx.beginPath();
      ctx.moveTo(-22, -44);
      ctx.lineTo(44, 34);
      ctx.moveTo(-18, 36);
      ctx.lineTo(46, -34);
      ctx.stroke();
      ctx.restore();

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

      for (let p = 0; p < 12; p++) {
        const px = -14 + ((p * 13) % 72) + Math.sin(progress * 8 + p) * 6;
        const py = 24 - progress * (52 + ((p * 19) % 48));
        ctx.fillStyle = p % 2 === 0 ? `rgba(224, 242, 254, ${alpha})` : `rgba(34, 211, 238, ${alpha})`;
        ctx.fillRect(Math.round(px), Math.round(py), 3, 3);
      }

      ctx.restore();
      continue;
    }

    if (ef.type === 'weak_spot_crit') {
      ctx.save();
      ctx.translate(Math.round(ef.x), Math.round(ef.y));

      const ringR = 6 + progress * 18;
      ctx.strokeStyle = `rgba(253, 224, 71, ${alpha})`;
      ctx.lineWidth = 2.5 * (1 - progress * 0.5);
      ctx.beginPath();
      ctx.arc(0, 0, ringR, 0, Math.PI * 2);
      ctx.stroke();

      const ray = (1 - progress * 0.4) * 18;
      ctx.strokeStyle = `rgba(254, 249, 195, ${alpha})`;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(-ray, 0);
      ctx.lineTo(ray, 0);
      ctx.moveTo(0, -ray);
      ctx.lineTo(0, ray);
      ctx.stroke();

      ctx.strokeStyle = `rgba(244, 63, 94, ${alpha * 0.9})`;
      ctx.lineWidth = 1.6;
      const diag = ray * 0.62;
      ctx.beginPath();
      ctx.moveTo(-diag, -diag);
      ctx.lineTo(diag, diag);
      ctx.moveTo(-diag, diag);
      ctx.lineTo(diag, -diag);
      ctx.stroke();

      ctx.restore();
      continue;
    }

    if (ef.type === 'sword_slash_arc' || ef.type === 'sword_fire_arc') {
      const isFire = ef.type === 'sword_fire_arc';
      ctx.save();
      ctx.translate(Math.round(ef.x), Math.round(ef.y));
      ctx.scale(ef.direction, 1);
      const r = isFire ? 30 + progress * 16 : 28 + progress * 16;
      ctx.strokeStyle = isFire
        ? `rgba(249, 115, 22, ${alpha})`
        : `rgba(125, 211, 252, ${alpha * 0.9})`;
      ctx.lineWidth = (isFire ? 7 : 5) * (1 - progress * 0.45);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(-2, 0, r, -1.05, 1.05);
      ctx.stroke();
      ctx.strokeStyle = isFire
        ? `rgba(254, 240, 138, ${alpha})`
        : `rgba(240, 249, 255, ${alpha})`;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(-2, 0, r, -0.85, 0.85);
      ctx.stroke();
      ctx.restore();
      continue;
    }

    if (ef.type === 'sword_tornado_ring') {
      ctx.save();
      ctx.translate(Math.round(ef.x), Math.round(ef.y));
      const baseR = Math.max(84, ef.length ?? 105);
      const rx = baseR * (0.55 + progress * 0.62);
      const ry = rx * 0.36;
      const spin = progress * Math.PI * 5;

      ctx.strokeStyle = `rgba(34, 211, 238, ${alpha * 0.88})`;
      ctx.lineWidth = 5 * (1 - progress * 0.45);
      ctx.beginPath();
      ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = `rgba(224, 242, 254, ${alpha * 0.9})`;
      ctx.lineWidth = 2.6 * (1 - progress * 0.4);
      ctx.beginPath();
      ctx.ellipse(0, -14 - progress * 24, rx * 0.72, ry * 0.72, 0, spin, spin + Math.PI * 1.45);
      ctx.stroke();

      ctx.strokeStyle = `rgba(94, 234, 212, ${alpha * 0.78})`;
      ctx.lineWidth = 3 * (1 - progress * 0.45);
      ctx.beginPath();
      ctx.ellipse(0, -28 - progress * 42, rx * 0.48, ry * 0.5, 0, -spin, -spin + Math.PI * 1.3);
      ctx.stroke();

      ctx.restore();
      continue;
    }

    if (ef.type === 'sword_lightning_bolt') {
      const boltLen = Math.max(44, ef.length ?? 60);
      ctx.save();
      ctx.translate(Math.round(ef.x), Math.round(ef.y));
      ctx.scale(ef.direction, 1);
      ctx.strokeStyle = `rgba(253, 224, 71, ${alpha})`;
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(-12, -6);
      ctx.lineTo(boltLen * 0.25, 7);
      ctx.lineTo(boltLen * 0.52, -9);
      ctx.lineTo(boltLen * 0.78, 5);
      ctx.lineTo(boltLen, -2);
      ctx.stroke();
      ctx.strokeStyle = `rgba(254, 249, 195, ${alpha})`;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-8, -3);
      ctx.lineTo(boltLen * 0.3, 4);
      ctx.lineTo(boltLen * 0.65, -5);
      ctx.lineTo(boltLen, -1);
      ctx.stroke();
      ctx.restore();
      continue;
    }

    if (ef.type === 'sword_combo_slash') {
      const step = ef.comboStep ?? 1;
      const tilt = step === 1 ? -0.38 : step === 2 ? 0.36 : 0;
      const radius = (step === 3 ? 40 : 32) + progress * 16;
      const outerColor =
        step === 3
          ? `rgba(250, 204, 21, ${alpha})`
          : `rgba(56, 189, 248, ${alpha * 0.95})`;
      const innerColor =
        step === 3
          ? `rgba(254, 249, 195, ${alpha})`
          : `rgba(224, 242, 254, ${alpha})`;
      ctx.save();
      ctx.translate(Math.round(ef.x), Math.round(ef.y));
      ctx.scale(ef.direction, 1);
      ctx.rotate(tilt);
      ctx.strokeStyle = outerColor;
      ctx.lineWidth = (step === 3 ? 8 : 6) * (1 - progress * 0.45);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(-4, 0, radius, -1.1, 1.1);
      ctx.stroke();
      ctx.strokeStyle = innerColor;
      ctx.lineWidth = step === 3 ? 3.2 : 2.4;
      ctx.beginPath();
      ctx.arc(-2, 0, radius, -0.88, 0.88);
      ctx.stroke();
      ctx.restore();
      continue;
    }

    if (ef.type === 'sword_pillar_shock') {
      ctx.save();
      ctx.translate(Math.round(ef.x), Math.round(ef.y));
      const rx = 22 + progress * 38;
      const ry = 8 + progress * 14;
      ctx.strokeStyle = `rgba(56, 189, 248, ${alpha * 0.95})`;
      ctx.lineWidth = 4.5 * (1 - progress * 0.5);
      ctx.beginPath();
      ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = `rgba(224, 242, 254, ${alpha})`;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.ellipse(0, 0, rx * 0.72, ry * 0.72, 0, 0, Math.PI * 2);
      ctx.stroke();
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

    if (ef.type === 'fire_explosion') {
      const blastRingR = 36 + progress * 140;
      ctx.save();
      ctx.strokeStyle = `rgba(251, 146, 60, ${alpha * 0.85})`;
      ctx.lineWidth = 4.5 * (1 - progress * 0.5);
      ctx.beginPath();
      ctx.arc(Math.round(ef.x), Math.round(ef.y), blastRingR, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    if (ef.type === 'ice_rain_impact') {
      const rx = 28 + progress * 68;
      const ry = 10 + progress * 18;
      ctx.save();
      ctx.strokeStyle = `rgba(125, 211, 252, ${alpha * 0.78})`;
      ctx.lineWidth = 2.6 * (1 - progress * 0.45);
      ctx.beginPath();
      ctx.ellipse(Math.round(ef.x), Math.round(ef.y), rx, ry, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    const popScaleX =
      ef.type === 'fire_explosion'
        ? (0.85 + Math.sin(progress * Math.PI) * 0.3) * 2.15
        : ef.type === 'ice_rain_impact'
        ? 2
        : 1;
    const popScaleY =
      ef.type === 'fire_explosion'
        ? (0.85 + Math.sin(progress * Math.PI) * 0.3) * 2.15
        : ef.type === 'ice_rain_impact'
        ? 1.15
        : 1;

    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
    ctx.translate(Math.round(ef.x), Math.round(ef.y));
    ctx.scale(ef.direction * popScaleX, popScaleY);
    const w = frameMeta.width * spriteScale;
    const h = frameMeta.height * spriteScale;
    ctx.drawImage(img, -w / 2, -h / 2, w, h);
    ctx.restore();
  }

  ctx.restore();
}
