import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const SPRITES_DIR = path.join(ROOT, 'src', 'features', 'player', 'sprites');
const ANIM_JSON = path.join(ROOT, 'src', 'features', 'player', 'animations.json');

const animationsData = JSON.parse(fs.readFileSync(ANIM_JSON, 'utf8'));

// 1. Validate every animation clip and frame file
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

// 3. Validate data-driven stats.json files
for (const feature of ['player', 'combat', 'levels']) {
  const statsPath = path.join(ROOT, 'src', 'features', feature, 'stats.json');
  assert.ok(fs.existsSync(statsPath), `Missing ${statsPath}`);
  const parsed = JSON.parse(fs.readFileSync(statsPath, 'utf8'));
  assert.equal(typeof parsed, 'object');
}

// 4. Validate player faces left (-1) and spawns on the right side
const playerStats = JSON.parse(
  fs.readFileSync(path.join(ROOT, 'src', 'features', 'player', 'stats.json'), 'utf8')
);
const levelStats = JSON.parse(
  fs.readFileSync(path.join(ROOT, 'src', 'features', 'levels', 'stats.json'), 'utf8')
);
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

// 5. Validate Goblin & Slime feature folders (no jump animations, two-digit filenames, relative stats)
const goblinStats = JSON.parse(
  fs.readFileSync(path.join(ROOT, 'src', 'features', 'enemies', 'goblin', 'stats.json'), 'utf8')
);
const slimeStats = JSON.parse(
  fs.readFileSync(path.join(ROOT, 'src', 'features', 'enemies', 'slime', 'stats.json'), 'utf8')
);
assert.equal(goblinStats.maxHp, 48, 'Goblin HP must be halved to 48');
assert.equal(slimeStats.maxHp, 105, 'Slime HP must be halved to 105');
assert.ok(goblinStats.maxHp < slimeStats.maxHp, 'Goblin must have less HP than Slime');
assert.ok(goblinStats.speed > slimeStats.speed, 'Goblin must move faster than Slime');

for (const enemyKind of [
  'goblin',
  'slime',
  'bird',
  'monkey_thrower',
  'white_bear',
  'slime_boss',
  'mouse_pike',
  'ghost_blade',
]) {
  const enemyAnimPath = path.join(ROOT, 'src', 'features', 'enemies', enemyKind, 'animations.json');
  const enemyAnim = JSON.parse(fs.readFileSync(enemyAnimPath, 'utf8'));
  assert.equal(enemyAnim.jump, undefined, `${enemyKind} must not have a jump animation`);
  for (const stateName of ['move', 'attack', 'hurt']) {
    const clip = enemyAnim[stateName];
    assert.ok(clip && clip.frames.length > 0, `${enemyKind} missing ${stateName} frames`);
    clip.frames.forEach((entry, idx) => {
      const file = typeof entry === 'string' ? entry : entry.file;
      assert.match(file, frameFilePattern, `Invalid enemy frame ${file}`);
      assert.ok(file.endsWith(`_${String(idx).padStart(2, '0')}.png`));
      const fullPath = path.join(ROOT, 'src', 'features', 'enemies', enemyKind, 'sprites', file);
      assert.ok(fs.existsSync(fullPath), `Missing enemy sprite ${fullPath}`);
      frameCount++;
    });
  }
  if (enemyAnim.death) {
    enemyAnim.death.frames.forEach((entry, idx) => {
      const file = typeof entry === 'string' ? entry : entry.file;
      assert.ok(file.endsWith(`_${String(idx).padStart(2, '0')}.png`));
      assert.ok(fs.existsSync(path.join(ROOT, 'src', 'features', 'enemies', enemyKind, 'sprites', file)));
      frameCount++;
    });
  }
}

const birdStats = JSON.parse(
  fs.readFileSync(path.join(ROOT, 'src', 'features', 'enemies', 'bird', 'stats.json'), 'utf8')
);
const monkeyStats = JSON.parse(
  fs.readFileSync(path.join(ROOT, 'src', 'features', 'enemies', 'monkey_thrower', 'stats.json'), 'utf8')
);
const whiteBearStats = JSON.parse(
  fs.readFileSync(path.join(ROOT, 'src', 'features', 'enemies', 'white_bear', 'stats.json'), 'utf8')
);
const slimeBossStats = JSON.parse(
  fs.readFileSync(path.join(ROOT, 'src', 'features', 'enemies', 'slime_boss', 'stats.json'), 'utf8')
);
const mousePikeStats = JSON.parse(
  fs.readFileSync(path.join(ROOT, 'src', 'features', 'enemies', 'mouse_pike', 'stats.json'), 'utf8')
);
const ghostBladeStats = JSON.parse(
  fs.readFileSync(path.join(ROOT, 'src', 'features', 'enemies', 'ghost_blade', 'stats.json'), 'utf8')
);
assert.ok(birdStats.hoverHeight >= 110, 'Bird must fly in the upper part of the screen');
assert.ok(monkeyStats.attackRangeX > 0, 'Monkey Thrower must stop at ranged distance');
assert.ok(
  fs.existsSync(path.join(ROOT, 'src', 'features', 'enemies', 'monkey_thrower', 'sprites', 'projectile_stone_00.png')),
  'Missing monkey projectile_stone_00.png'
);
frameCount++;

assert.ok(whiteBearStats.maxHp > slimeStats.maxHp, 'White Bear must have higher HP than Slime');
assert.ok(whiteBearStats.speed < slimeStats.speed, 'White Bear must be slower than Slime');
assert.ok(slimeBossStats.speed < whiteBearStats.speed, 'Slime Boss must be slower than White Bear');
assert.ok(slimeBossStats.maxHp > whiteBearStats.maxHp, 'Slime Boss must have higher HP than White Bear');
assert.ok(slimeBossStats.spriteScale >= 0.32, 'Slime Boss must be double the size of normal enemies');
assert.equal(slimeBossStats.attackRangeX, undefined, 'Slime Boss must be melee-only (no ranged attackRangeX)');

const combatStats = JSON.parse(
  fs.readFileSync(path.join(ROOT, 'src', 'features', 'combat', 'stats.json'), 'utf8')
);
assert.equal(combatStats.projectiles.arrow.pierce, 2, 'Bow arrow must pierce 2 targets');

assert.ok(mousePikeStats.speed > goblinStats.speed, 'Mouse Pike must run faster than Goblin');
assert.ok(mousePikeStats.maxHp < goblinStats.maxHp, 'Mouse Pike must have lower HP than Goblin');
assert.equal(mousePikeStats.spriteScale, 0.125, 'Mouse Pike size must be halved to 0.125');
assert.ok(monkeyStats.spriteScale <= 0.125, 'Monkey Thrower size must be reduced to 2/3');

assert.ok(ghostBladeStats.maxHp > slimeBossStats.maxHp, 'Ghost Blade Boss must have slightly higher HP than Slime Boss');
assert.ok(ghostBladeStats.damage > slimeBossStats.damage, 'Ghost Blade Boss must have higher damage than Slime Boss');
assert.equal(ghostBladeStats.speed, slimeBossStats.speed, 'Ghost Blade Boss must match Slime Boss speed');

const slimeBossAnim = JSON.parse(
  fs.readFileSync(path.join(ROOT, 'src', 'features', 'enemies', 'slime_boss', 'animations.json'), 'utf8')
);
const ghostBladeAnim = JSON.parse(
  fs.readFileSync(path.join(ROOT, 'src', 'features', 'enemies', 'ghost_blade', 'animations.json'), 'utf8')
);
assert.equal(slimeBossAnim.attack.releaseFrame, 2, 'Slime Boss attack must trigger VFX on slam frame 2');
assert.equal(ghostBladeAnim.attack.releaseFrame, 3, 'Ghost Blade attack must trigger VFX on slash frame 3');

// 6. Verify Ghost Blade tall vertical capsule hitbox covers head (~96px above ground Y) and boots
const ghostHitBottom = ghostBladeStats.hitboxOffsetY;
const ghostHitTop = ghostHitBottom + ghostBladeStats.hitboxHeight;
const ghostTopReach = ghostHitTop + ghostBladeStats.radius + combatStats.projectiles.arrow.hitRadius;
assert.ok(ghostTopReach >= 98, 'Ghost Blade hitbox must cover shots aimed at its head/helmet');
assert.ok(ghostHitBottom - ghostBladeStats.radius <= 5, 'Ghost Blade hitbox must reach down to its boots');

console.log(`All checks passed (${frameCount} sprite frame references verified).`);
