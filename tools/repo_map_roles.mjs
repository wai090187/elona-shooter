import path from 'node:path';

export const DOMAIN_SUMMARIES = {
  root: 'Entry points, build/TS config, AI instructions, and repo map',
  'src': 'Application entry shell & global styles',
  'src/core': 'Game loop, keyboard/pointer input, React engine hooks, audio entry',
  'src/core/audio': 'Audio assets, clip playback, WebAudio synth, IndexedDB clips, trimmer preview',
  'src/shared': 'Event bus, damage matrix, runtime config, actor factory',
  'src/shared/actor': 'Shared enemy/boss actor types & tick/stun/freeze/slow updater',
  'src/shared/runtime_config': 'Runtime config types, defaults/normalization, scaling, localStorage persistence',
  'src/shared/types': 'Shared TypeScript interfaces for heroes, enemies, and EventBus payloads',
  'src/features/player': '6 playable hero classes, shared buffs, atlases, renderers, stats, animations, sprites',
  'src/features/player/shared': 'Shared hero buff tracker (damage, shield, heal, DR, invulnerable)',
  'src/features/combat': 'Combat simulation, damage tracking, projectile & skill FX renderers, projectile stats',
  'src/features/enemies': '10 regular enemy units, manager, atlas, renderer, per-enemy stats/animations/sprites',
  'src/features/bosses': '2 boss units (slime_boss, ghost_blade), manager, atlas, renderer, stats/sprites',
  'src/features/levels': 'Defense stage state, 20-map progression, arena & stage canvas renderers, level stats',
  'src/features/squad': 'Multi-hero squad slots, AI skill priorities, Monk support targeting, squad stats',
  'src/ui': 'React HUD, action bar, squad panel, arena view, damage modal, sprite inspector',
  'src/ui/settings': 'Settings modal tabs, filters, inputs, footer actions',
  'src/ui/settings/sections': 'Modular settings editor sections & CapCut-style skill audio trimmer',
  tools: 'Sprite extraction scripts, repo map updater/query CLI, and enforcement hooks',
  'tools/hooks': 'Pre-edit lookup and post-change repo map sync hooks',
  tests: 'Automated verification tests for sprites, heroes, combat, stages, UI, and repo map',
  'tests/helpers': 'Shared file-reading and validation helpers for tests',
  'tests/runtime': 'Runtime simulation and unit tests executed via tsx --test',
};

const EXACT_FILE_ROLES = {
  'CLAUDE.md': 'AI engineering guidelines, commands, naming & event-bus rules',
  'README.md': 'Project overview and primary CLI commands',
  'REPO_MAP.md': 'Living architecture map, module relationships, and auto-indexed file graph',
  'index.html': 'HTML entry page and metadata',
  'package.json': 'Dependencies, npm scripts, and repo-map CLI commands',
  'tsconfig.json': 'TypeScript compiler configuration',
  'eslint.config.mjs': 'ESLint 9 flat config with auto-fix, unused imports, and architectural checks',
  'vite.config.ts': 'Vite bundler configuration',
  'metadata.json': 'Application metadata and capability declarations',
  'src/App.tsx': 'Root React layout combining header, arena, squad, HUD, modals',
  'src/main.tsx': 'React DOM bootstrap',
  'src/index.css': 'Tailwind CSS entry import',
  'src/shared/event_bus.ts': 'Typed pub/sub EventBus connecting decoupled features',
  'src/shared/damage_matrix.ts': 'Armor vs damage-type multiplier calculations',
  'src/shared/actor_factory.ts': 'Factory creating regular enemy & boss actor instances',
  'src/shared/types.ts': 'Barrel re-exporting shared hero, enemy, and event types',
  'src/shared/runtime_config.ts': 'Barrel exposing runtimeConfig singleton and helpers',
  'src/core/audio.ts': 'Main AudioEngine reacting to combat/hero/settings events',
  'src/core/audio/audio_assets.ts': 'Default skill audio asset URLs, base volumes, and debounce settings',
  'src/core/audio/audio_clips.ts': 'AudioBuffer/HTMLAudio playback bank with trim segment & custom clip support',
  'src/core/audio/audio_preview.ts': 'Audio decoding, waveform peak sampling, and trimmed segment preview player',
  'src/core/audio/audio_synth.ts': 'WebAudio synth fallbacks for shots and Paladin actions with volume scaling',
  'src/core/audio/custom_audio_store.ts': 'IndexedDB persistence for user-uploaded skill audio clips',
  'src/core/audio/skill_audio_resolver.ts': 'Resolves per-skill volume, custom clip ID, trim window, and default fallback',
  'src/core/game_loop.ts': 'Fixed-step animation frame loop with pause & delta clamping',
  'src/core/input.ts': 'Keyboard/mouse aim & skill hotkey bindings mapped to focused hero',
  'src/core/engine_types.ts': 'Engine hook state & callback interfaces',
  'src/core/use_game_engine.ts': 'Initializes managers, canvas loop, and EventBus subscriptions',
  'src/core/use_engine_actions.ts': 'UI action handlers dispatched into EventBus / engine',
  'src/shared/actor/actor_types.ts': 'Shared EnemyActor interface for regular enemies and bosses',
  'src/shared/actor/actor_status.ts': 'Enemy timers, stealth updates, and hit/knockback/status-effect appliers',
  'src/shared/actor/actor_combat_motion.ts': 'Enemy suicide leap/explosion logic and sprite clip frame advancement',
  'src/shared/actor/actor_updater.ts': 'Thin enemy/boss tick coordinator delegating status and combat motion',
  'src/shared/runtime_config/types.ts': 'TypeScript schemas for heroes, skills, audio config, passives, and stages',
  'src/shared/runtime_config/defaults.ts': 'Builds defaults and normalizes/migrates persisted runtime config',
  'src/shared/runtime_config/scaling.ts': 'Map/tier HP scaling helpers for monsters and bosses',
  'src/shared/runtime_config/storage.ts': 'Loads, saves, and resets runtimeConfig in localStorage',
  'src/shared/types/hero_types.ts': 'Hero classes, actions, skills, projectile kinds, and buff/snapshot types',
  'src/shared/types/enemy_types.ts': 'Enemy/boss kinds, armor/damage types, and TargetSnapshot interfaces',
  'src/shared/types/events_types.ts': 'Typed GameEvents event map for EventBus',
  'src/features/combat/combat_types.ts': 'Projectile, enemy projectile, active effect, and spawn payload interfaces',
  'src/features/combat/combat_geometry.ts': 'Capsule/segment hit geometry, crit rolling, and combat hit emitter',
  'src/features/combat/combat_instant_skills.ts': 'Crosshair, chain lightning, AoE burst, and area splash detonation logic',
  'src/features/combat/combat_melee_fx.ts': 'Melee attack arc/cleave and gun muzzle visual effect factories',
  'src/features/combat/combat_projectile_factory.ts': 'Hero projectile construction and instant-skill dispatch',
  'src/features/combat/combat_zone_updater.ts': 'Beam ticks, 5-wave lightning strike, and ground-zone DoT ticks',
  'src/features/combat/combat_projectile_updater.ts': 'Hero linear/flame, grenade, and sky-drop movement & bounds checks',
  'src/features/combat/combat_enemy_projectile_updater.ts': 'Enemy projectile creation, arc trajectory, and impact attack events',
  'src/features/combat/combat.ts': 'CombatSystem EventBus coordinator delegating spawning and projectile updates',
  'src/features/combat/damage_tracker.ts': 'Per-hero / per-skill damage & DPS telemetry aggregator',
  'src/features/combat/mage_flame_carpet_renderer.ts': 'Mage Flame Carpet radial glow, fire sprites, and ember renderer',
  'src/features/combat/mage_impact_fx_renderer.ts': 'Mage bolt splash, frozen field, and descending lightning strike FX renderer',
  'src/features/combat/mage_fx_renderer.ts': 'Mage projectile renderer and Mage skill FX dispatcher',
  'src/features/combat/mage_chain_lightning_renderer.ts': 'Mage Skill 2 twin-arc Chain Lightning & starburst renderer',
  'src/features/combat/paladin_melee_fx_renderer.ts': 'Paladin cleave, hex shield aura, bash spark, and immortal aura renderer',
  'src/features/combat/paladin_fx_renderer.ts': 'Paladin earth wave, holy jump FX, and melee aura dispatcher',
  'src/features/combat/enemy_projectile_renderer.ts': 'Enemy ranged projectile renderer (stone, bomb, pellet, fireball)',
  'src/features/combat/gunner_projectile_renderer.ts': 'Gunner projectile renderer (bullet, pierce rail, pellet, bazooka, flame, grenade)',
  'src/features/combat/archer_sword_projectile_renderer.ts': 'Archer and Swordman projectile/beam/wave renderer',
  'src/features/combat/combat_burst_fx_renderer.ts': 'Muzzle flash, crit spark, explosion, and impact burst FX renderer',
  'src/features/combat/boss_fx_renderer.ts': 'Slime Boss slam and Ghost Blade spectral slash FX renderer',
  'src/features/combat/sword_fx_renderer.ts': 'Swordman slash, fire, tornado, lightning, combo, and pillar FX renderer',
  'src/features/combat/projectile_renderer.ts': 'Master combat projectile & effect dispatch renderer',
  'src/features/enemies/enemy_spawner.ts': 'Instantiates all 10 regular enemy unit types with hover altitude variance',
  'src/features/enemies/enemy_combat_bridge.ts': 'Enemy hero/tower blocking, hit status effects, and ranged projectile spawn',
  'src/features/enemies/enemy_manager.ts': 'Regular enemy EventBus lifecycle coordinator and snapshot emitter',
  'src/features/player/paladin_skills.ts': 'Paladin skill & heavy-armor stun execution helpers',
  'src/features/player/shared/hero_buffs.ts': 'Shared timed hero buff tracker (damage, shield, heal, DR, invulnerable)',
  'src/features/levels/stage_popups.ts': 'Floating damage/status popup colors, factories, and age stepper',
  'src/features/levels/stage_phase_runner.ts': 'Map phase spawn queue, lane Y placement, break timers, and progression',
  'src/features/levels/defense_stage.ts': 'Stage EventBus & economy coordinator delegating popups and phase progression',
  'src/features/levels/map_progression.ts': 'Map/phase advancement and tier scaling calculations',
  'src/features/levels/arena_canvas_renderer.ts': 'Main battle canvas draw pipeline (stage -> ground FX -> actors -> FX)',
  'src/features/levels/stage_wall_renderer.ts': 'Watchtower, stone castle wall, crenellations, and gate canvas renderer',
  'src/features/levels/stage_background_renderer.ts': 'Bastion arches, walkway ledge, floor corridor, and wall canvas renderer',
  'src/features/levels/stage_hud_bars.ts': 'Castle HP bar and hero active buff icon HUD drawer',
  'src/features/levels/stage_hero_overlays.ts': 'Squad slot ring guides and per-hero HP/shield/revive bars',
  'src/features/levels/stage_crosshair_renderer.ts': 'Gunner range guide, aim reticle crosshair, and floating popup renderer',
  'src/features/levels/stage_renderer.ts': 'Barrel re-exporting stage background, hero overlays, and crosshair renderers',
  'src/features/squad/squad_events.ts': 'SquadManager EventBus listener bindings',
  'src/features/squad/squad_slots.ts': 'Squad slot rules, bounds clamping, hero factory, and blocker/layout builders',
  'src/features/squad/squad_monk_ai.ts': 'Monk auto-cast conditions and single/AoE support skill targeting',
  'src/features/squad/squad_defense_routing.ts': 'Ground lane defender lookup, hero damage, castle insurance, attack routing',
  'src/features/squad/squad_passives.ts': 'Team/personal passive pricing, EXP/coin multipliers, and phase shield/heal',
  'src/features/squad/squad_manager.ts': 'SquadManager EventBus orchestrator delegating slots, Monk AI, routing, passives',
  'tools/repo_map_roles.mjs': 'Domain summaries and automated file role descriptions',
  'tools/repo_map_scanner.mjs': 'Workspace directory scanner, ES import resolver, and tree fingerprint builder',
  'tools/update_repo_map.mjs': 'Updates REPO_MAP.md auto-section and verifies sync (--check/--watch)',
  'tools/query_repo_map.mjs': 'Looks up files, imports, and dependents in REPO_MAP.md & records lookup stamp',
  'tools/hooks/pre_edit_repo_map_check.mjs': 'PreToolUse hook requiring query_repo_map.mjs before code edits',
  'tools/hooks/post_change_repo_map_mark.mjs': 'PostToolUse hook auto-fixing edited files and syncing REPO_MAP.md',
  'tools/hooks/verify_repo_map_synced.mjs': 'Stop/CI hook blocking finish if REPO_MAP.md was not updated',
  'tools/eslint_project_rules.mjs': 'Custom ESLint rules enforcing >150 line split trigger and feature boundaries',
  'tools/sync_derived_stats.mjs': 'Auto-sync and check script for derived hero stats in JSON files',
};

export function describeFile(relPath) {
  if (EXACT_FILE_ROLES[relPath]) return EXACT_FILE_ROLES[relPath];
  const base = path.basename(relPath);
  if (base === 'stats.json' || base.endsWith('_stats.json')) return 'Data-driven combat/unit/level stats JSON';
  if (base === 'animations.json' || base.endsWith('_animations.json')) return 'Sprite clip frame & anchor definitions JSON';
  if (base.endsWith('_atlas.ts')) return 'Preloads sprite frames & exposes clip lookup';
  if (base.endsWith('_renderer.ts')) return 'Canvas 2D visual renderer';
  if (base.endsWith('_manager.ts')) return 'Spawns, updates, and emits snapshot events';
  if (base.endsWith('.test.mjs') || base.endsWith('.test.ts')) return 'Automated verification suite';
  if (relPath.startsWith('tools/slice_') || relPath.startsWith('tools/build_')) {
    return 'Lossless sprite sheet slicer script';
  }
  if (relPath.startsWith('src/ui/settings/sections/')) return 'Modular settings editor UI section';
  if (relPath.startsWith('src/ui/settings/')) return 'Settings modal tab or shared control';
  if (relPath.startsWith('src/ui/')) return 'React UI component or interaction hook';
  if (relPath.startsWith('src/features/enemies/')) return 'Enemy unit behavior/config module';
  if (relPath.startsWith('src/features/bosses/')) return 'Boss unit behavior/config module';
  if (relPath.startsWith('src/features/player/')) return 'Playable hero state machine & skill logic';
  return 'Project module';
}

export function getDomainKey(relPath) {
  if (!relPath.includes('/')) return 'root';
  const parts = relPath.split('/');
  if (parts[0] === 'tools' && parts[1] === 'hooks') return 'tools/hooks';
  if (parts[0] === 'tools') return 'tools';
  if (parts[0] === 'tests' && parts[1] === 'helpers') return 'tests/helpers';
  if (parts[0] === 'tests' && parts[1] === 'runtime') return 'tests/runtime';
  if (parts[0] === 'tests') return 'tests';
  if (parts[0] === 'src') {
    if (parts.length <= 2) return 'src';
    if (parts[1] === 'core' && parts[2] === 'audio') return 'src/core/audio';
    if (parts[1] === 'core') return 'src/core';
    if (parts[1] === 'shared' && parts[2] === 'actor') return 'src/shared/actor';
    if (parts[1] === 'shared' && parts[2] === 'runtime_config') return 'src/shared/runtime_config';
    if (parts[1] === 'shared' && parts[2] === 'types') return 'src/shared/types';
    if (parts[1] === 'shared') return 'src/shared';
    if (parts[1] === 'features' && parts[2] === 'player' && parts[3] === 'shared') return 'src/features/player/shared';
    if (parts[1] === 'features' && parts[2]) return `src/features/${parts[2]}`;
    if (parts[1] === 'ui' && parts[2] === 'settings' && parts[3] === 'sections') return 'src/ui/settings/sections';
    if (parts[1] === 'ui' && parts[2] === 'settings') return 'src/ui/settings';
    if (parts[1] === 'ui') return 'src/ui';
  }
  return parts.slice(0, 2).join('/');
}
