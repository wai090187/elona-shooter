import type { CastleConfig } from '../castle_types';
import type { ArmorDamageMatrix } from '../damage_matrix';
import type { MercenaryConfig } from '../mercenary_types';
import type {
  BossKind,
  EnemyStats,
  PersonalPassiveId,
  ProjectileKind,
  RegularEnemyKind,
  TeamPassiveId,
} from '../types';
import type {
  HeroStatsConfig,
  ProjectileStatConfig,
} from './hero_config_types';

export type { CastleConfig, CastleUpgradeConfig, CastleUpgradeId } from '../castle_types';
export type { MercenaryBaseStats, MercenaryConfig, MercenaryKind } from '../mercenary_types';

export type {
  HeroLevelPassiveConfig,
  HeroLevelPassiveKind,
  HeroPassiveApplyScope,
  HeroSkillConfig,
  HeroStatsConfig,
  ProjectileStatConfig,
  SkillAudioConfig,
} from './hero_config_types';

export interface TeamPassiveConfig {
  label: string;
  description: string;
  stepPercent?: number;
  stepCopper?: number;
  stepDamage?: number;
  baseCostCopper: number;
  costStepCopper: number;
}

export interface PersonalPassiveConfig {
  label: string;
  description: string;
  stepPercent: number;
  baseCostCopper: number;
  costStepCopper: number;
  ammoOnly: boolean;
}

export interface PassivesConfig {
  team: Record<TeamPassiveId, TeamPassiveConfig>;
  personal: Record<PersonalPassiveId, PersonalPassiveConfig>;
}

export interface ProgressionConfig {
  totalMaps: number;
  baseMonsterCount: number;
  mapGrowthPercent: number;
  fixedPhasesPerMap: number;
  phaseBreakSeconds: number;
  bossEveryMaps: number;
  dropChance: number;
  castleMaxHp: number;
  heroReviveSeconds: number;
  heroReviveHpPercent: number;
  showUnselectedHeroInfo: boolean;
  autoSkillFailChancePercent: number;
  autoTestRun: boolean;
}

export interface TierScalingConfig {
  maxMonsterTiers: number;
  monsterBaseHp: number;
  monsterTierGrowthPercent: number;
  bossBaseHp: number;
  bossTierGrowthPercent: number;
  bossTierFlatBonus: number;
  mapScalingInterval: number;
  mapMonsterHpPercent: number;
  mapMonsterDamagePercent: number;
  mapMonsterSpeedPercent: number;
}

export interface RuntimeGameConfig {
  configRevision?: number;
  archer: HeroStatsConfig;
  gunner: HeroStatsConfig;
  swordman: HeroStatsConfig;
  monk: HeroStatsConfig;
  mage: HeroStatsConfig;
  paladin: HeroStatsConfig;
  passives: PassivesConfig;
  projectiles: Record<ProjectileKind, ProjectileStatConfig>;
  monsters: Record<RegularEnemyKind, EnemyStats>;
  bosses: Record<BossKind, EnemyStats>;
  progression: ProgressionConfig;
  scaling: TierScalingConfig;
  castle: CastleConfig;
  mercenaries: MercenaryConfig;
  armorMatrix: ArmorDamageMatrix;
}
