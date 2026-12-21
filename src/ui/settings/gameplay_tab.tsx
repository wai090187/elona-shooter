import { useState } from 'react';
import type { RuntimeGameConfig } from '../../shared/runtime_config';
import type { ArmorType, DamageType } from '../../shared/types';
import { ArmorMatrixSection } from './sections/armor_matrix_section';
import { AutoTestRunSection } from './sections/auto_test_run_section';
import { HeroAutoSkillSection } from './sections/hero_auto_skill_section';
import { HeroDisplaySection } from './sections/hero_display_section';
import { HeroReviveSection } from './sections/hero_revive_section';
import { MapProgressionSection } from './sections/map_progression_section';
import { SettingsFilterBar, matchesSearchQuery } from './settings_filter_bar';
import type { SelectOption } from './settings_inputs';

type GameplayFilter = 'all' | 'revive' | 'autoSkill' | 'autoTest' | 'display' | 'armorMatrix' | 'progression';

const FILTER_OPTIONS: readonly SelectOption<GameplayFilter>[] = [
  { value: 'all', label: 'Tất cả Gameplay' },
  { value: 'autoTest', label: 'Auto Test quy trình' },
  { value: 'revive', label: 'Tự hồi sinh Hero' },
  { value: 'autoSkill', label: 'Auto dùng Skill' },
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
    matchesSearchQuery(searchQuery, 'Cơ chế Tự Hồi Sinh Hero', 'Thời gian hồi sinh % Máu revive');

  const showAutoSkill =
    (filterValue === 'all' || filterValue === 'autoSkill') &&
    matchesSearchQuery(searchQuery, 'Chế độ Tự động dùng Skill Auto Skill Tỷ lệ không ra skill');

  const showAutoTest =
    (filterValue === 'all' || filterValue === 'autoTest') &&
    matchesSearchQuery(searchQuery, 'Auto Test Chạy tự động toàn bộ quy trình nâng skill sửa nhà nâng cấp castle mua vũ khí thuê lính cân bằng');

  const showDisplay =
    (filterValue === 'all' || filterValue === 'display') &&
    matchesSearchQuery(searchQuery, 'Hiển thị thông tin Hero trên sân Level HP display');

  const showArmorMatrix =
    (filterValue === 'all' || filterValue === 'armorMatrix') &&
    matchesSearchQuery(searchQuery, 'Bảng % Sát thương & Giáp Slash Thrust Crush Magic Light Medium Heavy Armor dame giap');

  const showProgression =
    (filterValue === 'all' || filterValue === 'progression') &&
    matchesSearchQuery(searchQuery, 'Cấu hình Map & Phần thưởng Máu Castle mặc định Tổng số Map Quái Phase Boss Tỉ lệ rơi tiền');

  const hasMatches = showAutoTest || showRevive || showAutoSkill || showDisplay || showArmorMatrix || showProgression;

  return (
    <div className="flex flex-col gap-4">
      <SettingsFilterBar
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        filterValue={filterValue}
        onFilterChange={setFilterValue}
        filterOptions={FILTER_OPTIONS}
        searchPlaceholder="Tìm cài đặt gameplay (auto test, hồi sinh, auto skill, bảng % dame, map)..."
        filterLabel="Nhóm"
      />

      {showAutoTest && (
        <AutoTestRunSection
          progression={draft.progression}
          onUpdateProgression={onUpdateProgression}
        />
      )}

      {showRevive && (
        <HeroReviveSection
          progression={draft.progression}
          onUpdateProgression={onUpdateProgression}
        />
      )}

      {showAutoSkill && (
        <HeroAutoSkillSection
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
