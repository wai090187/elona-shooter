import assert from 'node:assert/strict';
import test from 'node:test';
import {
  ARMOR_DAMAGE_MULTIPLIERS,
  cloneArmorDamageMatrix,
  computeArmorDamage,
  setActiveArmorMatrix,
} from '../../src/shared/damage_matrix';
import { EventBus } from '../../src/shared/event_bus';
import {
  cloneDefaults,
  normalizeRuntimeConfig,
} from '../../src/shared/runtime_config/defaults';
import {
  recalculateBossTierHps,
  recalculateMonsterTierHps,
} from '../../src/shared/runtime_config/scaling';

test('damage_matrix computes multipliers and supports custom matrix override', () => {
  setActiveArmorMatrix(ARMOR_DAMAGE_MULTIPLIERS);
  assert.equal(computeArmorDamage(10, 'magic', 'heavy'), 15);
  assert.equal(computeArmorDamage(10, 'slash', 'heavy'), 8);
  assert.equal(computeArmorDamage(0, 'crush', 'heavy'), 0);

  const custom = cloneArmorDamageMatrix();
  custom.crush.heavy = 2.0;
  setActiveArmorMatrix(custom);
  assert.equal(computeArmorDamage(10, 'crush', 'heavy'), 20);
  setActiveArmorMatrix(ARMOR_DAMAGE_MULTIPLIERS);
});

test('runtime_config scaling and normalization sanitize revisions and skill audio', () => {
  const base = cloneDefaults();
  base.monsters.white_bear = { ...base.monsters.white_bear, maxHp: 99, manualMaxHp: true };
  const scaledMonsters = recalculateMonsterTierHps(base, 10, 20);
  assert.equal(scaledMonsters.monsters.mouse_pike.maxHp, 10);
  assert.equal(scaledMonsters.monsters.slime.maxHp, 12);
  assert.equal(scaledMonsters.monsters.cat_shot.maxHp, 12);
  assert.equal(scaledMonsters.monsters.goblin.maxHp, 14);
  assert.equal(scaledMonsters.monsters.white_bear.maxHp, 99);

  const scaledBosses = recalculateBossTierHps(base, 100, 50, 25);
  assert.equal(scaledBosses.bosses.slime_boss.maxHp, 100);
  assert.equal(scaledBosses.bosses.ghost_blade.maxHp, 175);

  const normalized = normalizeRuntimeConfig({
    configRevision: 1,
    monsters: { goblin: { spriteScale: 0.9 } },
    archer: {
      skills: {
        skill_ice_pierce: {
          audio: { volumePercent: 250, trimStartSec: 4, trimEndSec: 2 },
        },
      },
    },
  });
  assert.equal(normalized.monsters.goblin.spriteScale, base.monsters.goblin.spriteScale);
  const audio = normalized.archer.skills.skill_ice_pierce.audio;
  assert.equal(audio?.volumePercent, 200);
  assert.equal(audio?.trimStartSec, undefined);
  assert.equal(audio?.trimEndSec, undefined);
});

test('EventBus emits to subscribers and cleans up on unsubscribe or clear', () => {
  const bus = new EventBus();
  let count = 0;
  const unsub = bus.on('input:toggle_pause', ({ paused }) => {
    if (paused) count++;
  });
  bus.emit('input:toggle_pause', { paused: true });
  assert.equal(count, 1);
  unsub();
  bus.emit('input:toggle_pause', { paused: true });
  assert.equal(count, 1);

  bus.on('input:toggle_pause', () => {
    count++;
  });
  bus.clear();
  bus.emit('input:toggle_pause', { paused: true });
  assert.equal(count, 1);
});
