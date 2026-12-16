import {
  getGunnerProjectileDefinitions,
  type LoadedGunnerAtlas,
} from '../player/gunner_atlas';
import {
  getProjectileDefinitions,
  type LoadedSpriteAtlas,
} from '../player/sprite_atlas';
import type { ActiveEffect } from './combat';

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
    return true;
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
    return true;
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
    return true;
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
    return true;
  }

  if (ef.type === 'enemy_bomb_explosion' || ef.type === 'enemy_fireball_impact') {
    const maxR = ef.type === 'enemy_bomb_explosion' ? 38 : 24;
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
    return true;
  }

  if (ef.type === 'bazooka_explosion' || ef.type === 'grenade_explosion') {
    const gunnerDefs = getGunnerProjectileDefinitions();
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
    return true;
  }

  const defs = getProjectileDefinitions();
  const frameMeta =
    ef.type === 'ice_rain_impact'
      ? defs.ice_rain?.impactFrames?.[0] ?? null
      : ef.type === 'fire_explosion'
      ? defs.fire_phoenix?.impactFrames?.[0] ?? null
      : ef.type === 'light_rain'
      ? defs.light_beam?.rainFrames?.[0] ?? null
      : ef.type === 'light_impact'
      ? defs.light_beam?.impactFrames?.[0] ?? null
      : null;

  if (!frameMeta) return false;
  const img = atlas.getFrameImage(frameMeta.file);
  if (!img) return true;

  if (ef.type === 'fire_explosion') {
    const blastRingR = 36 + progress * 140;
    ctx.save();
    ctx.strokeStyle = `rgba(251, 146, 60, ${alpha * 0.85})`;
    ctx.lineWidth = 4.5 * (1 - progress * 0.5);
    ctx.beginPath();
    ctx.arc(Math.round(ef.x), Math.round(ef.y), blastRingR, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  } else if (ef.type === 'ice_rain_impact') {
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
  return true;
}
