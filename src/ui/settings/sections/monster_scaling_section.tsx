import {
  MONSTER_TIER_ORDER,
  clampMaxMonsterTiers,
  computeMonsterHpForTier,
  getMonsterTier,
  recalculateMonsterTierHps,
  setMaxMonsterTiers,
  type RuntimeGameConfig,
} from '../../../shared/runtime_config';
import { NumberInput } from '../settings_inputs';
import { MonsterMapScalingSection } from './monster_map_scaling_section';

interface MonsterScalingSectionProps {
  draft: RuntimeGameConfig;
  onUpdateScaling: (updater: (prev: RuntimeGameConfig) => RuntimeGameConfig) => void;
}

export function MonsterScalingSection({ draft, onUpdateScaling }: MonsterScalingSectionProps) {
  const maxTiers = clampMaxMonsterTiers(draft.scaling.maxMonsterTiers ?? 20);
  const highestUsedTier = MONSTER_TIER_ORDER.reduce(
    (max, k) => Math.max(max, getMonsterTier(draft.monsters[k], k, maxTiers)),
    7
  );
  const previewTiers = Array.from(
    { length: Math.min(maxTiers, highestUsedTier) },
    (_, idx) => idx + 1
  );

  return (
    <div className="rounded-lg border border-amber-500/30 bg-slate-900/90 p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2">
        <div>
          <h3 className="font-display text-sm font-semibold text-amber-400">
            Mốc Máu Base &amp; Tier Monster
          </h3>
          <p className="text-[11px] text-slate-400">
            Máu tự động tăng lũy kế theo Tier; quái đã sửa tay số máu sẽ không bị ghi đè khi đổi Base.
          </p>
        </div>
        <span className="font-mono text-[11px] text-emerald-400 tabular-nums">
          {previewTiers
            .map(
              (tier) =>
                `T${tier}:${computeMonsterHpForTier(tier, draft.scaling.monsterBaseHp, draft.scaling.monsterTierGrowthPercent)}`
            )
            .join(' · ')}{' '}
          HP
        </span>
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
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
          label="% Tăng lũy kế mỗi Tier"
          value={draft.scaling.monsterTierGrowthPercent}
          min={0}
          step={5}
          onChange={(val) =>
            onUpdateScaling((prev) =>
              recalculateMonsterTierHps(prev, prev.scaling.monsterBaseHp, val)
            )
          }
        />
        <div className="flex items-end gap-2">
          <div className="flex-1">
            <NumberInput
              label="Số Tier (Mặc định 20)"
              value={maxTiers}
              min={1}
              step={1}
              onChange={(val) => onUpdateScaling((prev) => setMaxMonsterTiers(prev, val))}
            />
          </div>
          <button
            type="button"
            onClick={() => onUpdateScaling((prev) => setMaxMonsterTiers(prev, maxTiers + 1))}
            className="h-[34px] shrink-0 rounded border border-amber-500/40 bg-amber-500/15 px-2.5 text-xs font-semibold text-amber-300 transition hover:bg-amber-500/25"
          >
            + Thêm Tier
          </button>
        </div>
      </div>
      <MonsterMapScalingSection draft={draft} onUpdateScaling={onUpdateScaling} />
    </div>
  );
}
