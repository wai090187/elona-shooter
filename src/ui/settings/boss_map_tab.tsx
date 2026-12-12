import type { RuntimeGameConfig } from '../../shared/runtime_config';
import type { BossKind } from '../../shared/types';
import { BossListSection } from './sections/boss_list_section';
import { BossScalingSection } from './sections/boss_scaling_section';
import { MapProgressionSection } from './sections/map_progression_section';

interface BossMapTabProps {
  draft: RuntimeGameConfig;
  onUpdateScaling: (updater: (prev: RuntimeGameConfig) => RuntimeGameConfig) => void;
  onUpdateBoss: (
    kind: BossKind,
    patch: Partial<RuntimeGameConfig['bosses'][BossKind]>
  ) => void;
  onUpdateProgression: (patch: Partial<RuntimeGameConfig['progression']>) => void;
}

export function BossMapTab({
  draft,
  onUpdateScaling,
  onUpdateBoss,
  onUpdateProgression,
}: BossMapTabProps) {
  return (
    <div className="flex flex-col gap-5">
      <BossScalingSection draft={draft} onUpdateScaling={onUpdateScaling} />
      <BossListSection draft={draft} onUpdateBoss={onUpdateBoss} />
      <MapProgressionSection
        progression={draft.progression}
        onUpdateProgression={onUpdateProgression}
      />
    </div>
  );
}
