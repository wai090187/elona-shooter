import { MONSTER_TIER_ORDER, type RuntimeGameConfig } from '../../../shared/runtime_config';
import type { RegularEnemyKind } from '../../../shared/types';
import { MonsterCardItem } from './monster_card_item';

interface MonsterListSectionProps {
  draft: RuntimeGameConfig;
  kinds?: readonly RegularEnemyKind[];
  onUpdateMonster: (
    kind: RegularEnemyKind,
    patch: Partial<RuntimeGameConfig['monsters'][RegularEnemyKind]>
  ) => void;
}

export function MonsterListSection({
  draft,
  kinds = MONSTER_TIER_ORDER,
  onUpdateMonster,
}: MonsterListSectionProps) {
  if (kinds.length === 0) return null;

  return (
    <div className="grid gap-4 md:grid-cols-2">
      {kinds.map((kind) => (
        <MonsterCardItem
          key={kind}
          kind={kind}
          monster={draft.monsters[kind]}
          onUpdateMonster={onUpdateMonster}
        />
      ))}
    </div>
  );
}
