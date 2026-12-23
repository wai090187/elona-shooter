import { createEnemyActorFromData, type EnemyActor } from '../goblin/goblin';
import type { EnemyAnimClip, EnemyAnimState, EnemyStats } from '../../../shared/types';
import cavalierAnimations from './animations.json';
import cavalierStats from './stats.json';

export function createCavalier(id: number, x: number, y: number): EnemyActor {
  return createEnemyActorFromData(
    id,
    x,
    y,
    cavalierStats as EnemyStats,
    cavalierAnimations as Partial<Record<EnemyAnimState, EnemyAnimClip>>
  );
}
