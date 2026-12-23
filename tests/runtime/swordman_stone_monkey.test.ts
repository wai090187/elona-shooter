import assert from 'node:assert/strict';
import test from 'node:test';
import { EnemyManager } from '../../src/features/enemies/enemy_manager';
import { SwordmanPlayer } from '../../src/features/player/swordman';
import { EventBus } from '../../src/shared/event_bus';
import { applyRuntimeConfig, cloneDefaults, runtimeConfig } from '../../src/shared/runtime_config';
import { normalizeRuntimeConfig } from '../../src/shared/runtime_config/normalize';

test('Swordman lands every swing against moving Stone Monkeys spawned from x=-36 and chasing right', () => {
  applyRuntimeConfig(cloneDefaults());
  const bus = new EventBus();
  const em = new EnemyManager(bus, 1002, 932, 406);
  const sw = new SwordmanPlayer(bus, 1120, 406, 760, 'sw1', 'melee_0');
  try {
    sw.setFocused(true);
    bus.emit('input:toggle_auto_fire', { enabled: true });
    bus.emit('level:set_map', { mapNumber: 10 });
    runtimeConfig.monsters.monkey_thrower.maxHp = 500;
    runtimeConfig.monsters.monkey_thrower.manualMaxHp = true;
    runtimeConfig.monsters.monkey_thrower.dodgeChancePercent = 0;

    let attacks = 0;
    let hits = 0;
    let misses = 0;
    let curHits = 0;
    bus.on('player:melee_attack', () => {
      if (attacks > 0 && curHits === 0) misses++;
      attacks++;
      curHits = 0;
    });
    bus.on('combat:projectile_hit', () => {
      hits++;
      curHits++;
    });

    bus.emit('level:spawn_enemy', { kind: 'monkey_thrower', x: -36, y: 334 });
    bus.emit('level:spawn_enemy', { kind: 'monkey_thrower', x: -36, y: 424 });
    bus.emit('level:spawn_enemy', { kind: 'monkey_thrower', x: 200, y: 470 });
    for (let i = 0; i < 1800; i++) {
      const snap = sw.getSnapshot();
      em.update(1 / 60, [{ heroId: sw.id, x: snap.x, y: snap.groundY, hitRangeY: 46, isMelee: true }], null);
      sw.update(1 / 60);
      if (em.getEnemies().length === 0) break;
    }
    if (attacks > 0 && curHits === 0) misses++;

    assert.ok(attacks >= 10, `Expected at least 10 swings, got ${attacks}`);
    assert.ok(hits >= attacks, `Expected hits (${hits}) >= attacks (${attacks})`);
    assert.equal(misses, 0, `Expected 0 missed swings on Stone Monkey, got ${misses}`);
  } finally {
    sw.dispose();
    em.dispose();
    applyRuntimeConfig(cloneDefaults());
  }
});

test('Knockback never pushes grounded Stone Monkeys off-screen below x=24', () => {
  applyRuntimeConfig(cloneDefaults());
  const bus = new EventBus();
  const em = new EnemyManager(bus, 1002, 932, 406);
  try {
    bus.emit('level:spawn_enemy', { kind: 'monkey_thrower', x: 60, y: 424 });
    em.update(0.01, [], null);
    const id = em.getEnemies()[0].id;
    bus.emit('combat:projectile_hit', {
      targetId: id, attackerId: 'sw1', damage: 1, damageType: 'slash',
      damageMultiplier: 1, projectileType: 'sword_tornado', x: 60, y: 400, knockbackX: 200,
    });
    const after = em.getEnemies()[0];
    assert.equal(after.x, 24, `Knockback should clamp on-screen enemy at x=24, got ${after.x}`);
  } finally {
    em.dispose();
    applyRuntimeConfig(cloneDefaults());
  }
});

test('Swordman re-orients facing toward enemy crossing behind during swing windup', () => {
  applyRuntimeConfig(cloneDefaults());
  const bus = new EventBus();
  const sw = new SwordmanPlayer(bus, 1120, 420, 500, 'sw1', 'melee_0');
  const hits: number[] = [];
  bus.on('combat:projectile_hit', (p) => hits.push(p.targetId));
  try {
    sw.setFocused(true);
    bus.emit('input:toggle_auto_fire', { enabled: true });
    bus.emit('level:targets_updated', {
      targets: [{
        id: 7, kind: 'monkey_thrower', armorType: 'medium', dodgeChancePercent: 0,
        x: 470, y: 420, hoverHeight: 0, hitboxOffsetY: 0, hitboxHeight: 44,
        weakSpotType: 'front', weakSpotOffsetX: 0, weakSpotOffsetY: 0, weakSpotRadius: 10,
        radius: 15, score: 10, hp: 500, maxHp: 500, alive: true, dying: false,
        burning: false, animState: 'move', frameIndex: 0, spriteScale: 0.123, hitFlashTimer: 0,
      }],
    });
    sw.update(1 / 60); // starts swing facing left (-1)
    bus.emit('level:targets_updated', {
      targets: [{
        id: 7, kind: 'monkey_thrower', armorType: 'medium', dodgeChancePercent: 0,
        x: 540, y: 420, hoverHeight: 0, hitboxOffsetY: 0, hitboxHeight: 44,
        weakSpotType: 'front', weakSpotOffsetX: 0, weakSpotOffsetY: 0, weakSpotRadius: 10,
        radius: 15, score: 10, hp: 500, maxHp: 500, alive: true, dying: false,
        burning: false, animState: 'move', frameIndex: 0, spriteScale: 0.123, hitFlashTimer: 0,
      }],
    });
    for (let i = 0; i < 40; i++) sw.update(1 / 60);
    assert.ok(hits.includes(7), 'Swordman should turn and hit Stone Monkey that walked behind during windup');
  } finally {
    sw.dispose();
    applyRuntimeConfig(cloneDefaults());
  }
});

test('normalizeRuntimeConfig upgrades legacy default swordman.meleeRange=60 to 76', () => {
  const legacy = { configRevision: 5, swordman: { meleeRange: 60 } };
  const upgraded = normalizeRuntimeConfig(legacy);
  assert.equal(upgraded.swordman.meleeRange, 76);

  const custom = { configRevision: 5, swordman: { meleeRange: 110 } };
  assert.equal(normalizeRuntimeConfig(custom).swordman.meleeRange, 110);
});
