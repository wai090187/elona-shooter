# Folder Structure

Feature-based layout. Each feature owns its sprites, `stats.json`, `animations.json`, and logic.

```
art_source/          original uncut sprite sheets (e.g. archer_a_sheet.png). NEVER redraw or overwrite.
tools/               asset scripts: slice_sprites.mjs, build_enemy_sprites.mjs, slice_*_sprites.mjs, etc.
tests/               automated tests (.mjs) for slicing, data files, animation state logic.

src/
  App.tsx / main.tsx / index.css   React entry points
  core/
    game_loop.ts                   fixed-timestep game loop
    input.ts                       keyboard/mouse input
    audio.ts, audio/               sound playback
  shared/
    event_bus.ts                   pub/sub bus — the ONLY communication channel between features
    types.ts, types/               shared TS types (HeroClass, DamageType, slots, ...)
    actor_factory.ts               builds actor instances
    damage_matrix.ts               damage type effectiveness
    runtime_config.ts, runtime_config/
  features/
    player/                        hero classes: archer, gunner, monk, swordman
      player.ts, gunner.ts, monk.ts, swordman.ts
      renderer(s), animations.json, stats.json, sprites/
    squad/                         team/slot management
      squad_manager.ts             hero slots: tower, wall, ground_0..3, melee_0..1
      stats.json                   slot positions, copper, team limits
    enemies/                       regular enemies: goblin, slime, bird, monkey_thrower,
                                   white_bear, mouse_pike
      enemy_manager.ts, enemy_atlas.ts, enemy_renderer.ts, stats.json, sprites/
    bosses/                        boss enemies: slime_boss, ghost_blade
      boss_manager.ts, boss_atlas.ts, boss_renderer.ts, stats.json, sprites/
    combat/                        projectile simulation + renderer, stats.json
    levels/                        defense stage: player on the right,
                                   targets advancing from the left; stats.json
  ui/                              React components: hud.tsx, action_bar.tsx,
                                   settings_modal.tsx, sprite_inspector.tsx, squad_panel.tsx
```

## Rules of thumb

- Features must NOT import each other directly — communicate exclusively through `event_bus`.
- Keep all tunable stats (HP, speed, damage, cooldowns, projectile properties, slot positions) in each feature's `stats.json`.
- Do not create empty folders in advance — add them when the first file lands.
