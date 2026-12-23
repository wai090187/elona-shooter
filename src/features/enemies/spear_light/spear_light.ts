import { createEnemyActorFromData, type EnemyActor } from '../goblin/goblin';
import type { EnemyAnimClip, EnemyAnimState, EnemyStats } from '../../../shared/types';
import spearLightAnimations from './animations.json';
import spearLightStats from './stats.json';

export function createSpearLight(id: number, x: number, y: number): EnemyActor {
  return createEnemyActorFromData(
    id,
    x,
    y,
    spearLightStats as EnemyStats,
    spearLightAnimations as Partial<Record<EnemyAnimState, EnemyAnimClip>>
  );
}
