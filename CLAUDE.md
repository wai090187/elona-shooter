# Project Rules for AI — Index

`elona-shooter`: 2D squad shooter / tower defense (React 19 + Vite + TypeScript + Tailwind). Feature-based layout; features communicate only via `event_bus`.

## Run & Verify
- Development server: `npm run dev` (runs Vite on port 3000)
- Build: `npm run build`
- Type check & ESLint (with boundary & >150-line warnings): `npm run lint`
- Auto-fix lint, derived hero stats, and repo map: `npm run lint:fix`
- Sync derived hero stats (`damage`, `shoot.cooldown`): `npm run sync:stats` (check: `npm run sync:stats:check`)
- Slice sprites from uncut art: `node tools/slice_sprites.mjs`
- Run all tests (static + runtime `tsx --test`): `npm test`
- Repo map lookup (mandatory before editing code): `node tools/query_repo_map.mjs <keyword_or_path>`
- Repo map update (mandatory after editing or adding files/folders): `node tools/update_repo_map.mjs`

## Mandatory Repo Map Workflow (Enforced by Hooks)
1. **Before editing/creating code**: run `node tools/query_repo_map.mjs <keyword_or_path>` (or `--overview`) to inspect affected modules, imports, and dependents. `.claude/settings.json` (`PreToolUse`) blocks edits without a recent lookup.
2. **After modifying or adding files/folders**: run `node tools/update_repo_map.mjs` to regenerate `REPO_MAP.md`. Both `.claude/settings.json` (`PostToolUse` + `Stop`) and `prelint`/`prebuild` verify sync.

## Detail files

- [CLAUDE/01_overview.md](CLAUDE/01_overview.md) — stack, run & verify commands, high-level architecture
- [CLAUDE/02_folder_structure.md](CLAUDE/02_folder_structure.md) — annotated directory tree and layout rules
- [CLAUDE/03_coding_rules.md](CLAUDE/03_coding_rules.md) — naming conventions, `stats.json` policy, asset pipeline

## Non-negotiables (quick reference)

- Dev server `npm run dev` (port 3000) · lint `npm run lint` · build `npm run build` · test `node tests/player_animation.test.mjs`
- `art_source/` is never modified — slice via `tools/` scripts into each feature's `sprites/`
- All balance numbers live in `stats.json`, never hardcoded
- `lowercase_snake_case` filenames, two-digit animation frame indices, no empty folders
