import type { EnemyActor } from '../../shared/actor_factory';
import type { EventBus } from '../../shared/event_bus';
import { runtimeConfig } from '../../shared/runtime_config';
import type { EnemyProjectileKind, ProjectileKind, RegularEnemyKind } from '../../shared/types';

import {
  createEnemyExtraSpecialState,
  resetEnemyExtraSpecialState,
  type EnemyExtraSpecialState,
} from './enemy_specials_extra';

const MELEE_PROJECTILE_TYPES = new Set<ProjectileKind>([
  'sword_slash', 'sword_fire', 'sword_tornado', 'sword_lightning', 'sword_wave', 'sword_pillar',
  'pala_normal', 'pala_earth_wave', 'pala_shield_bash', 'pala_holy_jump',
]);

export interface EnemySpecialState {
  healTimers: Map<number, number>;
  attackCounters: Map<number, number>;
  extra: EnemyExtraSpecialState;
}

export function createEnemySpecialState(): EnemySpecialState {
  return { healTimers: new Map(), attackCounters: new Map(), extra: createEnemyExtraSpecialState() };
}

export function resetEnemySpecialState(state: EnemySpecialState): void {
  state.healTimers.clear();
  state.attackCounters.clear();
  resetEnemyExtraSpecialState(state.extra);
}

export function stepEnemyHealer(params: {
  bus: EventBus;
  healer: EnemyActor;
  enemies: readonly EnemyActor[];
  dt: number;
  state: EnemySpecialState;
}): void {
  const { bus, healer, enemies, dt, state } = params;
  if (healer.kind !== 'healer' || !healer.alive || healer.dying || healer.freezeTimer > 0 || healer.stunTimer > 0) return;
  const cfg = runtimeConfig.monsters.healer;
  const interval = Math.max(0.5, cfg.healInterval ?? 3.0);
  const amount = Math.max(1, Math.round(cfg.healAmount ?? 18));
  const timer = (state.healTimers.get(healer.id) ?? 0) + dt;
  if (timer < interval) {
    state.healTimers.set(healer.id, timer);
    return;
  }
  const wounded = enemies
    .filter((e) => e.alive && !e.dying && e.hp < e.maxHp)
    .sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp);
  const target = wounded.find((e) => e.id !== healer.id) ?? wounded[0];
  if (!target) {
    state.healTimers.set(healer.id, interval);
    return;
  }
  state.healTimers.set(healer.id, 0);
  const prevHp = target.hp;
  target.hp = Math.min(target.maxHp, target.hp + amount);
  const healed = target.hp - prevHp;
  if (healed <= 0) return;
  healer.animState = 'attack';
  healer.frameIndex = 0;
  healer.frameTimer = 0;
  bus.emit('enemy:healed', { targetId: target.id, x: target.x, y: target.y - target.hoverHeight - 28, amount: healed });
}

export function computeMiniSwordmanReflect(
  enemy: EnemyActor,
  damage: number,
  projectileType?: ProjectileKind
): number {
  if (enemy.kind !== 'mini_swordman' || damage <= 0 || !projectileType) return 0;
  if (!MELEE_PROJECTILE_TYPES.has(projectileType)) return 0;
  const pct = Math.max(0, runtimeConfig.monsters.mini_swordman.meleeReflectPercent ?? 30);
  return pct <= 0 ? 0 : Math.max(1, Math.round((damage * pct) / 100));
}

export function buildMeleeAttackExtras(
  enemy: EnemyActor,
  state: EnemySpecialState
): { pierceHeroes?: number; splashRadius?: number; stunDuration?: number } {
  const cfg = runtimeConfig.monsters[enemy.kind as RegularEnemyKind];
  if (!cfg) return {};
  if (enemy.kind === 'spear_light') return { pierceHeroes: Math.max(2, cfg.pierceHeroes ?? 2) };
  if (enemy.kind === 'mace') {
    const count = (state.attackCounters.get(enemy.id) ?? 0) + 1;
    state.attackCounters.set(enemy.id, count);
    const skillEvery = Math.max(1, Math.round(cfg.skillEveryAttacks ?? 3));
    return {
      splashRadius: Math.max(24, cfg.splashRadius ?? 72),
      stunDuration: count % skillEvery === 0 ? Math.max(0.2, cfg.stunDuration ?? 1.0) : undefined,
    };
  }
  if (enemy.kind === 'cavalier') {
    const count = (state.attackCounters.get(enemy.id) ?? 0) + 1;
    state.attackCounters.set(enemy.id, count);
    const skillEvery = Math.max(1, Math.round(cfg.skillEveryAttacks ?? 3));
    return count % skillEvery === 0 ? { stunDuration: Math.max(0.2, cfg.stunDuration ?? 2.0) } : {};
  }
  return {};
}

export function resolveCrossbowShot(
  enemy: EnemyActor,
  state: EnemySpecialState
): { kind: EnemyProjectileKind; ignoresHeavyArmor: boolean; pierceAllHeroesToWall: boolean } {
  const cfg = runtimeConfig.monsters.crossbow;
  const count = (state.attackCounters.get(enemy.id) ?? 0) + 1;
  state.attackCounters.set(enemy.id, count);
  const skillEvery = Math.max(1, Math.round(cfg.skillEveryAttacks ?? 3));
  const isSkill = count % skillEvery === 0;
  return {
    kind: isSkill ? 'crossbow_skill_bolt' : 'bolt',
    ignoresHeavyArmor: Boolean(cfg.ignoresHeavyArmor ?? true),
    pierceAllHeroesToWall: isSkill,
  };
}
