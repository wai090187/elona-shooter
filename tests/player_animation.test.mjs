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

// 5. Validate regular monster HP progression (+10% per tier from 10 HP) & damage === 1
const expectedHpByTier = {
  mouse_pike: 10,
  goblin: 11,
  bird: 12,
  monkey_thrower: 13,
  slime: 14,
  white_bear: 15,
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

// 6. Validate bosses (slime_boss base = 100 HP, tier 1 ghost_blade = 100*1.5 + 1*30 = 180 HP, damage 10)
const expectedBossHp = {
  slime_boss: 100,
  ghost_blade: 180,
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
assert.equal(combatStats.projectiles.wind_volley.pierce, 2, 'Wind volley must pierce 2 targets');
assert.equal(combatStats.projectiles.fire_phoenix.splashRadius, 96, 'Fire phoenix splash radius must be 1.5x (96)');
assert.equal(slimeBossStats.attackRangeX, undefined, 'Slime Boss must be melee-only');

// Archer -30% fire rate check (0.65 / 0.70 = 0.93s)
assert.equal(playerStats.attackCooldown, 0.93, 'Archer attack speed reduced by 30%');
assert.equal(playerStats.skills.shoot.cooldown, 0.93);

// Gunner stats & 5 skills check
assert.equal(gunnerStats.baseDamage, 5, 'Gunner base damage must be 5');
assert.equal(gunnerStats.magSize, 30, 'Gunner magazine must hold 30 rounds');
assert.equal(gunnerStats.reloadTime, 2.0, 'Gunner reload must take 2 seconds');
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
assert.equal(scoreOf(slimeBossStats), 200);
assert.equal(scoreOf(ghostBladeStats), 280);

assert.equal(levelStats.progression.totalMaps, 20);
assert.equal(levelStats.progression.fixedPhasesPerMap, 3);
assert.equal(levelStats.progression.phaseBreakSeconds, 3);
assert.equal(levelStats.progression.dropChance, 0.05);
assert.equal(playerStats.expBase, 100);
assert.equal(playerStats.expGrowthPercent, 10);

const getFixed3PhasesForMap = (mapNum) => {
  const total = Math.round(20 * (1 + (mapNum - 1) * 0.1));
  const base = Math.floor(total / 3);
  const rem = total % 3;
  const phases = [0, 1, 2].map((i) => base + (i < rem ? 1 : 0));
  return { total, phases };
};
assert.deepEqual(getFixed3PhasesForMap(1), { total: 20, phases: [7, 7, 6] });
assert.deepEqual(getFixed3PhasesForMap(2), { total: 22, phases: [8, 7, 7] });
assert.deepEqual(getFixed3PhasesForMap(3), { total: 24, phases: [8, 8, 8] });
assert.deepEqual(getFixed3PhasesForMap(10), { total: 38, phases: [13, 13, 12] });
assert.deepEqual(getFixed3PhasesForMap(20), { total: 58, phases: [20, 19, 19] });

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

console.log(`All checks passed (${frameCount} sprite frame references verified).`);
