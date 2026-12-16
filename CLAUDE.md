# Project Rules for AI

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

## Folder Structure (Feature-Based)
- `art_source/`: original uncut sprite sheets (`archer_a_sheet.png`). Never redraw or overwrite source art.
- `tools/`: helper asset scripts (`slice_sprites.mjs`).
- `src/core/`: game loop, input, audio.
- `src/shared/`: shared event bus and shared types used by 2+ features.
- `src/features/player/`: archer state machine, renderer, `stats.json`, `animations.json`, `sprites/`.
- `src/features/enemies/`: regular enemies (`goblin`, `slime`, `bird`, `monkey_thrower`, `white_bear`, `mouse_pike`), `enemy_manager.ts`, `enemy_atlas.ts`, `enemy_renderer.ts`.
- `src/features/bosses/`: boss enemies (`slime_boss`, `ghost_blade`), `boss_manager.ts`, `boss_atlas.ts`, `boss_renderer.ts`.
- `src/features/combat/`: projectile simulation, projectile renderer, `stats.json`.
- `src/features/levels/`: defense stage (player on right, targets advancing from left), `stats.json`.
- `src/ui/`: HUD, controls, sprite inspector.
- `tests/`: automated tests for slicing, data files, and animation state logic.

## Naming & Code Rules
- Use `lowercase_snake_case` for all new files, folders, and sprite frames.
- No spaces and no accented characters in filenames.
- Animation frames use two-digit indices: `idle_00.png`, `move_01.png`, `shoot_04.png`.
- Features must NOT call each other directly; communicate exclusively through `event_bus`.
- Keep all stats (HP, speed, damage, cooldowns, projectile properties) in `stats.json`.
- Do not create empty folders in advance.
