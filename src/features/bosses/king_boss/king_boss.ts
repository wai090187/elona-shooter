import { createEnemyActorFromData, type EnemyActor } from '../../../shared/actor_factory';
import type { EnemyAnimClip, EnemyAnimState, EnemyStats } from '../../../shared/types';
import kingBossAnimations from './animations.json';
import kingBossStats from './stats.json';

export function createKingBoss(id: number, x: number, y: number): EnemyActor {
  return createEnemyActorFromData(
    id,
    x,
    y,
    kingBossStats as EnemyStats,
    kingBossAnimations as Partial<Record<EnemyAnimState, EnemyAnimClip>>
  );
}
