import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const SPRITES_DIR = path.join(ROOT, 'src', 'features', 'player', 'sprites');
const ANIM_JSON = path.join(ROOT, 'src', 'features', 'player', 'animations.json');

const animationsData = JSON.parse(fs.readFileSync(ANIM_JSON, 'utf8'));

// 1. Validate every player animation clip and frame file
const frameFilePattern = /^[a-z0-9_]+_\d{2}\.png$/;
let frameCount = 0;

for (const [clipName, clip] of Object.entries(animationsData.animations)) {
  assert.ok(clip.frames.length > 0, `Clip ${clipName} must have frames`);
  assert.ok(clip.fps > 0, `Clip ${clipName} must have positive fps`);

  clip.frames.forEach((frame, idx) => {
    assert.match(frame.file, frameFilePattern, `Invalid frame filename ${frame.file}`);
    assert.ok(
      frame.file.endsWith(`_${String(idx).padStart(2, '0')}.png`),
      `Frame ${frame.file} must end with _${String(idx).padStart(2, '0')}.png`
    );
    const fullPath = path.join(SPRITES_DIR, frame.file);
    assert.ok(fs.existsSync(fullPath), `Missing sprite file ${fullPath}`);
    assert.ok(frame.width > 0 && frame.height > 0, `Invalid dimensions for ${frame.file}`);
    frameCount++;
  });
}

// 2. Validate projectile & impact frames
for (const [projName, proj] of Object.entries(animationsData.projectiles)) {
  for (const frame of proj.frames) {
    assert.match(frame.file, frameFilePattern, `Invalid projectile filename ${frame.file}`);
    assert.ok(fs.existsSync(path.join(SPRITES_DIR, frame.file)), `Missing projectile ${frame.file}`);
    frameCount++;
  }
  for (const extraKey of ['muzzleFlash', 'impactFrames', 'rainFrames']) {
    const val = proj[extraKey];
    if (!val) continue;
    const list = Array.isArray(val) ? val : [val];
    for (const f of list) {
      assert.match(f.file, frameFilePattern, `Invalid effect filename ${f.file}`);
      assert.ok(fs.existsSync(path.join(SPRITES_DIR, f.file)), `Missing effect ${f.file}`);
      frameCount++;
    }
  }
  assert.ok(projName.length > 0);
}

// 3. Validate data-driven stats.json files & player 100 HP / 10 baseDamage scaling
for (const feature of ['player', 'combat', 'levels']) {
  const statsPath = path.join(ROOT, 'src', 'features', feature, 'stats.json');
  assert.ok(fs.existsSync(statsPath), `Missing ${statsPath}`);
  const parsed = JSON.parse(fs.readFileSync(statsPath, 'utf8'));
  assert.equal(typeof parsed, 'object');
}

const playerStats = JSON.parse(
  fs.readFileSync(path.join(ROOT, 'src', 'features', 'player', 'stats.json'), 'utf8')
);
const levelStats = JSON.parse(
  fs.readFileSync(path.join(ROOT, 'src', 'features', 'levels', 'stats.json'), 'utf8')
);
assert.equal(playerStats.maxHp, 100, 'Main HP must be 100');
assert.equal(playerStats.baseDamage, 10, 'Main baseDamage must be 10');
assert.equal(playerStats.skills.shoot.damage, 10, 'Main normal shot must deal 10 base damage');
for (const [skillName, skill] of Object.entries(playerStats.skills)) {
  assert.ok(typeof skill.damagePercent === 'number' && skill.damagePercent > 0, `${skillName} must define damagePercent`);
  assert.equal(
    skill.damage,
    Math.round((playerStats.baseDamage * skill.damagePercent) / 100),
    `${skillName} damage must match baseDamage * damagePercent / 100`
  );
}

assert.equal(playerStats.facing, -1, 'Archer must face left (-1)');
assert.ok(
  levelStats.playerSpawnX > levelStats.width * 0.6,
  'Archer must spawn on the right side of the stage'
);
assert.ok(
  levelStats.laneBottomY > levelStats.laneTopY + 150,
  'Stage must have a wide 2.5D lane corridor'
);
assert.ok(
  levelStats.playerSpawnY > levelStats.laneTopY && levelStats.playerSpawnY < levelStats.laneBottomY,
  'Archer must stand centered vertically inside the wide lane'
);

// 4. Validate regular enemies folder & boss folder separation
const REGULAR_ENEMIES = ['mouse_pike', 'goblin', 'bird', 'monkey_thrower', 'slime', 'white_bear'];
const BOSSES = ['slime_boss', 'ghost_blade'];

for (const boss of BOSSES) {
  assert.equal(
    fs.existsSync(path.join(ROOT, 'src', 'features', 'enemies', boss)),
    false,
    `${boss} must be moved out of src/features/enemies`
  );
  assert.equal(
    fs.existsSync(path.join(ROOT, 'src', 'features', 'bosses', boss, 'stats.json')),
    true,
    `${boss} must reside inside src/features/bosses`
  );
}
assert.equal(
  fs.existsSync(path.join(ROOT, 'src', 'features', 'bosses', 'boss_manager.ts')),
  true,
  'Missing dedicated boss_manager.ts'
);

function validateSprites(baseFolder, kind) {
  const animPath = path.join(ROOT, 'src', 'features', baseFolder, kind, 'animations.json');
  const anim = JSON.parse(fs.readFileSync(animPath, 'utf8'));
  assert.equal(anim.jump, undefined, `${kind} must not have a jump animation`);
  for (const stateName of ['move', 'attack', 'hurt']) {
    const clip = anim[stateName];
    assert.ok(clip && clip.frames.length > 0, `${kind} missing ${stateName} frames`);
    clip.frames.forEach((entry, idx) => {
      const file = typeof entry === 'string' ? entry : entry.file;
      assert.match(file, frameFilePattern, `Invalid frame ${file}`);
      assert.ok(file.endsWith(`_${String(idx).padStart(2, '0')}.png`));
      const fullPath = path.join(ROOT, 'src', 'features', baseFolder, kind, 'sprites', file);
      assert.ok(fs.existsSync(fullPath), `Missing sprite ${fullPath}`);
      frameCount++;
    });
  }
  if (anim.death) {
    anim.death.frames.forEach((entry, idx) => {
      const file = typeof entry === 'string' ? entry : entry.file;
      assert.ok(file.endsWith(`_${String(idx).padStart(2, '0')}.png`));
      assert.ok(fs.existsSync(path.join(ROOT, 'src', 'features', baseFolder, kind, 'sprites', file)));
      frameCount++;
    });
  }
}

for (const kind of REGULAR_ENEMIES) validateSprites('enemies', kind);
for (const kind of BOSSES) validateSprites('bosses', kind);

assert.ok(
  fs.existsSync(path.join(ROOT, 'src', 'features', 'enemies', 'monkey_thrower', 'sprites', 'projectile_stone_00.png')),
  'Missing monkey projectile_stone_00.png'
);
frameCount++;

// 5. Validate regular monster compound HP progression (+20% per tier from previous tier, base 10 HP) & damage === 1
const expectedHpByTier = {
  mouse_pike: 10,
  goblin: 12,
  bird: 14,
  monkey_thrower: 17,
  slime: 20,
  white_bear: 24,
};
for (const [kind, expectedHp] of Object.entries(expectedHpByTier)) {
  const s = JSON.parse(
    fs.readFileSync(path.join(ROOT, 'src', 'features', 'enemies', kind, 'stats.json'), 'utf8')
  );
  assert.equal(s.maxHp, expectedHp, `${kind} HP must be ${expectedHp}`);
  assert.equal(s.damage, 1, `${kind} damage must be 1`);
  assert.equal(s.weakSpotType, 'front', `${kind} weakSpotType must be front`);
  assert.ok(s.weakSpotOffsetX > 0, `${kind} weakSpot must be placed on the front side facing the archer`);
  assert.ok(s.weakSpotRadius > 0 && s.weakSpotOffsetY > 0);
}

// 6. Validate bosses (slime_boss base = 150 HP, tier 1 ghost_blade = 150*1.5 + 1*30 = 255 HP, damage 10)
const expectedBossHp = {
  slime_boss: 150,
  ghost_blade: 255,
};
for (const boss of BOSSES) {
  const s = JSON.parse(
    fs.readFileSync(path.join(ROOT, 'src', 'features', 'bosses', boss, 'stats.json'), 'utf8')
  );
  assert.equal(s.maxHp, expectedBossHp[boss], `${boss} HP must be ${expectedBossHp[boss]}`);
  assert.equal(s.damage, 10, `${boss} damage must be 10`);
  assert.equal(s.weakSpotType, 'front', `${boss} weakSpotType must be front`);
  assert.ok(s.weakSpotOffsetX > 0, `${boss} weakSpot must be placed on the front side facing the archer`);
}

const slimeBossStats = JSON.parse(
  fs.readFileSync(path.join(ROOT, 'src', 'features', 'bosses', 'slime_boss', 'stats.json'), 'utf8')
);
const ghostBladeStats = JSON.parse(
  fs.readFileSync(path.join(ROOT, 'src', 'features', 'bosses', 'ghost_blade', 'stats.json'), 'utf8')
);
const combatStats = JSON.parse(
  fs.readFileSync(path.join(ROOT, 'src', 'features', 'combat', 'stats.json'), 'utf8')
);
const gunnerStats = JSON.parse(
  fs.readFileSync(path.join(ROOT, 'src', 'features', 'player', 'gunner_stats.json'), 'utf8')
);
const squadStats = JSON.parse(
  fs.readFileSync(path.join(ROOT, 'src', 'features', 'squad', 'stats.json'), 'utf8')
);

assert.equal(combatStats.projectiles.arrow.pierce, 2, 'Bow arrow must pierce 2 targets');
assert.equal(combatStats.projectiles.wind_volley.pierce, 1, 'Wind volley arrows must not pierce (disappear on first hit)');
assert.equal(playerStats.skills.skill_wind_volley.pelletCount, 5, 'Archer Skill 4 must fire 5 separate arrows');
assert.ok(
  fs.readFileSync(path.join(ROOT, 'src', 'shared', 'runtime_config', 'defaults.ts'), 'utf8').includes('base.projectiles.wind_volley.pierce = 1'),
  'runtime_config defaults must force wind_volley pierce = 1 even with legacy localStorage'
);
assert.ok(
  fs.readFileSync(path.join(ROOT, 'src', 'features', 'combat', 'combat.ts'), 'utf8').includes("payload.projectileType === 'wind_volley' ? 1"),
  'CombatSystem must force wind_volley pierceLeft = 1'
);
assert.equal(combatStats.projectiles.fire_phoenix.hitRadius, 42, 'Fire phoenix hit radius must be enlarged (42)');
assert.equal(combatStats.projectiles.fire_phoenix.splashRadius, 144, 'Fire phoenix splash radius must be enlarged (144)');
assert.equal(slimeBossStats.attackRangeX, undefined, 'Slime Boss must be melee-only');

// Archer -30% fire rate check (0.65 / 0.70 = 0.93s)
assert.equal(playerStats.attackCooldown, 0.93, 'Archer attack speed reduced by 30%');
assert.equal(playerStats.skills.shoot.cooldown, 0.93);

// Gunner stats & 5 skills check
assert.equal(gunnerStats.baseDamage, 4, 'Gunner base damage must be 4');
assert.equal(gunnerStats.attackCooldown, 0.2, 'Gunner attack speed reduced by 30% (0.14 / 0.7 = 0.2s)');
assert.equal(gunnerStats.skills.shoot.cooldown, 0.2);
assert.equal(gunnerStats.magSize, 30, 'Gunner magazine must hold 30 rounds');
assert.equal(gunnerStats.reloadTime, 4.0, 'Gunner reload must take 4 seconds');
assert.equal(gunnerStats.usesAmmo, true);
assert.equal(combatStats.projectiles.gun_pierce_small.pierce, 99, 'Skill 1 small round pierces all targets');
assert.ok(combatStats.projectiles.bazooka_rocket.splashRadius >= 100, 'Skill 2 bazooka has large blast radius');
assert.ok(combatStats.projectiles.shotgun_pellet.knockbackX > 0, 'Skill 3 shotgun knocks enemies back');
assert.ok(combatStats.projectiles.flamethrower_flame.dotDps > 0, 'Skill 4 flamethrower deals burn DOT');
assert.equal(combatStats.projectiles.grenade.fuseSeconds, 1.0, 'Skill 5 grenades detonate after 1s');
assert.equal(gunnerStats.skills.gun_grenade_trio.grenadeCount, 3, 'Skill 5 throws 3 grenades');

// Verify Ghost Blade tall vertical capsule hitbox covers head (~96px above ground Y) and boots
const ghostHitBottom = ghostBladeStats.hitboxOffsetY;
const ghostHitTop = ghostHitBottom + ghostBladeStats.hitboxHeight;
const ghostTopReach = ghostHitTop + ghostBladeStats.radius + combatStats.projectiles.arrow.hitRadius;
assert.ok(ghostTopReach >= 98, 'Ghost Blade hitbox must cover shots aimed at its head/helmet');
assert.ok(ghostHitBottom - ghostBladeStats.radius <= 5, 'Ghost Blade hitbox must reach down to its boots');

const slimeBossAnim = JSON.parse(
  fs.readFileSync(path.join(ROOT, 'src', 'features', 'bosses', 'slime_boss', 'animations.json'), 'utf8')
);
const ghostBladeAnim = JSON.parse(
  fs.readFileSync(path.join(ROOT, 'src', 'features', 'bosses', 'ghost_blade', 'animations.json'), 'utf8')
);
assert.equal(slimeBossAnim.attack.releaseFrame, 2, 'Slime Boss attack must trigger VFX on slam frame 2');
assert.equal(ghostBladeAnim.attack.releaseFrame, 3, 'Ghost Blade attack must trigger VFX on slash frame 3');

// 7. Validate score formula, boss HP scaling, fixed 3-phase split, 3s break, squad slots, and passives
const scoreOf = (s) => s.maxHp + s.damage * 10;
const regularScores = REGULAR_ENEMIES.map((kind) => {
  const s = JSON.parse(
    fs.readFileSync(path.join(ROOT, 'src', 'features', 'enemies', kind, 'stats.json'), 'utf8')
  );
  return { kind, score: scoreOf(s) };
});
for (let i = 1; i < regularScores.length; i++) {
  assert.ok(
    regularScores[i].score > regularScores[i - 1].score,
    `${regularScores[i].kind} score must exceed ${regularScores[i - 1].kind}`
  );
}
assert.equal(scoreOf(slimeBossStats), 250);
assert.equal(scoreOf(ghostBladeStats), 355);

assert.equal(levelStats.progression.totalMaps, 20);
assert.equal(levelStats.progression.mapGrowthPercent, 20);
assert.equal(levelStats.progression.fixedPhasesPerMap, 3);
assert.equal(levelStats.progression.phaseBreakSeconds, 3);
assert.equal(levelStats.progression.dropChance, 0.05);
assert.equal(playerStats.expBase, 100);
assert.equal(playerStats.expGrowthPercent, 10);

const getFixed3PhasesForMap = (mapNum) => {
  const total = Math.round(20 * (1 + (mapNum - 1) * 0.2));
  const base = Math.floor(total / 3);
  const rem = total % 3;
  const phases = [0, 1, 2].map((i) => base + (i < rem ? 1 : 0));
  return { total, phases };
};
assert.deepEqual(getFixed3PhasesForMap(1), { total: 20, phases: [7, 7, 6] });
assert.deepEqual(getFixed3PhasesForMap(2), { total: 24, phases: [8, 8, 8] });
assert.deepEqual(getFixed3PhasesForMap(3), { total: 28, phases: [10, 9, 9] });
assert.deepEqual(getFixed3PhasesForMap(10), { total: 56, phases: [19, 19, 18] });
assert.deepEqual(getFixed3PhasesForMap(20), { total: 96, phases: [32, 32, 32] });

const actionBarSrc = fs.readFileSync(path.join(ROOT, 'src', 'ui', 'action_bar.tsx'), 'utf8');
assert.equal(actionBarSrc.includes("action: 'shoot'"), false, 'ActionBar must omit J normal attack label');
assert.equal(actionBarSrc.includes("action: 'quick_shot'"), false, 'ActionBar must omit Q quick shot label');

// Squad slots & passives verification
assert.equal(squadStats.maxGroundTeammates, 4);
assert.equal(squadStats.maxTowerTeammates, 1);
assert.equal(squadStats.slots.tower.isTower, true);
assert.deepEqual(Object.keys(squadStats.teamPassives), ['cook', 'insurance', 'rich', 'heal', 'shield']);
assert.deepEqual(Object.keys(squadStats.personalPassives), ['damage', 'speed', 'reloading', 'ammo']);
assert.equal(squadStats.personalPassives.reloading.ammoOnly, true);
assert.equal(squadStats.personalPassives.ammo.ammoOnly, true);

const projRendererSrc = fs.readFileSync(
  path.join(ROOT, 'src', 'features', 'combat', 'projectile_renderer.ts'),
  'utf8'
);
assert.ok(projRendererSrc.includes('beamLength = 1550'), 'Light beam must render past screen edge (>= 1550px)');

// 8. Validate all sliced Gunner sprites, projectiles, and explosion frames
const GUNNER_SPRITES_DIR = path.join(ROOT, 'src', 'features', 'player', 'gunner_sprites');
const gunnerAnimationsData = JSON.parse(
  fs.readFileSync(path.join(ROOT, 'src', 'features', 'player', 'gunner_animations.json'), 'utf8')
);
for (const clipName of [
  'idle',
  'move',
  'shoot',
  'reload',
  'hurt',
  'death',
  'gun_pierce_recoil',
  'gun_bazooka',
  'gun_shotgun',
  'gun_flamethrower',
  'gun_grenade_trio',
]) {
  const clip = gunnerAnimationsData.animations[clipName];
  assert.ok(clip && clip.frames.length > 0, `Gunner missing clip ${clipName}`);
  clip.frames.forEach((frame, idx) => {
    assert.match(frame.file, frameFilePattern, `Invalid Gunner filename ${frame.file}`);
    assert.ok(frame.file.endsWith(`_${String(idx).padStart(2, '0')}.png`));
    assert.ok(
      fs.existsSync(path.join(GUNNER_SPRITES_DIR, frame.file)),
      `Missing Gunner sprite ${frame.file}`
    );
    frameCount++;
  });
}

for (const [projKey, proj] of Object.entries(gunnerAnimationsData.projectiles)) {
  for (const frame of [...proj.frames, ...(proj.impactFrames ?? [])]) {
    assert.match(frame.file, frameFilePattern, `Invalid Gunner projectile ${frame.file}`);
    assert.ok(
      fs.existsSync(path.join(GUNNER_SPRITES_DIR, frame.file)),
      `Missing Gunner projectile ${frame.file}`
    );
    frameCount++;
  }
  assert.ok(projKey.length > 0);
}

const archerSrc = fs.readFileSync(path.join(ROOT, 'src', 'features', 'player', 'player.ts'), 'utf8');
const gunnerSrc = fs.readFileSync(path.join(ROOT, 'src', 'features', 'player', 'gunner.ts'), 'utf8');
assert.ok(archerSrc.includes('readySkills[Math.floor(Math.random() * readySkills.length)]'));
assert.ok(gunnerSrc.includes('pickRandomReadySkill'));

// 9. Validate orange crit popup (without x1.5 text), doubled flame color intensity, and live Settings editor
const defenseStageSrc = fs.readFileSync(
  path.join(ROOT, 'src', 'features', 'levels', 'defense_stage.ts'),
  'utf8'
);
assert.equal(defenseStageSrc.includes('x1.5 -'), false, 'Crit popup must omit x1.5 prefix');
assert.ok(
  defenseStageSrc.includes("color: isWeakSpot ? '#f97316'"),
  'Crit popup must display orange #f97316 damage text'
);
assert.ok(
  projRendererSrc.includes('rgba(220, 38, 38,'),
  'Gunner flamethrower must render deep saturated crimson-orange flame'
);
assert.ok(
  fs.existsSync(path.join(ROOT, 'src', 'shared', 'runtime_config.ts')),
  'Missing src/shared/runtime_config.ts'
);
assert.ok(
  fs.existsSync(path.join(ROOT, 'src', 'ui', 'settings_modal.tsx')),
  'Missing src/ui/settings_modal.tsx'
);

// 10. Validate Gunner audio asset files & AudioEngine wiring
const audioSrc = fs.readFileSync(path.join(ROOT, 'src', 'core', 'audio.ts'), 'utf8');
const audioAssetsSrc = fs.readFileSync(path.join(ROOT, 'src', 'core', 'audio', 'audio_assets.ts'), 'utf8');
for (const mp3File of [
  'machine-gun-sfx_353e9571.mp3',
  'gun-shot_41977b27.mp3',
  'gun-shot-and-echo_cee18db7.mp3',
  'gun-bazooka_053df14f.mp3',
  'shotgun_8eea2e0e.mp3',
  'grenade-launcher_d17c827c.mp3',
  'explosion_0fa67c87.mp3',
  'gun-reload_c1acdf30.mp3',
]) {
  assert.ok(
    fs.existsSync(path.join(ROOT, 'public', 'assets', 'aistudio', mp3File)),
    `Missing audio asset ${mp3File}`
  );
  assert.ok(audioAssetsSrc.includes(mp3File), `AudioEngine assets must reference ${mp3File}`);
}
assert.ok(
  audioSrc.includes('runtimeConfig.gunner.attackCooldown >= 0.2'),
  'AudioEngine must switch normal attack sound at 0.2s threshold'
);

// 11. Validate doubled skill cooldowns (1-4) and 30s ultimate (5)
assert.equal(playerStats.skills.skill_ice_pierce.cooldown, 7.0);
assert.equal(playerStats.skills.skill_ice_rain.cooldown, 10.0);
assert.equal(playerStats.skills.skill_fire_phoenix.cooldown, 12.0);
assert.equal(playerStats.skills.skill_wind_volley.cooldown, 9.0);
assert.equal(playerStats.skills.skill_light_beam.cooldown, 30.0);

assert.equal(gunnerStats.skills.gun_pierce_recoil.cooldown, 6.0);
assert.equal(gunnerStats.skills.gun_bazooka.cooldown, 11.0);
assert.equal(gunnerStats.skills.gun_shotgun.cooldown, 8.4);
assert.equal(gunnerStats.skills.gun_flamethrower.cooldown, 10.0);
assert.equal(gunnerStats.skills.gun_grenade_trio.cooldown, 30.0);

// 12. Validate modular settings tabs/sections & export/import/scaling helpers
const runtimeConfigSrc = fs.readFileSync(
  path.join(ROOT, 'src', 'shared', 'runtime_config.ts'),
  'utf8'
);
const settingsFiles = [
  path.join(ROOT, 'src', 'ui', 'settings_modal.tsx'),
  path.join(ROOT, 'src', 'ui', 'settings', 'settings_inputs.tsx'),
  path.join(ROOT, 'src', 'ui', 'settings', 'settings_footer_section.tsx'),
  path.join(ROOT, 'src', 'ui', 'settings', 'main_heroes_tab.tsx'),
  path.join(ROOT, 'src', 'ui', 'settings', 'skills_tab.tsx'),
  path.join(ROOT, 'src', 'ui', 'settings', 'monsters_tab.tsx'),
  path.join(ROOT, 'src', 'ui', 'settings', 'boss_map_tab.tsx'),
  path.join(ROOT, 'src', 'ui', 'settings', 'sections', 'hero_base_section.tsx'),
  path.join(ROOT, 'src', 'ui', 'settings', 'sections', 'hero_progression_section.tsx'),
  path.join(ROOT, 'src', 'ui', 'settings', 'sections', 'hero_skills_section.tsx'),
  path.join(ROOT, 'src', 'ui', 'settings', 'sections', 'skill_card_section.tsx'),
  path.join(ROOT, 'src', 'ui', 'settings', 'sections', 'monster_scaling_section.tsx'),
  path.join(ROOT, 'src', 'ui', 'settings', 'sections', 'monster_list_section.tsx'),
  path.join(ROOT, 'src', 'ui', 'settings', 'sections', 'boss_scaling_section.tsx'),
  path.join(ROOT, 'src', 'ui', 'settings', 'sections', 'boss_list_section.tsx'),
  path.join(ROOT, 'src', 'ui', 'settings', 'sections', 'map_progression_section.tsx'),
];
for (const filePath of settingsFiles) {
  assert.ok(fs.existsSync(filePath), `Missing settings module ${filePath}`);
}
const footerSrc = fs.readFileSync(
  path.join(ROOT, 'src', 'ui', 'settings', 'settings_footer_section.tsx'),
  'utf8'
);
const monsterScalingSrc = fs.readFileSync(
  path.join(ROOT, 'src', 'ui', 'settings', 'sections', 'monster_scaling_section.tsx'),
  'utf8'
);
const bossScalingSrc = fs.readFileSync(
  path.join(ROOT, 'src', 'ui', 'settings', 'sections', 'boss_scaling_section.tsx'),
  'utf8'
);
assert.ok(runtimeConfigSrc.includes('saveAsDefaultRuntimeConfig'));
assert.ok(runtimeConfigSrc.includes('parseImportedRuntimeConfig'));
assert.ok(runtimeConfigSrc.includes('resetRuntimeConfigToFactoryDefaults'));
assert.ok(runtimeConfigSrc.includes('recalculateMonsterTierHps'));
assert.ok(runtimeConfigSrc.includes('recalculateBossTierHps'));
assert.ok(footerSrc.includes('Lưu file về máy'));
assert.ok(footerSrc.includes('Tải file từ máy'));
assert.ok(footerSrc.includes('Đặt làm mặc định'));
assert.ok(monsterScalingSrc.includes('Máu Base Monster (Tier 1)'));
assert.ok(bossScalingSrc.includes('Máu Base Boss (Tier 1)'));

// 13. Validate default squad starts with only 1 hero and all other slots empty
const squadMgrSrc = fs.readFileSync(
  path.join(ROOT, 'src', 'features', 'squad', 'squad_manager.ts'),
  'utf8'
);
assert.equal(squadMgrSrc.includes("this.setSlot('tower',"), false);
assert.equal(squadMgrSrc.includes("this.setSlot('ground_1',"), false);
assert.ok(squadMgrSrc.includes("this.setSlot('ground_0', 'archer', false)"));

// 14. Validate hero crit stats (Archer 10%, Gunner 3%, Swordman 5%, Crit DMG 150%), removal of weak-spot crit, and clean HUD
const combatSrc = fs.readFileSync(
  path.join(ROOT, 'src', 'features', 'combat', 'combat.ts'),
  'utf8'
);
const enemyRendererSrc = fs.readFileSync(
  path.join(ROOT, 'src', 'features', 'enemies', 'enemy_renderer.ts'),
  'utf8'
);
const bossRendererSrc = fs.readFileSync(
  path.join(ROOT, 'src', 'features', 'bosses', 'boss_renderer.ts'),
  'utf8'
);
assert.equal(combatSrc.includes('getWeakSpotPoint'), false, 'CombatSystem must remove weak-spot crit mechanic');
assert.ok(combatSrc.includes('rollCritDamage'), 'CombatSystem must roll crit chance using hero critChancePercent');
assert.equal(enemyRendererSrc.includes('weakSpotOffsetX'), false, 'Enemy renderer must not draw weak-spot rings');
assert.equal(bossRendererSrc.includes('weakSpotOffsetX'), false, 'Boss renderer must not draw weak-spot rings');
const swordmanStats = JSON.parse(
  fs.readFileSync(path.join(ROOT, 'src', 'features', 'player', 'swordman_stats.json'), 'utf8')
);
assert.equal(playerStats.critChancePercent, 10, 'Archer critChancePercent must be 10');
assert.equal(gunnerStats.critChancePercent, 3, 'Gunner critChancePercent must be 3');
assert.equal(swordmanStats.critChancePercent, 5, 'Swordman critChancePercent must be 5');
assert.equal(playerStats.critDamagePercent, 150, 'Archer critDamagePercent must be 150');
assert.equal(gunnerStats.critDamagePercent, 150, 'Gunner critDamagePercent must be 150');
assert.equal(swordmanStats.critDamagePercent, 150, 'Swordman critDamagePercent must be 150');

const hudSrc = fs.readFileSync(path.join(ROOT, 'src', 'ui', 'hud.tsx'), 'utf8');
assert.equal(hudSrc.includes('Shots '), false, 'HUD must not display Shots counter');
assert.equal(hudSrc.includes('Defeated '), false, 'HUD must not display Defeated counter');
assert.equal(hudSrc.includes('Frame '), false, 'HUD must not display Frame counter');
assert.ok(hudSrc.includes('castleHp'), 'HUD must display Castle HP');

// 15. Validate Castle HP (default 50), lane-based damage routing, and hero 10s/50% auto-revive
assert.equal(levelStats.progression.castleMaxHp, 50, 'Castle default HP must be 50');
assert.equal(levelStats.progression.heroReviveSeconds, 10, 'Hero auto-revive delay must be 10s');
assert.equal(levelStats.progression.heroReviveHpPercent, 50, 'Hero auto-revive HP must be 50%');
assert.ok(
  fs.existsSync(path.join(ROOT, 'src', 'ui', 'settings', 'sections', 'hero_revive_section.tsx')),
  'Missing HeroReviveSection settings file'
);
assert.ok(
  fs.readFileSync(path.join(ROOT, 'src', 'ui', 'settings', 'sections', 'map_progression_section.tsx'), 'utf8').includes('Máu Castle mặc định (HP)'),
  'MapProgressionSection must expose Castle Max HP setting'
);
assert.ok(
  squadMgrSrc.includes('nearestGroundRowIndex') && squadMgrSrc.includes('level:castle_defeated'),
  'SquadManager must route damage by lane and emit castle defeat when Castle HP hits 0'
);

// 16. Validate non-interruptible hero damage & Swordman hero (2x Archer HP, outside-barricade movement, free row switching, melee sprites)
const swordmanSrc = fs.readFileSync(path.join(ROOT, 'src', 'features', 'player', 'swordman.ts'), 'utf8');
for (const [heroName, src] of [
  ['Archer', archerSrc],
  ['Gunner', gunnerSrc],
  ['Swordman', swordmanSrc],
]) {
  const takeDmgSlice = src.slice(src.indexOf('takeDamage('), src.indexOf('private gainExp('));
  assert.equal(
    takeDmgSlice.includes("enterState('hurt'"),
    false,
    `${heroName}.takeDamage must not interrupt active actions with hurt state`
  );
  assert.ok(
    takeDmgSlice.includes('this.hitFlashTimer ='),
    `${heroName}.takeDamage must use hitFlashTimer visual feedback instead of interrupting`
  );
}

assert.equal(
  swordmanStats.maxHp,
  playerStats.maxHp * 2,
  'Swordman maxHp must be exactly 2x Archer maxHp (200)'
);
assert.ok(
  squadStats.swordmanBounds.minX < levelStats.barricadeX,
  'Swordman bounds must allow moving outside the barricade'
);
assert.ok(
  squadStats.swordmanBounds.minY <= squadStats.slots.ground_0.y &&
    squadStats.swordmanBounds.maxY >= squadStats.slots.ground_3.y,
  'Swordman bounds must allow switching freely across all 4 ground rows'
);
assert.ok(
  squadMgrSrc.includes('getGroundBlockers') && squadMgrSrc.includes('snap.groundY'),
  'SquadManager must route damage using live hero groundY and provide Swordman ground blockers'
);

const SWORDMAN_SPRITES_DIR = path.join(ROOT, 'src', 'features', 'player', 'swordman_sprites');
const swordmanAnimationsData = JSON.parse(
  fs.readFileSync(path.join(ROOT, 'src', 'features', 'player', 'swordman_animations.json'), 'utf8')
);
for (const clipName of [
  'idle',
  'move',
  'jump',
  'shoot',
  'hurt',
  'death',
  'sword_fire',
  'sword_tornado',
  'sword_lightning',
  'sword_wave',
  'sword_pillar',
]) {
  const clip = swordmanAnimationsData.animations[clipName];
  assert.ok(clip && clip.frames.length > 0, `Swordman missing clip ${clipName}`);
  clip.frames.forEach((frame, idx) => {
    assert.match(frame.file, frameFilePattern, `Invalid Swordman filename ${frame.file}`);
    assert.ok(frame.file.endsWith(`_${String(idx).padStart(2, '0')}.png`));
    assert.ok(
      fs.existsSync(path.join(SWORDMAN_SPRITES_DIR, frame.file)),
      `Missing Swordman sprite ${frame.file}`
    );
    frameCount++;
  });
}

// 17. Validate 2 outside-the-fence melee-only slots (melee_0, melee_1)
assert.equal(squadStats.maxMeleeTeammates, 2);
assert.equal(squadStats.slots.melee_0.meleeOnly, true);
assert.equal(squadStats.slots.melee_1.meleeOnly, true);
assert.ok(
  squadStats.slots.melee_0.x < levelStats.barricadeX &&
    squadStats.slots.melee_1.x < levelStats.barricadeX,
  'melee_0 and melee_1 must be positioned outside the barricade (x < barricadeX)'
);
assert.ok(
  squadStats.meleeBounds.maxX < levelStats.barricadeX,
  'meleeBounds must keep outside-the-fence slot positions strictly outside the barricade'
);
assert.equal(squadMgrSrc.includes("this.setSlot('melee_0',"), false);
assert.equal(squadMgrSrc.includes("this.setSlot('melee_1',"), false);
assert.ok(
  squadMgrSrc.includes('isHeroAllowedInSlot') && squadMgrSrc.includes('isMeleeHeroClass'),
  'SquadManager must enforce melee-only slot rules via isHeroAllowedInSlot'
);
const squadPanelSrc = fs.readFileSync(path.join(ROOT, 'src', 'ui', 'squad_panel.tsx'), 'utf8');
assert.ok(
  squadPanelSrc.includes('!slot.meleeOnly && <option value="archer">') &&
    squadPanelSrc.includes('!slot.meleeOnly && <option value="gunner">'),
  'SquadPanel must restrict meleeOnly slots from selecting ranged heroes'
);

// 18. Validate rear Castle Wall behind default hero slots, non-interruptible monster attacks, and smooth close-range Swordman pursuit
assert.ok(
  levelStats.barricadeX > squadStats.slots.ground_1.x &&
    levelStats.barricadeX > squadStats.slots.ground_3.x &&
    levelStats.targetDummy.stopX > squadStats.slots.ground_1.x,
  'Castle Wall (barricadeX) and monster Wall stopX must be positioned behind default ground hero slots'
);
const actorUpdaterSrc = fs.readFileSync(
  path.join(ROOT, 'src', 'shared', 'actor', 'actor_updater.ts'),
  'utf8'
);
assert.ok(
  actorUpdaterSrc.includes("if (actor.animState !== 'attack')"),
  'Monster takeHit must not interrupt active attack animations into hurt'
);
assert.ok(
  squadMgrSrc.includes('if (hitsWall)') && squadMgrSrc.includes('if (targetHeroId)'),
  'SquadManager.routeEnemyAttack must route Wall hits to Castle HP and targeted hits to alive heroes'
);
assert.ok(
  swordmanSrc.includes('pursuitTargetId') && swordmanSrc.includes('getCloseEngageDist'),
  'SwordmanPlayer must lock pursuit target with hysteresis and close distance before swinging'
);

// 19. Validate behind-wall/omnidirectional shooting, expanded monster reach, Swordman 60px melee radius + skill knockback, and right-edge Watchtower
assert.ok(
  squadStats.groundBounds.maxX > levelStats.barricadeX &&
    squadStats.swordmanBounds.maxX > levelStats.barricadeX,
  'Ground and Swordman bounds must allow positioning behind the Castle Wall'
);
assert.equal(
  archerSrc.includes('Math.min(this.x - 45') || gunnerSrc.includes('Math.min(this.x - 45'),
  false,
  'Ranged heroes must be able to aim/shoot in any direction (including behind the Wall)'
);
const enemyMgrSrc = fs.readFileSync(path.join(ROOT, 'src', 'features', 'enemies', 'enemy_manager.ts'), 'utf8');
assert.ok(
  enemyMgrSrc.includes('blocker.x < this.stopX + 18'),
  'EnemyManager must protect heroes behind the Castle Wall while engaging heroes in front'
);
assert.ok(
  squadMgrSrc.includes("hero.heroClass === 'swordman' ? 46 : 38"),
  'SquadManager must expose wider monster hitRangeY for ground heroes'
);
assert.equal(swordmanStats.meleeRange, 60, 'Swordman meleeRange must be 60');
const combatStatsJson = JSON.parse(
  fs.readFileSync(path.join(ROOT, 'src', 'features', 'combat', 'stats.json'), 'utf8')
);
for (const k of ['sword_slash', 'sword_fire', 'sword_lightning', 'sword_pillar']) {
  assert.equal(combatStatsJson.projectiles[k].hitRadius, 60, `${k} hitRadius must be 60`);
}
assert.equal(combatStatsJson.projectiles.sword_tornado.hitRadius, 105, 'sword_tornado hitRadius must be enlarged (105)');
assert.equal(combatStatsJson.projectiles.sword_wave.hitRadius, 30, 'sword_wave hitRadius must match 60px diameter (30)');
for (const kbSkill of ['sword_tornado', 'sword_lightning', 'sword_wave', 'sword_pillar']) {
  assert.ok(
    (swordmanStats.skills[kbSkill].knockbackX ?? 0) > 0 &&
      (combatStatsJson.projectiles[kbSkill].knockbackX ?? 0) > 0,
    `Swordman skill ${kbSkill} must have knockbackX > 0`
  );
}
assert.equal(swordmanStats.skills.shoot.knockbackX ?? 0, 0, 'Swordman normal attack must not have knockback');
assert.equal(swordmanStats.skills.sword_fire.knockbackX ?? 0, 0, 'Flame Cleave must not have knockback');
assert.ok(
  squadStats.slots.tower.x > levelStats.barricadeX &&
    squadStats.slots.tower.x > levelStats.targetDummy.stopX,
  'Watchtower must sit to the right behind the Wall so tower heroes can shoot flying enemies standing at the wall'
);

// 20. Validate single-hero HUD focus (prevent Archer/Gunner HUD flickering when Archer is added to tower)
assert.equal(
  archerSrc.includes('private isFocusedHero = true;'),
  false,
  'ArcherPlayer must not default isFocusedHero = true when managed by squad'
);
assert.ok(
  archerSrc.includes('this.isFocusedHero = !managedBySquad;'),
  'ArcherPlayer must initialize isFocusedHero from !managedBySquad'
);
assert.ok(
  squadMgrSrc.includes('hero.setFocused(false)'),
  'SquadManager.setSlot must explicitly keep non-active new heroes unfocused'
);
const appSrc = fs.readFileSync(path.join(ROOT, 'src', 'App.tsx'), 'utf8');
assert.ok(
  appSrc.includes('const activeId = squad.getActiveHeroId();') &&
    appSrc.includes('if (activeId && payload.id !== activeId) return;'),
  'App.tsx must ignore player:state_changed events from non-selected heroes'
);

// 21. Validate modular split files for audio, actor_factory, runtime_config, and types
for (const splitFile of [
  'src/core/audio/audio_assets.ts',
  'src/core/audio/audio_clips.ts',
  'src/core/audio/audio_synth.ts',
  'src/shared/actor/actor_types.ts',
  'src/shared/actor/actor_updater.ts',
  'src/shared/runtime_config/types.ts',
  'src/shared/runtime_config/defaults.ts',
  'src/shared/runtime_config/scaling.ts',
  'src/shared/runtime_config/storage.ts',
  'src/shared/types/hero_types.ts',
  'src/shared/types/enemy_types.ts',
  'src/shared/types/events_types.ts',
]) {
  assert.ok(fs.existsSync(path.join(ROOT, splitFile)), `Missing modular file ${splitFile}`);
}

// 22. Validate killer-only EXP attribution & toggleable Level/HP display for unselected heroes
for (const [name, src] of [
  ['Archer', archerSrc],
  ['Gunner', gunnerSrc],
  ['Swordman', swordmanSrc],
]) {
  assert.ok(
    src.includes('if (killerId !== this.id) return;'),
    `${name} must only gain EXP when killerId matches its own hero id`
  );
}
assert.ok(
  squadMgrSrc.includes('expUiSyncDirty') && squadMgrSrc.includes('level:target_defeated'),
  'SquadManager must sync squad UI whenever a hero earns EXP from a kill'
);
assert.equal(
  levelStats.progression.showUnselectedHeroInfo,
  true,
  'showUnselectedHeroInfo must default to true'
);
const stageRendererSrc = fs.readFileSync(
  path.join(ROOT, 'src', 'features', 'levels', 'stage_renderer.ts'),
  'utf8'
);
assert.ok(
  stageRendererSrc.includes('showUnselectedHeroInfo') &&
    stageRendererSrc.includes('const hpText = `${snap.hp}/${snap.maxHp}`;'),
  'stage_renderer must render level and HP numbers for unselected heroes when enabled'
);
assert.ok(
  fs.existsSync(path.join(ROOT, 'src', 'ui', 'settings', 'sections', 'hero_display_section.tsx')),
  'Missing HeroDisplaySection settings component'
);

// 23. Validate Passive Settings tab, dynamic runtimeConfig.passives, and Insurance on Castle Wall damage only
for (const passiveSettingFile of [
  'src/ui/settings/passives_tab.tsx',
  'src/ui/settings/sections/team_passives_section.tsx',
  'src/ui/settings/sections/personal_passives_section.tsx',
]) {
  assert.ok(fs.existsSync(path.join(ROOT, passiveSettingFile)), `Missing ${passiveSettingFile}`);
}
const settingsModalSrc = fs.readFileSync(
  path.join(ROOT, 'src', 'ui', 'settings_modal.tsx'),
  'utf8'
);
assert.ok(settingsModalSrc.includes("id: 'passives'"), 'SettingsModal must include passives tab');
assert.ok(
  squadMgrSrc.includes('runtimeConfig.passives.team') &&
    squadPanelSrc.includes('runtimeConfig.passives.team'),
  'SquadManager and SquadPanel must read live runtimeConfig.passives settings'
);
const applyHeroDamageSlice = squadMgrSrc.slice(
  squadMgrSrc.indexOf('private applyHeroDamage('),
  squadMgrSrc.indexOf('private damageCastle(')
);
const damageCastleSlice = squadMgrSrc.slice(
  squadMgrSrc.indexOf('private damageCastle('),
  squadMgrSrc.indexOf('private routeEnemyAttack(')
);
assert.equal(
  applyHeroDamageSlice.includes('Insurance'),
  false,
  'Insurance must NOT trigger when individual heroes take damage'
);
assert.ok(
  damageCastleSlice.includes('Insurance') && damageCastleSlice.includes('economy:add_copper'),
  'Insurance must trigger when the Castle Wall takes damage'
);

// 24. Validate Wall Monk support hero sprites, wall slot immunity, and 4 support skills + hero damage buff
const MONK_SPRITES_DIR = path.join(ROOT, 'src', 'features', 'player', 'monk_sprites');
const monkAnimationsData = JSON.parse(
  fs.readFileSync(path.join(ROOT, 'src', 'features', 'player', 'monk_animations.json'), 'utf8')
);
const monkStats = JSON.parse(
  fs.readFileSync(path.join(ROOT, 'src', 'features', 'player', 'monk_stats.json'), 'utf8')
);
for (const clipName of [
  'idle',
  'move',
  'shoot',
  'hurt',
  'death',
  'monk_heal_single',
  'monk_shield_single',
  'monk_buff_damage',
  'monk_heal_all',
]) {
  const clip = monkAnimationsData.animations[clipName];
  assert.ok(clip && clip.frames.length > 0, `Monk missing clip ${clipName}`);
  clip.frames.forEach((frame, idx) => {
    assert.match(frame.file, frameFilePattern, `Invalid Monk filename ${frame.file}`);
    assert.ok(frame.file.endsWith(`_${String(idx).padStart(2, '0')}.png`));
    assert.ok(
      fs.existsSync(path.join(MONK_SPRITES_DIR, frame.file)),
      `Missing Monk sprite ${frame.file}`
    );
    frameCount++;
  });
}
assert.equal(
  monkAnimationsData.sourceSheet,
  'public/assets/aistudio/Monk-B_1f0b5d55.png',
  'Monk sprites must be sliced from Monk-B_1f0b5d55.png'
);
for (const effectSkill of [
  'monk_heal_single',
  'monk_heal_all',
  'monk_shield_single',
  'monk_buff_damage',
]) {
  const effectClip = monkAnimationsData.effects?.[effectSkill];
  assert.ok(effectClip && effectClip.frames.length > 0, `Monk missing effect clip ${effectSkill}`);
  effectClip.frames.forEach((frame, idx) => {
    assert.match(frame.file, frameFilePattern, `Invalid Monk effect filename ${frame.file}`);
    assert.ok(frame.file.endsWith(`_${String(idx).padStart(2, '0')}.png`));
    assert.ok(
      fs.existsSync(path.join(MONK_SPRITES_DIR, frame.file)),
      `Missing Monk effect sprite ${frame.file}`
    );
    frameCount++;
  });
}
assert.ok(
  appSrc.includes('renderMonkSupportEffects'),
  'App.tsx must render Monk support spell VFX on targeted heroes'
);
assert.equal(squadStats.maxWallTeammates, 1);
assert.equal(squadStats.slots.wall.isWall, true);
assert.equal(squadStats.slots.wall.monkOnly, true);
assert.equal(
  squadMgrSrc.includes("LANE_SLOT_IDS: readonly HeroSlotId[] = [...GROUND_SLOT_IDS, ...MELEE_SLOT_IDS]"),
  true,
  'Wall slot must stay excluded from LANE_SLOT_IDS so ground enemies cannot target Monk'
);
const monkSrc = fs.readFileSync(path.join(ROOT, 'src', 'features', 'player', 'monk.ts'), 'utf8');
const monkTakeDmgSlice = monkSrc.slice(monkSrc.indexOf('takeDamage('), monkSrc.indexOf('triggerAction('));
assert.equal(
  monkTakeDmgSlice.includes('this.hp'),
  false,
  'Monk.takeDamage must be a strict no-op so Monk never takes damage'
);
assert.deepEqual(Object.keys(monkStats.skills), [
  'monk_heal_single',
  'monk_shield_single',
  'monk_buff_damage',
  'monk_heal_all',
]);
for (const [name, src] of [
  ['Archer', archerSrc],
  ['Gunner', gunnerSrc],
  ['Swordman', swordmanSrc],
]) {
  assert.ok(
    src.includes('applyDamageBuff(') && src.includes('damageBuffRemaining'),
    `${name} must support Monk damage buff`
  );
}

// 25. Validate 5s Monk shield, 1s/5s team HoT, lingering last-buff VFX, and buff icons beside HP
assert.equal(monkStats.skills.monk_shield_single.buffDuration, 5, 'Monk shield must last 5s');
assert.equal(monkStats.skills.monk_heal_all.buffDuration, 5, 'Monk heal_all HoT must last 5s');
const heroBuffsPath = path.join(ROOT, 'src', 'features', 'player', 'shared', 'hero_buffs.ts');
assert.ok(fs.existsSync(heroBuffsPath), 'Missing shared hero_buffs.ts tracker');
const heroBuffsSrc = fs.readFileSync(heroBuffsPath, 'utf8');
assert.ok(
  heroBuffsSrc.includes('applyTimedShield') &&
    heroBuffsSrc.includes('applyHealOverTime') &&
    heroBuffsSrc.includes('this.buffOrder[this.buffOrder.length - 1]'),
  'HeroBuffTracker must track timed shield, HoT ticks, and last-applied active buff VFX'
);
assert.ok(
  squadMgrSrc.includes('applyTimedShield') && squadMgrSrc.includes('applyHealOverTime'),
  'SquadManager must apply timed shield and team heal-over-time'
);
assert.ok(
  stageRendererSrc.includes('drawHeroBuffIcons') &&
    stageRendererSrc.includes("ctx.fillStyle = '#cbd5e1'") &&
    !stageRendererSrc.includes('+% DMG'),
  'stage_renderer must render buff icons beside HP bar and silver shield overlaid on HP bar'
);
assert.ok(
  appSrc.includes('renderHeroBuffEffects') && appSrc.includes('renderHeroUnderfootBuffEffects'),
  'App.tsx must render underfoot damage buff VFX and lingering active hero buff VFX'
);

const monkSkillExecSlice = squadMgrSrc.slice(
  squadMgrSrc.indexOf('private executeMonkSupportSkill('),
  squadMgrSrc.indexOf('\n  setPosition(')
);
assert.ok(
  monkSkillExecSlice.includes("entry.hero.heroClass !== 'monk'") &&
    !monkSkillExecSlice.includes('nonMonk.length > 0 ? nonMonk : alive') &&
    monkSkillExecSlice.includes('this.pickRandomEntry('),
  'Monk must exclude himself from all support skills and randomly choose single buff targets'
);

// 26. Validate Armor/Damage types & matrix, Swordman 3-hit Skill 4 combo, and 11 Swordman/Archer MP3 audio assets
const VALID_ARMOR_TYPES = new Set(['light', 'medium', 'heavy']);
const VALID_DAMAGE_TYPES = new Set(['slash', 'thrust', 'crush', 'magic']);

for (const [heroName, heroJson] of [
  ['Archer', playerStats],
  ['Gunner', gunnerStats],
  ['Swordman', swordmanStats],
  ['Monk', monkStats],
]) {
  assert.ok(VALID_ARMOR_TYPES.has(heroJson.armorType), `${heroName} must define valid armorType`);
  assert.ok(VALID_DAMAGE_TYPES.has(heroJson.damageType), `${heroName} must define valid damageType`);
  if (heroName !== 'Monk') {
    for (const [skillKey, skill] of Object.entries(heroJson.skills)) {
      assert.ok(
        VALID_DAMAGE_TYPES.has(skill.damageType),
        `${heroName} skill ${skillKey} must define valid damageType`
      );
    }
  }
}

for (const kind of REGULAR_ENEMIES) {
  const s = JSON.parse(
    fs.readFileSync(path.join(ROOT, 'src', 'features', 'enemies', kind, 'stats.json'), 'utf8')
  );
  assert.ok(VALID_ARMOR_TYPES.has(s.armorType), `Monster ${kind} must define valid armorType`);
  assert.ok(VALID_DAMAGE_TYPES.has(s.damageType), `Monster ${kind} must define valid damageType`);
}

for (const boss of BOSSES) {
  const s = JSON.parse(
    fs.readFileSync(path.join(ROOT, 'src', 'features', 'bosses', boss, 'stats.json'), 'utf8')
  );
  assert.ok(VALID_ARMOR_TYPES.has(s.armorType), `Boss ${boss} must define valid armorType`);
  assert.ok(VALID_DAMAGE_TYPES.has(s.damageType), `Boss ${boss} must define valid damageType`);
}

const damageMatrixSrc = fs.readFileSync(
  path.join(ROOT, 'src', 'shared', 'damage_matrix.ts'),
  'utf8'
);
assert.ok(
  damageMatrixSrc.includes('slash: { light: 1.25, medium: 1.0, heavy: 0.75 }') &&
    damageMatrixSrc.includes('thrust: { light: 1.0, medium: 1.25, heavy: 0.75 }') &&
    damageMatrixSrc.includes('crush: { light: 0.75, medium: 1.0, heavy: 1.25 }') &&
    damageMatrixSrc.includes('magic: { light: 1.25, medium: 0.75, heavy: 1.5 }'),
  'ARMOR_DAMAGE_MULTIPLIERS must match the exact 4x3 interaction table'
);

assert.equal(swordmanStats.skills.sword_wave.comboHits, 3, 'Swordman Skill 4 must be a 3-hit combo');
assert.ok(
  swordmanSrc.includes('comboStepFired') &&
    swordmanSrc.includes('getComboReleaseFrames') &&
    swordmanSrc.includes('suppressAudio'),
  'SwordmanPlayer must execute a 3-step melee combo for Skill 4 and suppress duplicate combo SFX'
);
assert.ok(
  combatSrc.includes('sword_combo_slash') && projRendererSrc.includes('sword_combo_slash'),
  'Combat and projectile renderer must support 3-hit sword_combo_slash VFX'
);

for (const mp3File of [
  'sword-chem_59748b05.mp3',
  'sword-attack-flame_38aa6bde.mp3',
  'sword-attack-wind_78374ed8.mp3',
  'hero-skill-attack-thrust_0ece5920.mp3',
  'hero-skill-attack-chem3_76b068cf.mp3',
  'sword-attack-final_13f8ffc5.mp3',
  'arrow-shot_3d8d01e5.mp3',
  'arrow-skill1_4839635c.mp3',
  'arrow-skill2_bae7eef6.mp3',
  'arrow-skill4_5b3fd4fd.mp3',
  'arrow-skill5_8357935b.mp3',
]) {
  assert.ok(
    fs.existsSync(path.join(ROOT, 'public', 'assets', 'aistudio', mp3File)),
    `Missing audio asset ${mp3File}`
  );
  assert.ok(audioAssetsSrc.includes(mp3File), `audio_assets.ts must reference ${mp3File}`);
}
assert.ok(
  audioSrc.includes('!payload.suppressAudio') &&
    audioSrc.includes('SWORDMAN_AUDIO_FILES') &&
    audioSrc.includes('ARCHER_AUDIO_FILES'),
  'AudioEngine must wire Swordman & Archer MP3s and respect suppressAudio'
);

assert.ok(
  fs.existsSync(path.join(ROOT, 'src', 'ui', 'settings', 'sections', 'armor_matrix_section.tsx')),
  'Missing ArmorMatrixSection settings component'
);

// 27. Validate phantom shield fix, Swordman dashDistance & lower volumes, Archer Skill 2 2x width + arrows, and Monk MP3s
assert.ok(
  squadMgrSrc.includes('shield: 0') && squadMgrSrc.includes('getTeamPassiveUpgradeCost'),
  'SquadManager must initialize teamPassives.shield to 0 so heroes never start with a phantom shield'
);
assert.equal(
  squadMgrSrc.includes('shield: 1'),
  false,
  'SquadManager must not initialize teamPassives.shield to 1'
);

assert.equal(
  swordmanStats.skills.sword_lightning.dashDistance,
  72,
  'Swordman Skill 3 must expose configurable dashDistance'
);
assert.ok(
  swordmanSrc.includes('skillConfig.dashDistance') &&
    fs.readFileSync(path.join(ROOT, 'src', 'ui', 'settings', 'sections', 'skill_card_section.tsx'), 'utf8').includes('Chiều dài Dash (px)'),
  'SwordmanPlayer and SkillCardSection must wire dashDistance'
);

assert.equal(combatStatsJson.projectiles.ice_rain.hitRadius, 104, 'Archer Skill 2 hitRadius must be 2x (104)');
assert.equal(playerStats.skills.skill_ice_rain.pelletCount, 5, 'Archer Skill 2 must spawn 5 arrows');
assert.ok(
  archerSrc.includes("this.state === 'skill_ice_rain'") && projRendererSrc.includes("proj.type === 'ice_rain'"),
  'ArcherPlayer and projectile_renderer must spawn and widen Skill 2 multi-arrows'
);

for (const monkMp3 of [
  'holy-healing-spell_80c6fe5e.mp3',
  'monk-buff-shield_e95f020a.mp3',
  'monk-buff-atk_cc1b799d.mp3',
  'monk-buff-heal-all_dbc9764b.mp3',
]) {
  assert.ok(
    fs.existsSync(path.join(ROOT, 'public', 'assets', 'aistudio', monkMp3)),
    `Missing Monk audio asset ${monkMp3}`
  );
  assert.ok(audioAssetsSrc.includes(monkMp3), `audio_assets.ts must reference ${monkMp3}`);
}
assert.ok(
  audioSrc.includes('MONK_AUDIO_FILES') &&
    audioSrc.includes('SWORDMAN_AUDIO_FILES.swordSkill2, 0.26') &&
    audioSrc.includes('SWORDMAN_AUDIO_FILES.swordSkill3, 0.26') &&
    audioSrc.includes('SWORDMAN_AUDIO_FILES.swordSkill4, 0.22'),
  'AudioEngine must wire Monk MP3s and lowered Swordman Skill 2/3/4 volumes'
);

// 28. Validate Gameplay tab split, editable armor matrix, Settings filter/search on all tabs,
// minimal heal-all buff VFX, whole-second skill countdowns, and enlarged Swordman S2 & Archer S3
assert.ok(
  fs.existsSync(path.join(ROOT, 'src', 'ui', 'settings', 'gameplay_tab.tsx')) &&
    fs.existsSync(path.join(ROOT, 'src', 'ui', 'settings', 'settings_filter_bar.tsx')),
  'Missing GameplayTab or SettingsFilterBar component'
);
const updatedSettingsModalSrc = fs.readFileSync(
  path.join(ROOT, 'src', 'ui', 'settings_modal.tsx'),
  'utf8'
);
assert.ok(
  updatedSettingsModalSrc.includes("id: 'gameplay'") &&
    updatedSettingsModalSrc.includes('updateArmorMatrixCell') &&
    updatedSettingsModalSrc.includes('resetArmorMatrix'),
  'SettingsModal must expose Gameplay tab and editable armor matrix handlers'
);
for (const tabFile of [
  'gameplay_tab.tsx',
  'main_heroes_tab.tsx',
  'skills_tab.tsx',
  'passives_tab.tsx',
  'monsters_tab.tsx',
  'boss_map_tab.tsx',
]) {
  const tabSrc = fs.readFileSync(path.join(ROOT, 'src', 'ui', 'settings', tabFile), 'utf8');
  assert.ok(
    tabSrc.includes('SettingsFilterBar'),
    `Settings tab ${tabFile} must include SettingsFilterBar dropdown & search`
  );
}
assert.ok(
  damageMatrixSrc.includes('setActiveArmorMatrix') &&
    fs.readFileSync(path.join(ROOT, 'src', 'ui', 'settings', 'sections', 'armor_matrix_section.tsx'), 'utf8').includes('onUpdateCell'),
  'ArmorMatrixSection and damage_matrix must support editing % multipliers'
);
assert.ok(
  fs.readFileSync(path.join(ROOT, 'src', 'features', 'player', 'monk_renderer.ts'), 'utf8').includes("if (snap.activeVisualBuff === 'monk_heal_all')"),
  'renderHeroBuffEffects must render minimal low-clutter VFX for monk_heal_all'
);
assert.ok(
  fs.readFileSync(path.join(ROOT, 'src', 'ui', 'action_bar.tsx'), 'utf8').includes('${Math.ceil(cd)}s'),
  'ActionBar must render skill countdowns in whole seconds (s)'
);
assert.ok(
  swordmanSrc.includes("this.state === 'sword_tornado'") &&
    projRendererSrc.includes("proj.type === 'fire_phoenix'") &&
    projRendererSrc.includes('36 + progress * 140'),
  'Swordman Skill 2 and Archer Skill 3 must use enlarged AoE and visual scales'
);

// 29. Validate Archer quick_shot removal + Skill 4 30% slow, Gunner crosshair aim + 2/3 range + Skill 1 VFX,
// and Monk heal_all underfoot glow + 4-point star sparkles
assert.equal(playerStats.skills.quick_shot, undefined, 'Archer quick_shot skill must be removed');
assert.equal(playerStats.quickShotCooldown, undefined, 'Archer quickShotCooldown must be removed');
assert.equal(
  fs.readFileSync(path.join(ROOT, 'src', 'core', 'input.ts'), 'utf8').includes('quick_shot'),
  false,
  'InputController must remove KeyQ quick_shot binding'
);
assert.equal(
  playerStats.skills.skill_wind_volley.slowPercent,
  30,
  'Archer Skill 4 must configure 30% slow'
);
assert.equal(
  combatStats.projectiles.wind_volley.slowPercent,
  30,
  'wind_volley projectile must carry 30% slow'
);
const updatedActorUpdaterSrc = fs.readFileSync(path.join(ROOT, 'src', 'shared', 'actor', 'actor_updater.ts'), 'utf8');
assert.ok(
  updatedActorUpdaterSrc.includes('applyEnemyActorSlow') && updatedActorUpdaterSrc.includes('actor.speed * slowMult'),
  'Enemy/Boss actor updater must apply slow multiplier to movement speed'
);
assert.equal(
  combatStats.projectiles.bullet.kind,
  'crosshair',
  'Gunner normal bullet must target crosshair point instead of straight pass-through ray'
);
const updatedGunnerClassSrc = fs.readFileSync(path.join(ROOT, 'src', 'features', 'player', 'gunner.ts'), 'utf8');
assert.ok(
  updatedGunnerClassSrc.includes('this.stageWidth * (2 / 3)') &&
    updatedGunnerClassSrc.includes('clampToNormalRange') &&
    updatedGunnerClassSrc.includes('useAutoLinearBullet'),
  'Gunner must support 2/3 range crosshair aiming and straight auto-fire bullets'
);
assert.ok(
  fs.readFileSync(path.join(ROOT, 'src', 'features', 'combat', 'combat.ts'), 'utf8').includes('muzzle_pierce_rail') &&
    projRendererSrc.includes('pierce_hit_spark') &&
    projRendererSrc.includes('bullet_crosshair_impact'),
  'Combat & ProjectileRenderer must render Gunner Skill 1 rail/hit VFX and crosshair bullet impact'
);
const updatedMonkRendererSrc = fs.readFileSync(path.join(ROOT, 'src', 'features', 'player', 'monk_renderer.ts'), 'utf8');
assert.ok(
  updatedMonkRendererSrc.includes('drawFourPointStar') &&
    updatedMonkRendererSrc.includes("if (snap.activeVisualBuff === 'monk_heal_all')"),
  'MonkRenderer must render underfoot heal_all ground glow and 4-point star sparkles'
);

// 30. Validate Main Hero No-Cooldown mode, Gunner instant crosshair hitscan vs Auto-Fire/unfocused straight shot, and 1/2 Shotgun range
const updatedHudSrc = fs.readFileSync(path.join(ROOT, 'src', 'ui', 'hud.tsx'), 'utf8');
const updatedAppSrc = fs.readFileSync(path.join(ROOT, 'src', 'App.tsx'), 'utf8');
const updatedEventsSrc = fs.readFileSync(
  path.join(ROOT, 'src', 'shared', 'types', 'events_types.ts'),
  'utf8'
);
assert.ok(
  updatedEventsSrc.includes("'input:toggle_no_cooldown'") &&
    updatedHudSrc.includes('No CD:') &&
    updatedAppSrc.includes('handleToggleNoCooldown'),
  'HUD, App, and EventBus must expose Main Hero No-Cooldown toggle'
);
for (const [heroName, src] of [
  ['Archer', fs.readFileSync(path.join(ROOT, 'src', 'features', 'player', 'player.ts'), 'utf8')],
  ['Gunner', updatedGunnerClassSrc],
  ['Swordman', fs.readFileSync(path.join(ROOT, 'src', 'features', 'player', 'swordman.ts'), 'utf8')],
  ['Monk', fs.readFileSync(path.join(ROOT, 'src', 'features', 'player', 'monk.ts'), 'utf8')],
]) {
  assert.ok(
    src.includes("'input:toggle_no_cooldown'") && src.includes('this.noCooldown && this.isFocusedHero'),
    `${heroName} must enforce No-Cooldown mode only while focused as main hero`
  );
}
const updatedCombatSrc = fs.readFileSync(path.join(ROOT, 'src', 'features', 'combat', 'combat.ts'), 'utf8');
assert.ok(
  updatedCombatSrc.includes('resolveCrosshairHit') &&
    updatedCombatSrc.includes('if (payload.useLinearBullet)') &&
    updatedCombatSrc.includes('if (candidates.length === 0) return;'),
  'CombatSystem must resolve manual crosshair shots as instant hitscan (impact VFX only on enemy hit) and linear bullets when useLinearBullet is true'
);
assert.ok(
  updatedGunnerClassSrc.includes('this.autoFire || !this.isFocusedHero || aimMode === \'auto\''),
  'Gunner must fire straight linear auto-fire bullets when Auto-Fire is ON or Gunner is not focused'
);
assert.equal(
  combatStats.projectiles.shotgun_pellet.lifetime,
  0.36,
  'Shotgun pellet lifetime must be halved to 0.36 (1/2 range)'
);

console.log(`All checks passed (${frameCount} sprite frame references verified).`);
