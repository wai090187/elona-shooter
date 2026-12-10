import { createEnemyActorFromData, type EnemyActor } from '../../../shared/actor_factory';
import type { EnemyAnimClip, EnemyAnimState, EnemyStats } from '../../../shared/types';
import goblinAnimations from './animations.json';
import goblinStats from './stats.json';

export type { EnemyActor };
export { createEnemyActorFromData };

export function createGoblin(id: number, x: number, y: number): EnemyActor {
  return createEnemyActorFromData(
    id,
    x,
    y,
    goblinStats as EnemyStats,
    goblinAnimations as Partial<Record<EnemyAnimState, EnemyAnimClip>>
  );
}
