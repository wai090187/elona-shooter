import assert from 'node:assert/strict';
import test from 'node:test';
import { emitTargetProjectileHit } from '../../src/features/combat/combat_hit_emitter';
import { createRegularEnemyActor } from '../../src/features/enemies/enemy_spawner';
import { executePaladinSkillRelease } from '../../src/features/player/paladin_skills';
import { ArcherPlayer } from '../../src/features/player/player';
import { createHeroActorState } from '../../src/features/player/shared/hero_actor_state';
import { applyHeroDamage as applyHeroLifecycleDamage } from '../../src/features/player/shared/hero_lifecycle_ops';
import { executeSwordmanMeleeHit } from '../../src/features/player/swordman_combat';
import { applyHeroDamage as routeHeroDamage } from '../../src/features/squad/squad_defense_routing';
import { syncEnemyActorRuntimeStats, toTargetSnapshot } from '../../src/shared/actor_factory';
import { rollDodge } from '../../src/shared/dodge';
import { EventBus } from '../../src/shared/event_bus';
import { applyRuntimeConfig, cloneDefaults, runtimeConfig } from '../../src/shared/runtime_config';
import { normalizeRuntimeConfig } from '../../src/shared/runtime_config/normalize';
import type { TargetSnapshot } from '../../src/shared/types';

function makeTarget(id: number, x: number, dodgeChancePercent: number): TargetSnapshot {
  return {
    id, kind: 'goblin', armorType: 'medium', dodgeChancePercent, x, y: 420,
    hoverHeight: 0, hitboxOffsetY: 0, hitboxHeight: 54,
    weakSpotType: 'front', weakSpotOffsetX: 0, weakSpotOffsetY: 0, weakSpotRadius: 12,
    radius: 18, score: 1, hp: 500, maxHp: 500, alive: true, dying: false, burning: false,
    animState: 'move', frameIndex: 0, spriteScale: 0.2, hitFlashTimer: 0,
  };
}

test('rollDodge clamps chance to 0-100 and never dodges magic damage', () => {
  assert.equal(rollDodge(0, 'slash', () => 0), false);
  assert.equal(rollDodge(100, 'slash', () => 0.99), true);
  assert.equal(rollDodge(100, 'thrust', () => 0.5), true);
  assert.equal(rollDodge(100, 'crush', () => 0.5), true);
  assert.equal(rollDodge(100, 'magic', () => 0), false);
  assert.equal(rollDodge(25, 'slash', () => 0.24), true);
  assert.equal(rollDodge(25, 'slash', () => 0.26), false);
  assert.equal(rollDodge(150, 'slash', () => 0.99), true);
  assert.equal(rollDodge(-20, 'slash', () => 0), false);
});

test('normalizeRuntimeConfig persists and clamps dodgeChancePercent for heroes, monsters, and bosses', () => {
  const normalized = normalizeRuntimeConfig({
    archer: { dodgeChancePercent: 35 },
    gunner: { dodgeChancePercent: 180 },
    monsters: { goblin: { dodgeChancePercent: 45 }, slime: { dodgeChancePercent: -10 } },
    bosses: { slime_boss: { dodgeChancePercent: 20 } },
  });
  assert.equal(normalized.archer.dodgeChancePercent, 35);
  assert.equal(normalized.gunner.dodgeChancePercent, 100);
  assert.equal(normalized.monsters.goblin.dodgeChancePercent, 45);
  assert.equal(normalized.monsters.slime.dodgeChancePercent, 0);
  assert.equal(normalized.bosses.slime_boss.dodgeChancePercent, 20);
});

test('Hero dodges physical attacks without taking damage and cannot dodge magic damage', () => {
  const bus = new EventBus();
  const archer = new ArcherPlayer(bus, 1280, 420, 900, 'a1', 'ground_0', true);
  const dodged: Array<{ isHero: boolean; heroId?: string }> = [];
  const damaged: number[] = [];
  bus.on('combat:dodged', (e) => dodged.push({ isHero: e.isHero, heroId: e.heroId }));
  bus.on('hero:damaged', (e) => damaged.push(e.hpDamage));

  try {
    runtimeConfig.archer.dodgeChancePercent = 100;
    const hpBefore = archer.getSummary().hp;

    routeHeroDamage(bus, archer, 30, 'slash');
    assert.equal(archer.getSummary().hp, hpBefore);
    assert.equal(dodged.length, 1);
    assert.deepEqual(dodged[0], { isHero: true, heroId: 'a1' });
    assert.equal(damaged.length, 0);

    routeHeroDamage(bus, archer, 30, 'magic');
    assert.ok(archer.getSummary().hp < hpBefore);
    assert.equal(dodged.length, 1);
    assert.equal(damaged.length, 1);

    const state = createHeroActorState({
      id: 'p1', heroClass: 'paladin', slotId: 'melee_0', spawnX: 800, groundY: 420, facing: -1,
      maxHp: 200, expBase: 100, spriteScale: 0.4, cooldowns: { shoot: 0 },
    });
    runtimeConfig.paladin.dodgeChancePercent = 100;
    const physRes = applyHeroLifecycleDamage({
      bus, heroId: 'p1', armorType: 'heavy', v: state, damage: 25, damageType: 'crush', onDied: () => {},
    });
    assert.equal(physRes.dodged, true);
    assert.equal(state.hp, 200);
  } finally {
    archer.dispose();
    applyRuntimeConfig(cloneDefaults());
  }
});

test('Monsters dodge physical ranged/melee attacks, sync stats live, and cannot dodge magic damage', () => {
  const bus = new EventBus();
  const dodged: Array<{ isHero: boolean; targetId?: number }> = [];
  const hits: Array<{ targetId: number; damageType?: string }> = [];
  bus.on('combat:dodged', (e) => dodged.push({ isHero: e.isHero, targetId: e.targetId }));
  bus.on('combat:projectile_hit', (e) => hits.push({ targetId: e.targetId, damageType: e.damageType }));

  try {
    runtimeConfig.monsters.goblin.dodgeChancePercent = 100;
    const actor = createRegularEnemyActor(7, 'goblin', 800, 420);
    syncEnemyActorRuntimeStats(actor, 1);
    const snap = toTargetSnapshot(actor);
    assert.equal(snap.dodgeChancePercent, 100);

    emitTargetProjectileHit({
      bus, target: snap, centerY: 390, attackerId: 'a1', baseDamage: 20, damageType: 'thrust',
      projectileType: 'arrow', critChancePercent: 0, critDamagePercent: 150, direction: -1, allocId: () => 1,
    });
    assert.equal(hits.length, 0);
    assert.equal(dodged.length, 1);

    emitTargetProjectileHit({
      bus, target: snap, centerY: 390, attackerId: 'm1', baseDamage: 20, damageType: 'magic',
      projectileType: 'mage_bolt', critChancePercent: 0, critDamagePercent: 150, direction: -1, allocId: () => 2,
    });
    assert.equal(hits.length, 1);
    assert.equal(hits[0].damageType, 'magic');

    const sw = createHeroActorState({
      id: 'sw1', heroClass: 'swordman', slotId: 'melee_0', spawnX: 840, groundY: 420, facing: -1,
      maxHp: 200, expBase: 100, spriteScale: 0.4, cooldowns: { shoot: 0 },
    });
    sw.state = 'shoot';
    sw.hp = 50;
    sw.level = 20;
    sw.activeTargets = [makeTarget(1, 800, 100)];
    executeSwordmanMeleeHit(bus, sw, 60);
    assert.equal(hits.length, 1);
    assert.equal(dodged.length, 2);
    assert.equal(sw.hp, 50, 'Swordman should not lifesteal on dodged attack');

    executePaladinSkillRelease(
      {
        id: 'pal1', x: 840, groundY: 420, facing: -1, personalDamageRank: 0,
        buffs: sw.buffs, activeTargets: [makeTarget(2, 800, 100)], bus,
        clampX: (x) => x, setX: () => {}, applySelfShield: () => {},
      },
      'shoot'
    );
    assert.equal(hits.length, 1);
    assert.equal(dodged.length, 3);
  } finally {
    applyRuntimeConfig(cloneDefaults());
  }
});
