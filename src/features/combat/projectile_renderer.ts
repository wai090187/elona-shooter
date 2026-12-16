import type { LoadedEnemyAtlas } from '../enemies/enemy_atlas';
import type { LoadedGunnerAtlas } from '../player/gunner_atlas';
import type { LoadedMageAtlas } from '../player/mage_atlas';
import type { LoadedPaladinAtlas } from '../player/paladin_atlas';
import type { LoadedSpriteAtlas } from '../player/sprite_atlas';
import type { ActiveEffect, ActiveProjectile, EnemyProjectile } from './combat';
import { renderArcherSwordProjectile } from './archer_sword_projectile_renderer';
import { renderBossAttackEffect } from './boss_fx_renderer';
import { renderCombatBurstEffect } from './combat_burst_fx_renderer';
import { renderEnemyProjectiles } from './enemy_projectile_renderer';
import { renderGunnerProjectile } from './gunner_projectile_renderer';
import { renderMageEffect, renderMageProjectile } from './mage_fx_renderer';
import { renderPaladinEffect, renderPaladinProjectile } from './paladin_fx_renderer';
import { renderSwordEffect } from './sword_fx_renderer';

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
  ctx.save();
  ctx.imageSmoothingEnabled = false;

  renderEnemyProjectiles(ctx, enemyAtlas, enemyProjectiles);

  for (const proj of projectiles) {
    if (renderMageProjectile(ctx, mageAtlas, proj, spriteScale)) continue;
    if (renderPaladinProjectile(ctx, paladinAtlas, proj, spriteScale)) continue;
    if (renderGunnerProjectile(ctx, gunnerAtlas, proj, spriteScale)) continue;
    renderArcherSwordProjectile(ctx, atlas, proj, spriteScale);
  }

  for (const ef of effects) {
    if (renderMageEffect(ctx, mageAtlas, ef, spriteScale)) continue;
    if (renderPaladinEffect(ctx, paladinAtlas, ef, spriteScale)) continue;

    const progress = ef.age / ef.lifetime;
    const alpha = progress > 0.65 ? 1 - (progress - 0.65) / 0.35 : 1;

    if (renderCombatBurstEffect(ctx, atlas, gunnerAtlas, ef, spriteScale, progress, alpha)) continue;
    if (renderBossAttackEffect(ctx, ef, progress, alpha)) continue;
    renderSwordEffect(ctx, ef, progress, alpha);
  }

  ctx.restore();
}
