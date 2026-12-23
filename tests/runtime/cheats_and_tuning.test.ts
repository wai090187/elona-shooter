import assert from 'node:assert/strict';
import test from 'node:test';
import { createSquadHero } from '../../src/core/hero_factory';
import { applyHitToEnemyActor } from '../../src/features/enemies/enemy_combat_bridge';
import { MercenaryManager } from '../../src/features/mercenaries/mercenary_manager';
import { executePaladinSkillRelease } from '../../src/features/player/paladin_skills';
import { createHeroActorState } from '../../src/features/player/shared/hero_actor_state';
import { HeroBuffTracker } from '../../src/features/player/shared/hero_buffs';
import { executeSwordmanMeleeHit } from '../../src/features/player/swordman_combat';
import { SquadManager } from '../../src/features/squad/squad_manager';
import { createEnemyActorFromData } from '../../src/shared/actor_factory';
import { EventBus } from '../../src/shared/event_bus';
import { applyRuntimeConfig, getRuntimeConfigSnapshot, resetRuntimeConfigToFactoryDefaults } from '../../src/shared/runtime_config';
import type { TargetSnapshot } from '../../src/shared/types';

function makeEnemyTarget(id: number, x: number, y: number): TargetSnapshot {
  return {
    id, kind: 'mouse_pike', armorType: 'light', dodgeChancePercent: 0,
    x, y, hoverHeight: 0, hitboxOffsetY: -24, hitboxHeight: 48,
    weakSpotType: 'center', weakSpotOffsetX: 0, weakSpotOffsetY: -24, weakSpotRadius: 12,
    radius: 20, score: 10, hp: 200, maxHp: 200, alive: true, dying: false, burning: false,
    animState: 'move', frameIndex: 0, spriteScale: 1, hitFlashTimer: 0,
  };
}

test('cheat unlock hero skills unlocks all skills without altering hero level or HP', () => {
  resetRuntimeConfigToFactoryDefaults();
  const bus = new EventBus();
  const squad = new SquadManager(bus, 1120, createSquadHero);
  const hero = squad.getSlotLayouts().find((s) => s.heroClass === 'archer');
  assert.ok(hero);
  const before = squad.exportSaveData().heroes[0];
  assert.equal(before.level, 1);
  assert.equal(Boolean(before.allSkillsUnlocked), false);

  bus.emit('squad:unlock_hero_skills', { heroId: before.id });
  const after = squad.exportSaveData().heroes[0];
  assert.equal(after.allSkillsUnlocked, true);
  assert.equal(after.level, before.level);
  assert.equal(after.maxHp, before.maxHp);
  squad.dispose();
});

test('cheat add mercenaries bypasses copper and slot cap, and max slots sets cap to 5', () => {
  resetRuntimeConfigToFactoryDefaults();
  const bus = new EventBus();
  const mercs = new MercenaryManager(bus, () => 0);
  assert.equal(mercs.getSnapshot().maxHired, 1);

  for (let i = 0; i < 6; i++) {
    bus.emit('mercenary:cheat_add', { kind: i === 5 ? 'dark_mage' : 'militia' });
  }
  const snap = mercs.getSnapshot();
  assert.equal(snap.hired.length, 6);
  const darkMage = snap.hired.find((h) => h.kind === 'dark_mage');
  assert.ok(darkMage);
  assert.equal(darkMage.damage, 0);
  assert.notDeepEqual(
    { x: snap.hired[0].x, y: snap.hired[0].y },
    { x: snap.hired[5].x, y: snap.hired[5].y }
  );

  bus.emit('mercenary:cheat_max_slots', {});
  assert.equal(mercs.getSnapshot().maxHired, 5);
  assert.equal(mercs.getSnapshot().shopSlotCount, 5);
  mercs.dispose();
});

test('swordman and paladin normal attacks obey configured maxTargets', () => {
  resetRuntimeConfigToFactoryDefaults();
  const cfg = getRuntimeConfigSnapshot();
  cfg.swordman.skills.shoot.maxTargets = 2;
  cfg.paladin.skills.shoot.maxTargets = 1;
  applyRuntimeConfig(cfg);

  const bus = new EventBus();
  const hits: number[] = [];
  bus.on('combat:projectile_hit', (p) => hits.push(p.targetId));
  const targets = [
    makeEnemyTarget(1, 510, 400),
    makeEnemyTarget(2, 518, 400),
    makeEnemyTarget(3, 526, 400),
    makeEnemyTarget(4, 534, 400),
  ];

  const s = createHeroActorState({
    id: 'sw_1', heroClass: 'swordman', slotId: 'melee_0', spawnX: 500, groundY: 400,
    facing: 1, maxHp: 200, expBase: 100, spriteScale: 0.56, cooldowns: {},
  });
  s.state = 'shoot';
  s.activeTargets = targets;
  executeSwordmanMeleeHit(bus, s, 90);
  assert.equal(hits.length, 2);

  hits.length = 0;
  executePaladinSkillRelease({
    bus, id: 'pal_1', x: 500, groundY: 400, facing: 1,
    activeTargets: targets, personalDamageRank: 0, buffs: new HeroBuffTracker(),
    clampX: (x) => x, setX: () => {}, applySelfShield: () => {},
  }, 'shoot');
  assert.equal(hits.length, 1);
  resetRuntimeConfigToFactoryDefaults();
});

test('monk heal and shield match baseDamage 1:1 and zero-damage slow deals no HP loss', () => {
  resetRuntimeConfigToFactoryDefaults();
  const cfg = getRuntimeConfigSnapshot();
  assert.equal(cfg.monk.skills.monk_heal_single.damagePercent, 100);
  assert.equal(cfg.monk.skills.monk_heal_single.damage, cfg.monk.baseDamage);
  assert.equal(cfg.monk.skills.monk_shield_single.damagePercent, 100);
  assert.equal(cfg.monk.skills.monk_shield_single.damage, cfg.monk.baseDamage);

  const actor = createEnemyActorFromData(99, 300, 400, cfg.monsters.mouse_pike, {});
  const startHp = actor.hp;
  const died = applyHitToEnemyActor(actor, { damage: 0, slowPercent: 30, slowDuration: 2.5 });
  assert.equal(died, false);
  assert.equal(actor.hp, startHp);
  assert.equal(actor.slowPercent, 30);
  assert.equal(actor.hitFlashTimer, 0);
});
