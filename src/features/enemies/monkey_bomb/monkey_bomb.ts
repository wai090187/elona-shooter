import { createEnemyActorFromData, type EnemyActor } from '../goblin/goblin';
import type { EnemyAnimClip, EnemyAnimState, EnemyStats } from '../../../shared/types';
import monkeyBombAnimations from './animations.json';
import monkeyBombStats from './stats.json';

export function createMonkeyBomb(id: number, x: number, y: number): EnemyActor {
  return createEnemyActorFromData(
    id,
    x,
    y,
    monkeyBombStats as EnemyStats,
    monkeyBombAnimations as Partial<Record<EnemyAnimState, EnemyAnimClip>>
  );
}
