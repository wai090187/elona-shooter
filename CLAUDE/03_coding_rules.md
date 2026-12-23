# Naming & Code Rules

## Naming

- `lowercase_snake_case` for ALL new files, folders, and sprite frames.
- No spaces, no accented characters in filenames.
- Animation frames use two-digit indices: `idle_00.png`, `move_01.png`, `shoot_04.png`.
- TypeScript: follow existing conventions in neighboring files (the codebase mixes classes and functions — check the feature you're editing).

## Architecture

- Features must NOT call each other directly; communicate exclusively through `event_bus` (`src/shared/event_bus.ts`).
- Keep all stats (HP, speed, damage, cooldowns, projectile properties, squad slot layout) in `stats.json` — never hardcode balance numbers in logic.
- `art_source/` is read-only input for `tools/` slice scripts; sliced output goes to each feature's `sprites/` folder.

## Data & assets

- Sprite slicing is done by scripts in `tools/` (`node tools/slice_sprites.mjs` and siblings), not by hand-editing PNGs.
- When adding a new enemy/boss/hero: add its `stats.json` entries, atlas/manager wiring, and sliced sprites following the existing feature's pattern.
