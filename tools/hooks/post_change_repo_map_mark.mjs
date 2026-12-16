import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { checkRepoMapSync, updateRepoMap } from '../update_repo_map.mjs';
import { isExemptRepoMapPath, normalizeTargetPath, readStdinJson } from './hook_utils.mjs';

export function markRepoMapDirty(rootDir, meta) {
  const dirtyPath = path.join(rootDir, '.claude', '.repo_map_dirty');
  fs.mkdirSync(path.dirname(dirtyPath), { recursive: true });
  fs.writeFileSync(
    dirtyPath,
    JSON.stringify({ ...meta, markedAt: Date.now() }, null, 2),
    'utf8'
  );
}

export function handlePostChangeHook(rootDir, payload) {
  const toolName = String(payload.tool_name ?? '');
  const input = payload.tool_input ?? {};

  if (toolName === 'Bash') {
    const cmd = String(input.command ?? '');
    if (cmd.includes('update_repo_map.mjs') && !cmd.includes('--check')) {
      return { marked: false };
    }
    const sync = checkRepoMapSync(rootDir, { structureOnly: true });
    if (!sync.ok) {
      markRepoMapDirty(rootDir, { tool: 'Bash', command: cmd.slice(0, 120), reason: sync.reason });
      return { marked: true, reason: sync.reason };
    }
    return { marked: false };
  }

  const target = input.file_path ?? input.TargetFile ?? input.path ?? '';
  const relPath = normalizeTargetPath(rootDir, target);
  if (isExemptRepoMapPath(relPath)) {
    return { marked: false };
  }

  markRepoMapDirty(rootDir, { tool: toolName || 'Edit', file: relPath });
  return { marked: true, file: relPath };
}

function runAutoFixForFile(rootDir, relPath) {
  if (!relPath || !/\.(ts|tsx|mjs|js)$/.test(relPath)) return;
  const absPath = path.join(rootDir, relPath);
  if (!fs.existsSync(absPath)) return;
  spawnSync('npx', ['eslint', '--fix', '--quiet', relPath], {
    cwd: rootDir,
    stdio: 'ignore',
  });
}

const isCli =
  typeof process.argv[1] === 'string' && import.meta.url === pathToFileURL(process.argv[1]).href;

if (isCli) {
  const rootDir = process.cwd();
  const payload = readStdinJson();
  const res = handlePostChangeHook(rootDir, payload);
  if (res.marked) {
    if (res.file) {
      runAutoFixForFile(rootDir, res.file);
    }
    updateRepoMap(rootDir, { quiet: true });
    console.log(
      JSON.stringify({
        hookSpecificOutput: {
          hookEventName: 'PostToolUse',
          additionalContext:
            'Auto-fixed lint issues (if applicable) and updated REPO_MAP.md automatically.',
        },
      })
    );
  }
}
