import assert from 'node:assert/strict';
import test from 'node:test';
import { generateMapPlan } from '../../src/features/levels/map_progression';
import {
  applyRuntimeConfig,
  cloneDefaults,
  getRuntimeConfigSnapshot,
  recalculateMonsterTierHps,
  resetMonsterHpToTier,
  setMaxMonsterTiers,
  updateMonsterTier,
} from '../../src/shared/runtime_config';
import { normalizeRuntimeConfig } from '../../src/shared/runtime_config/defaults';

test('Map progression unlocks monsters strictly by configured T1..T7 order', () => {
  const prev = getRuntimeConfigSnapshot();
  try {
    applyRuntimeConfig(cloneDefaults());
    assert.deepEqual(generateMapPlan(1).unlockedRegularKinds, ['mouse_pike']);
    assert.deepEqual(generateMapPlan(2).unlockedRegularKinds, ['mouse_pike', 'slime', 'cat_shot']);
    assert.deepEqual(generateMapPlan(3).unlockedRegularKinds, [
      'mouse_pike',
      'slime',
      'cat_shot',
      'goblin',
      'monkey_thrower',
    ]);
    assert.deepEqual(generateMapPlan(4).unlockedRegularKinds, [
      'mouse_pike',
      'slime',
      'cat_shot',
      'goblin',
      'monkey_thrower',
      'monkey_bomb',
      'bird',
    ]);
    assert.ok(generateMapPlan(5).unlockedRegularKinds.includes('dragon_baby'));
    assert.ok(!generateMapPlan(5).unlockedRegularKinds.includes('white_bear'));
    assert.ok(generateMapPlan(6).unlockedRegularKinds.includes('white_bear'));
    assert.ok(!generateMapPlan(6).unlockedRegularKinds.includes('bird_big'));
    assert.ok(generateMapPlan(7).unlockedRegularKinds.includes('bird_big'));
  } finally {
    applyRuntimeConfig(prev);
  }
});

test('Monster Tier reassignment updates map unlock, supports >20 Tiers, and preserves manualMaxHp', () => {
  const prev = getRuntimeConfigSnapshot();
  try {
    let cfg = cloneDefaults();
    assert.equal(cfg.scaling.maxMonsterTiers, 20);

    cfg = setMaxMonsterTiers(cfg, 22);
    assert.equal(cfg.scaling.maxMonsterTiers, 22);

    cfg = updateMonsterTier(cfg, 'slime', 1);
    assert.equal(cfg.monsters.slime.tier, 1);
    assert.equal(cfg.monsters.slime.maxHp, 10);

    cfg = updateMonsterTier(cfg, 'bird_big', 12);
    assert.equal(cfg.monsters.bird_big.tier, 12);

    cfg.monsters.goblin = { ...cfg.monsters.goblin, maxHp: 77, manualMaxHp: true };
    cfg = recalculateMonsterTierHps(cfg, 20, 20);
    assert.equal(cfg.monsters.mouse_pike.maxHp, 20);
    assert.equal(cfg.monsters.slime.maxHp, 20);
    assert.equal(cfg.monsters.cat_shot.maxHp, 24);
    assert.equal(cfg.monsters.goblin.maxHp, 77);
    assert.equal(cfg.monsters.monkey_thrower.maxHp, 29);

    cfg = resetMonsterHpToTier(cfg, 'goblin');
    assert.equal(cfg.monsters.goblin.manualMaxHp, false);
    assert.equal(cfg.monsters.goblin.maxHp, 29);

    const roundTrip = normalizeRuntimeConfig(cfg);
    assert.equal(roundTrip.scaling.maxMonsterTiers, 22);
    assert.equal(roundTrip.monsters.bird_big.tier, 12);
    assert.equal(roundTrip.monsters.goblin.manualMaxHp, false);

    applyRuntimeConfig(roundTrip);
    assert.deepEqual(generateMapPlan(1).unlockedRegularKinds, ['mouse_pike', 'slime']);
    assert.ok(!generateMapPlan(11).unlockedRegularKinds.includes('bird_big'));
    assert.ok(generateMapPlan(12).unlockedRegularKinds.includes('bird_big'));
  } finally {
    applyRuntimeConfig(prev);
  }
});
