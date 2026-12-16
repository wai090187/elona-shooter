import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { resolveSkillAudioPlayback } from '../../src/core/audio/skill_audio_resolver';
import { applyRuntimeConfig, cloneDefaults } from '../../src/shared/runtime_config';
import { syncDerivedStats } from '../../tools/sync_derived_stats.mjs';

test('resolveSkillAudioPlayback clamps volume and resolves custom trim settings', () => {
  const baseline = cloneDefaults();
  try {
    const edited = cloneDefaults();
    edited.mage.skills.mage_flame.audio = {
      volumePercent: 180,
      customAudioId: 'custom-flame-sfx',
      trimStartSec: 0.4,
      trimEndSec: 1.9,
    };
    applyRuntimeConfig(edited);

    const resolved = resolveSkillAudioPlayback('mage_flame');
    assert.equal(resolved.customAudioId, 'custom-flame-sfx');
    assert.equal(resolved.volumeMultiplier, 1.8);
    assert.ok(Math.abs(resolved.effectiveVolume - 0.65 * 1.8) < 1e-6);
    assert.equal(resolved.trimStartSec, 0.4);
    assert.equal(resolved.trimEndSec, 1.9);
  } finally {
    applyRuntimeConfig(baseline);
  }
});

test('syncDerivedStats detects and auto-fixes drifted skill damage and shoot cooldown', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sync-stats-test-'));
  try {
    const playerDir = path.join(tmpDir, 'src', 'features', 'player');
    fs.mkdirSync(playerDir, { recursive: true });
    const statsPath = path.join(playerDir, 'stats.json');
    fs.writeFileSync(
      statsPath,
      JSON.stringify(
        {
          baseDamage: 20,
          attackCooldown: 0.85,
          skills: {
            shoot: { damagePercent: 100, damage: 10, cooldown: 0.99 },
            skill_ice_pierce: { damagePercent: 150, damage: 15, cooldown: 7 },
          },
        },
        null,
        2
      ),
      'utf8'
    );

    const beforeCheck = syncDerivedStats(tmpDir, { check: true });
    assert.equal(beforeCheck.ok, false);
    assert.equal(beforeCheck.changes.length, 3);

    const fixed = syncDerivedStats(tmpDir, { check: false });
    assert.equal(fixed.changedFiles.length, 1);

    const afterCheck = syncDerivedStats(tmpDir, { check: true });
    assert.equal(afterCheck.ok, true);

    const saved = JSON.parse(fs.readFileSync(statsPath, 'utf8'));
    assert.equal(saved.skills.shoot.damage, 20);
    assert.equal(saved.skills.shoot.cooldown, 0.85);
    assert.equal(saved.skills.skill_ice_pierce.damage, 30);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
