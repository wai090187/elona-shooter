import assert from 'node:assert/strict';
import test from 'node:test';
import { EnemyManager } from '../../src/features/enemies/enemy_manager';
import { findMeleeTargetInReach } from '../../src/features/player/shared/melee_movement';
import { createHeroActorState } from '../../src/features/player/shared/hero_actor_state';
import { SwordmanPlayer } from '../../src/features/player/swordman';
import { executeSwordmanMeleeHit } from '../../src/features/player/swordman_combat';
import { EventBus } from '../../src/shared/event_bus';
import { applyRuntimeConfig, cloneDefaults, runtimeConfig } from '../../src/shared/runtime_config';
import type { TargetSnapshot } from '../../src/shared/types';

function makeTarget(id: number, x: number, y: number, opts?: Partial<TargetSnapshot>): TargetSnapshot {
  return {
    id, kind: 'goblin', armorType: 'light', dodgeChancePercent: 0, x, y,
    hoverHeight: 0, hitboxOffsetY: 0, hitboxHeight: 44, weakSpotType: 'front',
    weakSpotOffsetX: 0, weakSpotOffsetY: 0, weakSpotRadius: 10, radius: 20,
    score: 10, hp: 500, maxHp: 500, alive: true, dying: false, burning: false,
    animState: 'move', frameIndex: 0, spriteScale: 0.2, hitFlashTimer: 0,
    ...opts,
  };
}

function makeSwordmanState(x = 760, groundY = 420, facing: -1 | 1 = -1) {
  return createHeroActorState({
    id: 'sw_test', heroClass: 'swordman', slotId: 'melee_0', spawnX: x, groundY,
    facing, maxHp: 200, expBase: 100, spriteScale: 0.56,
    cooldowns: { shoot: 0, sword_fire: 0, sword_tornado: 0, sword_lightning: 0, sword_wave: 0, sword_pillar: 0 },
  });
}

test('All Swordman attacks hit enemies blocked at dx=46 across full blocker lane dy=0..45', () => {
  const skills = ['shoot', 'sword_fire', 'sword_tornado', 'sword_lightning', 'sword_wave', 'sword_pillar'] as const;
  for (const skill of skills) {
    for (const dy of [0, 22, 45]) {
      const bus = new EventBus();
      const hits: Array<{ targetId: number; damage: number; dotDps?: number }> = [];
      bus.on('combat:projectile_hit', (p) => hits.push({ targetId: p.targetId, damage: p.damage, dotDps: p.dotDps }));
      const s = makeSwordmanState(760, 420, -1);
      s.state = skill;
      s.activeTargets = [makeTarget(1, 760 - 46, 420 + dy)];
      executeSwordmanMeleeHit(bus, s, 60);
      assert.equal(hits.length, 1, `${skill} missed blocked enemy at dy=${dy}`);
      assert.ok(hits[0].damage > 0, `${skill} dealt zero damage at dy=${dy}`);
      if (skill === 'sword_fire') assert.ok((hits[0].dotDps ?? 0) > 0, 'sword_fire applies burn DoT');
    }
  }
});

test('Swordman hits large-radius boss whenever findMeleeTargetInReach triggers and handles both facings', () => {
  for (const facing of [-1, 1] as const) {
    const bus = new EventBus();
    const hits: number[] = [];
    bus.on('combat:projectile_hit', (p) => hits.push(p.targetId));
    const boss = makeTarget(9, 760 + facing * 72, 420, { kind: 'slime_boss', armorType: 'heavy', radius: 42 });
    const triggered = findMeleeTargetInReach(760, 420, 60, [boss], null, 46);
    assert.ok(triggered, `findMeleeTargetInReach should engage boss (facing=${facing})`);

    const s = makeSwordmanState(760, 420, facing);
    s.state = 'shoot';
    s.activeTargets = [boss];
    executeSwordmanMeleeHit(bus, s, 60);
    assert.deepEqual(hits, [9], `Swordman missed triggered boss (facing=${facing})`);
  }
});

test('Swordman ignores high flyers and EnemyManager takes damage during live auto-attack loop', () => {
  const bus = new EventBus();
  const hits: Array<{ targetId: number; damage: number }> = [];
  bus.on('combat:projectile_hit', (p) => hits.push({ targetId: p.targetId, damage: p.damage }));
  const em = new EnemyManager(bus, 1000, 900, 420);
  const sw = new SwordmanPlayer(bus, 1280, 420, 760, 'sw1', 'melee_0');
  try {
    bus.emit('level:spawn_enemy', { kind: 'mouse_pike', x: 760 - 46, y: 420 + 44 });
    bus.emit('level:spawn_enemy', { kind: 'bird', x: 760 - 30, y: 420 });
    for (let i = 0; i < 60; i++) {
      const snap = sw.getSnapshot();
      em.update(1 / 60, [{ heroId: sw.id, x: snap.x, y: snap.groundY, hitRangeY: 46, isMelee: true }], null);
      sw.update(1 / 60);
    }
    assert.ok(hits.length >= 1, 'Swordman should auto-hit grounded enemy blocked at dy=44');
    const bird = em.getEnemies().find((e) => e.kind === 'bird');
    assert.equal(bird?.hp, bird?.maxHp, 'Swordman should not hit high-flying bird');
    const mouse = em.getEnemies().find((e) => e.kind === 'mouse_pike');
    assert.ok(!mouse || !mouse.alive, 'Blocked mouse_pike should be defeated');
  } finally {
    sw.dispose();
    em.dispose();
  }
});

test('sword_wave fires all 3 combo hits under normal stepping and large dt lag spike', () => {
  for (const dt of [1 / 60, 0.8]) {
    const bus = new EventBus();
    const hits: number[] = [];
    const fx: Array<number | undefined> = [];
    bus.on('combat:projectile_hit', (p) => hits.push(p.targetId));
    bus.on('player:melee_attack', (p) => fx.push(p.comboStep));
    const sw = new SwordmanPlayer(bus, 1280, 420, 760, 'sw1', 'melee_0');
    try {
      for (let i = 0; i < 30; i++) {
        bus.emit('level:target_defeated', { id: 99, kind: 'goblin', score: 500, killerId: 'sw1', x: 500, y: 420, totalDefeated: i });
      }
      sw.setFocused(true);
      bus.emit('input:toggle_auto_fire', { enabled: false });
      bus.emit('level:targets_updated', { targets: [makeTarget(1, 714, 420)] });
      sw.triggerAction('sword_wave');
      const steps = dt > 0.5 ? 2 : 60;
      for (let i = 0; i < steps; i++) sw.update(dt);
      assert.equal(hits.length, 3, `Expected 3 sword_wave hits at dt=${dt}`);
      assert.deepEqual(fx, [1, 2, 3], `Expected combo steps [1,2,3] at dt=${dt}`);
    } finally {
      sw.dispose();
    }
  }
});

test('Swordman lightning dash does not overshoot, magic cannot be dodged, lifesteal heals, and FX scales', () => {
  const bus = new EventBus();
  const hits: Array<{ targetId: number; proj: string }> = [];
  const dodged: number[] = [];
  const fx: Array<{ kind: string; radius: number }> = [];
  bus.on('combat:projectile_hit', (p) => hits.push({ targetId: p.targetId, proj: p.projectileType }));
  bus.on('combat:dodged', (p) => dodged.push(p.targetId ?? -1));
  bus.on('player:melee_attack', (p) => fx.push({ kind: p.kind, radius: p.radius }));

  try {
    const s = makeSwordmanState(760, 420, -1);
    s.level = 11; // 10% lifesteal on normal attack
    s.hp = 100;
    s.activeTargets = [makeTarget(1, 714, 420, { dodgeChancePercent: 0 })];
    s.state = 'shoot';
    executeSwordmanMeleeHit(bus, s, 60);
    assert.ok(s.hp > 100, 'Lifesteal passive should heal Swordman on normal hit');

    s.state = 'sword_lightning';
    s.x = 760;
    executeSwordmanMeleeHit(bus, s, 60);
    assert.ok(s.x < 760, 'sword_lightning should dash forward');
    assert.equal(hits.filter((h) => h.proj === 'sword_lightning').length, 1, 'sword_lightning should not overshoot');

    s.x = 760;
    s.activeTargets = [makeTarget(2, 714, 420, { dodgeChancePercent: 100 })];
    s.state = 'shoot';
    executeSwordmanMeleeHit(bus, s, 60);
    assert.deepEqual(dodged, [2], 'Physical sword_slash should respect 100% dodge');
    s.state = 'sword_fire';
    executeSwordmanMeleeHit(bus, s, 60);
    assert.equal(hits.filter((h) => h.proj === 'sword_fire' && h.targetId === 2).length, 1, 'Magic sword_fire cannot be dodged');

    runtimeConfig.projectiles.sword_slash.hitRadius = 120;
    s.state = 'shoot';
    s.activeTargets = [makeTarget(3, 640, 420)];
    executeSwordmanMeleeHit(bus, s, 60);
    assert.ok(fx[fx.length - 1].radius > 100, 'FX radius should scale with edited hitRadius');
    assert.equal(hits.filter((h) => h.targetId === 3).length, 1, 'Hit reach should expand with edited hitRadius');
  } finally {
    applyRuntimeConfig(cloneDefaults());
  }
});
