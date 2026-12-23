import assert from 'node:assert/strict';
import test from 'node:test';
import { CastleManager } from '../../src/features/castle/castle_manager';
import {
  computeMercMaxHired,
  computeMercRollBounds,
  computeMercShopSlotCount,
  computeMercStatBonusPercent,
} from '../../src/features/castle/castle_upgrades_math';
import { executeMercAttack, stepMercProjectiles, type MercEffect, type MercProjectile } from '../../src/features/mercenaries/mercenary_combat';
import { MercenaryManager } from '../../src/features/mercenaries/mercenary_manager';
import { rollMercenaryOffer } from '../../src/features/mercenaries/mercenary_shop_generator';
import { routeEnemyAttack } from '../../src/features/squad/squad_defense_routing';
import { EventBus } from '../../src/shared/event_bus';
import { applyRuntimeConfig, getRuntimeConfigSnapshot, resetRuntimeConfigToFactoryDefaults } from '../../src/shared/runtime_config';
import type { TargetSnapshot } from '../../src/shared/types';

function makeEnemy(id: number, x: number, y: number, dodge = 0): TargetSnapshot {
  return {
    id, kind: 'mouse_pike', armorType: 'light', dodgeChancePercent: dodge,
    x, y, hoverHeight: 0, hitboxOffsetY: -24, hitboxHeight: 48,
    weakSpotType: 'center', weakSpotOffsetX: 0, weakSpotOffsetY: -24, weakSpotRadius: 12,
    radius: 22, score: 10, hp: 500, maxHp: 500, alive: true, dying: false, burning: false,
    animState: 'move', frameIndex: 0, spriteScale: 1, hitFlashTimer: 0,
  };
}

test('castle mercenary upgrades cap hired at 5, +5% stats, +1 shop slot, and +2% min roll', () => {
  resetRuntimeConfigToFactoryDefaults();
  assert.equal(computeMercMaxHired(0), 1);
  assert.equal(computeMercMaxHired(4), 5);
  assert.equal(computeMercMaxHired(10), 5);
  assert.equal(computeMercStatBonusPercent(3), 15);
  assert.equal(computeMercShopSlotCount(0), 1);
  assert.equal(computeMercShopSlotCount(3), 4);
  assert.deepEqual(computeMercRollBounds(0), { minPercent: -50, maxPercent: 50 });
  assert.deepEqual(computeMercRollBounds(1), { minPercent: -48, maxPercent: 50 });
});

test('mercenary offer rolls stay within bounds and honor merc_min_roll upgrade', () => {
  resetRuntimeConfigToFactoryDefaults();
  const minOffer = rollMercenaryOffer('m1', -48, 50, () => 0, 'lancer');
  const maxOffer = rollMercenaryOffer('m2', -48, 50, () => 0.999, 'lancer');
  for (const s of minOffer.stats) assert.equal(s.deltaPercent, -48);
  for (const s of maxOffer.stats) assert.equal(s.deltaPercent, 50);
});

test('mercenary hiring, daily salary deduction, permadeath, and Militia map revive work end-to-end', () => {
  resetRuntimeConfigToFactoryDefaults();
  const bus = new EventBus();
  let copper = 1000;
  bus.on('economy:add_copper', ({ amount }) => { copper += amount; bus.emit('economy:currency_updated', { totalCopper: copper, gold: 0, silver: 0, copper }); });

  const castle = new CastleManager(bus, () => 0);
  const mercs = new MercenaryManager(bus, () => 0);
  bus.emit('economy:currency_updated', { totalCopper: copper, gold: 0, silver: 0, copper });

  castle.purchaseUpgrade('merc_max_hired');
  castle.refreshShops(1);
  const snap1 = mercs.getSnapshot();
  assert.equal(snap1.maxHired, 2);
  assert.equal(snap1.offers.length, 1);

  assert.equal(mercs.hireFromOffer(snap1.offers[0].id), true);
  assert.equal(mercs.getSnapshot().hired.length, 1);
  const hired = mercs.getSnapshot().hired[0];
  assert.equal(hired.kind, 'militia');

  const copperBeforePayday = copper;
  bus.emit('level:phase_started', { mapNumber: 2, phaseIndex: 1 });
  assert.equal(copper, copperBeforePayday - hired.dailySalaryCopper);

  mercs.damageMerc(hired.id, 99999, 'slash');
  assert.equal(mercs.getSnapshot().hired[0].alive, false);
  bus.emit('level:phase_started', { mapNumber: 3, phaseIndex: 1 });
  assert.equal(mercs.getSnapshot().hired[0].alive, true);

  const cfg = getRuntimeConfigSnapshot();
  cfg.mercenaries.units.militia.dailySalaryCopper = 99999;
  applyRuntimeConfig(cfg);
  bus.emit('level:phase_started', { mapNumber: 4, phaseIndex: 1 });
  assert.equal(mercs.getSnapshot().hired.length, 0);

  mercs.dispose();
  castle.dispose();
  resetRuntimeConfigToFactoryDefaults();
});

test('mercenary passives: Lancer pierce 3, Shield stun 0.5s, Archer 3 arrows no pierce, Dark Mage splash + 30% slow magic', () => {
  resetRuntimeConfigToFactoryDefaults();
  const bus = new EventBus();
  const hits: Array<{ targetId: number; damageType?: string; stunDuration?: number; slowPercent?: number }> = [];
  bus.on('combat:projectile_hit', (p) => hits.push(p));

  const targets = [makeEnemy(1, 900, 380), makeEnemy(2, 880, 380), makeEnemy(3, 860, 380), makeEnemy(4, 840, 380)];
  let seq = 1;
  const projs: MercProjectile[] = [];

  executeMercAttack({ bus, unit: { id: 'merc_l', kind: 'lancer', x: 960, y: 380, damage: 25, damageType: 'thrust', range: 150, critChancePercent: 0, critDamagePercent: 150 }, targets, allocId: () => seq++, pushProjectile: (p) => projs.push(p), pushEffect: () => {} });
  assert.equal(hits.length, 3);

  hits.length = 0;
  executeMercAttack({ bus, unit: { id: 'merc_s', kind: 'shield', x: 960, y: 380, damage: 10, damageType: 'crush', range: 120, critChancePercent: 0, critDamagePercent: 150 }, targets, allocId: () => seq++, pushProjectile: (p) => projs.push(p), pushEffect: () => {} });
  assert.equal(hits.length, 1);
  assert.equal(hits[0].stunDuration, 0.5);

  projs.length = 0;
  executeMercAttack({ bus, unit: { id: 'merc_a', kind: 'archer', x: 960, y: 380, damage: 12, damageType: 'thrust', range: 500, critChancePercent: 0, critDamagePercent: 150 }, targets, allocId: () => seq++, pushProjectile: (p) => projs.push(p), pushEffect: () => {} });
  assert.equal(projs.length, 3);
  assert.ok(projs.every((p) => p.kind === 'arrow'));

  const mudZones: import('../../src/features/mercenaries/mercenary_mud_zone').MercMudZone[] = [];
  const effects: MercEffect[] = [];
  projs.length = 0; hits.length = 0;
  const dodgeTargets = [
    makeEnemy(10, 880, 380, 100),
    makeEnemy(11, 865, 380, 100),
    { ...makeEnemy(12, 875, 380, 0), hoverHeight: 120 }, // flying bird ignored by mud carpet
  ];
  executeMercAttack({
    bus,
    unit: { id: 'merc_m', kind: 'dark_mage', x: 960, y: 380, damage: 0, damageType: 'magic', range: 500, critChancePercent: 0, critDamagePercent: 100 },
    targets: dodgeTargets,
    allocId: () => seq++,
    pushProjectile: (p) => projs.push(p),
    pushEffect: (e) => effects.push(e),
    pushMudZone: (z) => mudZones.push(z),
  });
  assert.equal(projs.length, 1);
  assert.equal(projs[0].kind, 'mud_glob');
  assert.equal(projs[0].damage, 0);
  const afterFlight = stepMercProjectiles(bus, projs, dodgeTargets, projs[0].lifetime + 0.05, () => seq++, (e) => effects.push(e), (z) => mudZones.push(z));
  assert.equal(afterFlight.length, 0);
  assert.equal(mudZones.length, 1);
  assert.equal(mudZones[0].damage, 0);
  assert.ok(effects.some((e) => e.kind === 'mud_splash'));
  assert.equal(hits.length, 2);
  assert.equal(hits[0].slowPercent, 30);
  assert.equal(hits[0].damageType, 'magic');
  assert.equal((hits[0] as { damage?: number }).damage, 0);

  // Melee mercenaries must not swing at out-of-range or flying enemies
  hits.length = 0;
  const farAndAir = [makeEnemy(20, 700, 380), { ...makeEnemy(21, 940, 380), hoverHeight: 120 }];
  const swung = executeMercAttack({
    bus,
    unit: { id: 'merc_mil', kind: 'militia', x: 960, y: 380, damage: 14, damageType: 'slash', range: 78, critChancePercent: 0, critDamagePercent: 150 },
    targets: farAndAir,
    allocId: () => seq++,
    pushProjectile: () => {},
    pushEffect: () => {},
  });
  assert.equal(swung, false);
  assert.equal(hits.length, 0);
});

test('mercenaries keep static idle frame, support repositioning, and live-sync range from settings', () => {
  resetRuntimeConfigToFactoryDefaults();
  const bus = new EventBus();
  const mercs = new MercenaryManager(bus, () => 0);
  bus.emit('economy:currency_updated', { totalCopper: 1000, gold: 0, silver: 0, copper: 1000 });
  mercs.refreshOffers(1);
  assert.equal(mercs.hireFromOffer(mercs.getSnapshot().offers[0].id), true);
  const id = mercs.getSnapshot().hired[0].id;

  mercs.update(0.8);
  assert.equal(mercs.getSnapshot().hired[0].animState, 'idle');
  assert.equal(mercs.getSnapshot().hired[0].frameIndex, 0);

  bus.emit('mercenary:set_position', { mercId: id, x: 420, y: 400 });
  assert.equal(mercs.getSnapshot().hired[0].x, 824);
  assert.equal(mercs.getSnapshot().hired[0].y, 420);
  bus.emit('mercenary:set_position', { mercId: id, x: 1015, y: 472 });
  assert.equal(mercs.getSnapshot().hired[0].x, 992);
  assert.equal(mercs.getSnapshot().hired[0].y, 464);

  const cfg = getRuntimeConfigSnapshot();
  cfg.mercenaries.units.militia.range = 140;
  applyRuntimeConfig(cfg);
  bus.emit('settings:updated', {});
  assert.equal(mercs.getSnapshot().hired[0].range, 140);

  mercs.dispose();
  resetRuntimeConfigToFactoryDefaults();
});

test('routeEnemyAttack does not fall through to Castle wall when targetHeroId is a mercenary', () => {
  const bus = new EventBus();
  let castleDamaged = false;
  routeEnemyAttack({
    bus, heroes: new Map(), slotPositions: new Map(), getHeroById: () => undefined,
    castleHp: 50, castleMaxHp: 50, insuranceRank: 0,
    payload: { damage: 20, targetHeroId: 'merc_1' },
    onHeroDamaged: () => {},
    onCastleDamaged: () => { castleDamaged = true; },
  });
  assert.equal(castleDamaged, false);
});
