import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { readJson, readSrc, ROOT } from './helpers/test_context.mjs';
import { queryRepoMap } from '../tools/query_repo_map.mjs';
import { checkRepoMapSync, updateRepoMap } from '../tools/update_repo_map.mjs';
import { verifyLookupBeforeEdit } from '../tools/hooks/pre_edit_repo_map_check.mjs';
import { handlePostChangeHook } from '../tools/hooks/post_change_repo_map_mark.mjs';
import { verifyRepoMapSynced } from '../tools/hooks/verify_repo_map_synced.mjs';

function testHookWorkflowInSandbox() {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'repo-map-test-'));
  try {
    fs.mkdirSync(path.join(tmpDir, 'src', 'features', 'combat'), { recursive: true });
    fs.mkdirSync(path.join(tmpDir, 'tools'), { recursive: true });
    fs.mkdirSync(path.join(tmpDir, 'tests'), { recursive: true });
    fs.writeFileSync(
      path.join(tmpDir, 'src', 'features', 'combat', 'combat.ts'),
      "import { bus } from '../../shared/bus';\nexport const x = bus;\n",
      'utf8'
    );
    fs.mkdirSync(path.join(tmpDir, 'src', 'shared'), { recursive: true });
    fs.writeFileSync(path.join(tmpDir, 'src', 'shared', 'bus.ts'), 'export const bus = 1;\n', 'utf8');

    updateRepoMap(tmpDir, { quiet: true });
    assert.equal(checkRepoMapSync(tmpDir).ok, true);

    const beforeLookup = verifyLookupBeforeEdit(tmpDir, 'src/features/combat/combat.ts');
    assert.equal(beforeLookup.ok, false);

    const matchCount = queryRepoMap(tmpDir, ['combat'], { quiet: true });
    assert.ok(matchCount > 0);

    const afterLookup = verifyLookupBeforeEdit(tmpDir, 'src/features/combat/combat.ts');
    assert.equal(afterLookup.ok, true);

    const markResult = handlePostChangeHook(tmpDir, {
      tool_name: 'Edit',
      tool_input: { file_path: 'src/features/combat/combat.ts' },
    });
    assert.equal(markResult.marked, true);
    assert.equal(verifyRepoMapSynced(tmpDir).ok, false);

    fs.mkdirSync(path.join(tmpDir, 'src', 'features', 'new_feature'), { recursive: true });
    fs.writeFileSync(path.join(tmpDir, 'src', 'features', 'new_feature', 'index.ts'), 'export const n = 1;\n', 'utf8');
    assert.equal(checkRepoMapSync(tmpDir, { structureOnly: true }).ok, false);

    updateRepoMap(tmpDir, { quiet: true });
    assert.equal(verifyRepoMapSynced(tmpDir).ok, true);
    assert.ok(fs.readFileSync(path.join(tmpDir, 'REPO_MAP.md'), 'utf8').includes('src/features/new_feature/index.ts'));
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

export function runRepoMapTests() {
  assert.ok(fs.existsSync(path.join(ROOT, 'REPO_MAP.md')), 'REPO_MAP.md must exist');
  const sync = checkRepoMapSync(ROOT, { structureOnly: true });
  assert.equal(sync.ok, true, `REPO_MAP.md out of sync: ${sync.reason ?? ''}`);

  const claudeSettings = readJson('.claude/settings.json');
  assert.ok(Array.isArray(claudeSettings.hooks?.PreToolUse));
  assert.ok(Array.isArray(claudeSettings.hooks?.PostToolUse));
  assert.ok(Array.isArray(claudeSettings.hooks?.Stop));

  const pkg = readJson('package.json');
  assert.ok(pkg.scripts['map:update'] && pkg.scripts['map:lookup'] && pkg.scripts['map:check']);
  assert.ok(readSrc('CLAUDE.md').includes('query_repo_map.mjs') && readSrc('CLAUDE.md').includes('update_repo_map.mjs'));

  testHookWorkflowInSandbox();
}
