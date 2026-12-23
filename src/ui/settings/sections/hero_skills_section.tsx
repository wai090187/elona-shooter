import type {
  HeroSkillConfig,
  ProjectileStatConfig,
  RuntimeGameConfig,
} from '../../../shared/runtime_config';
import { matchesSearchQuery } from '../settings_filter_bar';
import { SkillCardSection } from './skill_card_section';

type HeroKey = 'archer' | 'gunner' | 'swordman' | 'paladin' | 'monk' | 'mage';

interface HeroSkillsSectionProps {
  heroKey: HeroKey;
  title: string;
  draft: RuntimeGameConfig;
  searchQuery?: string;
  onUpdateSkill: (
    heroKey: HeroKey,
    skillKey: string,
    patch: Partial<HeroSkillConfig>
  ) => void;
  onUpdateProjectile: (
    projKey: keyof RuntimeGameConfig['projectiles'],
    patch: Partial<ProjectileStatConfig>
  ) => void;
}

export function HeroSkillsSection({
  heroKey,
  title,
  draft,
  searchQuery = '',
  onUpdateSkill,
  onUpdateProjectile,
}: HeroSkillsSectionProps) {
  const hero = draft[heroKey];
  const heroMatches = matchesSearchQuery(searchQuery, title, hero.displayName, heroKey);
  const entries = Object.entries(hero.skills).filter(([skillKey, skill]) => {
    if (heroMatches) return true;
    return matchesSearchQuery(
      searchQuery,
      skill.label,
      skillKey,
      skill.projectileType,
      skill.hotkey,
      skill.damageType
    );
  });

  if (entries.length === 0) return null;

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <h3 className="font-display text-sm font-semibold text-amber-400">{title}</h3>
        <span className="font-mono text-xs text-slate-400">
          Base Damage: {hero.baseDamage}
        </span>
      </div>
      <div className="grid gap-3 md:grid-cols-2">
        {entries.map(([skillKey, skill]) => (
          <SkillCardSection
            key={`${heroKey}_${skillKey}`}
            heroKey={heroKey}
            skillKey={skillKey}
            skill={skill}
            baseDamage={hero.baseDamage}
            projectile={draft.projectiles[skill.projectileType]}
            onUpdateSkill={onUpdateSkill}
            onUpdateProjectile={onUpdateProjectile}
          />
        ))}
      </div>
    </div>
  );
}
