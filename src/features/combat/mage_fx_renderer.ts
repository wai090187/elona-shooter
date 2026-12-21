import { getMageEffectDefinitions, type LoadedMageAtlas } from '../player/mage_atlas';
import type { ActiveEffect, ActiveProjectile } from './combat';
import { getProjectileHitScale } from './combat_fx_scaling';
import { renderMageChainLightningEffect } from './mage_chain_lightning_renderer';
import { renderMageGroundZones } from './mage_flame_carpet_renderer';
import {
  renderMageBoltSplashEffect,
  renderMageFrozenImpactEffect,
  renderMageLightningStrikeEffect,
} from './mage_impact_fx_renderer';

export { renderMageGroundZones };

export function renderMageProjectile(
  ctx: CanvasRenderingContext2D,
  mageAtlas: LoadedMageAtlas,
  proj: ActiveProjectile,
  spriteScale: number
): boolean {
  const mageDefs = getMageEffectDefinitions();

  if (proj.type === 'mage_bolt') {
    const hs = getProjectileHitScale('mage_bolt', proj.hitRadius);
    const def = mageDefs.mage_bolt;
    const frame = def?.frames?.[0];
    const img = frame ? mageAtlas.getFrameImage(frame.file) : null;
    ctx.save();
    ctx.translate(Math.round(proj.x), Math.round(proj.y));
    const glow = ctx.createRadialGradient(0, 0, 2 * hs, 0, 0, 18 * hs);
    glow.addColorStop(0, 'rgba(224, 242, 254, 0.9)');
    glow.addColorStop(0.5, 'rgba(56, 189, 248, 0.6)');
    glow.addColorStop(1, 'rgba(14, 165, 233, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, 18 * hs, 0, Math.PI * 2);
    ctx.fill();

    if (img && frame) {
      const bScale = spriteScale * 0.42 * hs;
      const w = frame.width * bScale;
      const h = frame.height * bScale;
      ctx.rotate(proj.angle);
      ctx.drawImage(img, -w * 0.55, -h * 0.5, w, h);
    }
    ctx.restore();
    return true;
  }

  if (proj.type === 'mage_beam') {
    const def = mageDefs.mage_beam;
    const frame = def?.frames?.[0];
    const img = frame ? mageAtlas.getFrameImage(frame.file) : null;
    const beamAlpha =
      proj.age > proj.lifetime * 0.72
        ? (proj.lifetime - proj.age) / (proj.lifetime * 0.28)
        : 1;
    const beamLen = proj.maxRange > 0 ? proj.maxRange : 1450;

    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, beamAlpha));
    ctx.translate(Math.round(proj.x), Math.round(proj.y));
    ctx.rotate(proj.angle);

    const hs = getProjectileHitScale('mage_beam', proj.hitRadius);
    const beamGrad = ctx.createLinearGradient(0, -18 * hs, 0, 18 * hs);
    beamGrad.addColorStop(0, 'rgba(56, 189, 248, 0)');
    beamGrad.addColorStop(0.3, 'rgba(56, 189, 248, 0.72)');
    beamGrad.addColorStop(0.5, 'rgba(240, 249, 255, 0.96)');
    beamGrad.addColorStop(0.7, 'rgba(56, 189, 248, 0.72)');
    beamGrad.addColorStop(1, 'rgba(56, 189, 248, 0)');
    ctx.fillStyle = beamGrad;
    ctx.fillRect(0, -18 * hs, beamLen, 36 * hs);

    if (img && frame) {
      const bScale = spriteScale * 0.65;
      const segW = frame.width * bScale;
      const segH = frame.height * bScale * hs;
      const stepX = Math.max(24, segW * 0.72);
      const count = Math.ceil(beamLen / stepX) + 1;
      for (let i = 0; i < count; i++) {
        ctx.drawImage(img, i * stepX, -segH * 0.5, segW, segH);
      }
    }
    ctx.restore();
    return true;
  }

  return proj.type === 'mage_flame';
}

export function renderMageEffect(
  ctx: CanvasRenderingContext2D,
  mageAtlas: LoadedMageAtlas,
  ef: ActiveEffect,
  spriteScale: number
): boolean {
  const progress = ef.age / ef.lifetime;
  const alpha = progress > 0.65 ? 1 - (progress - 0.65) / 0.35 : 1;

  if (ef.type === 'mage_bolt_splash') {
    renderMageBoltSplashEffect(ctx, ef, progress, alpha);
    return true;
  }
  if (ef.type === 'mage_lightning_chain') {
    renderMageChainLightningEffect(ctx, mageAtlas, ef, spriteScale);
    return true;
  }
  if (ef.type === 'mage_frozen_impact') {
    renderMageFrozenImpactEffect(ctx, mageAtlas, ef, spriteScale, progress, alpha);
    return true;
  }
  if (ef.type === 'mage_lightning_strike_impact') {
    renderMageLightningStrikeEffect(ctx, mageAtlas, ef, spriteScale, progress, alpha);
    return true;
  }

  return false;
}
