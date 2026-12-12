import { useState } from 'react';
import type { RuntimeGameConfig } from '../../shared/runtime_config';
import type { ArmorType, DamageType } from '../../shared/types';
import { ArmorMatrixSection } from './sections/armor_matrix_section';
import { HeroDisplaySection } from './sections/hero_display_section';
import { HeroReviveSection } from './sections/hero_revive_section';
import { MapProgressionSection } from './sections/map_progression_section';
import { SettingsFilterBar, matchesSearchQuery } from './settings_filter_bar';
import type { SelectOption } from './settings_inputs';

type GameplayFilter = 'all' | 'revive' | 'display' | 'armorMatrix' | 'progression';

const FILTER_OPTIONS: readonly SelectOption<GameplayFilter>[] = [
  { value: 'all', label: 'Tất cả Gameplay' },
  { value: 'revive', label: 'Tự hồi sinh Hero' },
  { value: 'display', label: 'Hiển thị Hero' },
  { value: 'armorMatrix', label: 'Bảng % Sát thương & Giáp' },
  { value: 'progression', label: 'Cấu hình Map & Castle' },
];

interface GameplayTabProps {
  draft: RuntimeGameConfig;
  onUpdateProgression: (patch: Partial<RuntimeGameConfig['progression']>) => void;
  onUpdateArmorMatrixCell: (
    damageType: DamageType,
    armorType: ArmorType,
    multiplier: number
  ) => void;
  onResetArmorMatrix: () => void;
}

export function GameplayTab({
  draft,
  onUpdateProgression,
  onUpdateArmorMatrixCell,
  onResetArmorMatrix,
}: GameplayTabProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [filterValue, setFilterValue] = useState<GameplayFilter>('all');

  const showRevive =
    (filterValue === 'all' || filterValue === 'revive') &&
    matchesSearchQuery(
      searchQuery,
      'Cơ chế Tự Hồi Sinh Hero',
      'Thời gian hồi sinh',
      '% Máu khi hồi sinh',
      'revive'
    );

  const showDisplay =
    (filterValue === 'all' || filterValue === 'display') &&
    matchesSearchQuery(
      searchQuery,
      'Hiển thị thông tin Hero trên sân',
      'Hiện Level & số HP cho hero không được chọn',
      'display'
    );

  const showArmorMatrix =
    (filterValue === 'all' || filterValue === 'armorMatrix') &&
    matchesSearchQuery(
      searchQuery,
      'Bảng % Sát thương & Giáp',
      'Slash Thrust Crush Magic Light Medium Heavy Armor',
      'dame giap'
    );

  const showProgression =
    (filterValue === 'all' || filterValue === 'progression') &&
    matchesSearchQuery(
      searchQuery,
      'Cấu hình Map & Phần thưởng',
      'Máu Castle mặc định',
      'Tổng số Map Số quái Base Phase Boss Tỉ lệ rơi tiền',
      'map castle progression'
    );

  const hasMatches = showRevive || showDisplay || showArmorMatrix || showProgression;

  return (
    <div className="flex flex-col gap-4">
      <SettingsFilterBar
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        filterValue={filterValue}
        onFilterChange={setFilterValue}
        filterOptions={FILTER_OPTIONS}
        searchPlaceholder="Tìm cài đặt gameplay (hồi sinh, bảng % dame, map, castle)..."
        filterLabel="Nhóm"
      />

      {showRevive && (
        <HeroReviveSection
          progression={draft.progression}
          onUpdateProgression={onUpdateProgression}
        />
      )}

      {showDisplay && (
        <HeroDisplaySection
          progression={draft.progression}
          onUpdateProgression={onUpdateProgression}
        />
      )}

      {showArmorMatrix && (
        <ArmorMatrixSection
          armorMatrix={draft.armorMatrix}
          onUpdateCell={onUpdateArmorMatrixCell}
          onResetMatrix={onResetArmorMatrix}
        />
      )}

      {showProgression && (
        <MapProgressionSection
          progression={draft.progression}
          onUpdateProgression={onUpdateProgression}
        />
      )}

      {!hasMatches && (
        <div className="rounded-lg border border-slate-800 bg-slate-900/50 p-6 text-center text-xs text-slate-400">
          Không tìm thấy cài đặt gameplay phù hợp.
        </div>
      )}
    </div>
  );
}
