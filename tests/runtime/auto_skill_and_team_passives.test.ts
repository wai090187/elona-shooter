import assert from 'node:assert/strict';
import test from 'node:test';
import { createSquadHero } from '../../src/core/hero_factory';
import { BossManager } from '../../src/features/bosses/boss_manager';
import { EnemyManager } from '../../src/features/enemies/enemy_manager';
import { computeAutoSkillFailChancePercent, tryAutoSkillWithFallback } from '../../src/features/player/shared/hero_auto_skill';
import { createHeroActorState } from '../../src/features/player/shared/hero_actor_state';
import { routeEnemyAttack } from '../../src/features/squad/squad_defense_routing';
import { SquadManager } from '../../src/features/squad/squad_manager';
import { EventBus } from '../../src/shared/event_bus';
import { runtimeConfig } from '../../src/shared/runtime_config';

test('Auto-skill misfires by configured % (50% default), is reduced by Focus, and falls back to normal attack', () => {
  const prevFail = runtimeConfig.progression.autoSkillFailChancePercent;
  try {
    runtimeConfig.progression.autoSkillFailChancePercent = 50;
    assert.equal(computeAutoSkillFailChancePercent(0), 50);
    assert.equal(computeAutoSkillFailChancePercent(4), 30);
    assert.equal(computeAutoSkillFailChancePercent(10), 0);

    runtimeConfig.progression.autoSkillFailChancePercent = 80;
    assert.equal(computeAutoSkillFailChancePercent(2), 70);

    runtimeConfig.progression.autoSkillFailChancePercent = 50;
    const state = createHeroActorState({
      id: 'archer_1',
      heroClass: 'archer',
      slotId: 'ground_0',
      spawnX: 900,
      groundY: 420,
      facing: -1,
      maxHp: 100,
      expBase: 100,
      spriteScale: 0.25,
      isFocusedHero: false,
      cooldowns: { shoot: 0, skill_ice_pierce: 0 },
    });
    state.cooldowns.shoot = 0;
    state.cooldowns.skill_ice_pierce = 0;

    let skillCast = 0;
    let shootCast = 0;
    tryAutoSkillWithFallback({
      s: state,
      readySkills: ['skill_ice_pierce'],
      skillsCfg: runtimeConfig.archer.skills,
      canShoot: true,
      onTriggerSkill: () => { skillCast++; },
      onTriggerShoot: () => { shootCast++; },
      rng: () => 0.2,
    });
    assert.equal(skillCast, 0);
    assert.equal(shootCast, 1);
    assert.ok(state.cooldowns.skill_ice_pierce > 0);

    state.cooldowns.skill_ice_pierce = 0;
    tryAutoSkillWithFallback({
      s: state,
      readySkills: ['skill_ice_pierce'],
      skillsCfg: runtimeConfig.archer.skills,
      canShoot: true,
      onTriggerSkill: () => { skillCast++; },
      onTriggerShoot: () => { shootCast++; },
      rng: () => 0.8,
    });
    assert.equal(skillCast, 1);
  } finally {
    runtimeConfig.progression.autoSkillFailChancePercent = prevFail;
  }
});

test('Defender evades wall damage, Reflect damages attacking enemy/boss only on wall hits, and Threat slows monsters', () => {
  const bus = new EventBus();
  const enemyMgr = new EnemyManager(bus, 800, 900, 420);
  const bossMgr = new BossManager(bus, 800);

  bus.emit('level:spawn_enemy', { kind: 'mouse_pike', x: 100, y: 420 });
  const baseStart = enemyMgr.getEnemies()[0].x;
  enemyMgr.update(0.5);
  const baseDist = enemyMgr.getEnemies()[0].x - baseStart;

  bus.emit('squad:updated', {
    heroes: [], activeHeroId: '',
    teamPassives: { cook: 1, insurance: 1, rich: 1, heal: 1, shield: 0, focus: 0, defender: 10, threat: 6, reflect: 5 },
    nightsCleared: 0, expMultiplier: 1, coinMultiplier: 1, unlockedHeroes: ['archer'], pendingSkillOffers: [],
  });
  const slowStart = enemyMgr.getEnemies()[0].x;
  enemyMgr.update(0.5);
  const slowDist = enemyMgr.getEnemies()[0].x - slowStart;
  assert.ok(Math.abs(slowDist - baseDist * 0.7) < 0.05);

  const enemy = enemyMgr.getEnemies()[0];
  let blockedCount = 0;
  let castleHp = 50;
  bus.on('level:castle_blocked', () => { blockedCount++; });

  routeEnemyAttack({
    bus,
    heroes: new Map(),
    slotPositions: new Map(),
    getHeroById: () => undefined,
    castleHp,
    castleMaxHp: 50,
    insuranceRank: 1,
    defenderRank: 10,
    reflectRank: 5,
    rng: () => 0.1,
    payload: { attackerId: enemy.id, damage: 10, hitsWall: true },
    onHeroDamaged: () => undefined,
    onCastleDamaged: (hp) => { castleHp = hp; },
  });
  assert.equal(blockedCount, 1);
  assert.equal(castleHp, 50);
  assert.equal(enemyMgr.getEnemies()[0].hp, enemy.hp - 5);

  bus.emit('level:spawn_boss', { kind: 'slime_boss', x: 100, y: 420 });
  const boss = bossMgr.getBosses()[0];
  bus.emit('combat:wall_reflect_hit', { targetId: boss.id, damage: 7 });
  assert.equal(bossMgr.getBosses()[0].hp, boss.hp - 7);

  enemyMgr.dispose();
  bossMgr.dispose();
});

test('Non-selected heroes automatically pick a random skill on Lv 11+ while selected hero gets purchase offer', () => {
  const bus = new EventBus();
  const squad = new SquadManager(bus, 1120, createSquadHero);
  let copper = 100;
  bus.on('economy:add_copper', ({ amount }) => { copper += amount; });

  bus.emit('level:phase_started', { mapNumber: 2, phaseIndex: 1 });
  const swordman = squad.getAllSnapshots().find((h) => h.heroClass === 'swordman');
  const archer = squad.getAllSnapshots().find((h) => h.heroClass === 'archer');
  assert.ok(swordman && archer);
  assert.equal(squad.getActiveHeroId(), archer.id);

  let autoPickedEventCount = 0;
  bus.on('squad:auto_skill_picked', ({ heroId }) => {
    if (heroId === swordman.id) autoPickedEventCount++;
  });

  for (let i = 0; i < 60 && (squad.getAllSnapshots().find((h) => h.id === swordman.id)?.level ?? 1) < 11; i++) {
    bus.emit('level:target_defeated', { id: i + 1, kind: 'goblin', score: 500, killerId: swordman.id, x: 400, y: 400, totalDefeated: i + 1 });
  }
  assert.ok((squad.getAllSnapshots().find((h) => h.id === swordman.id)?.level ?? 0) >= 11);
  assert.equal(squad.getPendingSkillOffers().length, 0);
  assert.ok(autoPickedEventCount >= 1);
  assert.equal(copper, 100);

  for (let i = 0; i < 60 && (squad.getAllSnapshots().find((h) => h.id === archer.id)?.level ?? 1) < 11; i++) {
    bus.emit('level:target_defeated', { id: 100 + i, kind: 'goblin', score: 500, killerId: archer.id, x: 400, y: 400, totalDefeated: 100 + i });
  }
  assert.ok(squad.getPendingSkillOffers().some((o) => o.heroId === archer.id));
  squad.dispose();
});
