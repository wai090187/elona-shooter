import assert from 'node:assert/strict';
import test from 'node:test';
import { AudioEngine } from '../../src/core/audio';
import { EventBus } from '../../src/shared/event_bus';
import type { HeroSummary } from '../../src/shared/types';
import {
  createSquadProgressBaseline,
  detectSquadCelebrations,
} from '../../src/ui/squad_celebration_detector';

function makeHeroSummary(overrides: Partial<HeroSummary> = {}): HeroSummary {
  return {
    id: 'main_archer_1',
    heroClass: 'archer',
    slotId: 'ground_0',
    x: 900,
    y: 334,
    level: 1,
    exp: 0,
    expToNextLevel: 100,
    hp: 100,
    maxHp: 100,
    shield: 0,
    maxShield: 100,
    usesAmmo: false,
    ammo: 0,
    maxAmmo: 0,
    reloadRemaining: 0,
    reloadTotal: 0,
    reviveRemaining: 0,
    reviveTotal: 0,
    state: 'idle',
    cooldowns: {},
    personalPassives: { damage: 0, speed: 0, reloading: 0, ammo: 0 },
    skillLevels: { shoot: 1, skill_ice_pierce: 1 },
    ...overrides,
  };
}

test('detectSquadCelebrations distinguishes level-ups, skill-tier unlocks, hero unlocks, and passive upgrades', () => {
  let seq = 1;
  const nextKey = () => seq++;
  const base = createSquadProgressBaseline();

  // Initial render produces no celebrations
  const step0 = detectSquadCelebrations(base, [makeHeroSummary({ level: 1 })], ['archer'], nextKey);
  assert.equal(step0.events.length, 0);

  // Level 1 -> 2 unlocks skill_ice_pierce (tier_unlock)
  const step1 = detectSquadCelebrations(
    step0.nextBaseline,
    [makeHeroSummary({ level: 2 })],
    ['archer'],
    nextKey
  );
  assert.equal(step1.events.length, 1);
  assert.equal(step1.events[0].kind, 'tier_unlock');
  assert.equal(step1.events[0].reason, 'skill_tier');

  // Level 2 -> 3 is standard level_up
  const step2 = detectSquadCelebrations(
    step1.nextBaseline,
    [makeHeroSummary({ level: 3 })],
    ['archer'],
    nextKey
  );
  assert.equal(step2.events.length, 1);
  assert.equal(step2.events[0].kind, 'level_up');
  assert.equal(step2.events[0].reason, 'level_up');

  // Upgrading a skill level or passive rank triggers tier_upgrade
  const step3 = detectSquadCelebrations(
    step2.nextBaseline,
    [makeHeroSummary({ level: 3, personalPassives: { damage: 1, speed: 0, reloading: 0, ammo: 0 } })],
    ['archer'],
    nextKey
  );
  assert.equal(step3.events.length, 1);
  assert.equal(step3.events[0].kind, 'tier_unlock');
  assert.equal(step3.events[0].reason, 'tier_upgrade');

  // Unlocking Swordman into melee_0 triggers hero_unlock on melee_0
  const swordman = makeHeroSummary({
    id: 'main_swordman_2',
    heroClass: 'swordman',
    slotId: 'melee_0',
    level: 1,
    skillLevels: { shoot: 1 },
  });
  const step4 = detectSquadCelebrations(
    step3.nextBaseline,
    [makeHeroSummary({ level: 3, personalPassives: { damage: 1, speed: 0, reloading: 0, ammo: 0 } }), swordman],
    ['archer', 'swordman'],
    nextKey
  );
  assert.equal(step4.events.length, 1);
  assert.equal(step4.events[0].slotId, 'melee_0');
  assert.equal(step4.events[0].reason, 'hero_unlock');

  // Resetting progress back to Lv.1 produces no celebration
  const step5 = detectSquadCelebrations(step4.nextBaseline, [makeHeroSummary({ level: 1 })], ['archer'], nextKey);
  assert.equal(step5.events.length, 0);
});

test('AudioEngine plays celebration sounds safely on level-up and hero unlock events', () => {
  const bus = new EventBus();
  const audio = new AudioEngine(bus);
  const played: string[] = [];
  const orig = audio.playCelebrationSound.bind(audio);
  audio.playCelebrationSound = (kind) => {
    played.push(kind);
    orig(kind);
  };

  bus.emit('player:leveled_up', { id: 'main_archer_1', level: 2, previousLevel: 1, exp: 0, expToNextLevel: 110 });
  bus.emit('player:leveled_up', { id: 'main_archer_1', level: 3, previousLevel: 2, exp: 0, expToNextLevel: 121 });
  bus.emit('squad:hero_unlocked', { heroClass: 'swordman', displayName: 'Swordman', slotId: 'melee_0', slotLabel: 'Cận chiến slot 1' });

  assert.deepEqual(played, ['tier_unlock', 'level_up', 'tier_unlock']);
  audio.dispose();
});
