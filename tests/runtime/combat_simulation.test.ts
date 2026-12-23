import assert from 'node:assert/strict';
import test from 'node:test';
import { CombatSystem } from '../../src/features/combat/combat';
import { EventBus } from '../../src/shared/event_bus';
import type { ArmorType, TargetSnapshot } from '../../src/shared/types';

function makeTarget(
  id: number,
  x: number,
  y: number,
  options: { hoverHeight?: number; armorType?: ArmorType; stealthed?: boolean } = {}
): TargetSnapshot {
  return {
    id,
    kind: 'goblin',
    armorType: options.armorType ?? 'medium',
    x,
    y,
    hoverHeight: options.hoverHeight ?? 0,
    hitboxOffsetY: 0,
    hitboxHeight: 54,
    weakSpotType: 'front',
    weakSpotOffsetX: 0,
    weakSpotOffsetY: 0,
    weakSpotRadius: 12,
    radius: 18,
    score: 1,
    hp: 200,
    maxHp: 200,
    alive: true,
    dying: false,
    burning: false,
    stealthed: options.stealthed ?? false,
    animState: 'move',
    frameIndex: 0,
    spriteScale: 0.2,
    hitFlashTimer: 0,
  };
}

test('CombatSystem splits Mage Lightning Strike into 5 waves', () => {
  const bus = new EventBus();
  const combat = new CombatSystem(bus, 1280);
  const hits: Array<{ damage: number; projectileType: string }> = [];
  bus.on('combat:projectile_hit', (p) => {
    hits.push({ damage: p.damage, projectileType: p.projectileType });
  });

  bus.emit('level:targets_updated', {
    targets: [makeTarget(1, 500, 420, { armorType: 'medium' })],
  });
  bus.emit('player:projectile_spawned', {
    attackerId: 'mage-1',
    projectileType: 'mage_lightning_strike',
    x: 900,
    y: 420,
    groundY: 420,
    direction: -1,
    angle: Math.PI,
    aimX: 500,
    aimY: 420,
    damage: 100,
    damageType: 'magic',
    critChancePercent: 0,
    critDamagePercent: 150,
  });

  for (let i = 0; i < 6; i++) {
    combat.update(0.25);
  }

  assert.equal(hits.length, 5);
  assert.ok(hits.every((h) => h.projectileType === 'mage_lightning_strike'));
  // 100 / 5 = 20 base per wave, magic vs medium = 0.75x => 15 per wave => 75 total
  assert.equal(hits.reduce((sum, h) => sum + h.damage, 0), 75);
  combat.dispose();
});

test('CombatSystem Mage Lightning Chain bounces up to 5 unstealthed targets', () => {
  const bus = new EventBus();
  const combat = new CombatSystem(bus, 1280);
  const hitTargetIds: number[] = [];
  bus.on('combat:projectile_hit', (p) => hitTargetIds.push(p.targetId));

  bus.emit('level:targets_updated', {
    targets: [
      makeTarget(1, 300, 420),
      makeTarget(2, 360, 420),
      makeTarget(3, 420, 420),
      makeTarget(4, 480, 420),
      makeTarget(5, 540, 420),
      makeTarget(6, 600, 420),
      makeTarget(7, 330, 420, { stealthed: true }),
    ],
  });
  bus.emit('player:projectile_spawned', {
    attackerId: 'mage-1',
    projectileType: 'mage_lightning_chain',
    x: 900,
    y: 420,
    groundY: 420,
    direction: -1,
    angle: Math.PI,
    aimX: 300,
    aimY: 420,
    damage: 30,
    damageType: 'magic',
    chainCount: 5,
    critChancePercent: 0,
    critDamagePercent: 150,
  });

  assert.equal(hitTargetIds.length, 5);
  assert.equal(hitTargetIds.includes(7), false);
  combat.dispose();
});

test('CombatSystem Mage Flame Carpet hits grounded targets only and clears on reset', () => {
  const bus = new EventBus();
  const combat = new CombatSystem(bus, 1280);
  const hitTargetIds: number[] = [];
  bus.on('combat:projectile_hit', (p) => hitTargetIds.push(p.targetId));

  bus.emit('level:targets_updated', {
    targets: [
      makeTarget(10, 480, 420, { hoverHeight: 0 }),
      makeTarget(11, 480, 420, { hoverHeight: 60 }),
    ],
  });
  bus.emit('player:projectile_spawned', {
    attackerId: 'mage-1',
    projectileType: 'mage_flame',
    x: 900,
    y: 420,
    groundY: 420,
    direction: -1,
    angle: Math.PI,
    aimX: 480,
    aimY: 420,
    damage: 25,
    damageType: 'magic',
    critChancePercent: 0,
    critDamagePercent: 150,
  });

  combat.update(0.05);
  assert.deepEqual(hitTargetIds, [10]);
  assert.ok(combat.getProjectiles().length > 0);

  bus.emit('level:reset_enemies', {});
  assert.equal(combat.getProjectiles().length, 0);
  assert.equal(combat.getEffects().length, 0);
  combat.dispose();
});
