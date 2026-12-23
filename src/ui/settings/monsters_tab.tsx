import { useState } from 'react';
import { ARMOR_LABELS, ARMOR_TYPES } from '../../shared/damage_matrix';
import {
  getMonsterTier,
  getSortedMonsterKindsByTier,
  type RuntimeGameConfig,
} from '../../shared/runtime_config';
import type { ArmorType, RegularEnemyKind } from '../../shared/types';
import { MonsterListSection } from './sections/monster_list_section';
import { MonsterScalingSection } from './sections/monster_scaling_section';
import { SettingsFilterBar, matchesSearchQuery } from './settings_filter_bar';
import type { SelectOption } from './settings_inputs';

type MonsterFilter = 'all' | 'scaling' | ArmorType | RegularEnemyKind;

interface MonstersTabProps {
  draft: RuntimeGameConfig;
  onUpdateScaling: (updater: (prev: RuntimeGameConfig) => RuntimeGameConfig) => void;
  onUpdateMonster: (
    kind: RegularEnemyKind,
    patch: Partial<RuntimeGameConfig['monsters'][RegularEnemyKind]>
  ) => void;
}

export function MonstersTab({ draft, onUpdateScaling, onUpdateMonster }: MonstersTabProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [filterValue, setFilterValue] = useState<MonsterFilter>('all');

  const orderedKinds = getSortedMonsterKindsByTier(draft);
  const maxTiers = draft.scaling.maxMonsterTiers ?? 20;

  const filterOptions: SelectOption<MonsterFilter>[] = [
    { value: 'all', label: 'Tất cả Monsters' },
    { value: 'scaling', label: 'Mốc Máu Base & Scaling' },
    ...ARMOR_TYPES.map((armor) => ({
      value: armor as MonsterFilter,
      label: `Giáp: ${ARMOR_LABELS[armor]}`,
    })),
    ...orderedKinds.map((kind) => ({
      value: kind as MonsterFilter,
      label: `T${getMonsterTier(draft.monsters[kind], kind, maxTiers)} · ${draft.monsters[kind].displayName}`,
    })),
  ];

  const showScaling =
    (filterValue === 'all' || filterValue === 'scaling') &&
    matchesSearchQuery(
      searchQuery,
      'Mốc Máu Base % Tăng lũy kế Monster Scaling Tier Map HP Dame Tốc độ làm tròn Thêm Tier'
    );

  const visibleKinds =
    filterValue === 'scaling'
      ? []
      : orderedKinds.filter((kind) => {
          const monster = draft.monsters[kind];
          const tier = getMonsterTier(monster, kind, maxTiers);
          if (filterValue !== 'all') {
            if (filterValue === 'light' || filterValue === 'medium' || filterValue === 'heavy') {
              if (monster.armorType !== filterValue) return false;
            } else if (kind !== filterValue) {
              return false;
            }
          }
          return matchesSearchQuery(
            searchQuery,
            monster.displayName,
            kind,
            `T${tier}`,
            `Tier ${tier}`,
            monster.armorType,
            monster.damageType
          );
        });

  return (
    <div className="flex flex-col gap-4">
      <SettingsFilterBar
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        filterValue={filterValue}
        onFilterChange={setFilterValue}
        filterOptions={filterOptions}
        searchPlaceholder="Tìm monster theo tên, tier (T1, T2...), giáp, loại sát thương..."
        filterLabel="Lọc quái"
      />

      {showScaling && (
        <MonsterScalingSection draft={draft} onUpdateScaling={onUpdateScaling} />
      )}

      <MonsterListSection
        draft={draft}
        kinds={visibleKinds}
        onUpdateScaling={onUpdateScaling}
        onUpdateMonster={onUpdateMonster}
      />

      {!showScaling && visibleKinds.length === 0 && (
        <div className="rounded-lg border border-slate-800 bg-slate-900/50 p-6 text-center text-xs text-slate-400">
          Không tìm thấy Monster phù hợp.
        </div>
      )}
    </div>
  );
}
