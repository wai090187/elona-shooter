import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, readSrc } from './helpers/test_context.mjs';

function validateModularArchitecture() {
  for (const splitFile of [
    'src/core/audio/audio_assets.ts',
    'src/core/audio/audio_clips.ts',
    'src/core/audio/audio_preview.ts',
    'src/core/audio/audio_synth.ts',
    'src/core/audio/custom_audio_store.ts',
    'src/core/audio/skill_audio_resolver.ts',
    'src/core/engine_types.ts',
    'src/core/use_game_engine.ts',
    'src/core/use_engine_actions.ts',
    'src/features/levels/arena_canvas_renderer.ts',
    'src/shared/actor/actor_types.ts',
    'src/shared/actor/actor_updater.ts',
    'src/shared/runtime_config/types.ts',
    'src/shared/runtime_config/defaults.ts',
    'src/shared/runtime_config/scaling.ts',
    'src/shared/runtime_config/storage.ts',
    'src/shared/types/hero_types.ts',
    'src/shared/types/enemy_types.ts',
    'src/shared/types/events_types.ts',
    'src/ui/app_header.tsx',
    'src/ui/defense_arena_section.tsx',
    'src/ui/use_canvas_interaction.ts',
  ]) {
    assert.ok(fs.existsSync(path.join(ROOT, splitFile)), `Missing modular file ${splitFile}`);
  }
}

function validateCoreUiAndAppWiring() {
  const actionBarSrc = readSrc('src/ui/action_bar.tsx') + '\n' + readSrc('src/ui/action_bar_buttons.ts');
  const hudSrc =
    readSrc('src/ui/hud.tsx') +
    '\n' +
    readSrc('src/ui/hud_hero_vitals.tsx') +
    '\n' +
    readSrc('src/ui/hud_playback_controls.tsx');
  const squadPanelSrc =
    readSrc('src/ui/squad_panel.tsx') +
    '\n' +
    readSrc('src/ui/squad_slot_card.tsx') +
    '\n' +
    readSrc('src/ui/squad_slot_select.tsx') +
    '\n' +
    readSrc('src/ui/squad_slot_actions.tsx') +
    '\n' +
    readSrc('src/ui/squad_passives_section.tsx');
  const inputSrc = readSrc('src/core/input.ts') + '\n' + readSrc('src/core/input_bindings.ts');
  const eventsSrc = readSrc('src/shared/types/events_types.ts') + '\n' + readSrc('src/shared/types/player_events_types.ts');
  const useEngineSrc = readSrc('src/core/use_game_engine.ts') + '\n' + readSrc('src/core/engine_atlases.ts');
  const useActionsSrc = readSrc('src/core/use_engine_actions.ts');
  const arenaRendererSrc = readSrc('src/features/levels/arena_canvas_renderer.ts') + '\n' + readSrc('src/features/levels/stage_hero_renderer.ts');
  const appHeaderSrc = readSrc('src/ui/app_header.tsx');
  const appSrc = readSrc('src/App.tsx') + '\n' + readSrc('src/ui/app_modals.tsx');

  assert.equal(actionBarSrc.includes("action: 'shoot'"), false);
  assert.equal(actionBarSrc.includes("action: 'quick_shot'"), false);
  assert.ok(actionBarSrc.includes('${Math.ceil(cd)}s') && actionBarSrc.includes('isSkillDisabled'));
  assert.ok(hudSrc.includes('castleHp') && hudSrc.includes('No CD:') && !hudSrc.includes('Shots '));
  assert.ok(
    squadPanelSrc.includes('!slot.meleeOnly') &&
      squadPanelSrc.includes('value="archer"') &&
      squadPanelSrc.includes('value="gunner"') &&
      squadPanelSrc.includes('value="mage"') &&
      squadPanelSrc.includes('value="paladin"') &&
      squadPanelSrc.includes('onToggleHeroSkill')
  );
  assert.ok(inputSrc.includes('mageActions') && inputSrc.includes('paladinActions') && !inputSrc.includes('quick_shot'));
  assert.ok(eventsSrc.includes("'input:toggle_no_cooldown'") && eventsSrc.includes("'hero:damaged'"));

  assert.ok(
    useEngineSrc.includes('const activeId = squad.getActiveHeroId();') &&
      useEngineSrc.includes('if (activeId && payload.id !== activeId) return;') &&
      useEngineSrc.includes('createMageAtlas') &&
      useEngineSrc.includes('createPaladinAtlas') &&
      useActionsSrc.includes('handleToggleNoCooldown') &&
      arenaRendererSrc.includes('renderMagePlayer') &&
      arenaRendererSrc.includes('renderPaladinPlayer') &&
      arenaRendererSrc.includes('renderMonkSupportEffects') &&
      arenaRendererSrc.includes('renderHeroBuffEffects') &&
      arenaRendererSrc.includes('renderHeroUnderfootBuffEffects') &&
      arenaRendererSrc.includes('renderMageGroundZones') &&
      arenaRendererSrc.indexOf('renderMageGroundZones') < arenaRendererSrc.indexOf('renderEnemyActor') &&
      appHeaderSrc.includes('Bảng Dame') &&
      appSrc.includes('<DamageSummaryModal') &&
      appSrc.includes('<SkillOfferBanner') &&
      hudSrc.includes('LevelUpOfferButton') &&
      squadPanelSrc.includes('LevelUpOfferButton') &&
      squadPanelSrc.includes('useSquadCelebrations') &&
      squadPanelSrc.includes('SquadCelebrationFx') &&
      readSrc('src/core/audio.ts').includes('playCelebrationSound') &&
      appSrc.includes('onTierUpgradeSound') &&
      fs.existsSync(path.join(ROOT, 'src/ui/squad_celebration_fx.tsx')) &&
      fs.existsSync(path.join(ROOT, 'src/ui/squad_celebration_detector.ts')) &&
      fs.existsSync(path.join(ROOT, 'src/ui/use_squad_celebrations.ts')) &&
      fs.existsSync(path.join(ROOT, 'src/ui/level_up_offer_button.tsx')) &&
      fs.existsSync(path.join(ROOT, 'src/ui/use_skill_offer_modal.ts')) &&
      fs.existsSync(path.join(ROOT, 'src/ui/skill_offer_banner.tsx')) &&
      fs.existsSync(path.join(ROOT, 'src/ui/damage_summary_modal.tsx'))
  );
}

function validateSettingsUi() {
  for (const tabFile of [
    'gameplay_tab.tsx', 'main_heroes_tab.tsx', 'skills_tab.tsx',
    'passives_tab.tsx', 'monsters_tab.tsx', 'boss_map_tab.tsx',
  ]) {
    const tabSrc = readSrc(`src/ui/settings/${tabFile}`);
    assert.ok(tabSrc.includes('SettingsFilterBar'), `Missing SettingsFilterBar in ${tabFile}`);
  }
  const settingsModalSrc =
    readSrc('src/ui/settings_modal.tsx') +
    '\n' +
    readSrc('src/ui/settings/settings_tab_content.tsx') +
    '\n' +
    readSrc('src/ui/settings/use_settings_modal_state.ts');
  const settingsInputsSrc =
    readSrc('src/ui/settings/settings_inputs.tsx') +
    '\n' +
    readSrc('src/ui/settings/settings_select_inputs.tsx');
  const settingsFooterSrc = readSrc('src/ui/settings/settings_footer_section.tsx');
  const armorMatrixSrc = readSrc('src/ui/settings/sections/armor_matrix_section.tsx');
  const heroBaseSrc = readSrc('src/ui/settings/sections/hero_base_section.tsx');
  const skillCardSrc =
    readSrc('src/ui/settings/sections/skill_card_section.tsx') +
    '\n' +
    readSrc('src/ui/settings/sections/skill_card_extra_params.tsx') +
    '\n' +
    readSrc('src/ui/settings/sections/skill_card_projectile_params.tsx');
  const monsterListSrc =
    readSrc('src/ui/settings/sections/monster_list_section.tsx') +
    '\n' +
    readSrc('src/ui/settings/sections/monster_card_item.tsx');
  const bossListSrc = readSrc('src/ui/settings/sections/boss_list_section.tsx');
  const storageSrc = readSrc('src/shared/runtime_config/storage.ts');

  assert.ok(
    settingsModalSrc.includes("id: 'gameplay'") &&
      settingsModalSrc.includes("id: 'passives'") &&
      settingsModalSrc.includes('onSaveOnly={() =>') &&
      settingsFooterSrc.includes('onSaveOnly') &&
      /onClick=\{onSaveOnly\}[\s\S]*?>\s*Lưu\s*<\/button>/.test(settingsFooterSrc) &&
      settingsInputsSrc.includes('draftText') &&
      settingsInputsSrc.includes('onBlur') &&
      armorMatrixSrc.includes('MatrixPercentInput') &&
      heroBaseSrc.includes('Tầm bay xa đạn thường (px)') &&
      skillCardSrc.includes('Tầm bay xa (px)') &&
      skillCardSrc.includes('enabled: !skillEnabled') &&
      skillCardSrc.includes('castTime') &&
      skillCardSrc.includes('freezeDuration') &&
      skillCardSrc.includes('stunDuration') &&
      skillCardSrc.includes('SkillAudioSection') &&
      readSrc('src/ui/settings/sections/skill_card_projectile_params.tsx').includes('useState(false)') &&
      readSrc('src/ui/settings/sections/skill_card_projectile_params.tsx').includes('aria-expanded={expanded}') &&
      readSrc('src/ui/settings/sections/skill_audio_section.tsx').includes('useState(false)') &&
      readSrc('src/ui/settings/sections/skill_audio_section.tsx').includes('aria-expanded={expanded}') &&
      fs.existsSync(path.join(ROOT, 'src/ui/settings/sections/skill_audio_section.tsx')) &&
      fs.existsSync(path.join(ROOT, 'src/ui/settings/sections/audio_trimmer_timeline.tsx')) &&
      storageSrc.includes('runtimeConfig.paladin = fresh.paladin') &&
      readSrc('src/ui/settings/sections/hero_progression_section.tsx').includes('Tỷ lệ rớt tiền (%)') &&
      fs.existsSync(path.join(ROOT, 'src/ui/settings/sections/monster_map_scaling_section.tsx')) &&
      monsterListSrc.includes('Kích cỡ (%)') &&
      bossListSrc.includes('Kích cỡ (%)')
  );
}

export function runUiAndSettingsTests() {
  validateModularArchitecture();
  validateCoreUiAndAppWiring();
  validateSettingsUi();
}
