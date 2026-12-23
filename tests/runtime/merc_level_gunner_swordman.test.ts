import assert from 'node:assert/strict';
import test from 'node:test';
import combatStats from '../../src/features/combat/stats.json';
import { applyMercenaryLevelStep, computeMercRebuyCost } from '../../src/features/mercenaries/mercenary_leveling';
import { MercenaryManager } from '../../src/features/mercenaries/mercenary_manager';
import { rollMercenaryOffer } from '../../src/features/mercenaries/mercenary_shop_generator';
import { GunnerPlayer } from '../../src/features/player/gunner';
import gunnerStats from '../../src/features/player/gunner_stats.json';
import { clampMeleeX, selectMeleePursuitTarget } from '../../src/features/player/shared/melee_movement';
import squadStats from '../../src/features/squad/stats.json';
import { EventBus } from '../../src/shared/event_bus';
import { applyRuntimeConfig, getRuntimeConfigSnapshot, resetRuntimeConfigToFactoryDefaults } from '../../src/shared/runtime_config';
import type { TargetSnapshot } from '../../src/shared/types';

function makeTarget(id: number, x: number, y: number): TargetSnapshot {
  return {
    id, kind: 'cat_shot', armorType: 'light', dodgeChancePercent: 0,
    x, y, hoverHeight: 0, hitboxOffsetY: -20, hitboxHeight: 40,
    weakSpotType: 'center', weakSpotOffsetX: 0, weakSpotOffsetY: -20, weakSpotRadius: 10,
    radius: 20, score: 1000, hp: 500, maxHp: 500, alive: true, dying: false, burning: false,
    animState: 'move', frameIndex: 0, spriteScale: 1, hitFlashTimer: 0,
  };
}

test('swordman movement is restricted to right 2/3 of the map and ignores far-left ranged enemies', () => {
  assert.equal(squadStats.swordmanBounds.minX, 374);
  assert.equal(clampMeleeX(100), 374);
  assert.equal(clampMeleeX(500), 500);
  const farCat = makeTarget(1, 220, 400);
  const nearGoblin = makeTarget(2, 520, 400);
  assert.equal(selectMeleePursuitTarget(760, 400, [farCat], null, 374).target, null);
  assert.equal(selectMeleePursuitTarget(760, 400, [farCat, nearGoblin], null, 374).target?.id, 2);
});

test('mercenary level step boosts 3 random distinct stats by 5-10% (min +1) and shop rolls +/-3 level before +/-50%', () => {
  resetRuntimeConfigToFactoryDefaults();
  const cfg = getRuntimeConfigSnapshot();
  cfg.mercenaries.units.lancer.maxHp = 100;
  cfg.mercenaries.units.lancer.levelUpStatCount = 3;
  cfg.mercenaries.units.lancer.levelUpMinPercent = 5;
  cfg.mercenaries.units.lancer.levelUpMaxPercent = 10;
  applyRuntimeConfig(cfg);

  const unitCfg = cfg.mercenaries.units.lancer;
  const stats = { maxHp: 100, damage: 10, attackCooldown: 1.0, critChancePercent: 5, critDamagePercent: 150 };
  const changed = applyMercenaryLevelStep(stats, unitCfg, () => 0);
  assert.equal(changed.length, 3);
  assert.equal(new Set(changed).size, 3);
  // First 3 keys when rng === 0 are maxHp (+5%), damage (+1 min), attackCooldown (-5%)
  assert.equal(stats.maxHp, 105);
  assert.equal(stats.damage, 11);
  assert.equal(stats.attackCooldown, 0.95);

  // User example: Lv1 100 HP -> Lv2 (+5%) = 105 HP -> +50% shop roll = 158 HP
  const offer = rollMercenaryOffer('ex1', 50, 50, () => 0, 'lancer', 5, 2);
  assert.equal(offer.level, 2);
  assert.equal(offer.maxHp, 158);

  // Shop level spread +/-3 around highest hero level 5 -> [2, 8]
  const lowLv = rollMercenaryOffer('lo', 0, 0, () => 0, 'lancer', 5);
  const highLv = rollMercenaryOffer('hi', 0, 0, () => 0.999, 'lancer', 5);
  assert.equal(lowLv.level, 2);
  assert.equal(highLv.level, 8);
  resetRuntimeConfigToFactoryDefaults();
});

test('dead mercenary stays for rebuy at level-scaled cost, pays no salary while dead, and gains EXP on kill', () => {
  resetRuntimeConfigToFactoryDefaults();
  const bus = new EventBus();
  let copper = 2000;
  bus.on('economy:add_copper', ({ amount }) => { copper += amount; bus.emit('economy:currency_updated', { totalCopper: copper, gold: 0, silver: 0, copper }); });
  const mercs = new MercenaryManager(bus, () => 0.25); // rolls lancer (non-Militia)
  bus.emit('economy:currency_updated', { totalCopper: copper, gold: 0, silver: 0, copper });
  mercs.refreshOffers(1);
  const offer = mercs.getSnapshot().offers[0];
  assert.equal(mercs.hireFromOffer(offer.id), true);
  let unit = mercs.getSnapshot().hired[0];
  const initialLevel = unit.level;

  bus.emit('level:target_defeated', { id: 9, kind: 'mouse_pike', score: 1500, killerId: unit.id, x: 500, y: 400, totalDefeated: 1 });
  unit = mercs.getSnapshot().hired[0];
  assert.ok(unit.level > initialLevel);

  const rebuyCost = computeMercRebuyCost(unit.kind, unit.level);
  assert.ok(rebuyCost > getRuntimeConfigSnapshot().mercenaries.units[unit.kind].hireCostCopper);

  mercs.damageMerc(unit.id, 99999, 'slash');
  mercs.update(1.2);
  assert.equal(mercs.getSnapshot().hired.length, 1);
  assert.equal(mercs.getSnapshot().hired[0].alive, false);

  const beforePayday = copper;
  bus.emit('level:phase_started', { mapNumber: 2, phaseIndex: 1 });
  assert.equal(copper, beforePayday); // no daily salary charged while dead

  assert.equal(mercs.rebuyMerc(unit.id), true);
  assert.equal(mercs.getSnapshot().hired[0].alive, true);
  assert.equal(copper, beforePayday - rebuyCost);
  mercs.dispose();
  resetRuntimeConfigToFactoryDefaults();
});

test('gunner swapped skill2 to grenade trio and added skill5 Gravity Cannon with 2s cast, slow speed, and high damage', () => {
  resetRuntimeConfigToFactoryDefaults();
  const keys = Object.keys(gunnerStats.skills);
  assert.deepEqual(keys, ['shoot', 'gun_pierce_recoil', 'gun_grenade_trio', 'gun_shotgun', 'gun_flamethrower', 'gun_gravity_cannon']);
  assert.equal(combatStats.projectiles.gravity_cannon.speed, 210);
  assert.ok(combatStats.projectiles.gravity_cannon.damage >= 50);
  assert.equal(combatStats.projectiles.gravity_cannon.damageType, 'magic');

  const bus = new EventBus();
  const spawned: string[] = [];
  bus.on('player:projectile_spawned', (p) => spawned.push(p.projectileType));
  const gunner = new GunnerPlayer(bus, 1120, 400, 900);
  gunner.restoreSaveState({
    id: gunner.id, heroClass: 'gunner', slotId: 'ground_1', x: 900, y: 400,
    hp: 100, maxHp: 100, shield: 0, maxShield: 0, level: 10, exp: 0, expToNextLevel: 200,
    ammo: 30, maxAmmo: 30, reviveRemaining: 0, reviveTotal: 0,
    personalPassives: { damage: 0, speed: 0, reloading: 0, ammo: 0 }, skillLevels: {}, disabledSkills: [],
  });
  gunner.setFocused(true);
  gunner.triggerAction('gun_gravity_cannon', 'manual');
  gunner.update(1.0);
  assert.equal(spawned.length, 0); // still casting during 2s windup
  gunner.update(1.1);
  assert.deepEqual(spawned, ['gravity_cannon']);
  gunner.dispose();
});
