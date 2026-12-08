# Archer Defense Prototype

A 2D tower defense prototype featuring the Archer hero defending from the right side of the lane against targets advancing from the left. All character and skill animations are sliced losslessly from `art_source/archer_a_sheet.png` without redrawing.

## Commands
- `npm run dev` — start the interactive defense stage & sprite inspector
- `node tools/slice_sprites.mjs` — re-slice all 82 sprite frames and regenerate `src/features/player/animations.json`
- `node tests/player_animation.test.mjs` — validate sprite assets, two-digit naming, and data files
- `npm run build` — production build
