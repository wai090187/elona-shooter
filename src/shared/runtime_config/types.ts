import type { ArmorDamageMatrix } from '../damage_matrix';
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

export type {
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
}

export interface TierScalingConfig {
  monsterBaseHp: number;
  monsterTierGrowthPercent: number;
  bossBaseHp: number;
  bossTierGrowthPercent: number;
  bossTierFlatBonus: number;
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
  armorMatrix: ArmorDamageMatrix;
}
