import { createEnemyActorFromData, type EnemyActor } from '../goblin/goblin';
import type { EnemyAnimClip, EnemyAnimState, EnemyStats } from '../../../shared/types';
import dragonBabyAnimations from './animations.json';
import dragonBabyStats from './stats.json';

export function createDragonBaby(id: number, x: number, y: number): EnemyActor {
  return createEnemyActorFromData(
    id,
    x,
    y,
    dragonBabyStats as EnemyStats,
    dragonBabyAnimations as Partial<Record<EnemyAnimState, EnemyAnimClip>>
  );
}
