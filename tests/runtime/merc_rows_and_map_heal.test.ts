import assert from 'node:assert/strict';
import test from 'node:test';
import { createSquadHero } from '../../src/core/hero_factory';
import { MERC_ROW_X, MERC_ROW_YS, snapMercToRowPosition } from '../../src/features/mercenaries/mercenary_rows';
import { MercenaryManager } from '../../src/features/mercenaries/mercenary_manager';
import { SquadManager } from '../../src/features/squad/squad_manager';
import { EventBus } from '../../src/shared/event_bus';
import { applyRuntimeConfig, getRuntimeConfigSnapshot, resetRuntimeConfigToFactoryDefaults } from '../../src/shared/runtime_config';

test('mercenary placement snaps strictly to the 2 fixed rows and swaps occupied slots', () => {
  resetRuntimeConfigToFactoryDefaults();
  assert.deepEqual(snapMercToRowPosition(300, 325), { row: 'front', laneIndex: 0, x: MERC_ROW_X.front, y: MERC_ROW_YS[0] });
  assert.deepEqual(snapMercToRowPosition(1040, 495), { row: 'wall', laneIndex: 4, x: MERC_ROW_X.wall, y: MERC_ROW_YS[4] });

  const bus = new EventBus();
  const mercs = new MercenaryManager(bus, () => 0);
  bus.emit('mercenary:cheat_add', { kind: 'militia' });
  bus.emit('mercenary:cheat_add', { kind: 'archer' });
  const [m1, m2] = mercs.getSnapshot().hired;
  const p1 = { x: m1.x, y: m1.y };
  const p2 = { x: m2.x, y: m2.y };
  assert.equal(p1.x, MERC_ROW_X.front);
  assert.equal(p2.x, MERC_ROW_X.wall);

  bus.emit('mercenary:set_position', { mercId: m1.id, x: p2.x, y: p2.y });
  const after = mercs.getSnapshot().hired;
  assert.equal(after.find((u) => u.id === m1.id)?.x, p2.x);
  assert.equal(after.find((u) => u.id === m1.id)?.y, p2.y);
  assert.equal(after.find((u) => u.id === m2.id)?.x, p1.x);
  assert.equal(after.find((u) => u.id === m2.id)?.y, p1.y);
  mercs.dispose();
});

test('advancing to a new map restores full HP for heroes and living mercenaries', () => {
  resetRuntimeConfigToFactoryDefaults();
  const cfg = getRuntimeConfigSnapshot();
  cfg.archer.dodgeChancePercent = 0;
  cfg.mercenaries.units.militia.dodgeChancePercent = 0;
  cfg.mercenaries.units.lancer.dodgeChancePercent = 0;
  applyRuntimeConfig(cfg);
  const bus = new EventBus();
  const squad = new SquadManager(bus, 1100, createSquadHero);
  const mercs = new MercenaryManager(bus, () => 0);
  bus.emit('economy:currency_updated', { totalCopper: 5000, gold: 0, silver: 0, copper: 5000 });
  bus.emit('mercenary:cheat_add', { kind: 'militia' });
  bus.emit('mercenary:cheat_add', { kind: 'lancer' });

  const hero = squad.getGroundSnapshots()[0];
  bus.emit('level:target_attacked_player', { damage: Math.max(10, hero.maxHp - 10), damageType: 'magic', targetHeroId: hero.id });
  assert.ok(squad.getGroundSnapshots()[0].hp < hero.maxHp);

  const [militia, lancer] = mercs.getSnapshot().hired;
  mercs.damageMerc(militia.id, Math.max(1, militia.maxHp - 5), 'magic');
  mercs.damageMerc(lancer.id, 99999, 'magic');
  assert.ok(mercs.getSnapshot().hired[0].hp < militia.maxHp);
  assert.equal(mercs.getSnapshot().hired[1].alive, false);

  bus.emit('level:phase_started', { mapNumber: 2, phaseIndex: 1 });
  assert.equal(squad.getGroundSnapshots()[0].hp, hero.maxHp);
  assert.equal(mercs.getSnapshot().hired[0].hp, militia.maxHp);
  // Dead non-Militia stays dead for level-scaled rebuy
  assert.equal(mercs.getSnapshot().hired[1].alive, false);

  mercs.dispose();
  squad.dispose();
  resetRuntimeConfigToFactoryDefaults();
});
