import { createEnemyActorFromData, type EnemyActor } from '../goblin/goblin';
import type { EnemyAnimClip, EnemyAnimState, EnemyStats } from '../../../shared/types';
import mouseAnimations from './animations.json';
import mouseStats from './stats.json';

export function createMousePike(id: number, x: number, y: number): EnemyActor {
  return createEnemyActorFromData(
    id,
    x,
    y,
    mouseStats as EnemyStats,
    mouseAnimations as Partial<Record<EnemyAnimState, EnemyAnimClip>>
  );
}
