import assert from 'node:assert/strict';
import test from 'node:test';
import { CastleManager } from '../../src/features/castle/castle_manager';
import { rollArmorOffer, rollWeaponOffer } from '../../src/features/castle/castle_shop_generator';
import {
  applyWallDamageReduction,
  computeAutoRepairPerPhase,
  computeEffectiveCastleMaxHp,
  computeWallDamageReductionPercent,
  computeWallRepairCost,
  computeWeaponShopSlotCount,
} from '../../src/features/castle/castle_upgrades_math';
import {
  createInitialStageState,
  stepStageProgression,
} from '../../src/features/levels/stage_phase_runner';
import { createSquadHero } from '../../src/core/hero_factory';
import { damageCastle } from '../../src/features/squad/squad_defense_routing';
import { SquadManager } from '../../src/features/squad/squad_manager';
import { EventBus } from '../../src/shared/event_bus';
import {
  clearAllEquippedGear,
  getEffectiveHeroArmorDr,
  getEffectiveHeroAttackCooldown,
  getEffectiveHeroBaseDamage,
  getEffectiveHeroMaxHp,
} from '../../src/shared/hero_equipment';
import { runtimeConfig } from '../../src/shared/runtime_config';
import { normalizeRuntimeConfig } from '../../src/shared/runtime_config/normalize';

test('castle upgrades cap at 10, scale wall HP/DR/slots/repair, and enforce min 1 wall damage', () => {
  clearAllEquippedGear();
  const bus = new EventBus();
  const castle = new CastleManager(bus, () => 0.5);
  bus.emit('economy:currency_updated', { totalCopper: 50000, gold: 50, silver: 0, copper: 0 });

  for (let i = 0; i < 12; i++) {
    castle.purchaseUpgrade('wall_hp');
    castle.purchaseUpgrade('wall_dr');
    castle.purchaseUpgrade('weapon_slots');
    castle.purchaseUpgrade('wall_repair_phase');
  }
  const snap = castle.getSnapshot();
  assert.equal(snap.upgrades.wall_hp, 10);
  assert.equal(snap.upgrades.wall_dr, 10);
  assert.equal(snap.upgrades.weapon_slots, 10);
  assert.equal(snap.upgrades.wall_repair_phase, 10);

  assert.equal(computeEffectiveCastleMaxHp(100, 10), 200);
  assert.equal(computeWallDamageReductionPercent(10), 20);
  assert.equal(computeWeaponShopSlotCount(10), 12);
  assert.equal(computeAutoRepairPerPhase(10), 30);

  assert.equal(applyWallDamageReduction(1, 95), 1);
  assert.equal(applyWallDamageReduction(10, 20), 8);
  const hpAfterMinHit = damageCastle({
    bus,
    castleHp: 50,
    castleMaxHp: 50,
    insuranceRank: 0,
    wallDrPercent: 95,
    damage: 1,
    x: 100,
    y: 100,
  });
  assert.equal(hpAfterMinHit, 49);
  castle.dispose();
});

test('wall repair cost scales with missing HP and restores castle to full HP', () => {
  const bus = new EventBus();
  const squad = new SquadManager(bus, 1120, createSquadHero);
  const castle = new CastleManager(bus, () => 0.5);
  bus.emit('economy:currency_updated', { totalCopper: 1000, gold: 1, silver: 0, copper: 0 });

  const initialMax = squad.getCastleStatus().maxHp;
  bus.emit('level:target_attacked_player', { damage: 10, hitsWall: true, attackerY: 360 });
  const damagedHp = squad.getCastleStatus().hp;
  assert.equal(damagedHp, initialMax - 10);
  assert.equal(computeWallRepairCost(damagedHp, initialMax), 10 * runtimeConfig.castle.repairCostPerHp);

  assert.equal(squad.repairWall(), true);
  assert.equal(squad.getCastleStatus().hp, initialMax);

  castle.dispose();
  squad.dispose();
});

test('weapon roll stays in -30%..+30%, excludes HP/normalRange, and applies live without mutating config', () => {
  clearAllEquippedGear();
  const baseDmg = runtimeConfig.archer.baseDamage;
  const baseCd = runtimeConfig.archer.attackCooldown;
  const baseRange = runtimeConfig.archer.normalRange;
  const baseHp = runtimeConfig.archer.maxHp;

  for (let i = 0; i < 40; i++) {
    const offer = rollWeaponOffer(`w_${i}`, ['archer'], undefined, 'archer');
    assert.equal(offer.stats.some((s) => s.key === ('maxHp' as string)), false);
    assert.equal(offer.stats.some((s) => s.key === ('normalRange' as string)), false);
    for (const s of offer.stats) {
      assert.ok(s.deltaPercent >= -30 && s.deltaPercent <= 30, `out of range: ${s.deltaPercent}`);
    }
  }

  const bus = new EventBus();
  const castle = new CastleManager(bus, () => 0.99);
  bus.emit('economy:currency_updated', { totalCopper: 10000, gold: 10, silver: 0, copper: 0 });
  castle.refreshShops(1);
  const wOffer = castle.getSnapshot().weaponOffers[0];
  assert.ok(wOffer);
  assert.equal(castle.buyWeapon(wOffer.id), true);

  assert.equal(runtimeConfig.archer.baseDamage, baseDmg);
  assert.equal(runtimeConfig.archer.attackCooldown, baseCd);
  assert.equal(runtimeConfig.archer.normalRange, baseRange);
  assert.equal(runtimeConfig.archer.maxHp, baseHp);
  assert.ok(getEffectiveHeroBaseDamage('archer') >= baseDmg);
  assert.ok(getEffectiveHeroAttackCooldown('archer') >= baseCd);
  clearAllEquippedGear();
  castle.dispose();
});

test('armor roll uses -30%..+30% for HP/dodge and +1%..+20% for damage reduction', () => {
  clearAllEquippedGear();
  for (let i = 0; i < 50; i++) {
    const offer = rollArmorOffer(`a_${i}`, ['archer'], undefined, 'archer');
    const hpRoll = offer.stats.find((s) => s.key === 'maxHp');
    const dodgeRoll = offer.stats.find((s) => s.key === 'dodgeChancePercent');
    assert.ok(hpRoll && hpRoll.deltaPercent >= -30 && hpRoll.deltaPercent <= 30);
    assert.ok(dodgeRoll && dodgeRoll.deltaPercent >= -30 && dodgeRoll.deltaPercent <= 30);
    assert.ok(offer.damageReductionPercent >= 1 && offer.damageReductionPercent <= 20);
  }

  const bus = new EventBus();
  const castle = new CastleManager(bus, () => 0.99);
  bus.emit('economy:currency_updated', { totalCopper: 10000, gold: 10, silver: 0, copper: 0 });
  castle.refreshShops(1);
  const aOffer = castle.getSnapshot().armorOffers[0];
  assert.ok(aOffer);
  assert.equal(castle.buyArmor(aOffer.id), true);
  assert.equal(getEffectiveHeroArmorDr('archer'), aOffer.damageReductionPercent);
  assert.ok(getEffectiveHeroMaxHp('archer') >= runtimeConfig.archer.maxHp);
  clearAllEquippedGear();
  castle.dispose();
});

test('map clear pauses progression until continue event and victory audio normalizes', () => {
  const bus = new EventBus();
  const state = createInitialStageState();
  state.phaseIndex = state.currentMapPlan.phases.length - 1;
  state.currentPhaseQueue = [];
  let clearedCount = 0;
  let nextMapStarted = false;
  bus.on('level:map_cleared', () => { clearedCount++; });

  stepStageProgression(state, 0.1, 0, {
    bus,
    emitSpawn: () => {},
    spawnBanner: () => {},
    startNextMap: () => { nextMapStarted = true; },
    emitProgress: () => {},
  });
  assert.equal(clearedCount, 1);
  assert.equal(nextMapStarted, false);
  assert.equal(state.awaitingCastleContinue, true);

  // Subsequent ticks must stay paused while awaiting continue
  stepStageProgression(state, 1.0, 0, {
    bus,
    emitSpawn: () => {},
    spawnBanner: () => {},
    startNextMap: () => { nextMapStarted = true; },
    emitProgress: () => {},
  });
  assert.equal(clearedCount, 1);
  assert.equal(nextMapStarted, false);

  const normalized = normalizeRuntimeConfig({
    castle: {
      victoryAudio: {
        volumePercent: 140,
        customAudioId: 'custom_map_victory_1',
        customAudioName: 'fanfare.mp3',
        durationSec: 4.5,
        trimStartSec: 0.5,
        trimEndSec: 3.5,
      },
    },
  });
  assert.equal(normalized.castle.victoryAudio.volumePercent, 140);
  assert.equal(normalized.castle.victoryAudio.customAudioId, 'custom_map_victory_1');
  assert.equal(normalized.castle.victoryAudio.trimEndSec, 3.5);
});
