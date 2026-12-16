import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  FRAME_FILE_PATTERN,
  ROOT,
  readJson,
  readSrc,
  validateAudioFiles,
  validateClipFrames,
} from './helpers/test_context.mjs';

const REGULAR_ENEMIES = [
  'mouse_pike', 'goblin', 'cat_shot', 'bird', 'monkey_thrower',
  'slime', 'white_bear', 'monkey_bomb', 'dragon_baby', 'bird_big',
];
const BOSSES = ['slime_boss', 'ghost_blade'];

function validateHeroSprites() {
  let frameCount = 0;
  const archerAnims = readJson('src/features/player/animations.json');
  frameCount += validateClipFrames(
    archerAnims.animations,
    Object.keys(archerAnims.animations),
    'src/features/player/sprites',
    'Archer',
    true
  );
  for (const [projName, proj] of Object.entries(archerAnims.projectiles)) {
    assert.ok(projName.length > 0);
    for (const f of [
      ...proj.frames,
      ...(['muzzleFlash', 'impactFrames', 'rainFrames'].flatMap((k) =>
        proj[k] ? (Array.isArray(proj[k]) ? proj[k] : [proj[k]]) : []
      )),
    ]) {
      assert.match(f.file, FRAME_FILE_PATTERN, `Invalid projectile filename ${f.file}`);
      assert.ok(fs.existsSync(path.join(ROOT, 'src/features/player/sprites', f.file)));
      frameCount++;
    }
  }

  const gunnerAnims = readJson('src/features/player/gunner_animations.json');
  frameCount += validateClipFrames(
    gunnerAnims.animations,
    ['idle', 'move', 'shoot', 'reload', 'hurt', 'death', 'gun_pierce_recoil', 'gun_bazooka', 'gun_shotgun', 'gun_flamethrower', 'gun_grenade_trio'],
    'src/features/player/gunner_sprites',
    'Gunner'
  );
  for (const [projKey, proj] of Object.entries(gunnerAnims.projectiles)) {
    assert.ok(projKey.length > 0);
    for (const f of [...proj.frames, ...(proj.impactFrames ?? [])]) {
      assert.match(f.file, FRAME_FILE_PATTERN, `Invalid Gunner projectile ${f.file}`);
      assert.ok(fs.existsSync(path.join(ROOT, 'src/features/player/gunner_sprites', f.file)));
      frameCount++;
    }
  }

  const swordmanAnims = readJson('src/features/player/swordman_animations.json');
  frameCount += validateClipFrames(
    swordmanAnims.animations,
    ['idle', 'move', 'jump', 'shoot', 'hurt', 'death', 'sword_fire', 'sword_tornado', 'sword_lightning', 'sword_wave', 'sword_pillar'],
    'src/features/player/swordman_sprites',
    'Swordman'
  );

  const monkAnims = readJson('src/features/player/monk_animations.json');
  assert.equal(monkAnims.sourceSheet, 'public/assets/aistudio/Monk-B_1f0b5d55.png');
  frameCount += validateClipFrames(
    monkAnims.animations,
    ['idle', 'move', 'shoot', 'hurt', 'death', 'monk_heal_single', 'monk_shield_single', 'monk_buff_damage', 'monk_heal_all', 'monk_revive'],
    'src/features/player/monk_sprites',
    'Monk'
  );
  frameCount += validateClipFrames(
    monkAnims.effects ?? {},
    ['monk_heal_single', 'monk_heal_all', 'monk_shield_single', 'monk_buff_damage', 'monk_revive'],
    'src/features/player/monk_sprites',
    'Monk effect'
  );

  const mageFiles = fs.readdirSync(path.join(ROOT, 'src/features/player/mage_sprites')).filter((f) => f.endsWith('.png'));
  assert.equal(mageFiles.length, 76, 'Mage sprites directory must contain 76 extracted PNG frames');
  const mageAnims = readJson('src/features/player/mage_animations.json');
  assert.ok(
    mageAnims.animations.idle.frames.length === 6 &&
      mageAnims.animations.move.frames.length === 8 &&
      mageAnims.animations.shoot.frames.length === 7 &&
      mageAnims.animations.mage_beam.frames.length >= 3 &&
      mageAnims.animations.mage_lightning_chain.frames.length >= 3 &&
      mageAnims.animations.mage_frozen.frames.length >= 3 &&
      mageAnims.animations.mage_flame.frames.length >= 3 &&
      mageAnims.animations.mage_lightning_strike.frames.length >= 3 &&
      mageAnims.effects.mage_bolt.frames.length >= 1 &&
      mageAnims.effects.mage_flame.frames.length >= 3 &&
      mageAnims.effects.mage_lightning_strike.frames.length >= 3
  );
  for (const clipGroup of [mageAnims.animations, mageAnims.effects]) {
    for (const clip of Object.values(clipGroup)) {
      for (const frame of clip.frames) {
        assert.ok(fs.existsSync(path.join(ROOT, 'src/features/player/mage_sprites', frame.file)));
        frameCount++;
      }
    }
  }

  const paladinAnims = readJson('src/features/player/paladin_animations.json');
  assert.equal(paladinAnims.sourceSheet, 'public/assets/aistudio/Paladin_15675c13.png');
  frameCount += validateClipFrames(
    paladinAnims.animations,
    [
      'idle',
      'move',
      'jump',
      'shoot',
      'hurt',
      'death',
      'pala_earth_wave',
      'pala_shield',
      'pala_shield_bash',
      'pala_holy_jump',
      'pala_immortal',
    ],
    'src/features/player/paladin_sprites',
    'Paladin'
  );
  frameCount += validateClipFrames(
    paladinAnims.effects ?? {},
    ['pala_earth_wave', 'pala_holy_jump'],
    'src/features/player/paladin_sprites',
    'Paladin effect'
  );
  return frameCount;
}

function validateEnemyAndBossSprites() {
  let frameCount = 0;
  for (const [baseFolder, list] of [['enemies', REGULAR_ENEMIES], ['bosses', BOSSES]]) {
    for (const kind of list) {
      const anim = readJson(`src/features/${baseFolder}/${kind}/animations.json`);
      assert.equal(anim.jump, undefined, `${kind} must not have a jump animation`);
      const required = ['move', 'attack', 'hurt'];
      if (anim.death) required.push('death');
      if (anim.stealth) required.push('stealth');
      frameCount += validateClipFrames(anim, required, `src/features/${baseFolder}/${kind}/sprites`, kind);
    }
  }
  const goblinAnim = readJson('src/features/enemies/goblin/animations.json');
  assert.equal(goblinAnim.move.frames.length, 8);
  assert.equal(goblinAnim.stealth.frames.length, 4);
  assert.equal(goblinAnim.attack.frames.length, 6);
  assert.equal(goblinAnim.hurt.frames.length, 6);
  assert.equal(goblinAnim.death.frames.length, 6);

  for (const [enemyKind, projFile] of [
    ['monkey_thrower', 'projectile_stone_00.png'],
    ['cat_shot', 'projectile_pellet_00.png'],
    ['dragon_baby', 'projectile_fireball_00.png'],
  ]) {
    assert.ok(fs.existsSync(path.join(ROOT, `src/features/enemies/${enemyKind}/sprites/${projFile}`)));
    frameCount++;
  }
  return frameCount;
}

function validateAudioAssets() {
  const audioSrc = readSrc('src/core/audio.ts');
  const audioAssetsSrc = readSrc('src/core/audio/audio_assets.ts');
  validateAudioFiles([
    'machine-gun-sfx_353e9571.mp3', 'gun-shot_41977b27.mp3', 'gun-shot-and-echo_cee18db7.mp3',
    'gun-bazooka_053df14f.mp3', 'shotgun_8eea2e0e.mp3', 'grenade-launcher_d17c827c.mp3',
    'explosion_0fa67c87.mp3', 'gun-reload_c1acdf30.mp3', 'sword-chem_59748b05.mp3',
    'sword-attack-flame_38aa6bde.mp3', 'sword-attack-wind_78374ed8.mp3', 'hero-skill-attack-thrust_0ece5920.mp3',
    'hero-skill-attack-chem3_76b068cf.mp3', 'sword-attack-final_13f8ffc5.mp3', 'arrow-shot_3d8d01e5.mp3',
    'arrow-skill1_4839635c.mp3', 'arrow-skill2_bae7eef6.mp3', 'arrow-skill4_5b3fd4fd.mp3',
    'arrow-final2_ce275fea.mp3', 'holy-healing-spell_80c6fe5e.mp3', 'monk-buff-shield_e95f020a.mp3',
    'monk-buff-atk_cc1b799d.mp3', 'monk-buff-heal-all_dbc9764b.mp3', 'mage-skill1-2_bee28603.mp3',
    'mage-skill2-2_3b8a572c.mp3', 'mage-skill3-2_425a8cde.mp3', 'mage-skill4-3_5fd7aed2.mp3',
    'mage-skill5_d9552b9c.mp3', 'gun-fire_5fd7aed2.mp3',
  ], audioAssetsSrc);
  assert.ok(
    audioSrc.includes('runtimeConfig.gunner.attackCooldown < 0.2') &&
      audioSrc.includes('!payload.suppressAudio') &&
      audioSrc.includes('resolveSkillAudioPlayback') &&
      audioSrc.includes("bus.on('player:paladin_audio'") &&
      audioSrc.includes('playPaladinSynth') &&
      audioAssetsSrc.includes('SKILL_DEFAULT_AUDIO_MAP') &&
      audioAssetsSrc.includes('SWORDMAN_AUDIO_FILES') &&
      audioAssetsSrc.includes('ARCHER_AUDIO_FILES') &&
      audioAssetsSrc.includes('MONK_AUDIO_FILES') &&
      audioAssetsSrc.includes('MAGE_AUDIO_FILES') &&
      audioAssetsSrc.includes('flamethrower_flame') &&
      audioAssetsSrc.includes('ARCHER_AUDIO_FILES.arrowSkill5, baseVolume: 0.29') &&
      audioAssetsSrc.includes('MAGE_AUDIO_FILES.mageSkill1, baseVolume: 0.275') &&
      audioAssetsSrc.includes('MONK_AUDIO_FILES.monkBuffAtk, baseVolume: 0.275')
  );
}

export function runSpritesAndAssetsTests() {
  const heroFrames = validateHeroSprites();
  const enemyFrames = validateEnemyAndBossSprites();
  validateAudioAssets();
  return heroFrames + enemyFrames;
}
