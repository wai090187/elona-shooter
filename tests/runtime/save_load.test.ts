import assert from 'node:assert/strict';
import test from 'node:test';
import { createSquadHero } from '../../src/core/hero_factory';
import { loadGameFromSlot, quickSaveGame, saveGameToSlot } from '../../src/core/save_manager';
import {
  deleteSaveSlot,
  listSaveSlots,
  SAVE_SLOTS_STORAGE_KEY,
  writeSaveSlot,
} from '../../src/core/save_storage';
import { CastleManager } from '../../src/features/castle/castle_manager';
import { DefenseStage } from '../../src/features/levels/defense_stage';
import { MercenaryManager } from '../../src/features/mercenaries/mercenary_manager';
import { SquadManager } from '../../src/features/squad/squad_manager';
import { EventBus } from '../../src/shared/event_bus';
import { getEquippedGear } from '../../src/shared/hero_equipment';
import { resetRuntimeConfigToFactoryDefaults } from '../../src/shared/runtime_config';
import { MAX_SAVE_SLOTS } from '../../src/shared/save_types';

function createMemoryStorage(): Storage {
  const store = new Map<string, string>();
  return {
    get length() { return store.size; },
    clear() { store.clear(); },
    getItem(key: string) { return store.get(key) ?? null; },
    key(index: number) { return Array.from(store.keys())[index] ?? null; },
    removeItem(key: string) { store.delete(key); },
    setItem(key: string, value: string) { store.set(key, String(value)); },
  };
}

function createHarness() {
  const bus = new EventBus();
  const stage = new DefenseStage(bus);
  const squad = new SquadManager(bus, 1120, createSquadHero);
  const castle = new CastleManager(bus, () => 0.7);
  const mercenaries = new MercenaryManager(bus, () => 0.6);
  stage.seedInitialWave();
  return { bus, stage, squad, castle, mercenaries };
}

test('save/load round-trips map, copper, castle upgrades, equipped gear, heroes, and mercenaries without double payday', () => {
  resetRuntimeConfigToFactoryDefaults();
  const mem = createMemoryStorage();
  Object.defineProperty(globalThis, 'localStorage', { value: mem, configurable: true });

  const h = createHarness();
  try {
    h.bus.emit('economy:add_copper', { amount: 50000 });
    h.stage.startMap(3);
    h.castle.refreshShops(3);
    h.mercenaries.refreshOffers(3);

    assert.equal(h.castle.purchaseUpgrade('wall_hp'), true);
    assert.equal(h.castle.purchaseUpgrade('merc_max_hired'), true);
    const wpn = h.castle.getSnapshot().weaponOffers[0];
    assert.equal(h.castle.buyWeapon(wpn.id), true);

    const mercOffer = h.mercenaries.getSnapshot().offers[0];
    assert.equal(h.mercenaries.hireFromOffer(mercOffer.id), true);
    const hiredBefore = h.mercenaries.getSnapshot().hired[0];
    assert.equal(h.mercenaries.setMercPosition(hiredBefore.id, 300, 480), true);

    const hero = h.squad.getAllSnapshots()[0];
    assert.equal(h.squad.upgradeTeamPassive('cook'), true);
    assert.equal(h.squad.upgradePersonalPassive(hero.id, 'damage'), true);
    h.bus.emit('level:target_defeated', { id: 1, kind: 'mouse_pike', x: 500, y: 460, score: 2500, killerId: hero.id, totalDefeated: 1 });

    // Damage the wall so we verify exact wall HP restoration too.
    h.bus.emit('level:target_attacked_player', { damage: 12, attackerX: 100, attackerY: 460, hitsWall: true });

    const beforeStage = h.stage.exportSaveData();
    const beforeCastle = h.castle.getSnapshot();
    const beforeSquad = h.squad.getCastleStatus();
    const beforeHero = h.squad.getAllSnapshots()[0];
    const beforeMerc = h.mercenaries.getSnapshot().hired[0];

    const saved = saveGameToSlot(h, 4, 'Boss Prep');
    assert.ok(saved);
    assert.equal(saved.slotId, 4);
    assert.equal(saved.label, 'Boss Prep');
    assert.equal(saved.summary.mapNumber, 3);

    // Mutate live state completely before loading back.
    h.castle.resetAll();
    h.mercenaries.resetAll();
    h.squad.resetAll();
    h.stage.resetLane();
    assert.equal(h.stage.exportSaveData().mapNumber, 1);
    assert.equal(h.mercenaries.getSnapshot().hired.length, 0);

    const loaded = loadGameFromSlot(h, 4);
    assert.ok(loaded);
    assert.equal(h.stage.exportSaveData().mapNumber, beforeStage.mapNumber);
    assert.equal(h.stage.exportSaveData().totalCopper, beforeStage.totalCopper);
    assert.equal(h.castle.getSnapshot().upgrades.wall_hp, beforeCastle.upgrades.wall_hp);
    assert.equal(h.castle.getSnapshot().upgrades.merc_max_hired, beforeCastle.upgrades.merc_max_hired);
    assert.equal(getEquippedGear(wpn.heroClass).weapon?.id, wpn.id);
    assert.equal(h.squad.getCastleStatus().hp, beforeSquad.hp);
    assert.equal(h.squad.getCastleStatus().maxHp, beforeSquad.maxHp);
    assert.equal(h.squad.getAllSnapshots()[0].level, beforeHero.level);
    assert.equal(h.mercenaries.getSnapshot().hired.length, 1);
    assert.equal(h.mercenaries.getSnapshot().hired[0].x, beforeMerc.x);
    assert.equal(h.mercenaries.getSnapshot().hired[0].y, beforeMerc.y);
  } finally {
    h.mercenaries.dispose();
    h.castle.dispose();
    h.squad.dispose();
    h.stage.dispose();
  }
});

test('save storage enforces 10-slot limit, supports Quick Save, delete, and corrupt JSON recovery', () => {
  resetRuntimeConfigToFactoryDefaults();
  const mem = createMemoryStorage();
  Object.defineProperty(globalThis, 'localStorage', { value: mem, configurable: true });

  const h = createHarness();
  try {
    assert.equal(listSaveSlots().length, MAX_SAVE_SLOTS);
    assert.equal(saveGameToSlot(h, 0), null);
    assert.equal(saveGameToSlot(h, 11), null);

    // Quick Save defaults to slot #1 when none used yet.
    const qs1 = quickSaveGame(h);
    assert.ok(qs1);
    assert.equal(qs1.slotId, 1);
    assert.equal(qs1.isQuickSave, true);

    // Saving explicitly to slot 7 moves Quick Save target to slot 7.
    assert.ok(saveGameToSlot(h, 7, 'Mid Run'));
    const qs2 = quickSaveGame(h);
    assert.ok(qs2);
    assert.equal(qs2.slotId, 7);

    assert.equal(deleteSaveSlot(7), true);
    assert.equal(listSaveSlots()[6], null);

    const bogus = { ...qs1, slotId: 99 };
    assert.equal(writeSaveSlot(bogus), false);

    // Corrupted JSON should recover gracefully as empty 10 slots.
    mem.setItem(SAVE_SLOTS_STORAGE_KEY, '{not-valid-json');
    const recovered = listSaveSlots();
    assert.equal(recovered.length, 10);
    assert.ok(recovered.every((s) => s === null));
  } finally {
    h.mercenaries.dispose();
    h.castle.dispose();
    h.squad.dispose();
    h.stage.dispose();
  }
});
