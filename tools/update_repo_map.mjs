import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { DOMAIN_SUMMARIES, describeFile, getDomainKey } from './repo_map_roles.mjs';
import { computeTreeFingerprint, scanRepository } from './repo_map_scanner.mjs';

const AUTO_START = '<!-- REPO_MAP:AUTO_START -->';
const AUTO_END = '<!-- REPO_MAP:AUTO_END -->';
const FINGERPRINT_RE = /<!--\s*REPO_MAP:FINGERPRINT:([a-f0-9]+)\s*-->/;

const DEFAULT_HEADER = `# Repo Map

> Concise architectural guide and auto-indexed dependency map for the **Silver Horn Defense** 2D lane tower-defense game.
> Look up before editing: \`node tools/query_repo_map.mjs <keyword_or_path>\`
> Sync after edits/new files: \`node tools/update_repo_map.mjs\`

## Architecture & Module Relationships

\`\`\`text
[src/ui/*] ──(actions/inputs)──▶ [src/core/*] ──(EventBus)──▶ [src/features/*]
     ▲                                │                              │
     └────────(HUD/state snapshots)───┴──────[src/shared/event_bus]◀──┘
                                                     │
            [src/shared/runtime_config/*] ◀──────────┴──▶ [stats.json / animations.json]
\`\`\`

- **Decoupled Feature Communication**: Features (\`player\`, \`enemies\`, \`bosses\`, \`combat\`, \`levels\`, \`squad\`) never import/call each other directly; they publish & subscribe via \`src/shared/event_bus.ts\`.
- **Data-Driven Config**: Hero, skill, enemy, boss, projectile, and progression numbers live in JSON files and are normalized/persisted through \`src/shared/runtime_config/\`.
- **Simulation vs Rendering**: Gameplay state lives in \`player/*.ts\`, \`combat/combat.ts\`, \`enemies/enemy_manager.ts\`, \`bosses/boss_manager.ts\`, \`levels/defense_stage.ts\`, \`squad/squad_manager.ts\`; Canvas drawing is split into \`*_renderer.ts\` modules orchestrated by \`levels/arena_canvas_renderer.ts\`.
- **Audio Customization**: \`src/core/audio.ts\` + \`src/core/audio/*\` resolve per-skill volume, IndexedDB custom uploads, and CapCut-style trims configured in \`src/ui/settings/sections/skill_audio_section.tsx\`.
`;

function formatAutoSection(scan, fingerprint) {
  const grouped = new Map();
  for (const fileRel of scan.files) {
    const domain = getDomainKey(fileRel);
    if (!grouped.has(domain)) grouped.set(domain, []);
    grouped.get(domain).push(fileRel);
  }

  const lines = [
    AUTO_START,
    `<!-- REPO_MAP:FINGERPRINT:${fingerprint} -->`,
    '',
    '## Auto-Indexed Project Tree & Dependencies',
    '',
    `- **Tracked folders**: ${scan.dirs.length} | **Source/data files**: ${scan.files.length} | **Sprite packs**: ${scan.spriteDirs.length}`,
    '',
  ];

  const domainOrder = [
    ...Object.keys(DOMAIN_SUMMARIES).filter((k) => grouped.has(k)),
    ...Array.from(grouped.keys()).filter((k) => !(k in DOMAIN_SUMMARIES)).sort(),
  ];

  for (const domain of domainOrder) {
    const files = grouped.get(domain) ?? [];
    const summary = DOMAIN_SUMMARIES[domain] ?? 'Feature/module directory';
    lines.push(`### \`${domain}\` — ${summary}`);
    for (const fileRel of files) {
      const role = describeFile(fileRel);
      const imports = scan.importsByFile[fileRel] ?? [];
      const usedBy = scan.usedByFile[fileRel] ?? [];
      const parts = [`- \`${fileRel}\` — ${role}`];
      if (imports.length > 0) parts.push(`imports: ${imports.map((f) => `\`${f}\``).join(', ')}`);
      if (usedBy.length > 0) parts.push(`used_by: ${usedBy.map((f) => `\`${f}\``).join(', ')}`);
      lines.push(parts.join(' | '));
    }
    lines.push('');
  }

  if (scan.spriteDirs.length > 0) {
    lines.push('### Sprite Frame Packs (summarized)');
    for (const entry of scan.spriteDirs) {
      lines.push(`- \`${entry.dir}/\` — ${entry.pngCount} PNG frames`);
    }
    lines.push('');
  }

  lines.push(AUTO_END);
  return `${lines.join('\n')}\n`;
}

export function updateRepoMap(rootDir = process.cwd(), options = {}) {
  const repoMapPath = path.join(rootDir, 'REPO_MAP.md');
  const scan = scanRepository(rootDir);
  const fingerprint = computeTreeFingerprint(scan);
  const autoBlock = formatAutoSection(scan, fingerprint);

  let prefix = DEFAULT_HEADER;
  if (fs.existsSync(repoMapPath)) {
    const existing = fs.readFileSync(repoMapPath, 'utf8');
    const startIdx = existing.indexOf(AUTO_START);
    if (startIdx >= 0) {
      prefix = `${existing.slice(0, startIdx).trimEnd()}\n\n`;
    }
  }

  const nextContent = `${prefix.trimEnd()}\n\n${autoBlock}`;
  const prevContent = fs.existsSync(repoMapPath) ? fs.readFileSync(repoMapPath, 'utf8') : '';
  const changed = nextContent !== prevContent;
  if (changed) {
    fs.writeFileSync(repoMapPath, nextContent, 'utf8');
  }

  const dirtyPath = path.join(rootDir, '.claude', '.repo_map_dirty');
  if (fs.existsSync(dirtyPath)) {
    fs.unlinkSync(dirtyPath);
  }

  if (!options.quiet) {
    const status = changed ? 'updated' : 'already up-to-date';
    console.log(
      `[repo-map] REPO_MAP.md ${status} (${scan.dirs.length} dirs, ${scan.files.length} files, ${scan.spriteDirs.length} sprite packs, fp=${fingerprint})`
    );
  }
  return { changed, fingerprint, scan };
}

export function checkRepoMapSync(rootDir = process.cwd(), options = {}) {
  const repoMapPath = path.join(rootDir, 'REPO_MAP.md');
  if (!fs.existsSync(repoMapPath)) {
    return { ok: false, reason: 'REPO_MAP.md does not exist' };
  }
  const content = fs.readFileSync(repoMapPath, 'utf8');
  const match = content.match(FINGERPRINT_RE);
  if (!match) {
    return { ok: false, reason: 'REPO_MAP.md is missing fingerprint marker' };
  }
  const scan = scanRepository(rootDir);
  const liveFingerprint = computeTreeFingerprint(scan);
  if (match[1] !== liveFingerprint) {
    return {
      ok: false,
      reason: `REPO_MAP.md fingerprint mismatch (recorded=${match[1]}, live=${liveFingerprint})`,
    };
  }
  if (!options.structureOnly) {
    const dirtyPath = path.join(rootDir, '.claude', '.repo_map_dirty');
    if (fs.existsSync(dirtyPath)) {
      return { ok: false, reason: 'Source edits detected since last repo map update (.repo_map_dirty)' };
    }
  }
  return { ok: true, fingerprint: liveFingerprint };
}

function runWatch(rootDir) {
  updateRepoMap(rootDir);
  let timer = null;
  const schedule = () => {
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => updateRepoMap(rootDir), 220);
  };
  for (const folder of ['src', 'tests', 'tools']) {
    const abs = path.join(rootDir, folder);
    if (fs.existsSync(abs)) {
      fs.watch(abs, { recursive: true }, schedule);
    }
  }
  console.log('[repo-map] Watching src/, tests/, tools/ for folder & file changes...');
}

const isCli =
  typeof process.argv[1] === 'string' && import.meta.url === pathToFileURL(process.argv[1]).href;

if (isCli) {
  const args = new Set(process.argv.slice(2));
  const quiet = args.has('--quiet');
  if (args.has('--watch')) {
    runWatch(process.cwd());
  } else if (args.has('--check')) {
    const check = checkRepoMapSync(process.cwd(), { structureOnly: args.has('--structure-only') });
    if (!check.ok) {
      if (!quiet) console.error(`[repo-map] Out of sync: ${check.reason}`);
      process.exit(1);
    }
    if (!quiet) console.log(`[repo-map] OK (fp=${check.fingerprint})`);
  } else {
    updateRepoMap(process.cwd(), { quiet });
  }
}
