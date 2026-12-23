export type {
  HeroLevelPassiveConfig,
  HeroLevelPassiveKind,
  HeroPassiveApplyScope,
  HeroSkillConfig,
  HeroStatsConfig,
  PassivesConfig,
  PersonalPassiveConfig,
  ProjectileStatConfig,
  ProgressionConfig,
  RuntimeGameConfig,
  SkillAudioConfig,
  TeamPassiveConfig,
  TierScalingConfig,
} from './runtime_config/types';

export {
  MONSTER_TIER_ORDER,
  DEFAULT_MONSTER_TIERS,
  BOSS_TIER_ORDER,
  cloneDefaults,
} from './runtime_config/defaults';

export {
  clampMaxMonsterTiers,
  computeMonsterHpForTier,
  getMonsterTier,
  getSortedMonsterKindsByTier,
  recalculateMonsterTierHps,
  recalculateBossTierHps,
  resetMonsterHpToTier,
  setMaxMonsterTiers,
  updateMonsterTier,
} from './runtime_config/scaling';

export {
  computeMapScalingBrackets,
  computeMapScaledStat,
  resolveMapScaledEnemyStats,
} from './runtime_config/map_scaling';

export {
  runtimeConfig,
  getRuntimeConfigSnapshot,
  hasCustomDefaultConfig,
  getRuntimeDefaultConfig,
  getRuntimeUnitStats,
  applyRuntimeConfig,
  saveAsDefaultRuntimeConfig,
  resetRuntimeConfigToDefaults,
  resetRuntimeConfigToFactoryDefaults,
  parseImportedRuntimeConfig,
} from './runtime_config/storage';
