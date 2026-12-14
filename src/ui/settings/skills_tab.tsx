import { useState } from 'react';
import type {
  HeroSkillConfig,
  ProjectileStatConfig,
  RuntimeGameConfig,
} from '../../shared/runtime_config';
import { HeroSkillsSection } from './sections/hero_skills_section';
import { SettingsFilterBar, matchesSearchQuery } from './settings_filter_bar';
import type { SelectOption } from './settings_inputs';

type HeroKey = 'archer' | 'gunner' | 'swordman' | 'paladin' | 'monk' | 'mage';
type SkillHeroFilter = 'all' | HeroKey;

const SKILL_HERO_SECTIONS: readonly { heroKey: HeroKey; title: string }[] = [
  { heroKey: 'archer', title: 'Skill của Archer' },
  { heroKey: 'gunner', title: 'Skill của Gunner' },
  { heroKey: 'mage', title: 'Skill của Mage' },
  { heroKey: 'swordman', title: 'Skill của Swordman' },
  { heroKey: 'paladin', title: 'Skill của Paladin' },
  { heroKey: 'monk', title: 'Skill của Monk' },
];

const FILTER_OPTIONS: readonly SelectOption<SkillHeroFilter>[] = [
  { value: 'all', label: 'Tất cả Hero' },
  { value: 'archer', label: 'Archer' },
  { value: 'gunner', label: 'Gunner' },
  { value: 'mage', label: 'Mage' },
  { value: 'swordman', label: 'Swordman' },
  { value: 'paladin', label: 'Paladin' },
  { value: 'monk', label: 'Monk' },
];

interface SkillsTabProps {
  draft: RuntimeGameConfig;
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

export function SkillsTab({ draft, onUpdateSkill, onUpdateProjectile }: SkillsTabProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [filterValue, setFilterValue] = useState<SkillHeroFilter>('all');

  const visibleHeroSections = SKILL_HERO_SECTIONS.filter(({ heroKey, title }) => {
    if (filterValue !== 'all' && filterValue !== heroKey) return false;
    const hero = draft[heroKey];
    if (matchesSearchQuery(searchQuery, title, hero.displayName, heroKey)) return true;
    return Object.entries(hero.skills).some(([skillKey, skill]) =>
      matchesSearchQuery(
        searchQuery,
        skill.label,
        skillKey,
        skill.projectileType,
        skill.hotkey,
        skill.damageType
      )
    );
  });

  return (
    <div className="flex flex-col gap-5">
      <SettingsFilterBar
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        filterValue={filterValue}
        onFilterChange={setFilterValue}
        filterOptions={FILTER_OPTIONS}
        searchPlaceholder="Tìm skill theo tên, phím tắt, tên hero hoặc loại đạn..."
        filterLabel="Hero"
      />

      {visibleHeroSections.map(({ heroKey, title }) => (
        <HeroSkillsSection
          key={heroKey}
          heroKey={heroKey}
          title={title}
          draft={draft}
          searchQuery={searchQuery}
          onUpdateSkill={onUpdateSkill}
          onUpdateProjectile={onUpdateProjectile}
        />
      ))}

      {visibleHeroSections.length === 0 && (
        <div className="rounded-lg border border-slate-800 bg-slate-900/50 p-6 text-center text-xs text-slate-400">
          Không tìm thấy skill phù hợp.
        </div>
      )}
    </div>
  );
}
