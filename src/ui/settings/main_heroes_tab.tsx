import { useState } from 'react';
import type { HeroStatsConfig, RuntimeGameConfig } from '../../shared/runtime_config';
import { HeroBaseSection } from './sections/hero_base_section';
import { HeroLevelPassiveSection } from './sections/hero_level_passive_section';
import { HeroProgressionSection } from './sections/hero_progression_section';
import { SettingsFilterBar, matchesSearchQuery } from './settings_filter_bar';
import type { SelectOption } from './settings_inputs';

type HeroKey = 'archer' | 'gunner' | 'swordman' | 'paladin' | 'monk' | 'mage';
type HeroFilter = 'all' | HeroKey;

interface MainHeroesTabProps {
  draft: RuntimeGameConfig;
  onUpdateHero: (heroKey: HeroKey, patch: Partial<HeroStatsConfig>) => void;
}

const HERO_ITEMS: readonly { key: HeroKey; title: string }[] = [
  { key: 'archer', title: 'Main Archer' },
  { key: 'gunner', title: 'Main Gunner' },
  { key: 'mage', title: 'Main Mage (Pháp sư)' },
  { key: 'swordman', title: 'Main Swordman' },
  { key: 'paladin', title: 'Main Paladin (Hộ vệ)' },
  { key: 'monk', title: 'Wall Monk (Hỗ trợ)' },
];

const FILTER_OPTIONS: readonly SelectOption<HeroFilter>[] = [
  { value: 'all', label: 'Tất cả Hero' },
  { value: 'archer', label: 'Archer' },
  { value: 'gunner', label: 'Gunner' },
  { value: 'mage', label: 'Mage' },
  { value: 'swordman', label: 'Swordman' },
  { value: 'paladin', label: 'Paladin' },
  { value: 'monk', label: 'Monk' },
];

export function MainHeroesTab({ draft, onUpdateHero }: MainHeroesTabProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [filterValue, setFilterValue] = useState<HeroFilter>('all');

  const visibleHeroes = HERO_ITEMS.filter(({ key, title }) => {
    if (filterValue !== 'all' && filterValue !== key) return false;
    const hero = draft[key];
    return matchesSearchQuery(
      searchQuery,
      title,
      hero.displayName,
      hero.id,
      hero.armorType,
      hero.damageType,
      hero.levelPassive?.kind
    );
  });

  return (
    <div className="flex flex-col gap-4">
      <SettingsFilterBar
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        filterValue={filterValue}
        onFilterChange={setFilterValue}
        filterOptions={FILTER_OPTIONS}
        searchPlaceholder="Tìm hero theo tên, giáp, loại sát thương..."
        filterLabel="Hero"
      />

      {visibleHeroes.map(({ key, title }) => {
        const hero = draft[key];
        return (
          <div
            key={key}
            className="rounded-lg border border-slate-800 bg-slate-900/70 p-4"
          >
            <div className="mb-3 flex items-center justify-between border-b border-slate-800 pb-2">
              <h3 className="font-display text-sm font-semibold text-amber-400">{title}</h3>
              <span className="font-mono text-[11px] text-slate-400">{hero.id}</span>
            </div>
            <div className="flex flex-col gap-3">
              <HeroBaseSection heroKey={key} hero={hero} onUpdateHero={onUpdateHero} />
              <HeroProgressionSection heroKey={key} hero={hero} onUpdateHero={onUpdateHero} />
              <HeroLevelPassiveSection heroKey={key} hero={hero} onUpdateHero={onUpdateHero} />
            </div>
          </div>
        );
      })}

      {visibleHeroes.length === 0 && (
        <div className="rounded-lg border border-slate-800 bg-slate-900/50 p-6 text-center text-xs text-slate-400">
          Không tìm thấy Hero phù hợp.
        </div>
      )}
    </div>
  );
}
