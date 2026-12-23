import assert from 'node:assert/strict';
import test from 'node:test';
import { createEnemyProjectile, stepEnemyProjectiles } from '../../src/features/combat/combat_enemy_projectile_updater';
import { EnemyManager } from '../../src/features/enemies/enemy_manager';
import {
  buildMeleeAttackExtras,
  computeMiniSwordmanReflect,
  createEnemySpecialState,
  resolveCrossbowShot,
} from '../../src/features/enemies/enemy_specials';
import { createCrossbow } from '../../src/features/enemies/crossbow/crossbow';
import { createMace } from '../../src/features/enemies/mace/mace';
import { createMiniSwordman } from '../../src/features/enemies/mini_swordman/mini_swordman';
import { createSpearLight } from '../../src/features/enemies/spear_light/spear_light';
import { TOTAL_MAPS, generateMapPlan } from '../../src/features/levels/map_progression';
import { getMercSlotPosition } from '../../src/features/mercenaries/mercenary_combat';
import { applyPiercingBoltTick, resolveArmorIgnoredDamage } from '../../src/features/squad/squad_enemy_effects';
import { EventBus } from '../../src/shared/event_bus';
import { applyRuntimeConfig, cloneDefaults, getRuntimeConfigSnapshot } from '../../src/shared/runtime_config';
import type { HeroController } from '../../src/features/squad/squad_slots';

test('Melee mercenaries spawn in front of ranged heroes while ranged mercenaries stay near the wall', () => {
  for (let slot = 0; slot < 5; slot++) {
    const meleePos = getMercSlotPosition(slot, 'militia');
    const lancerPos = getMercSlotPosition(slot, 'lancer');
    const shieldPos = getMercSlotPosition(slot, 'shield');
    const archerPos = getMercSlotPosition(slot, 'archer');
    const magePos = getMercSlotPosition(slot, 'dark_mage');
    assert.ok(meleePos.x < 900, `militia slot ${slot} should be in front of ranged heroes (x=${meleePos.x})`);
    assert.ok(lancerPos.x < 900 && shieldPos.x < 900);
    assert.ok(archerPos.x > meleePos.x && magePos.x > meleePos.x);
  }
});

test('Progression has 40 maps and unlocks T8-T11 enemies at the right tiers', () => {
  const prev = getRuntimeConfigSnapshot();
  try {
    applyRuntimeConfig(cloneDefaults());
    assert.equal(TOTAL_MAPS, 40);
    assert.ok(!generateMapPlan(7).unlockedRegularKinds.includes('healer'));
    assert.ok(generateMapPlan(8).unlockedRegularKinds.includes('healer'));
    assert.ok(generateMapPlan(9).unlockedRegularKinds.includes('spear_light'));
    assert.ok(!generateMapPlan(9).unlockedRegularKinds.includes('mini_swordman'));
    assert.ok(generateMapPlan(10).unlockedRegularKinds.includes('mini_swordman'));
    assert.ok(generateMapPlan(10).unlockedRegularKinds.includes('crossbow'));
    assert.ok(!generateMapPlan(10).unlockedRegularKinds.includes('mace'));
    assert.ok(generateMapPlan(11).unlockedRegularKinds.includes('mace'));
    assert.equal(generateMapPlan(40).mapNumber, 40);
  } finally {
    applyRuntimeConfig(prev);
  }
});

test('Healer heals wounded allied enemy every 3 seconds', () => {
  const bus = new EventBus();
  const mgr = new EnemyManager(bus, 1002, 932, 406);
  const healedEvents: Array<{ targetId: number; amount: number }> = [];
  bus.on('enemy:healed', (e) => healedEvents.push({ targetId: e.targetId, amount: e.amount }));

  bus.emit('level:spawn_enemy', { kind: 'healer', x: 300, y: 380 });
  bus.emit('level:spawn_enemy', { kind: 'mace', x: 360, y: 380 });
  const maceBefore = mgr.getEnemies().find((e) => e.kind === 'mace')!;
  bus.emit('combat:projectile_hit', {
    targetId: maceBefore.id, attackerId: 'archer_1', damage: 30, projectileType: 'arrow', x: 360, y: 380,
  });

  mgr.update(2.5);
  assert.equal(healedEvents.length, 0);
  mgr.update(0.6);
  assert.equal(healedEvents.length, 1);
  assert.equal(healedEvents[0].targetId, maceBefore.id);
  const maceAfter = mgr.getEnemies().find((e) => e.kind === 'mace')!;
  assert.ok(maceAfter.hp > maceBefore.hp - 30);
  mgr.dispose();
});

test('Spear Light pierces 2, Mini Swordman reflects 30% melee only, and Mace splashes + stuns on 3rd hit', () => {
  const state = createEnemySpecialState();
  const spear = createSpearLight(1, 500, 380);
  assert.equal(buildMeleeAttackExtras(spear, state).pierceHeroes, 2);

  const mini = createMiniSwordman(2, 500, 380);
  assert.equal(computeMiniSwordmanReflect(mini, 20, 'sword_slash'), 6);
  assert.equal(computeMiniSwordmanReflect(mini, 20, 'arrow'), 0);

  const mace = createMace(3, 500, 380);
  const hit1 = buildMeleeAttackExtras(mace, state);
  const hit2 = buildMeleeAttackExtras(mace, state);
  const hit3 = buildMeleeAttackExtras(mace, state);
  assert.ok((hit1.splashRadius ?? 0) > 0 && !hit1.stunDuration);
  assert.ok((hit2.splashRadius ?? 0) > 0 && !hit2.stunDuration);
  assert.equal(hit3.stunDuration, 1.0);
});

test('Crossbow normal bolt ignores heavy armor and 3rd shot pierces all heroes straight to the wall', () => {
  const state = createEnemySpecialState();
  const cb = createCrossbow(10, 400, 380);
  const s1 = resolveCrossbowShot(cb, state);
  const s2 = resolveCrossbowShot(cb, state);
  const s3 = resolveCrossbowShot(cb, state);
  assert.equal(s1.kind, 'bolt');
  assert.equal(s1.ignoresHeavyArmor, true);
  assert.equal(s1.pierceAllHeroesToWall, false);
  assert.equal(s2.kind, 'bolt');
  assert.equal(s3.kind, 'crossbow_skill_bolt');
  assert.equal(s3.pierceAllHeroesToWall, true);

  const mockPaladin = { heroClass: 'paladin' } as unknown as HeroController;
  assert.ok(resolveArmorIgnoredDamage(mockPaladin, 10, 'thrust', true) > 10);

  const bus = new EventBus();
  const ticks: number[] = [];
  bus.on('enemy:piercing_bolt_tick', (p) => ticks.push(p.nextX));
  let wallHits = 0;
  bus.on('level:target_attacked_player', (p) => { if (p.hitsWall) wallHits++; });

  const proj = createEnemyProjectile(1, {
    attackerId: 10, kind: 'crossbow_skill_bolt', x: 420, y: 360, targetX: 1028, targetY: 360,
    laneY: 380, hitsWall: true, ignoresHeavyArmor: true, pierceAllHeroesToWall: true,
    damage: 6, damageType: 'thrust', speed: 620,
  });
  stepEnemyProjectiles({ bus, enemyProjectiles: [proj], dt: 0.6, allocId: () => 2, pushEffect: () => {} });
  stepEnemyProjectiles({ bus, enemyProjectiles: [proj], dt: 0.6, allocId: () => 3, pushEffect: () => {} });
  assert.ok(ticks.length >= 2);
  assert.equal(wallHits, 1);

  const hitIds = new Set<string>();
  const hitLog: string[] = [];
  const mkHero = (id: string, x: number) => ({
    id, heroClass: 'archer', isAlive: () => true, getSnapshot: () => ({ x, groundY: 380 }),
  }) as unknown as HeroController;
  const heroes = new Map([['ground_0', mkHero('h1', 600)], ['ground_1', mkHero('h2', 800)]]) as unknown as Map<never, HeroController>;
  applyPiercingBoltTick({
    heroes, prevX: 420, nextX: 900, laneY: 380, damage: 6, damageType: 'thrust', ignoresHeavyArmor: true,
    hitHeroIds: hitIds, applyHit: (h) => hitLog.push(h.id),
  });
  assert.deepEqual(hitLog, ['h1', 'h2']);
});
