import { createEnemyActorFromData, type EnemyActor } from '../goblin/goblin';
import type { EnemyAnimClip, EnemyAnimState, EnemyStats } from '../../../shared/types';
import assassinAnimations from './animations.json';
import assassinStats from './stats.json';

export function createAssassin(id: number, x: number, y: number): EnemyActor {
  return createEnemyActorFromData(
    id,
    x,
    y,
    assassinStats as EnemyStats,
    assassinAnimations as Partial<Record<EnemyAnimState, EnemyAnimClip>>
  );
}
