import { createEnemyActorFromData, type EnemyActor } from '../goblin/goblin';
import type { EnemyAnimClip, EnemyAnimState, EnemyStats } from '../../../shared/types';
import healerAnimations from './animations.json';
import healerStats from './stats.json';

export function createHealer(id: number, x: number, y: number): EnemyActor {
  return createEnemyActorFromData(
    id,
    x,
    y,
    healerStats as EnemyStats,
    healerAnimations as Partial<Record<EnemyAnimState, EnemyAnimClip>>
  );
}
