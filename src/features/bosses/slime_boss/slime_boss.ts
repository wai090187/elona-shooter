import { createEnemyActorFromData, type EnemyActor } from '../../../shared/actor_factory';
import type { EnemyAnimClip, EnemyAnimState, EnemyStats } from '../../../shared/types';
import bossAnimations from './animations.json';
import bossStats from './stats.json';

export function createSlimeBoss(id: number, x: number, y: number): EnemyActor {
  return createEnemyActorFromData(
    id,
    x,
    y,
    bossStats as EnemyStats,
    bossAnimations as Partial<Record<EnemyAnimState, EnemyAnimClip>>
  );
}
