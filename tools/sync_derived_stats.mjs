import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const HERO_STATS_FILES = [
  'src/features/player/stats.json',
  'src/features/player/gunner_stats.json',
  'src/features/player/swordman_stats.json',
  'src/features/player/monk_stats.json',
  'src/features/player/mage_stats.json',
  'src/features/player/paladin_stats.json',
];

function syncHeroStatsData(data, relPath) {
  const changes = [];
  if (typeof data.attackCooldown === 'number' && data.skills?.shoot) {
    if (data.skills.shoot.cooldown !== data.attackCooldown) {
      changes.push(
        `${relPath}: skills.shoot.cooldown ${data.skills.shoot.cooldown} -> ${data.attackCooldown}`
      );
      data.skills.shoot.cooldown = data.attackCooldown;
    }
  }
  if (typeof data.baseDamage === 'number' && data.skills && typeof data.skills === 'object') {
    for (const [skillKey, skill] of Object.entries(data.skills)) {
      if (typeof skill?.damagePercent !== 'number') continue;
      const expected = Math.round((data.baseDamage * skill.damagePercent) / 100);
      if (skill.damage !== expected) {
        changes.push(`${relPath}: skills.${skillKey}.damage ${skill.damage} -> ${expected}`);
        skill.damage = expected;
      }
    }
  }
  return changes;
}

export function syncDerivedStats(rootDir = process.cwd(), options = {}) {
  const checkOnly = Boolean(options.check);
  const changedFiles = [];
  const allChanges = [];

  for (const relPath of HERO_STATS_FILES) {
    const absPath = path.join(rootDir, relPath);
    if (!fs.existsSync(absPath)) continue;
    const raw = fs.readFileSync(absPath, 'utf8');
    const data = JSON.parse(raw);
    const changes = syncHeroStatsData(data, relPath);
    if (changes.length > 0) {
      changedFiles.push(relPath);
      allChanges.push(...changes);
      if (!checkOnly) {
        fs.writeFileSync(absPath, `${JSON.stringify(data, null, 2)}\n`, 'utf8');
      }
    }
  }

  return {
    ok: allChanges.length === 0,
    changedFiles,
    changes: allChanges,
  };
}

const isCli =
  typeof process.argv[1] === 'string' && import.meta.url === pathToFileURL(process.argv[1]).href;

if (isCli) {
  const checkOnly = process.argv.includes('--check');
  const res = syncDerivedStats(process.cwd(), { check: checkOnly });
  if (checkOnly && !res.ok) {
    console.error('[sync-stats] Out-of-sync derived hero stats detected:');
    for (const line of res.changes) console.error(`  - ${line}`);
    console.error('Run "node tools/sync_derived_stats.mjs" to auto-fix.');
    process.exit(1);
  }
  if (res.changes.length > 0) {
    console.log(`[sync-stats] Updated ${res.changedFiles.length} file(s):`);
    for (const line of res.changes) console.log(`  - ${line}`);
  } else {
    console.log('[sync-stats] All derived hero stats are in sync.');
  }
}
