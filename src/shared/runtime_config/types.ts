import type {
  BossKind,
  EnemyStats,
  PersonalPassiveId,
  ProjectileKind,
  RegularEnemyKind,
  TeamPassiveId,
} from '../types';

export interface HeroSkillConfig {
  label: string;
  hotkey: string;
  cooldown: number;
  projectileType: ProjectileKind;
  damagePercent: number;
  damage: number;
  ammoCost?: number;
  pelletCount?: number;
  spreadRad?: number;
  knockbackX?: number;
  dotDps?: number;
  dotDuration?: number;
  grenadeCount?: number;
  fuseSeconds?: number;
  buffPercent?: number;
  buffDuration?: number;
}

export interface HeroStatsConfig {
  id: string;
  displayName: string;
  maxHp: number;
  baseDamage: number;
  critChancePercent: number;
  critDamagePercent: number;
  expBase: number;
  expGrowthPercent: number;
  moveSpeed?: number;
  meleeRange?: number;
  jumpVelocity?: number;
  gravity?: number;
  facing: number;
  spriteScale: number;
  attackCooldown: number;
  quickShotCooldown?: number;
  magSize?: number;
  reloadTime?: number;
  usesAmmo?: boolean;
  stationaryPost?: boolean;
  skills: Record<string, HeroSkillConfig>;
}

export interface ProjectileStatConfig {
  speed: number;
  damage: number;
  pierce: number;
  hitRadius: number;
  splashRadius?: number;
  knockbackX?: number;
  dotDps?: number;
  dotDuration?: number;
  fuseSeconds?: number;
  lifetime: number;
  kind: 'linear' | 'sky_drop' | 'beam' | 'flame' | 'grenade';
}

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
  archer: HeroStatsConfig;
  gunner: HeroStatsConfig;
  swordman: HeroStatsConfig;
  monk: HeroStatsConfig;
  passives: PassivesConfig;
  projectiles: Record<ProjectileKind, ProjectileStatConfig>;
  monsters: Record<RegularEnemyKind, EnemyStats>;
  bosses: Record<BossKind, EnemyStats>;
  progression: ProgressionConfig;
  scaling: TierScalingConfig;
}
