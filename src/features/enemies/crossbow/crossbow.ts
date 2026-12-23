import { createEnemyActorFromData, type EnemyActor } from '../goblin/goblin';
import type { EnemyAnimClip, EnemyAnimState, EnemyStats } from '../../../shared/types';
import crossbowAnimations from './animations.json';
import crossbowStats from './stats.json';

export function createCrossbow(id: number, x: number, y: number): EnemyActor {
  return createEnemyActorFromData(
    id,
    x,
    y,
    crossbowStats as EnemyStats,
    crossbowAnimations as Partial<Record<EnemyAnimState, EnemyAnimClip>>
  );
}
