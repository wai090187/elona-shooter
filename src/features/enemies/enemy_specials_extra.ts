import type { EnemyActor } from '../../shared/actor_factory';
import type { EventBus } from '../../shared/event_bus';
import { runtimeConfig } from '../../shared/runtime_config';
import type { EnemyProjectileKind, ProjectileKind } from '../../shared/types';
import type { EnemySpecialState } from './enemy_specials';

const NORMAL_HERO_PROJECTILES = new Set<ProjectileKind>([
  'arrow',
  'bullet',
  'sword_slash',
  'mage_bolt',
  'pala_normal',
]);

export interface EnemyExtraSpecialState {
  cloneSpawned: Set<number>;
  cloneTimers: Map<number, number>;
  cloneIds: Set<number>;
  buffTimers: Map<number, number>;
  speedBuffs: Map<number, { pct: number; rem: number }>;
}

export function createEnemyExtraSpecialState(): EnemyExtraSpecialState {
  return {
    cloneSpawned: new Set(),
    cloneTimers: new Map(),
    cloneIds: new Set(),
    buffTimers: new Map(),
    speedBuffs: new Map(),
  };
}

export function resetEnemyExtraSpecialState(extra: EnemyExtraSpecialState): void {
  extra.cloneSpawned.clear();
  extra.cloneTimers.clear();
  extra.cloneIds.clear();
  extra.buffTimers.clear();
  extra.speedBuffs.clear();
}

export function getEnemySpeedBuffMult(enemyId: number, extra: EnemyExtraSpecialState): number {
  const b = extra.speedBuffs.get(enemyId);
  return b && b.rem > 0 ? 1 + b.pct / 100 : 1;
}

export function tickEnemySpeedBuffs(extra: EnemyExtraSpecialState, dt: number): void {
  for (const [id, buff] of extra.speedBuffs.entries()) {
    buff.rem -= dt;
    if (buff.rem <= 0) extra.speedBuffs.delete(id);
  }
}

export function shouldStrongSpearBlock(enemy: EnemyActor, projectileType?: ProjectileKind, rng = Math.random): boolean {
  if (enemy.kind !== 'strong_spear' || !projectileType) return false;
  if (!NORMAL_HERO_PROJECTILES.has(projectileType)) return false;
  const pct = Math.max(0, Math.min(100, runtimeConfig.monsters.strong_spear.blockChancePercent ?? 30));
  return pct > 0 && rng() * 100 < pct;
}

export function stepAssassinClone(params: {
  bus: EventBus;
  enemy: EnemyActor;
  dt: number;
  extra: EnemyExtraSpecialState;
  spawnClone: (x: number, y: number) => EnemyActor;
}): void {
  const { bus, enemy, dt, extra, spawnClone } = params;
  if (enemy.kind !== 'assassin' || !enemy.alive || enemy.dying) return;
  if (extra.cloneIds.has(enemy.id) || extra.cloneSpawned.has(enemy.id)) return;
  const cfg = runtimeConfig.monsters.assassin;
  const delay = Math.max(0.1, cfg.cloneDelaySeconds ?? 1.0);
  const count = Math.max(0, Math.round(cfg.cloneCount ?? 2));
  if (count <= 0) {
    extra.cloneSpawned.add(enemy.id);
    return;
  }
  const timer = (extra.cloneTimers.get(enemy.id) ?? 0) + dt;
  if (timer < delay) {
    extra.cloneTimers.set(enemy.id, timer);
    return;
  }
  extra.cloneSpawned.add(enemy.id);
  extra.cloneTimers.delete(enemy.id);
  for (let i = 0; i < count; i++) {
    const offsetY = (i % 2 === 0 ? -1 : 1) * (18 + Math.floor(i / 2) * 14);
    const offsetX = -20 - i * 16;
    const ny = Math.max(316, Math.min(504, enemy.y + offsetY));
    const clone = spawnClone(Math.max(40, enemy.x + offsetX), ny);
    extra.cloneIds.add(clone.id);
  }
  bus.emit('mercenary:notice', { text: 'PHÂN THÂN!', color: '#c084fc', x: enemy.x, y: enemy.y - 46 });
}

export function stepHorsemanSpeedBuff(params: {
  bus: EventBus;
  enemy: EnemyActor;
  enemies: readonly EnemyActor[];
  dt: number;
  extra: EnemyExtraSpecialState;
}): void {
  const { bus, enemy, enemies, dt, extra } = params;
  if (enemy.kind !== 'horseman' || !enemy.alive || enemy.dying || enemy.freezeTimer > 0 || enemy.stunTimer > 0) return;
  const cfg = runtimeConfig.monsters.horseman;
  const interval = Math.max(1.0, cfg.speedBuffInterval ?? 5.0);
  const timer = (extra.buffTimers.get(enemy.id) ?? interval * 0.6) + dt;
  if (timer < interval) {
    extra.buffTimers.set(enemy.id, timer);
    return;
  }
  extra.buffTimers.set(enemy.id, 0);
  const radius = Math.max(40, cfg.speedBuffRadius ?? 170);
  const pct = Math.max(5, cfg.speedBuffPercent ?? 35);
  const duration = Math.max(0.5, cfg.speedBuffDuration ?? 4.0);
  let buffed = 0;
  for (const ally of enemies) {
    if (!ally.alive || ally.dying) continue;
    if (Math.hypot(ally.x - enemy.x, ally.y - enemy.y) <= radius) {
      extra.speedBuffs.set(ally.id, { pct, rem: duration });
      buffed++;
    }
  }
  if (buffed > 0) {
    bus.emit('mercenary:notice', { text: `TĂNG TỐC +${pct}%`, color: '#fde047', x: enemy.x, y: enemy.y - 56 });
  }
}

export function resolveMageEnemyShot(
  enemy: EnemyActor,
  state: EnemySpecialState
): { kind: EnemyProjectileKind; splashRadius?: number; dotDps?: number; dotDuration?: number } {
  const cfg = runtimeConfig.monsters.mage_enemy;
  const count = (state.attackCounters.get(enemy.id) ?? 0) + 1;
  state.attackCounters.set(enemy.id, count);
  const skillEvery = Math.max(1, Math.round(cfg.skillEveryAttacks ?? 3));
  const isSkill = count % skillEvery === 0;
  if (!isSkill) return { kind: 'mage_frost_bolt' };
  return {
    kind: 'mage_fireball',
    splashRadius: Math.max(24, cfg.splashRadius ?? 92),
    dotDps: Math.max(1, cfg.fireDotDps ?? 4),
    dotDuration: Math.max(0.5, cfg.fireDotDuration ?? 5.0),
  };
}
