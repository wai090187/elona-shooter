import type { HeroStatsConfig, RuntimeGameConfig } from '../../shared/runtime_config';
import { HeroBaseSection } from './sections/hero_base_section';
import { HeroDisplaySection } from './sections/hero_display_section';
import { HeroProgressionSection } from './sections/hero_progression_section';
import { HeroReviveSection } from './sections/hero_revive_section';

type HeroKey = 'archer' | 'gunner' | 'swordman' | 'monk';

interface MainHeroesTabProps {
  draft: RuntimeGameConfig;
  onUpdateHero: (heroKey: HeroKey, patch: Partial<HeroStatsConfig>) => void;
  onUpdateProgression: (patch: Partial<RuntimeGameConfig['progression']>) => void;
}

const HERO_ITEMS: readonly { key: HeroKey; title: string }[] = [
  { key: 'archer', title: 'Main Archer' },
  { key: 'gunner', title: 'Main Gunner' },
  { key: 'swordman', title: 'Main Swordman' },
  { key: 'monk', title: 'Wall Monk (Hỗ trợ)' },
];

export function MainHeroesTab({
  draft,
  onUpdateHero,
  onUpdateProgression,
}: MainHeroesTabProps) {
  return (
    <div className="flex flex-col gap-4">
      <HeroReviveSection
        progression={draft.progression}
        onUpdateProgression={onUpdateProgression}
      />
      <HeroDisplaySection
        progression={draft.progression}
        onUpdateProgression={onUpdateProgression}
      />
      {HERO_ITEMS.map(({ key, title }) => {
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
            </div>
          </div>
        );
      })}
    </div>
  );
}
