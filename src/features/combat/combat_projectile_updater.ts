import { detonateArea, type InstantSkillContext } from './combat_instant_skills';
import { stepLinearOrFlame, stepSkyDrop } from './combat_linear_updater';
import { stepBeam, stepGroundZone, stepLightningStrikeWaves } from './combat_zone_updater';
import type { ActiveProjectile } from './combat_types';

export function stepHeroProjectiles(
  ctx: InstantSkillContext,
  projectiles: readonly ActiveProjectile[],
  stageWidth: number,
  dt: number
): ActiveProjectile[] {
  const surviving: ActiveProjectile[] = [];

  for (const proj of projectiles) {
    const prevX = proj.x;
    const prevY = proj.y;
    proj.age += dt;

    if (proj.kind === 'grenade') {
      if (!proj.landed) {
        const t = Math.min(1, proj.age / proj.flightDuration);
        proj.x = proj.startX + (proj.targetX - proj.startX) * t;
        proj.y = proj.startY + (proj.targetY - proj.startY) * t - 4 * 62 * t * (1 - t);
        if (t >= 1) {
          proj.landed = true;
          proj.x = proj.targetX;
          proj.y = proj.targetY;
        }
      } else {
        proj.fuseTimer -= dt;
        if (proj.fuseTimer <= 0) {
          detonateArea(ctx, proj, proj.x, proj.y, 'grenade_explosion', 1.0);
          proj.pierceLeft = 0;
        }
      }
      if (proj.pierceLeft > 0) surviving.push(proj);
      continue;
    }

    proj.x += proj.vx * dt;
    proj.y += proj.vy * dt;

    if (proj.kind === 'linear' || proj.kind === 'flame') stepLinearOrFlame(ctx, proj, prevX, prevY);
    else if (proj.kind === 'sky_drop') stepSkyDrop(ctx, proj);
    else if (proj.kind === 'beam') stepBeam(ctx, proj);
    else if (proj.kind === 'aoe_burst' && proj.type === 'mage_lightning_strike') {
      stepLightningStrikeWaves(ctx, proj, stageWidth);
    } else if (proj.kind === 'ground_zone') stepGroundZone(ctx, proj);

    const outOfBounds = proj.x < -180 || proj.x > stageWidth + 180 || proj.y < -360 || proj.y > 760;
    const exceededRange =
      proj.maxRange > 0 &&
      proj.kind !== 'beam' &&
      proj.kind !== 'ground_zone' &&
      proj.kind !== 'aoe_burst' &&
      Math.hypot(proj.x - proj.startX, proj.y - proj.startY) >= proj.maxRange;

    if (
      proj.age < proj.lifetime &&
      !exceededRange &&
      !outOfBounds &&
      (proj.kind === 'beam' || proj.kind === 'ground_zone' || proj.kind === 'aoe_burst' || proj.pierceLeft > 0)
    ) {
      surviving.push(proj);
    }
  }

  return surviving;
}
