import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, readJson, readSrc } from './helpers/test_context.mjs';

const REGULAR_ENEMIES = [
  'mouse_pike', 'goblin', 'cat_shot', 'bird', 'monkey_thrower',
  'slime', 'white_bear', 'monkey_bomb', 'dragon_baby', 'bird_big',
];
const BOSSES = ['slime_boss', 'ghost_blade'];

function validateMonstersAndBosses() {
  for (const boss of BOSSES) {
    assert.equal(fs.existsSync(path.join(ROOT, 'src/features/enemies', boss)), false);
    assert.equal(fs.existsSync(path.join(ROOT, 'src/features/bosses', boss, 'stats.json')), true);
  }
  assert.equal(fs.existsSync(path.join(ROOT, 'src/features/bosses/boss_manager.ts')), true);

  const expectedTierAndHp = {
    mouse_pike: [1, 10],
    slime: [2, 12],
    cat_shot: [2, 12],
    goblin: [3, 14],
    monkey_thrower: [3, 14],
    monkey_bomb: [4, 17],
    bird: [4, 17],
    dragon_baby: [5, 20],
    white_bear: [6, 24],
    bird_big: [7, 29],
  };
  for (const [kind, [expectedTier, expectedHp]] of Object.entries(expectedTierAndHp)) {
    const s = readJson(`src/features/enemies/${kind}/stats.json`);
    assert.equal(s.tier, expectedTier);
    assert.equal(s.maxHp, expectedHp);
    assert.equal(s.weakSpotType, 'front');
  }
  const goblinStats = readJson('src/features/enemies/goblin/stats.json');
  assert.equal(goblinStats.spriteScale, 0.2);
  assert.ok(goblinStats.stealthDuration > 0 && goblinStats.stealthCooldown > 0);

  for (const [boss, expectedHp] of Object.entries({ slime_boss: 150, ghost_blade: 255 })) {
    const s = readJson(`src/features/bosses/${boss}/stats.json`);
    assert.equal(s.maxHp, expectedHp);
    assert.equal(s.damage, 10);
  }
  const slimeBossStats = readJson('src/features/bosses/slime_boss/stats.json');
  const ghostBladeStats = readJson('src/features/bosses/ghost_blade/stats.json');
  const combatStats = readJson('src/features/combat/stats.json');
  assert.equal(slimeBossStats.attackRangeX, undefined);
  assert.ok(ghostBladeStats.hitboxOffsetY + ghostBladeStats.hitboxHeight + ghostBladeStats.radius + combatStats.projectiles.arrow.hitRadius >= 98);
  assert.equal(readJson('src/features/bosses/slime_boss/animations.json').attack.releaseFrame, 2);
  assert.equal(readJson('src/features/bosses/ghost_blade/animations.json').attack.releaseFrame, 3);

  const monkeyBombStats = readJson('src/features/enemies/monkey_bomb/stats.json');
  const monkeyThrowerStats = readJson('src/features/enemies/monkey_thrower/stats.json');
  const birdStats = readJson('src/features/enemies/bird/stats.json');
  const birdBigStats = readJson('src/features/enemies/bird_big/stats.json');
  const catShotStats = readJson('src/features/enemies/cat_shot/stats.json');
  const dragonBabyStats = readJson('src/features/enemies/dragon_baby/stats.json');
  assert.ok(monkeyBombStats.suicideBomb === true && monkeyBombStats.attackRangeX === undefined && monkeyBombStats.leapDistance > 0);
  assert.ok(birdBigStats.hoverHeight > birdStats.hoverHeight && birdBigStats.maxHp > birdStats.maxHp);
  assert.ok(catShotStats.attackRangeX > monkeyThrowerStats.attackRangeX && catShotStats.projectileType === 'pellet');
  assert.ok(dragonBabyStats.hoverHeight > 0 && dragonBabyStats.hoverHeight < 60 && dragonBabyStats.projectileType === 'fireball');

  const actorUpdaterSrc = [
    readSrc('src/shared/actor/actor_updater.ts'),
    readSrc('src/shared/actor/actor_status.ts'),
    readSrc('src/shared/actor/actor_combat_motion.ts'),
  ].join('\n');
  const actorTypesSrc = readSrc('src/shared/actor/actor_types.ts');
  const enemyMgrSrc =
    readSrc('src/features/enemies/enemy_manager.ts') +
    '\n' +
    readSrc('src/features/enemies/enemy_combat_bridge.ts');
  const enemyRendererSrc = readSrc('src/features/enemies/enemy_renderer.ts') + '\n' + readSrc('src/shared/actor/actor_status_renderer.ts');
  const bossRendererSrc = readSrc('src/features/bosses/boss_renderer.ts');
  assert.ok(
    actorUpdaterSrc.includes("if (actor.animState !== 'attack')") &&
      actorUpdaterSrc.includes('applyEnemyActorSlow') &&
      actorUpdaterSrc.includes('applyEnemyActorFreeze') &&
      actorUpdaterSrc.includes('freezeTimer') &&
      actorUpdaterSrc.includes('actor.stealthed') &&
      actorUpdaterSrc.includes('actor.suicideBomb') &&
      actorUpdaterSrc.includes('triggerSuicideExplosion') &&
      actorTypesSrc.includes('actor.spriteScale = s.spriteScale') &&
      enemyMgrSrc.includes('if (!enemy.suicideBomb)') &&
      (enemyRendererSrc.includes('enemy.frozen') || enemyRendererSrc.includes('target.frozen')) &&
      !enemyRendererSrc.includes('weakSpotOffsetX') &&
      !bossRendererSrc.includes('weakSpotOffsetX')
  );
}

function validateStageAndSquadRules() {
  const levelStats = readJson('src/features/levels/stats.json');
  const squadStats = readJson('src/features/squad/stats.json');
  const squadMgrSrc = readSrc('src/features/squad/squad_manager.ts');
  const squadSlotsSrc = readSrc('src/features/squad/squad_slots.ts');
  const squadPassivesSrc = readSrc('src/features/squad/squad_passives.ts');
  const squadRoutingSrc = readSrc('src/features/squad/squad_defense_routing.ts');
  const squadMonkSrc = readSrc('src/features/squad/squad_monk_ai.ts');
  const stagePopupsSrc = readSrc('src/features/levels/stage_popups.ts');
  const stageHeroOverlaysSrc = readSrc('src/features/levels/stage_hero_overlays.ts');
  const stageHudBarsSrc = readSrc('src/features/levels/stage_hud_bars.ts');

  assert.equal(levelStats.progression.totalMaps, 40);
  assert.equal(levelStats.progression.fixedPhasesPerMap, 3);
  assert.equal(levelStats.progression.castleMaxHp, 50);
  assert.equal(levelStats.progression.heroReviveSeconds, 10);
  assert.equal(levelStats.progression.showUnselectedHeroInfo, true);
  assert.ok(
    levelStats.barricadeX > squadStats.slots.ground_1.x &&
      squadStats.slots.tower.x < levelStats.barricadeX &&
      squadStats.slots.tower.x < levelStats.targetDummy.stopX
  );
  assert.ok(stagePopupsSrc.includes("color: isWeakSpot ? '#f97316'") && !stagePopupsSrc.includes('x1.5 -'));
  assert.ok(stageHeroOverlaysSrc.includes('showUnselectedHeroInfo') && stageHudBarsSrc.includes('drawHeroBuffIcons'));

  assert.equal(squadStats.maxGroundTeammates, 4);
  assert.equal(squadStats.maxMeleeTeammates, 2);
  assert.equal(squadStats.maxWallTeammates, 1);
  assert.equal(squadStats.slots.melee_0.meleeOnly, true);
  assert.equal(squadStats.slots.wall.monkOnly, true);
  assert.deepEqual(Object.keys(squadStats.teamPassives), [
    'cook',
    'insurance',
    'rich',
    'heal',
    'shield',
    'focus',
    'defender',
    'threat',
    'reflect',
  ]);

  const applyHeroDmgSlice = squadRoutingSrc.slice(squadRoutingSrc.indexOf('export function applyHeroDamage('), squadRoutingSrc.indexOf('export function damageCastle('));
  const damageCastleSlice = squadRoutingSrc.slice(squadRoutingSrc.indexOf('export function damageCastle('), squadRoutingSrc.indexOf('export function routeEnemyAttack('));
  const monkExecSlice = squadMonkSrc.slice(squadMonkSrc.indexOf('export function executeMonkSupportSkill('));
  assert.equal(applyHeroDmgSlice.includes('Insurance'), false);
  assert.ok(damageCastleSlice.includes('Insurance') && damageCastleSlice.includes('economy:add_copper'));
  assert.ok(monkExecSlice.includes("nonMonk.filter((entry) => entry.slotId !== 'tower')") && monkExecSlice.includes("entry.hero.heroClass !== 'monk'"));
  const heroFactorySrc = readSrc('src/core/hero_factory.ts');
  assert.ok(
    squadMgrSrc.includes("this.setSlot('ground_0', 'archer', false)") &&
      !squadMgrSrc.includes("this.setSlot('tower',") &&
      squadPassivesSrc.includes('shield: 0') &&
      heroFactorySrc.includes('MagePlayer') &&
      squadSlotsSrc.includes('LANE_SLOT_IDS: readonly HeroSlotId[] = [...GROUND_SLOT_IDS, ...MELEE_SLOT_IDS]')
  );
  assert.ok((readSrc('src/shared/runtime_config/defaults.ts') + '\n' + readSrc('src/shared/runtime_config/normalize.ts')).includes("prevRevision < 2 && kind === 'goblin' && m.spriteScale > 0.5"));
  for (const kind of REGULAR_ENEMIES) {
    const s = readJson(`src/features/enemies/${kind}/stats.json`);
    assert.ok(s.armorType && s.damageType);
  }
}

export function runEnemiesAndStagesTests() {
  validateMonstersAndBosses();
  validateStageAndSquadRules();
}
