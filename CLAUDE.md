# Project Rules for AI — Index

`elona-shooter`: 2D squad shooter / tower defense (React 19 + Vite + TypeScript + Tailwind). Feature-based layout; features communicate only via `event_bus`.

## Detail files

- [CLAUDE/01_overview.md](CLAUDE/01_overview.md) — stack, run & verify commands, high-level architecture
- [CLAUDE/02_folder_structure.md](CLAUDE/02_folder_structure.md) — annotated directory tree and layout rules
- [CLAUDE/03_coding_rules.md](CLAUDE/03_coding_rules.md) — naming conventions, `stats.json` policy, asset pipeline

## Non-negotiables (quick reference)

- Dev server `npm run dev` (port 3000) · lint `npm run lint` · build `npm run build` · test `node tests/player_animation.test.mjs`
- `art_source/` is never modified — slice via `tools/` scripts into each feature's `sprites/`
- All balance numbers live in `stats.json`, never hardcoded
- `lowercase_snake_case` filenames, two-digit animation frame indices, no empty folders
