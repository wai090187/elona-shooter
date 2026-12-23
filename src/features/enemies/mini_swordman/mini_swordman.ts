import { createEnemyActorFromData, type EnemyActor } from '../goblin/goblin';
import type { EnemyAnimClip, EnemyAnimState, EnemyStats } from '../../../shared/types';
import miniSwordmanAnimations from './animations.json';
import miniSwordmanStats from './stats.json';

export function createMiniSwordman(id: number, x: number, y: number): EnemyActor {
  return createEnemyActorFromData(
    id,
    x,
    y,
    miniSwordmanStats as EnemyStats,
    miniSwordmanAnimations as Partial<Record<EnemyAnimState, EnemyAnimClip>>
  );
}
