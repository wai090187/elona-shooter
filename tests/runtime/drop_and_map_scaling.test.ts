import assert from 'node:assert/strict';
import test from 'node:test';
import { EnemyManager } from '../../src/features/enemies/enemy_manager';
import { resolveHeroDropChance } from '../../src/features/levels/stage_rewards';
import { EventBus } from '../../src/shared/event_bus';
import {
  applyRuntimeConfig,
  cloneDefaults,
  computeMapScaledStat,
  computeMapScalingBrackets,
  getRuntimeConfigSnapshot,
  resolveMapScaledEnemyStats,
  runtimeConfig,
} from '../../src/shared/runtime_config';

test('Per-hero coin drop rate defaults to 10% and obeys hero-specific overrides', () => {
  const prev = getRuntimeConfigSnapshot();
  try {
    const fresh = cloneDefaults();
    applyRuntimeConfig(fresh);

    for (const key of ['archer', 'gunner', 'swordman', 'monk', 'mage', 'paladin'] as const) {
      assert.equal(runtimeConfig[key].dropChancePercent, 10);
      assert.equal(resolveHeroDropChance(`main_${key}_1`), 0.1);
      assert.equal(resolveHeroDropChance(`${key}_hero`), 0.1);
    }
    assert.equal(resolveHeroDropChance(undefined), 0.1);

    fresh.gunner.dropChancePercent = 35;
    fresh.swordman.dropChancePercent = 0;
    fresh.mage.dropChancePercent = 150;
    applyRuntimeConfig(fresh);

    assert.equal(resolveHeroDropChance('main_gunner_2'), 0.35);
    assert.equal(resolveHeroDropChance('main_swordman_3'), 0);
    assert.equal(resolveHeroDropChance('main_mage_4'), 1);
    assert.equal(resolveHeroDropChance('main_archer_1'), 0.1);
  } finally {
    applyRuntimeConfig(prev);
  }
});

test('Every 5 maps monsters scale fixed +20% HP, +50% damage, +10% speed on base rounded up', () => {
  assert.equal(cloneDefaults().scaling.mapScalingInterval, 5);
  assert.equal(computeMapScalingBrackets(1, 5), 0);
  assert.equal(computeMapScalingBrackets(5, 5), 0);
  assert.equal(computeMapScalingBrackets(6, 5), 1);
  assert.equal(computeMapScalingBrackets(10, 5), 1);
  assert.equal(computeMapScalingBrackets(11, 5), 2);
  assert.equal(computeMapScalingBrackets(16, 5), 3);

  assert.equal(computeMapScaledStat(100, 10, 1), 110);
  assert.equal(computeMapScaledStat(100, 10, 2), 120);
  assert.equal(computeMapScaledStat(54, 10, 2), 65);
  assert.equal(computeMapScaledStat(11, 50, 2), 22);
  assert.equal(computeMapScaledStat(10, 20, 2), 14);

  const sample = cloneDefaults().monsters.goblin;
  const scaling = {
    mapScalingInterval: 5,
    mapMonsterHpPercent: 20,
    mapMonsterDamagePercent: 50,
    mapMonsterSpeedPercent: 10,
  };
  const map5 = resolveMapScaledEnemyStats(sample, 5, scaling);
  assert.deepEqual(map5, { maxHp: sample.maxHp, damage: sample.damage, speed: sample.speed });

  const map6 = resolveMapScaledEnemyStats(sample, 6, scaling);
  assert.equal(map6.maxHp, Math.ceil(sample.maxHp * 1.2 - 1e-9));
  assert.equal(map6.damage, Math.ceil(sample.damage * 1.5 - 1e-9));

  const map11 = resolveMapScaledEnemyStats(sample, 11, scaling);
  assert.equal(map11.maxHp, Math.ceil(sample.maxHp * 1.4 - 1e-9));
  assert.equal(map11.damage, Math.ceil(sample.damage * 2.0 - 1e-9));
  assert.equal(map11.speed, Math.ceil(sample.speed * 1.2 - 1e-9));

  const map16 = resolveMapScaledEnemyStats(sample, 16, scaling);
  assert.equal(map16.maxHp, Math.ceil(sample.maxHp * 1.6 - 1e-9));
  assert.equal(map16.damage, Math.ceil(sample.damage * 2.5 - 1e-9));
  assert.equal(map16.speed, Math.ceil(sample.speed * 1.3 - 1e-9));
});

test('EnemyManager applies 5-map fixed base monster scaling on spawn and re-syncs on settings update', () => {
  const prev = getRuntimeConfigSnapshot();
  const bus = new EventBus();
  const manager = new EnemyManager(bus, 1000, 900, 400);
  try {
    const fresh = cloneDefaults();
    applyRuntimeConfig(fresh);
    const baseGoblin = runtimeConfig.monsters.goblin;

    bus.emit('level:phase_started', { mapNumber: 5, phaseIndex: 1 });
    bus.emit('level:spawn_enemy', { kind: 'goblin', x: 100, y: 400 });
    const map5Enemy = manager.getEnemies()[0];
    assert.equal(map5Enemy.maxHp, baseGoblin.maxHp);

    bus.emit('level:reset_enemies', {});
    bus.emit('level:phase_started', { mapNumber: 11, phaseIndex: 1 });
    bus.emit('level:spawn_enemy', { kind: 'goblin', x: 100, y: 400 });
    const map11Enemy = manager.getEnemies()[0];
    assert.equal(map11Enemy.maxHp, Math.ceil(baseGoblin.maxHp * 1.4 - 1e-9));

    const updated = cloneDefaults();
    updated.scaling.mapMonsterHpPercent = 40;
    applyRuntimeConfig(updated);
    bus.emit('settings:updated', {});
    const rescaledEnemy = manager.getEnemies()[0];
    assert.equal(rescaledEnemy.maxHp, Math.ceil(baseGoblin.maxHp * 1.8 - 1e-9));
  } finally {
    manager.dispose();
    applyRuntimeConfig(prev);
  }
});
