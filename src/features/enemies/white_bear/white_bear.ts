import { createEnemyActorFromData, type EnemyActor } from '../goblin/goblin';
import type { EnemyAnimClip, EnemyAnimState, EnemyStats } from '../../../shared/types';
import bearAnimations from './animations.json';
import bearStats from './stats.json';

export function createWhiteBear(id: number, x: number, y: number): EnemyActor {
  return createEnemyActorFromData(
    id,
    x,
    y,
    bearStats as EnemyStats,
    bearAnimations as Partial<Record<EnemyAnimState, EnemyAnimClip>>
  );
}
