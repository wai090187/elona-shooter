import { createEnemyActorFromData, type EnemyActor } from '../goblin/goblin';
import type { EnemyAnimClip, EnemyAnimState, EnemyStats } from '../../../shared/types';
import monkeyAnimations from './animations.json';
import monkeyStats from './stats.json';

export function createMonkeyThrower(id: number, x: number, y: number): EnemyActor {
  return createEnemyActorFromData(
    id,
    x,
    y,
    monkeyStats as EnemyStats,
    monkeyAnimations as Partial<Record<EnemyAnimState, EnemyAnimClip>>
  );
}
