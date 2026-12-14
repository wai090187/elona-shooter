import { createEnemyActorFromData, type EnemyActor } from '../goblin/goblin';
import type { EnemyAnimClip, EnemyAnimState, EnemyStats } from '../../../shared/types';
import birdBigAnimations from './animations.json';
import birdBigStats from './stats.json';

export function createBirdBig(id: number, x: number, y: number): EnemyActor {
  return createEnemyActorFromData(
    id,
    x,
    y,
    birdBigStats as EnemyStats,
    birdBigAnimations as Partial<Record<EnemyAnimState, EnemyAnimClip>>
  );
}
