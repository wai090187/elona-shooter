import { createEnemyActorFromData, type EnemyActor } from '../../../shared/actor_factory';
import type { EnemyAnimClip, EnemyAnimState, EnemyStats } from '../../../shared/types';
import ghostAnimations from './animations.json';
import ghostStats from './stats.json';

export function createGhostBlade(id: number, x: number, y: number): EnemyActor {
  return createEnemyActorFromData(
    id,
    x,
    y,
    ghostStats as EnemyStats,
    ghostAnimations as Partial<Record<EnemyAnimState, EnemyAnimClip>>
  );
}
