# Project Overview

`elona-shooter` — a 2D tower-defense / squad shooter game inspired by Elona, built with **React 19 + Vite + TypeScript + Tailwind CSS**.

## Stack

- React 19 (`App.tsx`, `main.tsx`) + Vite 8
- TypeScript (strict, `tsc --noEmit` for lint)
- Tailwind CSS 4 via `@tailwindcss/vite`
- `lucide-react` icons, `motion` animations
- Game state lives in feature modules under `src/features/`, not in React state

## Run & Verify

- Dev server: `npm run dev` (Vite on port 3000)
- Build: `npm run build`
- Type check / lint: `npm run lint` (`tsc --noEmit`)
- Slice sprites from uncut art: `node tools/slice_sprites.mjs` (other slice scripts live in `tools/`)
- Run tests: `node tests/player_animation.test.mjs`

## High-level architecture

- `src/core/` — game loop, input handling, audio. Framework-level, no game rules.
- `src/shared/` — `event_bus` (the ONLY way features talk to each other), shared types, actor factory, damage matrix, runtime config.
- `src/features/` — self-contained game systems: `player` (hero classes), `squad` (slot/team management), `enemies`, `bosses`, `combat` (projectiles), `levels` (defense stage layout).
- `src/ui/` — React HUD components (HUD, action bar, settings modal, sprite inspector, squad panel).
- `art_source/` — original uncut sprite sheets. Never redraw or overwrite.
- `tools/` — Node scripts that slice sprite sheets into frames.
- `tests/` — Node `.mjs` tests for slicing, data files, animation state logic.
