import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { isExemptRepoMapPath, normalizeTargetPath, readStdinJson } from './hook_utils.mjs';

const LOOKUP_TTL_MS = 30 * 60 * 1000;
const GENERIC_SEGMENTS = new Set(['src', 'features', 'shared', 'core', 'ui', 'tests', 'tools', 'sections']);

function extractMatchHints(relPath) {
  const hints = [relPath.toLowerCase()];
  const base = path.posix.basename(relPath).replace(/\.(ts|tsx|mts|mjs|js|json)$/, '').toLowerCase();
  if (base) hints.push(base);
  for (const seg of relPath.split('/')) {
    const lower = seg.toLowerCase();
    if (lower && !GENERIC_SEGMENTS.has(lower) && !lower.includes('.')) {
      hints.push(lower);
    }
  }
  return Array.from(new Set(hints));
}

export function verifyLookupBeforeEdit(rootDir, rawTargetPath, now = Date.now()) {
  const relPath = normalizeTargetPath(rootDir, rawTargetPath);
  if (isExemptRepoMapPath(relPath)) return { ok: true, relPath };

  const statePath = path.join(rootDir, '.claude', '.repo_map_lookup_state.json');
  if (!fs.existsSync(statePath)) {
    return { ok: false, relPath, reason: 'No repo map lookup recorded yet.' };
  }

  let state;
  try {
    state = JSON.parse(fs.readFileSync(statePath, 'utf8'));
  } catch {
    return { ok: false, relPath, reason: 'Invalid repo map lookup state.' };
  }

  const queries = Array.isArray(state?.queries) ? state.queries : [];
  const hints = extractMatchHints(relPath);
  const matched = queries.some((entry) => {
    if (!entry || typeof entry.at !== 'number' || now - entry.at > LOOKUP_TTL_MS) return false;
    const q = String(entry.query ?? '').trim().toLowerCase();
    if (!q) return false;
    if (q.includes('--overview') || q.includes('--list')) return true;
    const qTokens = q.split(/\s+/).filter(Boolean);
    return qTokens.some((token) =>
      hints.some((hint) => hint.includes(token) || token.includes(hint))
    );
  });

  if (!matched) {
    return {
      ok: false,
      relPath,
      reason: `No recent lookup matching "${relPath}".`,
    };
  }
  return { ok: true, relPath };
}

const isCli =
  typeof process.argv[1] === 'string' && import.meta.url === pathToFileURL(process.argv[1]).href;

if (isCli) {
  const payload = readStdinJson();
  const input = payload.tool_input ?? {};
  const target =
    input.file_path ?? input.TargetFile ?? input.path ?? process.argv[2] ?? '';
  const result = verifyLookupBeforeEdit(process.cwd(), target);
  if (!result.ok) {
    console.error(
      `[repo-map hook] Blocked edit to "${result.relPath}": ${result.reason}\n` +
        `Run lookup first: node tools/query_repo_map.mjs ${path.posix.basename(result.relPath)}`
    );
    process.exit(2);
  }
}
