import {
  getSortedMonsterKindsByTier,
  resetMonsterHpToTier,
  updateMonsterTier,
  type RuntimeGameConfig,
} from '../../../shared/runtime_config';
import type { RegularEnemyKind } from '../../../shared/types';
import { MonsterCardItem } from './monster_card_item';

interface MonsterListSectionProps {
  draft: RuntimeGameConfig;
  kinds?: readonly RegularEnemyKind[];
  onUpdateScaling: (updater: (prev: RuntimeGameConfig) => RuntimeGameConfig) => void;
  onUpdateMonster: (
    kind: RegularEnemyKind,
    patch: Partial<RuntimeGameConfig['monsters'][RegularEnemyKind]>
  ) => void;
}

export function MonsterListSection({
  draft,
  kinds,
  onUpdateScaling,
  onUpdateMonster,
}: MonsterListSectionProps) {
  const orderedKinds = kinds ?? getSortedMonsterKindsByTier(draft);
  if (orderedKinds.length === 0) return null;

  return (
    <div className="grid gap-4 md:grid-cols-2">
      {orderedKinds.map((kind) => (
        <MonsterCardItem
          key={kind}
          kind={kind}
          monster={draft.monsters[kind]}
          scaling={draft.scaling}
          onUpdateMonster={onUpdateMonster}
          onChangeTier={(k, nextTier) =>
            onUpdateScaling((prev) => updateMonsterTier(prev, k, nextTier))
          }
          onResetHpToTier={(k) =>
            onUpdateScaling((prev) => resetMonsterHpToTier(prev, k))
          }
        />
      ))}
    </div>
  );
}
