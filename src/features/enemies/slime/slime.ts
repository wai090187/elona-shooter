import { createEnemyActorFromData, type EnemyActor } from '../goblin/goblin';
import type { EnemyAnimClip, EnemyAnimState, EnemyStats } from '../../../shared/types';
import slimeAnimations from './animations.json';
import slimeStats from './stats.json';

export function createSlime(id: number, x: number, y: number): EnemyActor {
  return createEnemyActorFromData(
    id,
    x,
    y,
    slimeStats as EnemyStats,
    slimeAnimations as Record<EnemyAnimState, EnemyAnimClip>
  );
}
