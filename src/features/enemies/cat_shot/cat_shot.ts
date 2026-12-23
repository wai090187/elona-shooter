import { createEnemyActorFromData, type EnemyActor } from '../goblin/goblin';
import type { EnemyAnimClip, EnemyAnimState, EnemyStats } from '../../../shared/types';
import catShotAnimations from './animations.json';
import catShotStats from './stats.json';

export function createCatShot(id: number, x: number, y: number): EnemyActor {
  return createEnemyActorFromData(
    id,
    x,
    y,
    catShotStats as EnemyStats,
    catShotAnimations as Partial<Record<EnemyAnimState, EnemyAnimClip>>
  );
}
