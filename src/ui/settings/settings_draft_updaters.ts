import type {
  HeroSkillConfig,
  HeroStatsConfig,
  ProjectileStatConfig,
  RuntimeGameConfig,
} from '../../shared/runtime_config';

export type HeroConfigKey = 'archer' | 'gunner' | 'swordman' | 'paladin' | 'monk' | 'mage';

const HERO_NORMAL_PROJ: Partial<Record<HeroConfigKey, 'arrow' | 'bullet' | 'mage_bolt'>> = {
  archer: 'arrow',
  gunner: 'bullet',
  mage: 'mage_bolt',
};

export function applyHeroFieldDraft(
  prev: RuntimeGameConfig,
  heroKey: HeroConfigKey,
  patch: Partial<HeroStatsConfig>
): RuntimeGameConfig {
  const nextHero = { ...prev[heroKey], ...patch };
  let nextProjectiles = prev.projectiles;
  const linkedProjKey = HERO_NORMAL_PROJ[heroKey];
  if (typeof patch.normalRange === 'number' && linkedProjKey) {
    const currentProj = prev.projectiles[linkedProjKey];
    nextProjectiles = {
      ...prev.projectiles,
      [linkedProjKey]: {
        ...currentProj,
        maxRange: patch.normalRange,
        ...(linkedProjKey !== 'bullet' && currentProj.speed > 0
          ? { lifetime: Math.round((patch.normalRange / currentProj.speed) * 100) / 100 }
          : {}),
      },
    };
  }
  return { ...prev, [heroKey]: nextHero, projectiles: nextProjectiles };
}

export function applySkillFieldDraft(
  prev: RuntimeGameConfig,
  heroKey: HeroConfigKey,
  skillKey: string,
  patch: Partial<HeroSkillConfig>
): RuntimeGameConfig {
  const hero = prev[heroKey];
  const nextSkill: HeroSkillConfig = { ...hero.skills[skillKey], ...patch };
  nextSkill.damage = Math.max(1, Math.round((hero.baseDamage * nextSkill.damagePercent) / 100));
  return {
    ...prev,
    [heroKey]: { ...hero, skills: { ...hero.skills, [skillKey]: nextSkill } },
  };
}

export function applyProjectileFieldDraft(
  prev: RuntimeGameConfig,
  projKey: keyof RuntimeGameConfig['projectiles'],
  patch: Partial<ProjectileStatConfig>
): RuntimeGameConfig {
  const nextProj = { ...prev.projectiles[projKey], ...patch };
  const syncedRange = nextProj.maxRange;
  return {
    ...prev,
    ...(projKey === 'arrow' && typeof syncedRange === 'number'
      ? { archer: { ...prev.archer, normalRange: syncedRange } }
      : {}),
    ...(projKey === 'bullet' && typeof syncedRange === 'number'
      ? { gunner: { ...prev.gunner, normalRange: syncedRange } }
      : {}),
    ...(projKey === 'mage_bolt' && typeof syncedRange === 'number'
      ? { mage: { ...prev.mage, normalRange: syncedRange } }
      : {}),
    projectiles: { ...prev.projectiles, [projKey]: nextProj },
  };
}
