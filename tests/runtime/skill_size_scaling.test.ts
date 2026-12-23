import assert from 'node:assert/strict';
import test from 'node:test';
import { CombatSystem } from '../../src/features/combat/combat';
import { getEffectRadiusScale, getProjectileHitScale } from '../../src/features/combat/combat_fx_scaling';
import combatStats from '../../src/features/combat/stats.json';
import { GunnerPlayer } from '../../src/features/player/gunner';
import { executePaladinSkillRelease } from '../../src/features/player/paladin_skills';
import { createHeroActorState } from '../../src/features/player/shared/hero_actor_state';
import { executeSwordmanMeleeHit } from '../../src/features/player/swordman_combat';
import { EventBus } from '../../src/shared/event_bus';
import { applyRuntimeConfig, cloneDefaults, runtimeConfig } from '../../src/shared/runtime_config';
import type { TargetSnapshot } from '../../src/shared/types';

function makeTarget(id: number, x: number, y = 420): TargetSnapshot {
  return {
    id, kind: 'goblin', armorType: 'medium', x, y, hoverHeight: 0, hitboxOffsetY: 0, hitboxHeight: 54,
    weakSpotType: 'front', weakSpotOffsetX: 0, weakSpotOffsetY: 0, weakSpotRadius: 12, radius: 18,
    score: 1, hp: 500, maxHp: 500, alive: true, dying: false, burning: false,
    animState: 'move', frameIndex: 0, spriteScale: 0.2, hitFlashTimer: 0,
  };
}

test('FX scaling helpers return 1 at defaults and scale up/down proportionally', () => {
  const arrowDefault = combatStats.projectiles.arrow.hitRadius;
  assert.equal(getProjectileHitScale('arrow', arrowDefault), 1);
  assert.equal(getProjectileHitScale('arrow', arrowDefault * 2), 2);
  assert.equal(getProjectileHitScale('arrow', arrowDefault * 0.5), 0.5);

  const fireSplash = combatStats.projectiles.fire_phoenix.splashRadius;
  assert.equal(getEffectRadiusScale('fire_phoenix', fireSplash, 144), 1);
  assert.equal(getEffectRadiusScale('fire_phoenix', fireSplash * 2, 144), 2);
  assert.equal(getEffectRadiusScale('fire_phoenix', fireSplash * 0.5, 144), 0.5);
});

test('CombatSystem forwards modified hitRadius, splashRadius, and maxRange into projectiles and effects', () => {
  const bus = new EventBus();
  const combat = new CombatSystem(bus, 1280);
  try {
    runtimeConfig.projectiles.ice_rain.hitRadius = 48;
    runtimeConfig.projectiles.fire_phoenix.splashRadius = 210;
    runtimeConfig.projectiles.mage_lightning_strike.hitRadius = 300;
    runtimeConfig.projectiles.mage_lightning_strike.maxRange = 250;
    runtimeConfig.projectiles.mage_lightning_chain.hitRadius = 420;
    runtimeConfig.projectiles.bullet.hitRadius = 28;

    bus.emit('level:targets_updated', { targets: [makeTarget(1, 700, 420), makeTarget(2, 1050, 420)] });
    bus.emit('player:projectile_spawned', {
      attackerId: 'a1', projectileType: 'ice_rain', x: 900, y: 420, groundY: 420, direction: -1,
      angle: Math.PI, aimX: 700, aimY: 420, damage: 50, damageType: 'magic', critChancePercent: 0, critDamagePercent: 150,
    });
    const iceProj = combat.getProjectiles().find((p) => p.type === 'ice_rain');
    assert.equal(iceProj?.hitRadius, 48);
    for (let i = 0; i < 20; i++) combat.update(0.05);
    assert.equal(combat.getEffects().find((e) => e.type === 'ice_rain_impact')?.radius, 48);

    bus.emit('player:projectile_spawned', {
      attackerId: 'a1', projectileType: 'fire_phoenix', x: 750, y: 420, groundY: 420, direction: -1,
      angle: Math.PI, aimX: 700, aimY: 420, damage: 60, damageType: 'magic', critChancePercent: 0, critDamagePercent: 150,
    });
    for (let i = 0; i < 10; i++) combat.update(0.05);
    assert.equal(combat.getEffects().find((e) => e.type === 'fire_explosion')?.radius, 210);

    bus.emit('player:projectile_spawned', {
      attackerId: 'm1', projectileType: 'mage_lightning_strike', x: 900, y: 420, groundY: 420, direction: -1,
      angle: Math.PI, aimX: 300, aimY: 420, damage: 100, damageType: 'magic', critChancePercent: 0, critDamagePercent: 150,
    });
    combat.update(0.01);
    const strikeFx = combat.getEffects().find((e) => e.type === 'mage_lightning_strike_impact');
    assert.equal(strikeFx?.radius, 300);
    assert.ok((strikeFx?.x ?? 0) >= 649, 'Lightning strike aim clamped to maxRange');

    bus.emit('player:projectile_spawned', {
      attackerId: 'm1', projectileType: 'mage_lightning_chain', x: 900, y: 420, groundY: 420, direction: -1,
      angle: Math.PI, aimX: 700, aimY: 420, damage: 40, damageType: 'magic', chainCount: 2, critChancePercent: 0, critDamagePercent: 150,
    });
    const chainFx = combat.getEffects().find((e) => e.type === 'mage_lightning_chain');
    assert.equal(chainFx?.radius, 420);
    assert.equal(chainFx?.chainPoints?.length, 3);

    bus.emit('player:projectile_spawned', {
      attackerId: 'g1', projectileType: 'bullet', x: 750, y: 420, groundY: 420, direction: -1,
      angle: Math.PI, aimX: 700, aimY: 420, damage: 20, damageType: 'thrust', critChancePercent: 0, critDamagePercent: 150,
    });
    combat.update(0.05);
    assert.equal(combat.getEffects().find((e) => e.type === 'bullet_crosshair_impact')?.radius, 28);
  } finally {
    combat.dispose();
    applyRuntimeConfig(cloneDefaults());
  }
});

test('Melee hitbox, FX radius, and Gunner normalRange snapshot track edited range settings', () => {
  const bus = new EventBus();
  const meleeFx: Array<{ kind: string; radius: number }> = [];
  const hits: number[] = [];
  bus.on('player:melee_attack', (p) => meleeFx.push({ kind: p.kind, radius: p.radius }));
  bus.on('combat:projectile_hit', (p) => hits.push(p.targetId));
  const gunner = new GunnerPlayer(bus, 1280, 420, 900);

  try {
    const swordman = createHeroActorState({
      id: 'sw1', heroClass: 'swordman', slotId: 'ground_0', spawnX: 850, groundY: 420, facing: -1,
      maxHp: 100, expBase: 100, spriteScale: 0.4, cooldowns: { shoot: 0 },
    });
    swordman.state = 'shoot';
    swordman.activeTargets = [makeTarget(1, 740, 420)];
    executeSwordmanMeleeHit(bus, swordman, 58);
    assert.equal(hits.length, 0);
    executeSwordmanMeleeHit(bus, swordman, 116);
    assert.deepEqual(hits, [1]);
    assert.ok(meleeFx[1].radius > meleeFx[0].radius);

    hits.length = 0;
    meleeFx.length = 0;
    runtimeConfig.paladin.meleeRange = 124;
    runtimeConfig.projectiles.pala_normal.hitRadius = 120;
    executePaladinSkillRelease(
      {
        id: 'pal1', x: 850, groundY: 420, facing: -1, personalDamageRank: 0,
        buffs: swordman.buffs, activeTargets: [makeTarget(2, 650, 420)], bus,
        clampX: (x) => x, setX: () => {}, applySelfShield: () => {},
      },
      'shoot'
    );
    assert.deepEqual(hits, [2]);
    assert.equal(meleeFx[0].radius, 240);

    runtimeConfig.gunner.normalRange = 640;
    assert.equal(gunner.getSnapshot().normalRange, 640);
  } finally {
    gunner.dispose();
    applyRuntimeConfig(cloneDefaults());
  }
});
