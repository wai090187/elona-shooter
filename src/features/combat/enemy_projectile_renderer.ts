import type { LoadedEnemyAtlas } from '../enemies/enemy_atlas';
import type { EnemyProjectile } from './combat';

export function renderEnemyProjectiles(
  ctx: CanvasRenderingContext2D,
  enemyAtlas: LoadedEnemyAtlas,
  enemyProjectiles: readonly EnemyProjectile[]
): void {
  for (const ep of enemyProjectiles) {
    const atlasLookup =
      ep.kind === 'bomb' ? { enemy: 'monkey_bomb' as const, file: 'projectile_bomb_00.png', scale: 0.145 }
        : ep.kind === 'pellet' ? { enemy: 'cat_shot' as const, file: 'projectile_pellet_00.png', scale: 0.14 }
        : ep.kind === 'fireball' ? { enemy: 'dragon_baby' as const, file: 'projectile_fireball_00.png', scale: 0.17 }
        : ep.kind === 'bolt' ? { enemy: 'crossbow' as const, file: 'projectile_bolt_00.png', scale: 0.24 }
        : ep.kind === 'crossbow_skill_bolt' ? { enemy: 'crossbow' as const, file: 'projectile_skill_bolt_00.png', scale: 0.34 }
        : ep.kind === 'mage_frost_bolt' ? { enemy: 'mage_enemy' as const, file: 'projectile_frost_bolt_00.png', scale: 0.32 }
        : ep.kind === 'mage_fireball' ? { enemy: 'mage_enemy' as const, file: 'projectile_fireball_00.png', scale: 0.28 }
        : { enemy: 'monkey_thrower' as const, file: 'projectile_stone_00.png', scale: 0.15 };

    const img = enemyAtlas.getProjectileImage(atlasLookup.enemy, atlasLookup.file);
    if (!img) continue;
    const w = img.naturalWidth * atlasLookup.scale;
    const h = img.naturalHeight * atlasLookup.scale;

    ctx.save();
    ctx.translate(Math.round(ep.x), Math.round(ep.y));
    const isGlowing = ep.kind === 'fireball' || ep.kind === 'crossbow_skill_bolt' || ep.kind === 'mage_frost_bolt' || ep.kind === 'mage_fireball';
    if (isGlowing) {
      const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, Math.max(w, h) * 0.72);
      if (ep.kind === 'crossbow_skill_bolt' || ep.kind === 'mage_frost_bolt') {
        glow.addColorStop(0, 'rgba(103, 232, 249, 0.65)');
        glow.addColorStop(0.55, 'rgba(34, 211, 238, 0.3)');
        glow.addColorStop(1, 'rgba(6, 182, 212, 0)');
      } else {
        glow.addColorStop(0, 'rgba(253, 224, 71, 0.55)');
        glow.addColorStop(0.55, 'rgba(249, 115, 22, 0.32)');
        glow.addColorStop(1, 'rgba(239, 68, 68, 0)');
      }
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, 0, Math.max(w, h) * 0.72, 0, Math.PI * 2);
      ctx.fill();
      ctx.rotate(Math.atan2(ep.targetY - ep.startY, ep.targetX - ep.startX));
    } else if (ep.kind === 'bolt') {
      ctx.rotate(Math.atan2(ep.targetY - ep.startY, ep.targetX - ep.startX));
    } else {
      ctx.rotate(ep.rotation);
    }
    ctx.drawImage(img, -w / 2, -h / 2, w, h);
    ctx.restore();
  }
}
