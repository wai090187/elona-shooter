import { createEnemyActorFromData, type EnemyActor } from '../goblin/goblin';
import type { EnemyAnimClip, EnemyAnimState, EnemyStats } from '../../../shared/types';
import strongSpearAnimations from './animations.json';
import strongSpearStats from './stats.json';

export function createStrongSpear(id: number, x: number, y: number): EnemyActor {
  return createEnemyActorFromData(
    id,
    x,
    y,
    strongSpearStats as EnemyStats,
    strongSpearAnimations as Partial<Record<EnemyAnimState, EnemyAnimClip>>
  );
}
