import { useState } from 'react';
import type {
  PersonalPassiveConfig,
  RuntimeGameConfig,
  TeamPassiveConfig,
} from '../../shared/runtime_config';
import type { PersonalPassiveId, TeamPassiveId } from '../../shared/types';
import { PersonalPassivesSection } from './sections/personal_passives_section';
import { TeamPassivesSection } from './sections/team_passives_section';
import { SettingsFilterBar, matchesSearchQuery } from './settings_filter_bar';
import type { SelectOption } from './settings_inputs';

type PassiveFilter = 'all' | 'team' | 'personal';

const FILTER_OPTIONS: readonly SelectOption<PassiveFilter>[] = [
  { value: 'all', label: 'Tất cả Bị động' },
  { value: 'team', label: 'Bị động Team' },
  { value: 'personal', label: 'Bị động Cá nhân' },
];

interface PassivesTabProps {
  draft: RuntimeGameConfig;
  onUpdateTeamPassive: (id: TeamPassiveId, patch: Partial<TeamPassiveConfig>) => void;
  onUpdatePersonalPassive: (
    id: PersonalPassiveId,
    patch: Partial<PersonalPassiveConfig>
  ) => void;
}

export function PassivesTab({
  draft,
  onUpdateTeamPassive,
  onUpdatePersonalPassive,
}: PassivesTabProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [filterValue, setFilterValue] = useState<PassiveFilter>('all');

  const teamHasMatch =
    (filterValue === 'all' || filterValue === 'team') &&
    (matchesSearchQuery(searchQuery, 'Bị động Team', 'Team Passives') ||
      Object.entries(draft.passives.team).some(([id, item]) =>
        matchesSearchQuery(searchQuery, item.label, item.description, id)
      ));

  const personalHasMatch =
    (filterValue === 'all' || filterValue === 'personal') &&
    (matchesSearchQuery(searchQuery, 'Bị động Cá nhân', 'Personal Passives') ||
      Object.entries(draft.passives.personal).some(([id, item]) =>
        matchesSearchQuery(searchQuery, item.label, item.description, id)
      ));

  return (
    <div className="flex flex-col gap-5">
      <SettingsFilterBar
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        filterValue={filterValue}
        onFilterChange={setFilterValue}
        filterOptions={FILTER_OPTIONS}
        searchPlaceholder="Tìm bị động theo tên hoặc mô tả..."
        filterLabel="Nhóm"
      />

      {(filterValue === 'all' || filterValue === 'team') && (
        <TeamPassivesSection
          teamPassives={draft.passives.team}
          searchQuery={searchQuery}
          onUpdateTeamPassive={onUpdateTeamPassive}
        />
      )}

      {(filterValue === 'all' || filterValue === 'personal') && (
        <PersonalPassivesSection
          personalPassives={draft.passives.personal}
          searchQuery={searchQuery}
          onUpdatePersonalPassive={onUpdatePersonalPassive}
        />
      )}

      {!teamHasMatch && !personalHasMatch && (
        <div className="rounded-lg border border-slate-800 bg-slate-900/50 p-6 text-center text-xs text-slate-400">
          Không tìm thấy bị động phù hợp.
        </div>
      )}
    </div>
  );
}
