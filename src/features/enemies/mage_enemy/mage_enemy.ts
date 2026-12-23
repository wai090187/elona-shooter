import { createEnemyActorFromData, type EnemyActor } from '../goblin/goblin';
import type { EnemyAnimClip, EnemyAnimState, EnemyStats } from '../../../shared/types';
import mageEnemyAnimations from './animations.json';
import mageEnemyStats from './stats.json';

export function createMageEnemy(id: number, x: number, y: number): EnemyActor {
  return createEnemyActorFromData(
    id,
    x,
    y,
    mageEnemyStats as EnemyStats,
    mageEnemyAnimations as Partial<Record<EnemyAnimState, EnemyAnimClip>>
  );
}
