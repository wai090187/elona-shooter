import assert from 'node:assert/strict';
import test from 'node:test';
import { CombatDamageTracker } from '../../src/features/combat/damage_tracker';
import {
  createEnemyExtraSpecialState, getEnemySpeedBuffMult, resolveMageEnemyShot,
  shouldStrongSpearBlock, stepAssassinClone, stepHorsemanSpeedBuff, tickEnemySpeedBuffs,
} from '../../src/features/enemies/enemy_specials_extra';
import { buildMeleeAttackExtras, createEnemySpecialState } from '../../src/features/enemies/enemy_specials';
import { generateMapPlan } from '../../src/features/levels/map_progression';
import { MercenaryManager } from '../../src/features/mercenaries/mercenary_manager';
import { getMeleeMinX } from '../../src/features/player/shared/melee_movement';
import { applyBurnToHero, stepHeroBurnDots, type HeroBurnDot } from '../../src/features/squad/squad_enemy_effects';
import type { HeroController } from '../../src/features/squad/squad_slots';
import type { EnemyActor } from '../../src/shared/actor_factory';
import { EventBus } from '../../src/shared/event_bus';
import { applyRuntimeConfig, getRuntimeConfigSnapshot, resetRuntimeConfigToFactoryDefaults } from '../../src/shared/runtime_config';
import type { HeroSlotId, HeroSummary } from '../../src/shared/types';

function makeActor(id: number, kind: EnemyActor['kind'], x: number, y = 400): EnemyActor {
  return {
    id, kind, x, y, speed: 60, hp: 100, maxHp: 100, damage: 10, alive: true, dying: false,
    deathTimer: 0, state: 'move', frameIndex: 0, animTimer: 0, attackTimer: 0, hitFlashTimer: 0,
    freezeTimer: 0, stunTimer: 0, slowTimer: 0, slowPercent: 0, burnTimer: 0, burnDps: 0,
    burnTickTimer: 0, burnAttackerId: '', burnProjectileType: undefined, radius: 22, hoverHeight: 0,
    spriteScale: 1, facing: 1, airborne: false,
  } as unknown as EnemyActor;
}

function makeFakeHero(id: string): HeroController {
  const hp = 100;
  return {
    id, heroClass: 'swordman', isAlive: () => hp > 0,
    getSummary: () => ({ id, heroClass: 'swordman', slotId: 'ground_1', hp, maxHp: 100, shield: 0, maxShield: 0, x: 700, y: 400 }) as HeroSummary,
    getSnapshot: () => ({ x: 700, groundY: 400 }),
  } as unknown as HeroController;
}

test('Monk healing and shielding are tracked in CombatDamageTracker via monk:support_cast', () => {
  const bus = new EventBus();
  const tracker = new CombatDamageTracker(bus);
  const monkSummary = {
    id: 'monk_hero', heroClass: 'monk', slotId: 'support_1', displayName: 'Monk',
    hp: 100, maxHp: 100, shield: 0, maxShield: 0, x: 960, y: 400, alive: true,
    level: 1, exp: 0, expToNextLevel: 100, reviveRemaining: 0, reviveTotal: 0,
  } as unknown as HeroSummary;
  bus.emit('squad:updated', {
    heroes: [monkSummary], activeHeroId: 'monk_hero',
    teamPassives: { cook: 0, insurance: 0, rich: 0, heal: 0, shield: 0, focus: 0, defender: 0, threat: 0, reflect: 0 },
    nightsCleared: 0, expMultiplier: 1, coinMultiplier: 1, unlockedHeroes: ['monk'], pendingSkillOffers: [],
  });
  bus.emit('monk:support_cast', { casterId: 'monk_hero', skill: 'monk_heal_single', targets: [{ heroId: 'swordman_hero', x: 700, y: 400, label: '+42', amount: 42 }] });
  bus.emit('monk:support_cast', { casterId: 'monk_hero', skill: 'monk_shield_single', targets: [{ heroId: 'swordman_hero', x: 700, y: 400, label: '+30', amount: 30 }] });
  const report = tracker.getReports('all').find((r) => r.heroId === 'monk_hero');
  assert.ok(report);
  assert.equal(report.totalHealing, 42);
  assert.equal(report.totalShielding, 30);
  tracker.dispose();
});

test('Dark Mage attackCooldown syncs immediately when settings:updated fires', () => {
  resetRuntimeConfigToFactoryDefaults();
  const bus = new EventBus();
  const mercs = new MercenaryManager(bus, () => 0.99);
  bus.emit('economy:currency_updated', { totalCopper: 5000, gold: 0, silver: 0, copper: 5000 });
  bus.emit('mercenary:cheat_add', { kind: 'dark_mage' });
  const dm = mercs.getSnapshot().hired.find((h) => h.kind === 'dark_mage');
  assert.ok(dm);
  const cfg = getRuntimeConfigSnapshot();
  cfg.mercenaries.units.dark_mage.attackCooldown = 3.2;
  applyRuntimeConfig(cfg);
  bus.emit('settings:updated', {});
  assert.equal(mercs.getSnapshot().hired.find((h) => h.id === dm.id)?.attackCooldown, 3.2);
  mercs.dispose();
  resetRuntimeConfigToFactoryDefaults();
});

test('Paladin reaches 3/4 map (280), Swordman keeps 2/3 map (374), and custom moveRangePercent applies', () => {
  resetRuntimeConfigToFactoryDefaults();
  assert.equal(getMeleeMinX('swordman'), 374);
  assert.equal(getMeleeMinX('paladin'), 280);
  const cfg = getRuntimeConfigSnapshot();
  cfg.swordman.moveRangePercent = 50;
  applyRuntimeConfig(cfg);
  assert.equal(getMeleeMinX('swordman'), 560);
  resetRuntimeConfigToFactoryDefaults();
});

test('Map 30 boss is king_boss', () => {
  resetRuntimeConfigToFactoryDefaults();
  assert.equal(generateMapPlan(10).bossKind, 'slime_boss');
  assert.equal(generateMapPlan(20).bossKind, 'ghost_blade');
  assert.equal(generateMapPlan(30).bossKind, 'king_boss');
});

test('Assassin clones once after delay without infinite re-cloning', () => {
  resetRuntimeConfigToFactoryDefaults();
  const bus = new EventBus();
  const extra = createEnemyExtraSpecialState();
  const original = makeActor(1, 'assassin', 400);
  const spawned: EnemyActor[] = [];
  let nextId = 2;
  const spawnClone = (x: number, y: number) => {
    const c = makeActor(nextId++, 'assassin', x, y);
    spawned.push(c);
    return c;
  };
  stepAssassinClone({ bus, enemy: original, dt: 0.5, extra, spawnClone });
  assert.equal(spawned.length, 0);
  stepAssassinClone({ bus, enemy: original, dt: 0.6, extra, spawnClone });
  assert.equal(spawned.length, 2);
  for (const c of spawned) stepAssassinClone({ bus, enemy: c, dt: 5, extra, spawnClone });
  stepAssassinClone({ bus, enemy: original, dt: 5, extra, spawnClone });
  assert.equal(spawned.length, 2);
});

test('Strong spear blocks normal hero attacks only; Mage enemy alternates frost bolt and fireball DOT', () => {
  resetRuntimeConfigToFactoryDefaults();
  const spear = makeActor(10, 'strong_spear', 400);
  assert.equal(shouldStrongSpearBlock(spear, 'arrow', () => 0.1), true);
  assert.equal(shouldStrongSpearBlock(spear, 'sword_slash', () => 0.29), true);
  assert.equal(shouldStrongSpearBlock(spear, 'sword_slash', () => 0.5), false);
  assert.equal(shouldStrongSpearBlock(spear, 'sword_fire', () => 0.0), false);
  assert.equal(shouldStrongSpearBlock(spear, 'gravity_cannon', () => 0.0), false);

  const mage = makeActor(11, 'mage_enemy', 300);
  const state = createEnemySpecialState();
  assert.equal(resolveMageEnemyShot(mage, state).kind, 'mage_frost_bolt');
  assert.equal(resolveMageEnemyShot(mage, state).kind, 'mage_frost_bolt');
  const fire = resolveMageEnemyShot(mage, state);
  assert.equal(fire.kind, 'mage_fireball');
  assert.equal(fire.dotDuration, 5);
  assert.ok((fire.splashRadius ?? 0) > 0);

  const bus = new EventBus();
  const hero = makeFakeHero('h1');
  const heroes = new Map<HeroSlotId, HeroController>([['ground_1', hero]]);
  const dots = new Map<string, HeroBurnDot>();
  let totalDotDmg = 0;
  applyBurnToHero(bus, hero, dots, fire.dotDps, fire.dotDuration);
  for (let i = 0; i < 5; i++) stepHeroBurnDots(bus, heroes, dots, 1.0, (_h, dmg) => { totalDotDmg += dmg; });
  assert.equal(totalDotDmg, 20);
  assert.equal(dots.size, 0);
});

test('Horseman buffs nearby allies movement speed and Cavalier charges with 2s stun', () => {
  resetRuntimeConfigToFactoryDefaults();
  const bus = new EventBus();
  const extra = createEnemyExtraSpecialState();
  const horse = makeActor(20, 'horseman', 300, 400);
  const near = makeActor(21, 'goblin', 380, 400);
  const far = makeActor(22, 'goblin', 700, 400);
  stepHorsemanSpeedBuff({ bus, enemy: horse, enemies: [horse, near, far], dt: 3.0, extra });
  assert.ok(getEnemySpeedBuffMult(near.id, extra) > 1.3);
  assert.equal(getEnemySpeedBuffMult(far.id, extra), 1);
  tickEnemySpeedBuffs(extra, 5.0);
  assert.equal(getEnemySpeedBuffMult(near.id, extra), 1);

  const cav = makeActor(23, 'cavalier', 400, 400);
  const state = createEnemySpecialState();
  assert.equal(buildMeleeAttackExtras(cav, state).stunDuration, undefined);
  assert.equal(buildMeleeAttackExtras(cav, state).stunDuration, undefined);
  assert.equal(buildMeleeAttackExtras(cav, state).stunDuration, 2);
});
