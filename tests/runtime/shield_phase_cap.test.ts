import assert from 'node:assert/strict';
import test from 'node:test';
import { createSquadHero } from '../../src/core/hero_factory';
import { HeroBuffTracker } from '../../src/features/player/shared/hero_buffs';
import { applyHeroShieldFraction, type HeroMutableVitals } from '../../src/features/player/shared/hero_heal_and_shield';
import { applyHeroDamage, stepHeroBuffUpdate } from '../../src/features/player/shared/hero_lifecycle_ops';
import { SquadManager } from '../../src/features/squad/squad_manager';
import { EventBus } from '../../src/shared/event_bus';

function makeVitals(maxHp = 200): HeroMutableVitals {
  return {
    hp: maxHp,
    maxHp,
    shield: 0,
    maxShield: maxHp,
    level: 1,
    exp: 0,
    expToNextLevel: 100,
    reviveRemaining: 0,
    reviveTotal: 0,
    hitFlashTimer: 0,
    state: 'idle',
    buffs: new HeroBuffTracker(),
  };
}

test('applyHeroShieldFraction refreshes passive shield up to cap instead of stacking across phases', () => {
  const v = makeVitals(200);
  const bus = new EventBus();

  assert.equal(applyHeroShieldFraction(v, 0.05), true);
  assert.equal(v.shield, 10);
  assert.equal(applyHeroShieldFraction(v, 0.05), false);
  assert.equal(v.shield, 10);

  const timed = v.buffs.applyTimedShield(50, 2.0, v.shield, v.maxShield);
  v.shield = timed.nextShield;
  assert.equal(v.shield, 60);

  assert.equal(applyHeroShieldFraction(v, 0.05), false);
  assert.equal(v.shield, 60);

  stepHeroBuffUpdate(bus, 'h1', 0, 0, 2.1, v, () => {});
  assert.equal(v.shield, 10);

  const dmgRes = applyHeroDamage({ bus, heroId: 'h1', armorType: 'light', v, damage: 4, damageType: 'slash', onDied: () => {} });
  assert.equal(v.shield, 10 - dmgRes.shieldAbsorbed);
  assert.ok(v.shield > 0 && v.shield < 10);
  assert.equal(applyHeroShieldFraction(v, 0.05), true);
  assert.equal(v.shield, 10);
});

test('Squad heroes keep 0 shield across phases without Monk or Shield passive, and cap when Shield passive is active', () => {
  const bus = new EventBus();
  const squad = new SquadManager(bus, 1100, createSquadHero);

  bus.emit('level:phase_started', { mapNumber: 1, phaseIndex: 1 });
  bus.emit('level:phase_started', { mapNumber: 1, phaseIndex: 2 });
  assert.equal(squad.getGroundSnapshots()[0].shield, 0);

  bus.emit('economy:add_copper', { amount: 100 });
  assert.equal(squad.upgradeTeamPassive('shield'), true);
  const archerMaxHp = squad.getGroundSnapshots()[0].maxHp;
  const expectedCap = Math.max(1, Math.round(archerMaxHp * 0.05));

  bus.emit('level:phase_started', { mapNumber: 1, phaseIndex: 3 });
  bus.emit('level:phase_started', { mapNumber: 2, phaseIndex: 1 });
  bus.emit('level:phase_started', { mapNumber: 2, phaseIndex: 2 });

  assert.equal(squad.getGroundSnapshots()[0].shield, expectedCap);
  assert.equal(squad.getGroundSnapshots()[0].shieldBuffRemaining ?? 0, 0);
  squad.dispose();
});
