import {
  MONSTER_TIER_ORDER,
  recalculateMonsterTierHps,
  type RuntimeGameConfig,
} from '../../../shared/runtime_config';
import { NumberInput } from '../settings_inputs';

interface MonsterScalingSectionProps {
  draft: RuntimeGameConfig;
  onUpdateScaling: (updater: (prev: RuntimeGameConfig) => RuntimeGameConfig) => void;
}

export function MonsterScalingSection({ draft, onUpdateScaling }: MonsterScalingSectionProps) {
  return (
    <div className="rounded-lg border border-amber-500/30 bg-slate-900/90 p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2">
        <div>
          <h3 className="font-display text-sm font-semibold text-amber-400">
            Mốc Máu Base &amp; % Tăng lũy kế (Monster)
          </h3>
          <p className="text-[11px] text-slate-400">
            Khi thay đổi mốc Base hoặc % tăng lũy kế, máu tất cả Monster sẽ tự động cập nhật theo bậc.
          </p>
        </div>
        <span className="font-mono text-[11px] text-emerald-400 tabular-nums">
          {MONSTER_TIER_ORDER.map((k) => draft.monsters[k].maxHp).join(' → ')} HP
        </span>
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-2">
        <NumberInput
          label="Máu Base Monster (Tier 1)"
          value={draft.scaling.monsterBaseHp}
          min={1}
          onChange={(val) =>
            onUpdateScaling((prev) =>
              recalculateMonsterTierHps(prev, val, prev.scaling.monsterTierGrowthPercent)
            )
          }
        />
        <NumberInput
          label="% Tăng lũy kế mỗi tier"
          value={draft.scaling.monsterTierGrowthPercent}
          min={0}
          step={5}
          onChange={(val) =>
            onUpdateScaling((prev) =>
              recalculateMonsterTierHps(prev, prev.scaling.monsterBaseHp, val)
            )
          }
        />
      </div>
    </div>
  );
}
