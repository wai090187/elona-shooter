import assert from 'node:assert/strict';
import test from 'node:test';
import { computeSubSteppedTicks, GAME_SPEED_OPTIONS, MAX_SIM_SUBSTEP_DT } from '../../src/core/game_loop';
import { CombatDamageTracker } from '../../src/features/combat/damage_tracker';
import { EventBus } from '../../src/shared/event_bus';

test('CombatDamageTracker tracks per-map damage separately and aggregates all maps', () => {
  const bus = new EventBus();
  const tracker = new CombatDamageTracker(bus);

  bus.emit('squad:updated', {
    heroes: [
      {
        id: 'main_archer_1',
        heroClass: 'archer',
        slotId: 'ground_0',
        x: 900,
        y: 420,
        hp: 100,
        maxHp: 100,
        shield: 0,
        maxShield: 100,
        level: 1,
        exp: 0,
        expToNextLevel: 100,
        ammo: 0,
        maxAmmo: 0,
        reloadRemaining: 0,
        reloadTotal: 0,
        usesAmmo: false,
        reviveRemaining: 0,
        reviveTotal: 15,
        personalPassives: { damage: 0, speed: 0, reloading: 0, ammo: 0 },
        state: 'idle',
        cooldowns: {},
        disabledSkills: [],
        skillLevels: {},
      },
    ],
    activeHeroId: 'main_archer_1',
    teamPassives: {
      cook: 1,
      insurance: 1,
      rich: 1,
      heal: 1,
      shield: 0,
      focus: 0,
      defender: 0,
      threat: 0,
      reflect: 0,
    },
    nightsCleared: 0,
    expMultiplier: 1,
    coinMultiplier: 1,
    unlockedHeroes: ['archer'],
    pendingSkillOffers: [],
  });

  bus.emit('level:set_map', { mapNumber: 1 });
  bus.emit('combat:projectile_hit', { targetId: 1, attackerId: 'main_archer_1', projectileType: 'arrow', damage: 45, x: 500, y: 400, isCrit: true });
  bus.emit('hero:damaged', { heroId: 'main_archer_1', heroClass: 'archer', slotId: 'ground_0', damageType: 'crush', rawDamage: 20, mitigatedDamage: 20, shieldAbsorbed: 5, hpDamage: 15 });

  bus.emit('level:set_map', { mapNumber: 2 });
  bus.emit('combat:projectile_hit', { targetId: 2, attackerId: 'main_archer_1', projectileType: 'ice_pierce', damage: 120, x: 520, y: 400, isCrit: false });

  assert.equal(tracker.getCurrentMapNumber(), 2);
  assert.equal(tracker.getReports(1)[0].totalDamageDealt, 45);
  assert.equal(tracker.getReports(1)[0].totalDamageTaken, 20);
  assert.equal(tracker.getReports(2)[0].totalDamageDealt, 120);
  assert.equal(tracker.getReports(2)[0].totalDamageTaken, 0);
  assert.equal(tracker.getReports('all')[0].totalDamageDealt, 165);
  assert.equal(tracker.getReports('all')[0].totalDamageTaken, 20);

  const summaries = tracker.getMapSummaries();
  assert.deepEqual(
    summaries.map((m) => ({ map: m.mapNumber, dealt: m.totalDamageDealt })),
    [{ map: 1, dealt: 45 }, { map: 2, dealt: 120 }]
  );

  tracker.reset();
  assert.equal(tracker.getReports('all')[0].totalDamageDealt, 0);
  assert.deepEqual(tracker.getMapSummaries().map((m) => m.totalDamageDealt), [0]);
  tracker.dispose();
});

test('Speed multiplier options support 1x, 1.5x, x2, x3 with deterministic sub-stepping', () => {
  assert.deepEqual(GAME_SPEED_OPTIONS, [1, 1.5, 2, 3]);
  for (const speed of GAME_SPEED_OPTIONS) {
    const tick = computeSubSteppedTicks(1 / 60, speed);
    assert.ok(tick.stepDt <= MAX_SIM_SUBSTEP_DT + 1e-9);
    assert.ok(Math.abs(tick.steps * tick.stepDt - (1 / 60) * speed) < 1e-9);
  }
  const spikeTick = computeSubSteppedTicks(0.05, 3);
  assert.equal(spikeTick.steps, 6);
  assert.ok(spikeTick.stepDt <= MAX_SIM_SUBSTEP_DT + 1e-9);
});
