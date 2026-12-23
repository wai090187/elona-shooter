import { createEnemyActorFromData, type EnemyActor } from '../goblin/goblin';
import type { EnemyAnimClip, EnemyAnimState, EnemyStats } from '../../../shared/types';
import maceAnimations from './animations.json';
import maceStats from './stats.json';

export function createMace(id: number, x: number, y: number): EnemyActor {
  return createEnemyActorFromData(
    id,
    x,
    y,
    maceStats as EnemyStats,
    maceAnimations as Partial<Record<EnemyAnimState, EnemyAnimClip>>
  );
}
