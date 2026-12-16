import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { checkRepoMapSync } from '../update_repo_map.mjs';

export function verifyRepoMapSynced(rootDir = process.cwd()) {
  const dirtyPath = path.join(rootDir, '.claude', '.repo_map_dirty');
  if (fs.existsSync(dirtyPath)) {
    return {
      ok: false,
      reason: 'Source files or folders were modified/added without running update_repo_map.mjs.',
    };
  }
  return checkRepoMapSync(rootDir);
}

const isCli =
  typeof process.argv[1] === 'string' && import.meta.url === pathToFileURL(process.argv[1]).href;

if (isCli) {
  const result = verifyRepoMapSynced(process.cwd());
  if (!result.ok) {
    console.error(
      `[repo-map hook] ${result.reason}\nRun: node tools/update_repo_map.mjs`
    );
    process.exit(2);
  }
}
