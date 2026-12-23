import { createEnemyActorFromData, type EnemyActor } from '../goblin/goblin';
import type { EnemyAnimClip, EnemyAnimState, EnemyStats } from '../../../shared/types';
import horsemanAnimations from './animations.json';
import horsemanStats from './stats.json';

export function createHorseman(id: number, x: number, y: number): EnemyActor {
  return createEnemyActorFromData(
    id,
    x,
    y,
    horsemanStats as EnemyStats,
    horsemanAnimations as Partial<Record<EnemyAnimState, EnemyAnimClip>>
  );
}
