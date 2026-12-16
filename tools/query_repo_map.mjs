import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { checkRepoMapSync } from './update_repo_map.mjs';

const STATE_REL = path.join('.claude', '.repo_map_lookup_state.json');

function recordLookup(rootDir, queryLabel, matchCount) {
  const statePath = path.join(rootDir, STATE_REL);
  fs.mkdirSync(path.dirname(statePath), { recursive: true });
  let existing = { lastLookupAt: 0, queries: [] };
  if (fs.existsSync(statePath)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(statePath, 'utf8'));
      if (parsed && Array.isArray(parsed.queries)) existing = parsed;
    } catch {
      existing = { lastLookupAt: 0, queries: [] };
    }
  }
  const now = Date.now();
  const nextQueries = [
    ...existing.queries.slice(-24),
    { query: queryLabel, at: now, matches: matchCount },
  ];
  fs.writeFileSync(
    statePath,
    JSON.stringify({ lastLookupAt: now, queries: nextQueries }, null, 2),
    'utf8'
  );
}

function buildSearchTokens(rawArgs) {
  const tokens = [];
  for (const arg of rawArgs) {
    const cleaned = arg.trim().toLowerCase().replace(/^\/+/, '');
    if (!cleaned) continue;
    tokens.push(cleaned);
    const base = path.posix.basename(cleaned).replace(/\.(ts|tsx|mts|mjs|js|json)$/, '');
    if (base && base !== cleaned) tokens.push(base);
  }
  return Array.from(new Set(tokens));
}

export function queryRepoMap(rootDir = process.cwd(), rawArgs = [], options = {}) {
  const repoMapPath = path.join(rootDir, 'REPO_MAP.md');
  if (!fs.existsSync(repoMapPath)) {
    console.error('[repo-map] REPO_MAP.md not found. Run: node tools/update_repo_map.mjs');
    process.exit(1);
  }

  const sync = checkRepoMapSync(rootDir, { structureOnly: true });
  if (!sync.ok && !options.quiet) {
    console.warn(`[repo-map] Warning: ${sync.reason}. Run: node tools/update_repo_map.mjs`);
  }

  const content = fs.readFileSync(repoMapPath, 'utf8');
  const lines = content.split(/\r?\n/);

  if (rawArgs.includes('--overview')) {
    const autoStartIdx = lines.findIndex((l) => l.includes('REPO_MAP:AUTO_START'));
    const overviewLines = autoStartIdx > 0 ? lines.slice(0, autoStartIdx) : lines.slice(0, 40);
    recordLookup(rootDir, '--overview', overviewLines.length);
    if (!options.quiet) console.log(overviewLines.join('\n'));
    return overviewLines.length;
  }

  if (rawArgs.includes('--list')) {
    const headings = lines.filter((l) => l.startsWith('### '));
    recordLookup(rootDir, '--list', headings.length);
    if (!options.quiet) console.log(headings.join('\n'));
    return headings.length;
  }

  const includeRefs = rawArgs.includes('--refs');
  const filteredArgs = rawArgs.filter((a) => !a.startsWith('--'));
  const tokens = buildSearchTokens(filteredArgs);
  if (tokens.length === 0) {
    console.log('Usage: node tools/query_repo_map.mjs <keyword_or_path> [--refs] | --overview | --list');
    process.exit(1);
  }

  const matches = [];
  let currentHeading = '';
  for (const line of lines) {
    if (line.startsWith('### ')) {
      currentHeading = line;
      if (tokens.some((t) => line.toLowerCase().includes(t))) {
        matches.push(line);
      }
      continue;
    }
    if (!line.startsWith('- `')) continue;
    const primarySegment = includeRefs ? line : line.split(' | ')[0];
    const lower = primarySegment.toLowerCase();
    if (tokens.some((t) => lower.includes(t))) {
      if (currentHeading && !matches.includes(currentHeading)) {
        matches.push('', currentHeading);
      }
      matches.push(line);
    }
  }

  recordLookup(rootDir, rawArgs.join(' '), matches.length);
  if (!options.quiet) {
    if (matches.length === 0) {
      console.log(`[repo-map] No direct matches for "${rawArgs.join(' ')}". Try --overview or --list.`);
    } else {
      console.log(matches.join('\n').trim());
    }
  }
  return matches.length;
}

const isCli =
  typeof process.argv[1] === 'string' && import.meta.url === pathToFileURL(process.argv[1]).href;

if (isCli) {
  queryRepoMap(process.cwd(), process.argv.slice(2));
}
