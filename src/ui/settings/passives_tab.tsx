import type {
  PersonalPassiveConfig,
  RuntimeGameConfig,
  TeamPassiveConfig,
} from '../../shared/runtime_config';
import type { PersonalPassiveId, TeamPassiveId } from '../../shared/types';
import { PersonalPassivesSection } from './sections/personal_passives_section';
import { TeamPassivesSection } from './sections/team_passives_section';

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
  return (
    <div className="flex flex-col gap-5">
      <TeamPassivesSection
        teamPassives={draft.passives.team}
        onUpdateTeamPassive={onUpdateTeamPassive}
      />
      <PersonalPassivesSection
        personalPassives={draft.passives.personal}
        onUpdatePersonalPassive={onUpdatePersonalPassive}
      />
    </div>
  );
}
