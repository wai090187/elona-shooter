import { createEnemyActorFromData, type EnemyActor } from '../goblin/goblin';
import type { EnemyAnimClip, EnemyAnimState, EnemyStats } from '../../../shared/types';
import birdAnimations from './animations.json';
import birdStats from './stats.json';

export function createBird(id: number, x: number, y: number): EnemyActor {
  return createEnemyActorFromData(
    id,
    x,
    y,
    birdStats as EnemyStats,
    birdAnimations as Partial<Record<EnemyAnimState, EnemyAnimClip>>
  );
}
