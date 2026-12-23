import fs from 'node:fs';
import path from 'node:path';

export function readStdinJson() {
  try {
    const raw = fs.readFileSync(0, 'utf8').trim();
    if (!raw) return {};
    return JSON.parse(raw);
  } catch {
    return {};
  }
}

export function normalizeTargetPath(rootDir, rawTarget) {
  if (!rawTarget || typeof rawTarget !== 'string') return '';
  const resolved = path.isAbsolute(rawTarget)
    ? path.relative(rootDir, rawTarget)
    : rawTarget.replace(/^\/+/, '');
  return resolved.split(path.sep).join('/');
}

export function isExemptRepoMapPath(relPath) {
  if (!relPath) return true;
  if (relPath === 'REPO_MAP.md' || relPath === 'CLAUDE.md' || relPath === 'package.json') {
    return true;
  }
  return (
    relPath.startsWith('.claude/') ||
    relPath.startsWith('.githooks/') ||
    relPath.startsWith('tools/hooks/') ||
    relPath === 'tools/repo_map_roles.mjs' ||
    relPath === 'tools/repo_map_scanner.mjs' ||
    relPath === 'tools/update_repo_map.mjs' ||
    relPath === 'tools/query_repo_map.mjs'
  );
}
