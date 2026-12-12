import type { RuntimeGameConfig } from '../../shared/runtime_config';
import type { RegularEnemyKind } from '../../shared/types';
import { MonsterListSection } from './sections/monster_list_section';
import { MonsterScalingSection } from './sections/monster_scaling_section';

interface MonstersTabProps {
  draft: RuntimeGameConfig;
  onUpdateScaling: (updater: (prev: RuntimeGameConfig) => RuntimeGameConfig) => void;
  onUpdateMonster: (
    kind: RegularEnemyKind,
    patch: Partial<RuntimeGameConfig['monsters'][RegularEnemyKind]>
  ) => void;
}

export function MonstersTab({ draft, onUpdateScaling, onUpdateMonster }: MonstersTabProps) {
  return (
    <div className="flex flex-col gap-4">
      <MonsterScalingSection draft={draft} onUpdateScaling={onUpdateScaling} />
      <MonsterListSection draft={draft} onUpdateMonster={onUpdateMonster} />
    </div>
  );
}
