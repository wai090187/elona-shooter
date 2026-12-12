import { useState } from 'react';
import { ARMOR_LABELS, ARMOR_TYPES } from '../../shared/damage_matrix';
import { BOSS_TIER_ORDER, type RuntimeGameConfig } from '../../shared/runtime_config';
import type { ArmorType, BossKind } from '../../shared/types';
import { BossListSection } from './sections/boss_list_section';
import { BossScalingSection } from './sections/boss_scaling_section';
import { SettingsFilterBar, matchesSearchQuery } from './settings_filter_bar';
import type { SelectOption } from './settings_inputs';

type BossFilter = 'all' | 'scaling' | ArmorType | BossKind;

interface BossMapTabProps {
  draft: RuntimeGameConfig;
  onUpdateScaling: (updater: (prev: RuntimeGameConfig) => RuntimeGameConfig) => void;
  onUpdateBoss: (
    kind: BossKind,
    patch: Partial<RuntimeGameConfig['bosses'][BossKind]>
  ) => void;
}

export function BossMapTab({ draft, onUpdateScaling, onUpdateBoss }: BossMapTabProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [filterValue, setFilterValue] = useState<BossFilter>('all');

  const filterOptions: SelectOption<BossFilter>[] = [
    { value: 'all', label: 'Tất cả Boss' },
    { value: 'scaling', label: 'Mốc Máu Base & Scaling' },
    ...ARMOR_TYPES.map((armor) => ({
      value: armor as BossFilter,
      label: `Giáp: ${ARMOR_LABELS[armor]}`,
    })),
    ...BOSS_TIER_ORDER.map((kind) => ({
      value: kind as BossFilter,
      label: draft.bosses[kind].displayName,
    })),
  ];

  const showScaling =
    (filterValue === 'all' || filterValue === 'scaling') &&
    matchesSearchQuery(
      searchQuery,
      'Mốc Máu Base % Tăng lũy kế Boss Scaling Tier'
    );

  const visibleKinds =
    filterValue === 'scaling'
      ? []
      : BOSS_TIER_ORDER.filter((kind) => {
          const boss = draft.bosses[kind];
          if (filterValue !== 'all') {
            if (filterValue === 'light' || filterValue === 'medium' || filterValue === 'heavy') {
              if (boss.armorType !== filterValue) return false;
            } else if (kind !== filterValue) {
              return false;
            }
          }
          return matchesSearchQuery(
            searchQuery,
            boss.displayName,
            kind,
            boss.armorType,
            boss.damageType
          );
        });

  return (
    <div className="flex flex-col gap-5">
      <SettingsFilterBar
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        filterValue={filterValue}
        onFilterChange={setFilterValue}
        filterOptions={filterOptions}
        searchPlaceholder="Tìm boss theo tên, giáp, loại sát thương..."
        filterLabel="Lọc boss"
      />

      {showScaling && (
        <BossScalingSection draft={draft} onUpdateScaling={onUpdateScaling} />
      )}

      <BossListSection
        draft={draft}
        kinds={visibleKinds}
        onUpdateBoss={onUpdateBoss}
      />

      {!showScaling && visibleKinds.length === 0 && (
        <div className="rounded-lg border border-slate-800 bg-slate-900/50 p-6 text-center text-xs text-slate-400">
          Không tìm thấy Boss phù hợp.
        </div>
      )}
    </div>
  );
}
