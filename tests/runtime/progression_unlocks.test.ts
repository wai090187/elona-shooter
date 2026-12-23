import assert from 'node:assert/strict';
import test from 'node:test';
import { createSquadHero } from '../../src/core/hero_factory';
import { HeroBuffTracker } from '../../src/features/player/shared/hero_buffs';
import { computeScaledSkillDamage } from '../../src/features/player/shared/hero_clip_stepper';
import { ArcherPlayer } from '../../src/features/player/player';
import { SquadManager } from '../../src/features/squad/squad_manager';
import { EventBus } from '../../src/shared/event_bus';
import {
  MAX_SKILL_LEVEL,
  getHeroSkillUnlockLevel,
  getSkillLevelMultiplier,
  hasUnlockedAllActiveSkills,
  isHeroSkillUnlocked,
} from '../../src/shared/progression';
import { runtimeConfig } from '../../src/shared/runtime_config';

function grantHeroExpUntilLevel(bus: EventBus, targetLevel: number): void {
  let guard = 0;
  let currentLevel = 1;
  const unsub = bus.on('player:leveled_up', ({ level }) => {
    currentLevel = level;
  });
  while (currentLevel < targetLevel && guard++ < 500) {
    bus.emit('level:target_defeated', {
      id: guard,
      kind: 'goblin',
      score: 500,
      killerId: 'main_archer_1',
      x: 500,
      y: 400,
      totalDefeated: guard,
    });
  }
  unsub();
}

test('Hero skills unlock at levels 2, 4, 6, 8, 10 and remain gated beforehand', () => {
  const bus = new EventBus();
  const archer = new ArcherPlayer(bus, 1120, 420, 900, 'main_archer_1', 'ground_0', false);
  const skills = [
    'skill_ice_pierce',
    'skill_ice_rain',
    'skill_fire_phoenix',
    'skill_wind_volley',
    'skill_light_beam',
  ];

  assert.equal(archer.isSkillEnabled('shoot'), true);
  for (const [idx, key] of skills.entries()) {
    assert.equal(getHeroSkillUnlockLevel('archer', key), (idx + 1) * 2);
    assert.equal(archer.isSkillEnabled(key), false);
  }

  for (const targetLv of [2, 4, 6, 8, 10]) {
    grantHeroExpUntilLevel(bus, targetLv);
    assert.equal(archer.getSummary().level >= targetLv, true);
    for (const [idx, key] of skills.entries()) {
      const unlockLv = (idx + 1) * 2;
      assert.equal(isHeroSkillUnlocked('archer', key, targetLv), targetLv >= unlockLv);
      assert.equal(archer.isSkillEnabled(key), targetLv >= unlockLv);
    }
  }

  assert.equal(getHeroSkillUnlockLevel('monk', 'monk_heal_single'), 1);
  assert.equal(isHeroSkillUnlocked('monk', 'monk_heal_single', 1), true);
  assert.equal(isHeroSkillUnlocked('monk', 'monk_shield_single', 1), false);
  assert.equal(hasUnlockedAllActiveSkills('archer', 9), false);
  assert.equal(hasUnlockedAllActiveSkills('archer', 10), true);
  assert.equal(hasUnlockedAllActiveSkills('monk', 8), false);
  assert.equal(hasUnlockedAllActiveSkills('monk', 10), true);
  archer.dispose();
});

test('Reaching maps 2, 4, 6, 8, 10 unlocks heroes immediately at that map and auto-assigns slots', () => {
  const bus = new EventBus();
  const squad = new SquadManager(bus, 1120, createSquadHero);

  assert.deepEqual(squad.getUnlockedHeroes(), ['archer']);
  squad.setSlot('tower', 'gunner');
  assert.equal(squad.getTowerSnapshot(), null);

  bus.emit('level:phase_started', { mapNumber: 1, phaseIndex: 1 });
  assert.deepEqual(squad.getUnlockedHeroes(), ['archer']);

  bus.emit('level:phase_started', { mapNumber: 2, phaseIndex: 1 });
  assert.ok(squad.getUnlockedHeroes().includes('swordman'));
  assert.equal(squad.getSlotLayouts().find((s) => s.slotId === 'melee_0')?.heroClass, 'swordman');

  bus.emit('level:phase_started', { mapNumber: 4, phaseIndex: 1 });
  assert.ok(squad.getUnlockedHeroes().includes('gunner'));
  assert.equal(squad.getTowerSnapshot()?.heroClass, 'gunner');

  bus.emit('level:phase_started', { mapNumber: 6, phaseIndex: 1 });
  assert.ok(squad.getUnlockedHeroes().includes('monk'));
  assert.equal(squad.getWallSnapshot()?.heroClass, 'monk');

  bus.emit('level:phase_started', { mapNumber: 8, phaseIndex: 1 });
  assert.ok(squad.getUnlockedHeroes().includes('paladin'));
  assert.equal(squad.getSlotLayouts().find((s) => s.slotId === 'melee_1')?.heroClass, 'paladin');

  bus.emit('level:phase_started', { mapNumber: 10, phaseIndex: 1 });
  assert.ok(squad.getUnlockedHeroes().includes('mage'));
  assert.equal(squad.getSlotLayouts().find((s) => s.slotId === 'ground_1')?.heroClass, 'mage');

  squad.resetAll();
  assert.deepEqual(squad.getUnlockedHeroes(), ['archer']);
  assert.equal(squad.getTowerSnapshot(), null);
  assert.equal(squad.getSlotLayouts().find((s) => s.slotId === 'ground_0')?.heroClass, 'archer');
  squad.dispose();
});

test('Post-unlock level-ups offer 3 random skills, buy 1/3, cap at Lv 10, and scale +10% per level', () => {
  const bus = new EventBus();
  const squad = new SquadManager(bus, 1120, createSquadHero);
  let totalCopper = 50;
  bus.on('economy:add_copper', ({ amount }) => {
    totalCopper = Math.max(0, totalCopper + amount);
    bus.emit('economy:currency_updated', { totalCopper, gold: 0, silver: 0, copper: totalCopper });
  });

  grantHeroExpUntilLevel(bus, 10);
  assert.equal(squad.getPendingSkillOffers().length, 0);

  grantHeroExpUntilLevel(bus, 11);
  const offers = squad.getPendingSkillOffers();
  assert.equal(offers.length, 1);
  assert.equal(offers[0].options.length, 3);
  const uniqueIds = new Set(offers[0].options.map((o) => o.id));
  assert.equal(uniqueIds.size, 3);

  const firstOption = offers[0].options[0];
  bus.emit('economy:currency_updated', { totalCopper: 0, gold: 0, silver: 0, copper: 0 });
  assert.equal(squad.buyLevelSkillOffer(offers[0].offerId, firstOption.id), false);
  assert.equal(squad.getPendingSkillOffers().length, 1);

  bus.emit('economy:add_copper', { amount: 500 });
  assert.equal(squad.buyLevelSkillOffer(offers[0].offerId, firstOption.id), true);
  assert.equal(squad.getPendingSkillOffers().length, 0);

  const archer = squad.getGroundSnapshots()[0];
  assert.ok(archer);
  const heroCtrl = squad.getAllSnapshots().find((s) => s.id === archer.id);
  assert.ok(heroCtrl);

  const buffs = new HeroBuffTracker();
  const lv1Dmg = computeScaledSkillDamage(
    runtimeConfig.archer.baseDamage,
    runtimeConfig.archer.skills.skill_ice_pierce,
    0,
    buffs,
    1
  );
  const lv10Dmg = computeScaledSkillDamage(
    runtimeConfig.archer.baseDamage,
    runtimeConfig.archer.skills.skill_ice_pierce,
    0,
    buffs,
    MAX_SKILL_LEVEL
  );
  assert.equal(getSkillLevelMultiplier(1), 1);
  assert.equal(getSkillLevelMultiplier(MAX_SKILL_LEVEL), 1.9);
  assert.equal(lv10Dmg, Math.round(lv1Dmg * 1.9));

  squad.dispose();
});
