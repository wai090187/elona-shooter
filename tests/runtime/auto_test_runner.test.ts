import assert from 'node:assert/strict';
import test from 'node:test';
import {
  chooseBestSkillOfferOption,
  computeWeaponStatScore,
  isStrictlyBetterWeaponOffer,
  runAutoCastleMaintenance,
  runAutoSkillOffersForHero,
} from '../../src/core/auto_test_runner';
import { CastleManager } from '../../src/features/castle/castle_manager';
import { MercenaryManager } from '../../src/features/mercenaries/mercenary_manager';
import type { WeaponOffer } from '../../src/shared/castle_types';
import { EventBus } from '../../src/shared/event_bus';
import type { PendingSkillOffer } from '../../src/shared/progression';
import { applyRuntimeConfig, cloneDefaults, runtimeConfig } from '../../src/shared/runtime_config';

function makeWeapon(id: string, dmgDelta: number, cdDelta: number): WeaponOffer {
  return {
    id,
    heroClass: 'swordman',
    name: `Blade ${id}`,
    priceCopper: 50,
    purchased: false,
    stats: [
      { key: 'baseDamage', label: 'Damage', baseValue: 14, deltaPercent: dmgDelta, finalValue: 14 },
      { key: 'attackCooldown', label: 'Cooldown', baseValue: 0.65, deltaPercent: cdDelta, finalValue: 0.65, lowerIsBetter: true },
    ],
  };
}

test('Weapon scoring respects lowerIsBetter and rejects downgrades or weaker rolls', () => {
  const weak = makeWeapon('weak', -15, 10);
  const strong = makeWeapon('strong', 20, -15);
  const stronger = makeWeapon('stronger', 28, -20);

  assert.ok(computeWeaponStatScore(weak) < 0);
  assert.ok(computeWeaponStatScore(strong) > 0);
  assert.equal(isStrictlyBetterWeaponOffer(weak, null), false);
  assert.equal(isStrictlyBetterWeaponOffer(strong, null), true);
  assert.equal(isStrictlyBetterWeaponOffer(strong, stronger), false);
  assert.equal(isStrictlyBetterWeaponOffer(stronger, strong), true);
});

test('Auto-test runner does nothing when autoTestRun is disabled', () => {
  applyRuntimeConfig(cloneDefaults());
  runtimeConfig.progression.autoTestRun = false;
  const bus = new EventBus();
  const castle = new CastleManager(bus, () => 0.99);
  const mercs = new MercenaryManager(bus, () => 0.99);
  const events: string[] = [];
  bus.on('castle:repair_wall', () => events.push('repair'));
  bus.on('castle:buy_weapon', () => events.push('weapon'));
  bus.on('mercenary:hire', () => events.push('merc'));
  bus.on('castle:upgrade', () => events.push('upgrade'));
  bus.on('squad:buy_level_skill_offer', () => events.push('skill'));
  try {
    const offer: PendingSkillOffer = {
      offerId: 'o1', heroId: 'h1', heroClass: 'archer', heroLevel: 2,
      options: [{ id: 's1', category: 'hero_skill', heroId: 'h1', key: 'shoot', label: 'Shot', description: '', currentLevel: 1, nextLevel: 2, maxLevel: 10, costCopper: 10 }],
    };
    assert.equal(runAutoSkillOffersForHero(bus, [offer], 'h1', 500), 0);
    const res = runAutoCastleMaintenance({ bus, castle, mercenaries: mercs, squad: {} as never }, 'archer', 500);
    assert.deepEqual(res, { repaired: false, weaponsBought: 0, mercsHired: 0, upgradesBought: 0 });
    assert.deepEqual(events, []);
  } finally {
    castle.dispose();
    mercs.dispose();
    applyRuntimeConfig(cloneDefaults());
  }
});

test('Auto skill picker prefers active hero skill upgrades within copper budget', () => {
  applyRuntimeConfig(cloneDefaults());
  runtimeConfig.progression.autoTestRun = true;
  const bus = new EventBus();
  const bought: Array<{ offerId: string; optionId: string }> = [];
  bus.on('squad:buy_level_skill_offer', (p) => bought.push(p));
  try {
    const offer: PendingSkillOffer = {
      offerId: 'o1', heroId: 'hero_a', heroClass: 'swordman', heroLevel: 3,
      options: [
        { id: 't1', category: 'team_passive', heroId: 'hero_a', key: 'rich', label: 'Rich', description: '', currentLevel: 0, nextLevel: 1, maxLevel: 10, costCopper: 10 },
        { id: 'p1', category: 'personal_passive', heroId: 'hero_a', key: 'damage', label: 'Dame', description: '', currentLevel: 0, nextLevel: 1, maxLevel: 10, costCopper: 10 },
        { id: 'h1', category: 'hero_skill', heroId: 'hero_a', key: 'shoot', label: 'Cleave', description: '', currentLevel: 1, nextLevel: 2, maxLevel: 10, costCopper: 20 },
      ],
    };
    const otherOffer: PendingSkillOffer = { ...offer, offerId: 'o2', heroId: 'hero_b' };
    assert.equal(chooseBestSkillOfferOption(offer, 25)?.id, 'h1');
    assert.equal(chooseBestSkillOfferOption(offer, 15)?.id, 'p1');
    assert.equal(runAutoSkillOffersForHero(bus, [offer, otherOffer], 'hero_a', 50), 1);
    assert.deepEqual(bought, [{ offerId: 'o1', optionId: 'h1' }]);
  } finally {
    applyRuntimeConfig(cloneDefaults());
  }
});

test('runAutoCastleMaintenance repairs wall, buys only stronger weapons, hires mercs, and upgrades castle', () => {
  applyRuntimeConfig(cloneDefaults());
  runtimeConfig.progression.autoTestRun = true;
  const bus = new EventBus();
  let copper = 1000;
  let repaired = false;
  bus.on('economy:add_copper', ({ amount }) => {
    copper += amount;
    bus.emit('economy:currency_updated', { totalCopper: copper, gold: 0, silver: 0, copper });
  });
  bus.on('castle:repair_wall', () => {
    repaired = true;
    bus.emit('economy:add_copper', { amount: -30 });
  });
  // rng = 0.99 rolls high stats (+30% / good rolls) so weapon offers are strictly positive
  const castle = new CastleManager(bus, () => 0.99);
  const mercs = new MercenaryManager(bus, () => 0.99);
  try {
    bus.emit('economy:currency_updated', { totalCopper: copper, gold: 0, silver: 0, copper });
    bus.emit('level:map_cleared', { mapNumber: 1 });
    const res = runAutoCastleMaintenance({ bus, castle, mercenaries: mercs, squad: {} as never }, 'archer', copper);
    assert.equal(repaired, true);
    assert.equal(res.repaired, true);
    assert.ok(res.weaponsBought >= 1, 'Should buy strictly stronger rolled weapon');
    assert.ok(res.mercsHired >= 1, 'Should hire available mercenary');
    assert.ok(res.upgradesBought >= 1, 'Should buy affordable castle upgrades');
    assert.ok(copper < 1000, 'Should spend copper');
  } finally {
    castle.dispose();
    mercs.dispose();
    applyRuntimeConfig(cloneDefaults());
  }
});
