import assert from 'node:assert/strict';
import test from 'node:test';
import { resolveEnemyBlocking } from '../../src/features/enemies/enemy_combat_bridge';
import levelStats from '../../src/features/levels/stats.json';
import { spawnArcherProjectile } from '../../src/features/player/archer_combat';
import { fireGunnerSkillProjectiles, getGunnerEffectiveNormalRange } from '../../src/features/player/gunner_combat';
import { fireMageSkillProjectiles } from '../../src/features/player/mage_combat';
import { createHeroActorState } from '../../src/features/player/shared/hero_actor_state';
import { computeHeroLevelPassiveBonus } from '../../src/features/player/shared/hero_level_passive';
import { applyHeroDamage } from '../../src/features/player/shared/hero_lifecycle_ops';
import { executeSwordmanMeleeHit } from '../../src/features/player/swordman_combat';
import squadStats from '../../src/features/squad/stats.json';
import type { EnemyActor } from '../../src/shared/actor_factory';
import { EventBus } from '../../src/shared/event_bus';
import { applyRuntimeConfig, cloneDefaults, runtimeConfig } from '../../src/shared/runtime_config';
import { normalizeRuntimeConfig } from '../../src/shared/runtime_config/normalize';
import type { AnimationClipMeta, TargetSnapshot } from '../../src/shared/types';

function makeActor(id: string, heroClass: 'archer' | 'gunner' | 'swordman' | 'mage' | 'paladin', level: number) {
  const cfg = runtimeConfig[heroClass];
  const s = createHeroActorState({
    id, heroClass, slotId: 'ground_0', spawnX: 840, groundY: 420, facing: -1,
    maxHp: cfg.maxHp, expBase: 100, spriteScale: cfg.spriteScale, cooldowns: { shoot: 0 },
  });
  s.level = level;
  return s;
}

function makeTarget(id: number, x = 795, y = 420): TargetSnapshot {
  return {
    id, kind: 'goblin', armorType: 'light', x, y, hoverHeight: 0, hitboxOffsetY: 0, hitboxHeight: 54,
    weakSpotType: 'front', weakSpotOffsetX: 0, weakSpotOffsetY: 0, weakSpotRadius: 12, radius: 18,
    score: 1, hp: 500, maxHp: 500, alive: true, dying: false, burning: false,
    animState: 'move', frameIndex: 0, spriteScale: 0.2, hitFlashTimer: 0,
  };
}

test('Watchtower sits ahead of Wall and intercepts flying enemies before Wall damage', () => {
  assert.ok(squadStats.slots.tower.x < levelStats.barricadeX);
  assert.ok(squadStats.slots.tower.x < levelStats.targetDummy.stopX);
  const bird = { kind: 'bird', hoverHeight: 75, x: 700, y: 310, suicideBomb: false } as unknown as EnemyActor;

  const blocked = resolveEnemyBlocking(bird, levelStats.targetDummy.stopX, [], {
    heroId: 'hero-tower', x: squadStats.slots.tower.x, y: squadStats.slots.tower.y,
  });
  assert.equal(blocked.hitsWall, false);
  assert.equal(blocked.blockedByHeroId, 'hero-tower');
  assert.ok(blocked.effectiveStopX < levelStats.targetDummy.stopX);

  const fallback = resolveEnemyBlocking(bird, levelStats.targetDummy.stopX, [], null);
  assert.equal(fallback.hitsWall, true);
  assert.equal(fallback.blockedByHeroId, undefined);
  assert.equal(fallback.effectiveStopX, levelStats.targetDummy.stopX);
});

test('Hero level passives scale by level cap, toggle normal vs all skills, and normalize in settings', () => {
  try {
    assert.equal(computeHeroLevelPassiveBonus('archer', 1), 0);
    assert.equal(computeHeroLevelPassiveBonus('archer', 11), 10);
    assert.equal(computeHeroLevelPassiveBonus('archer', 30), 20);
    assert.equal(computeHeroLevelPassiveBonus('gunner', 11), 100);
    assert.equal(computeHeroLevelPassiveBonus('swordman', 25), 20);
    assert.equal(computeHeroLevelPassiveBonus('mage', 11), 20);
    assert.equal(computeHeroLevelPassiveBonus('mage', 30), 40);
    assert.equal(computeHeroLevelPassiveBonus('paladin', 25), 20);

    const bus = new EventBus();
    const spawned: Array<{ critChancePercent?: number; damage: number; maxRange?: number }> = [];
    const heals: number[] = [];
    bus.on('player:projectile_spawned', (p) => spawned.push(p));
    bus.on('monk:heal_tick', (p) => heals.push(p.amount));
    const clip: AnimationClipMeta = {
      fps: 12, loop: false, releaseFrame: 1,
      frames: [
        { file: 'f0.png', width: 64, height: 64, anchorX: 0.5, anchorY: 1 },
        { file: 'f1.png', width: 64, height: 64, anchorX: 0.5, anchorY: 1 },
      ],
    };

    // Archer: +1%/lvl crit (normal only by default, or all when switched)
    const archer = makeActor('a1', 'archer', 11);
    const baseCrit = runtimeConfig.archer.critChancePercent ?? 0;
    archer.state = 'shoot';
    spawnArcherProjectile(bus, archer, clip, 1150, () => null);
    archer.state = 'skill_ice_pierce';
    spawnArcherProjectile(bus, archer, clip, 1150, () => null);
    assert.equal(spawned[0].critChancePercent, baseCrit + 10);
    assert.equal(spawned[1].critChancePercent, baseCrit);
    runtimeConfig.archer.levelPassive!.applyScope = 'all';
    spawnArcherProjectile(bus, archer, clip, 1150, () => null);
    assert.equal(spawned[2].critChancePercent, baseCrit + 10);

    // Gunner: +10 range/lvl on normal attack + skills if applyScope='all'
    spawned.length = 0;
    assert.equal(getGunnerEffectiveNormalRange(11, 1280), getGunnerEffectiveNormalRange(1, 1280) + 100);
    const gunner = makeActor('g1', 'gunner', 11);
    gunner.state = 'gun_shotgun';
    fireGunnerSkillProjectiles({
      bus, s: gunner, action: 'gun_shotgun', skillConfig: runtimeConfig.gunner.skills.gun_shotgun,
      clip, normalRange: getGunnerEffectiveNormalRange(11, 1280), selectTarget: () => null,
    });
    assert.equal(spawned[0].maxRange, undefined);
    spawned.length = 0;
    runtimeConfig.gunner.levelPassive!.applyScope = 'all';
    fireGunnerSkillProjectiles({
      bus, s: gunner, action: 'gun_shotgun', skillConfig: runtimeConfig.gunner.skills.gun_shotgun,
      clip, normalRange: getGunnerEffectiveNormalRange(11, 1280), selectTarget: () => null,
    });
    assert.equal(spawned[0].maxRange, (runtimeConfig.projectiles.shotgun_pellet.maxRange ?? 0) + 100);

    // Swordman: +1%/lvl lifesteal (max 20)
    const swordman = makeActor('s1', 'swordman', 21);
    swordman.hp = 50;
    swordman.activeTargets = [makeTarget(1, 800, 420)];
    swordman.state = 'shoot';
    executeSwordmanMeleeHit(bus, swordman, 80);
    assert.ok(swordman.hp > 50 && heals.length > 0);
    const hpAfterNormal = swordman.hp;
    swordman.state = 'sword_fire';
    executeSwordmanMeleeHit(bus, swordman, 80);
    assert.equal(swordman.hp, hpAfterNormal);
    runtimeConfig.swordman.levelPassive!.applyScope = 'all';
    executeSwordmanMeleeHit(bus, swordman, 80);
    assert.ok(swordman.hp > hpAfterNormal);

    // Mage: +2%/lvl damage
    spawned.length = 0;
    const mage = makeActor('m1', 'mage', 11);
    mage.state = 'shoot';
    fireMageSkillProjectiles(bus, mage, clip, 760, () => null);
    mage.level = 1;
    fireMageSkillProjectiles(bus, mage, clip, 760, () => null);
    assert.ok(spawned[0].damage > spawned[1].damage);

    // Paladin: +1%/lvl DR (100 slash vs medium = 100 * 0.8 = 80)
    const paladin = makeActor('p1', 'paladin', 21);
    const res = applyHeroDamage({
      bus, heroId: 'p1', armorType: 'medium', v: paladin, damage: 100, damageType: 'slash', onDied: () => {},
    });
    assert.equal(res.mitigatedDamage, 80);

    const normalized = normalizeRuntimeConfig({
      archer: { levelPassive: { kind: 'crit_chance', perLevel: 2.5, maxLevels: 15, applyScope: 'all' } },
    });
    assert.deepEqual(normalized.archer.levelPassive, {
      kind: 'crit_chance', perLevel: 2.5, maxLevels: 15, applyScope: 'all',
    });
  } finally {
    applyRuntimeConfig(cloneDefaults());
  }
});
