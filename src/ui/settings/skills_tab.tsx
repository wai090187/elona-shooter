import type {
  HeroSkillConfig,
  ProjectileStatConfig,
  RuntimeGameConfig,
} from '../../shared/runtime_config';
import { HeroSkillsSection } from './sections/hero_skills_section';

interface SkillsTabProps {
  draft: RuntimeGameConfig;
  onUpdateSkill: (
    heroKey: 'archer' | 'gunner' | 'swordman' | 'monk',
    skillKey: string,
    patch: Partial<HeroSkillConfig>
  ) => void;
  onUpdateProjectile: (
    projKey: keyof RuntimeGameConfig['projectiles'],
    patch: Partial<ProjectileStatConfig>
  ) => void;
}

export function SkillsTab({ draft, onUpdateSkill, onUpdateProjectile }: SkillsTabProps) {
  return (
    <div className="flex flex-col gap-6">
      <HeroSkillsSection
        heroKey="archer"
        title="Skill của Archer"
        draft={draft}
        onUpdateSkill={onUpdateSkill}
        onUpdateProjectile={onUpdateProjectile}
      />
      <HeroSkillsSection
        heroKey="gunner"
        title="Skill của Gunner"
        draft={draft}
        onUpdateSkill={onUpdateSkill}
        onUpdateProjectile={onUpdateProjectile}
      />
      <HeroSkillsSection
        heroKey="swordman"
        title="Skill của Swordman"
        draft={draft}
        onUpdateSkill={onUpdateSkill}
        onUpdateProjectile={onUpdateProjectile}
      />
      <HeroSkillsSection
        heroKey="monk"
        title="Skill của Monk"
        draft={draft}
        onUpdateSkill={onUpdateSkill}
        onUpdateProjectile={onUpdateProjectile}
      />
    </div>
  );
}
