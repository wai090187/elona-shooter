import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, readJson, readSrc } from './helpers/test_context.mjs';

const VALID_ARMOR_TYPES = new Set(['light', 'medium', 'heavy']);
const VALID_DAMAGE_TYPES = new Set(['slash', 'thrust', 'crush', 'magic']);

function validateHeroStatsAndSkills(
  playerStats,
  gunnerStats,
  swordmanStats,
  monkStats,
  mageStats,
  paladinStats,
  combatStats
) {
  assert.equal(playerStats.maxHp, 100);
  assert.equal(playerStats.baseDamage, 10);
  assert.equal(playerStats.skills.shoot.damage, 10);
  assert.equal(playerStats.facing, -1);
  assert.equal(playerStats.attackCooldown, 0.93);
  assert.equal(playerStats.skills.shoot.cooldown, 0.93);
  assert.equal(playerStats.skills.skill_wind_volley.pelletCount, 5);
  assert.equal(playerStats.skills.skill_wind_volley.slowPercent, 30);
  assert.equal(playerStats.skills.quick_shot, undefined);
  assert.equal(playerStats.quickShotCooldown, undefined);
  for (const [skillName, skill] of Object.entries(playerStats.skills)) {
    assert.ok(typeof skill.damagePercent === 'number' && skill.damagePercent > 0);
    assert.equal(skill.damage, Math.round((playerStats.baseDamage * skill.damagePercent) / 100), skillName);
  }

  assert.equal(gunnerStats.baseDamage, 4);
  assert.equal(gunnerStats.attackCooldown, 0.2);
  assert.equal(gunnerStats.magSize, 30);
  assert.equal(gunnerStats.reloadTime, 4.0);
  assert.equal(gunnerStats.usesAmmo, true);
  assert.equal(gunnerStats.skills.gun_grenade_trio.grenadeCount, 3);
  assert.equal(swordmanStats.maxHp, playerStats.maxHp * 2);
  assert.equal(swordmanStats.meleeRange, 76);
  assert.equal(swordmanStats.skills.sword_wave.comboHits, 3);
  assert.equal(swordmanStats.skills.sword_lightning.dashDistance, 72);
  assert.equal(swordmanStats.skills.shoot.knockbackX ?? 0, 0);
  assert.equal(swordmanStats.skills.sword_fire.knockbackX ?? 0, 0);

  assert.equal(playerStats.critChancePercent, 10);
  assert.equal(gunnerStats.critChancePercent, 3);
  assert.equal(swordmanStats.critChancePercent, 5);
  assert.equal(playerStats.critDamagePercent, 150);
  assert.equal(gunnerStats.critDamagePercent, 150);
  assert.equal(swordmanStats.critDamagePercent, 150);

  assert.equal(playerStats.skills.skill_ice_pierce.cooldown, 7.0);
  assert.equal(playerStats.skills.skill_ice_rain.cooldown, 10.0);
  assert.equal(playerStats.skills.skill_fire_phoenix.cooldown, 12.0);
  assert.equal(playerStats.skills.skill_wind_volley.cooldown, 9.0);
  assert.equal(playerStats.skills.skill_light_beam.cooldown, 30.0);
  assert.equal(gunnerStats.skills.gun_pierce_recoil.cooldown, 6.0);
  assert.equal(gunnerStats.skills.gun_grenade_trio.hotkey, '2');
  assert.equal(gunnerStats.skills.gun_grenade_trio.cooldown, 30.0);
  assert.equal(gunnerStats.skills.gun_shotgun.cooldown, 8.4);
  assert.equal(gunnerStats.skills.gun_flamethrower.cooldown, 10.0);
  assert.equal(gunnerStats.skills.gun_gravity_cannon.hotkey, '5');
  assert.equal(gunnerStats.skills.gun_gravity_cannon.castTime, 2.0);
  assert.equal(gunnerStats.skills.gun_gravity_cannon.cooldown, 24.0);

  assert.deepEqual(Object.keys(monkStats.skills), ['monk_heal_single', 'monk_shield_single', 'monk_buff_damage', 'monk_heal_all', 'monk_revive']);
  assert.equal(monkStats.skills.monk_shield_single.buffDuration, 5);
  assert.equal(monkStats.skills.monk_heal_all.buffDuration, 5);

  assert.equal(mageStats.skills.mage_lightning_chain.castTime, 1);
  assert.equal(mageStats.skills.mage_lightning_chain.chainCount, 5);
  assert.equal(mageStats.skills.mage_frozen.castTime, 1.5);
  assert.equal(mageStats.skills.mage_frozen.freezeDuration, 2);
  assert.equal(mageStats.skills.mage_flame.castTime, 1);
  assert.equal(mageStats.skills.mage_lightning_strike.castTime, 2);

  assert.equal(paladinStats.maxHp, 240);
  assert.equal(paladinStats.baseDamage, 14);
  assert.equal(paladinStats.meleeRange, 62);
  assert.deepEqual(Object.keys(paladinStats.skills), [
    'shoot',
    'pala_earth_wave',
    'pala_shield',
    'pala_shield_bash',
    'pala_holy_jump',
    'pala_immortal',
  ]);
  assert.equal(paladinStats.skills.shoot.stunDuration, 0.5);
  assert.equal(paladinStats.skills.pala_shield_bash.stunDuration, 2);
  assert.equal(paladinStats.skills.pala_holy_jump.stunDuration, 1);
  assert.equal(paladinStats.skills.pala_immortal.buffDuration, 4);

  for (const [heroName, heroJson] of [
    ['Archer', playerStats],
    ['Gunner', gunnerStats],
    ['Swordman', swordmanStats],
    ['Monk', monkStats],
    ['Mage', mageStats],
    ['Paladin', paladinStats],
  ]) {
    assert.ok(VALID_ARMOR_TYPES.has(heroJson.armorType), heroName);
    assert.ok(VALID_DAMAGE_TYPES.has(heroJson.damageType), heroName);
    if (typeof heroJson.attackCooldown === 'number' && heroJson.skills.shoot) {
      assert.equal(heroJson.skills.shoot.cooldown, heroJson.attackCooldown, `${heroName} shoot cooldown`);
    }
    if (heroName !== 'Monk') {
      for (const [skillName, skill] of Object.entries(heroJson.skills)) {
        assert.ok(VALID_DAMAGE_TYPES.has(skill.damageType), `${heroName}.${skillName}`);
        if (typeof skill.damagePercent === 'number') {
          assert.equal(
            skill.damage,
            Math.round((heroJson.baseDamage * skill.damagePercent) / 100),
            `${heroName}.${skillName} derived damage`
          );
        }
        if (skill.projectileType) {
          assert.ok(
            combatStats.projectiles[skill.projectileType],
            `${heroName}.${skillName} missing combat projectile ${skill.projectileType}`
          );
        }
      }
    }
  }
  assert.ok(playerStats.normalRange >= 80 && gunnerStats.normalRange >= 80 && mageStats.normalRange >= 80);
  for (const projKey of ['arrow', 'ice_pierce', 'ice_rain', 'fire_phoenix', 'wind_volley', 'light_beam', 'bullet', 'gun_pierce_small', 'bazooka_rocket', 'shotgun_pellet', 'flamethrower_flame', 'grenade', 'mage_bolt']) {
    assert.ok(typeof combatStats.projectiles[projKey].maxRange === 'number' && combatStats.projectiles[projKey].maxRange > 0);
  }
  for (const palaKey of [
    'pala_normal',
    'pala_earth_wave',
    'pala_shield',
    'pala_shield_bash',
    'pala_holy_jump',
    'pala_immortal',
  ]) {
    assert.ok(combatStats.projectiles[palaKey], `Missing combat projectile ${palaKey}`);
  }
}

function validateCombatAndHeroBehavior(combatStats) {
  assert.equal(combatStats.projectiles.arrow.pierce, 2);
  assert.equal(combatStats.projectiles.wind_volley.pierce, 1);
  assert.equal(combatStats.projectiles.fire_phoenix.hitRadius, 42);
  assert.equal(combatStats.projectiles.fire_phoenix.splashRadius, 144);
  assert.equal(combatStats.projectiles.ice_rain.hitRadius, 104);
  assert.equal(combatStats.projectiles.gun_pierce_small.pierce, 99);
  assert.ok(combatStats.projectiles.bazooka_rocket.splashRadius >= 100);
  assert.ok(combatStats.projectiles.shotgun_pellet.knockbackX > 0);
  assert.ok(combatStats.projectiles.flamethrower_flame.dotDps > 0);
  assert.equal(combatStats.projectiles.grenade.fuseSeconds, 1.0);
  assert.equal(combatStats.projectiles.bullet.kind, 'crosshair');
  assert.equal(combatStats.projectiles.shotgun_pellet.lifetime, 0.36);
  assert.equal(combatStats.projectiles.wind_volley.slowPercent, 30);
  assert.ok((combatStats.projectiles.mage_bolt.splashRadius ?? 0) > 0);

  const sharedEventSrc = readSrc('src/features/player/shared/hero_event_bindings.ts');
  const sharedSnapshotSrc = readSrc('src/features/player/shared/hero_state_snapshots.ts');
  const sharedCoreSrc = sharedEventSrc + '\n' + sharedSnapshotSrc + '\n' + readSrc('src/features/player/shared/hero_actor_state.ts');
  const archerSrc = readSrc('src/features/player/player.ts') + '\n' + readSrc('src/features/player/archer_combat.ts') + '\n' + sharedCoreSrc;
  const gunnerSrc = readSrc('src/features/player/gunner.ts') + '\n' + readSrc('src/features/player/gunner_combat.ts') + '\n' + sharedCoreSrc;
  const swordmanSrc = readSrc('src/features/player/swordman.ts') + '\n' + readSrc('src/features/player/swordman_combat.ts') + '\n' + sharedCoreSrc;
  const monkSrc = readSrc('src/features/player/monk.ts') + '\n' + sharedCoreSrc;
  const mageSrc = readSrc('src/features/player/mage.ts') + '\n' + readSrc('src/features/player/mage_combat.ts') + '\n' + sharedCoreSrc;
  const paladinSrc = readSrc('src/features/player/paladin.ts') + '\n' + sharedCoreSrc;
  const paladinSkillsSrc =
    readSrc('src/features/player/paladin_skills.ts') +
    '\n' +
    readSrc('src/features/player/paladin_skill_effects.ts');
  const paladinFxSrc = readSrc('src/features/combat/paladin_fx_renderer.ts');
  const squadMonkSrc = readSrc('src/features/squad/squad_monk_ai.ts');
  const actorUpdaterSrc =
    readSrc('src/shared/actor/actor_updater.ts') + '\n' + readSrc('src/shared/actor/actor_status.ts');
  const combatSrc = [
    readSrc('src/features/combat/combat.ts'),
    readSrc('src/features/combat/combat_geometry.ts'),
    readSrc('src/features/combat/combat_hit_emitter.ts'),
    readSrc('src/features/combat/combat_instant_skills.ts'),
    readSrc('src/features/combat/combat_chain_skill.ts'),
    readSrc('src/features/combat/combat_aoe_skills.ts'),
    readSrc('src/features/combat/combat_projectile_factory.ts'),
    readSrc('src/features/combat/combat_skill_spawner.ts'),
    readSrc('src/features/combat/combat_projectile_updater.ts'),
    readSrc('src/features/combat/combat_linear_updater.ts'),
    readSrc('src/features/combat/combat_zone_updater.ts'),
  ].join('\n');
  const projRendererSrc = [
    readSrc('src/features/combat/projectile_renderer.ts'),
    readSrc('src/features/combat/archer_sword_projectile_renderer.ts'),
    readSrc('src/features/combat/gunner_projectile_renderer.ts'),
    readSrc('src/features/combat/gunner_heavy_fx_renderer.ts'),
    readSrc('src/features/combat/sword_fx_renderer.ts'),
    readSrc('src/features/combat/boss_fx_renderer.ts'),
    readSrc('src/features/combat/boss_ghost_fx_renderer.ts'),
    readSrc('src/features/combat/combat_burst_fx_renderer.ts'),
    readSrc('src/features/combat/combat_explosion_fx_renderer.ts'),
  ].join('\n');
  const mageFxSrc = [
    readSrc('src/features/combat/mage_fx_renderer.ts'),
    readSrc('src/features/combat/mage_flame_carpet_renderer.ts'),
    readSrc('src/features/combat/mage_impact_fx_renderer.ts'),
    readSrc('src/features/combat/mage_strike_fx_renderer.ts'),
  ].join('\n');

  for (const [heroName, src] of [['Archer', archerSrc], ['Gunner', gunnerSrc], ['Swordman', swordmanSrc], ['Paladin', paladinSrc]]) {
    const takeDmgSlice = src.slice(src.indexOf('takeDamage('), src.indexOf('private gainExp('));
    assert.equal(takeDmgSlice.includes("enterState('hurt'"), false, `${heroName} takeDamage`);
    assert.ok(takeDmgSlice.includes('this.s.hitFlashTimer =') || takeDmgSlice.includes('this.hitFlashTimer ='), `${heroName} hitFlashTimer`);
    assert.ok(src.includes('applyDamageBuff(') && src.includes('damageBuffRemaining'));
  }
  for (const [heroName, src] of [['Archer', archerSrc], ['Gunner', gunnerSrc], ['Swordman', swordmanSrc], ['Monk', monkSrc], ['Mage', mageSrc], ['Paladin', paladinSrc]]) {
    assert.ok(src.includes('if (killerId !== h.heroId) return;') || src.includes('if (killerId !== this.id) return;') || heroName === 'Monk');
    assert.ok(src.includes("'input:toggle_no_cooldown'") && (src.includes('this.s.noCooldown && this.s.isFocusedHero') || src.includes('this.noCooldown && this.isFocusedHero')));
    assert.ok(src.includes('isSkillEnabled(') && src.includes('setSkillEnabled('));
  }
  assert.equal(archerSrc.includes('private isFocusedHero = true;'), false);
  assert.ok((archerSrc.includes('isFocusedHero: focused') || archerSrc.includes('this.isFocusedHero = !managedBySquad;')) && archerSrc.includes('getNormalRange()'));
  assert.equal(archerSrc.includes('Math.min(this.x - 45') || gunnerSrc.includes('Math.min(this.x - 45'), false);
  assert.ok((gunnerSrc.includes('this.stageWidth * (2 / 3)') || gunnerSrc.includes('stageWidth * (2 / 3)')) && gunnerSrc.includes('useAutoLinearBullet'));
  assert.ok(swordmanSrc.includes('comboStepFired') && swordmanSrc.includes('pursuitTargetId') && swordmanSrc.includes('skillConfig.dashDistance'));
  assert.ok(
    mageSrc.includes('castRemaining') &&
      mageSrc.includes('castTotal') &&
      mageSrc.includes('isGroundOnlyMageSkill') &&
      mageSrc.includes('clampToGroundLaneY')
  );
  assert.ok(
    paladinSkillsSrc.includes('applyDamageReduction') &&
      paladinSkillsSrc.includes('applyInvulnerable') &&
      paladinSkillsSrc.includes("target.armorType === 'heavy'") &&
      paladinSkillsSrc.includes('.slice(0, 3)') &&
      paladinSkillsSrc.includes('pala_holy_jump_land') &&
      paladinFxSrc.includes('pala_earth_wave')
  );
  assert.equal(monkSrc.slice(monkSrc.indexOf('takeDamage('), monkSrc.indexOf('triggerAction(')).includes('this.hp'), false);
  assert.ok(
    monkSrc.indexOf("'monk_heal_single'") < monkSrc.indexOf("'monk_heal_all'") &&
      squadMonkSrc.includes("skill === 'monk_heal_single'") &&
      squadMonkSrc.includes('entry.snap.hp < entry.snap.maxHp')
  );
  assert.ok(
    readSrc('src/features/player/shared/hero_buffs.ts').includes('applyTimedShield') &&
      readSrc('src/features/player/shared/hero_buffs.ts').includes('applyInvulnerable') &&
      actorUpdaterSrc.includes('applyEnemyActorStun') &&
      actorUpdaterSrc.includes('actor.stunTimer > 0')
  );

  assert.equal(combatSrc.includes('getWeakSpotPoint'), false);
  assert.ok(
    combatSrc.includes('rollCritDamage') &&
      combatSrc.includes('resolveCrosshairHit') &&
      combatSrc.includes('exceededRange') &&
      combatSrc.includes("proj.type === 'mage_bolt'") &&
      combatSrc.includes("stat.kind === 'chain'") &&
      combatSrc.includes("stat.kind === 'ground_zone'") &&
      combatSrc.includes("stat.kind === 'aoe_burst'") &&
      combatSrc.includes('isAirborneTarget') &&
      combatSrc.includes('waveOffsets = [0, -75, 75, -40, 40]') &&
      combatSrc.includes('Math.floor(proj.damage / 5)') &&
      combatSrc.includes('Math.abs(target.x - waveX)') &&
      combatStats.projectiles.mage_lightning_strike.lifetime >= 1.25 &&
      projRendererSrc.includes('beamLength = 1550') &&
      projRendererSrc.includes('sword_combo_slash') &&
      projRendererSrc.includes('renderPaladinProjectile') &&
      projRendererSrc.includes('renderPaladinEffect') &&
      mageFxSrc.includes('mage_flame') &&
      mageFxSrc.includes('mage_lightning_chain') &&
      mageFxSrc.includes('spriteScale * 1.7') &&
      mageFxSrc.includes('spriteScale * 1.9') &&
      mageFxSrc.includes('skyTopY')
  );
  const damageMatrixSrc = readSrc('src/shared/damage_matrix.ts');
  assert.ok(damageMatrixSrc.includes('slash: { light: 1.25, medium: 1.0, heavy: 0.75 }') && damageMatrixSrc.includes('setActiveArmorMatrix'));
  assert.ok(fs.existsSync(path.join(ROOT, 'src/features/combat/damage_tracker.ts')));
}

export function runHeroesAndCombatTests() {
  validateHeroStatsAndSkills(
    readJson('src/features/player/stats.json'),
    readJson('src/features/player/gunner_stats.json'),
    readJson('src/features/player/swordman_stats.json'),
    readJson('src/features/player/monk_stats.json'),
    readJson('src/features/player/mage_stats.json'),
    readJson('src/features/player/paladin_stats.json'),
    readJson('src/features/combat/stats.json')
  );
  validateCombatAndHeroBehavior(readJson('src/features/combat/stats.json'));
}
