import {
  BOSS_TIER_ORDER,
  recalculateBossTierHps,
  type RuntimeGameConfig,
} from '../../../shared/runtime_config';
import { NumberInput } from '../settings_inputs';

interface BossScalingSectionProps {
  draft: RuntimeGameConfig;
  onUpdateScaling: (updater: (prev: RuntimeGameConfig) => RuntimeGameConfig) => void;
}

export function BossScalingSection({ draft, onUpdateScaling }: BossScalingSectionProps) {
  return (
    <div className="rounded-lg border border-rose-500/30 bg-slate-900/90 p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2">
        <div>
          <h3 className="font-display text-sm font-semibold text-rose-400">
            Mốc Máu Base &amp; % Tăng lũy kế (Boss)
          </h3>
          <p className="text-[11px] text-slate-400">
            Khi thay đổi mốc Base hoặc % tăng lũy kế, máu tất cả Boss sẽ tự động cập nhật theo bậc.
          </p>
        </div>
        <span className="font-mono text-[11px] text-amber-300 tabular-nums">
          {BOSS_TIER_ORDER.map((k) => draft.bosses[k].maxHp).join(' → ')} HP
        </span>
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <NumberInput
          label="Máu Base Boss (Tier 1)"
          value={draft.scaling.bossBaseHp}
          min={1}
          onChange={(val) =>
            onUpdateScaling((prev) =>
              recalculateBossTierHps(
                prev,
                val,
                prev.scaling.bossTierGrowthPercent,
                prev.scaling.bossTierFlatBonus
              )
            )
          }
        />
        <NumberInput
          label="% Tăng lũy kế mỗi tier"
          value={draft.scaling.bossTierGrowthPercent}
          min={0}
          step={5}
          onChange={(val) =>
            onUpdateScaling((prev) =>
              recalculateBossTierHps(
                prev,
                prev.scaling.bossBaseHp,
                val,
                prev.scaling.bossTierFlatBonus
              )
            )
          }
        />
        <NumberInput
          label="Cộng thêm mỗi tier (tier × X)"
          value={draft.scaling.bossTierFlatBonus}
          min={0}
          step={5}
          onChange={(val) =>
            onUpdateScaling((prev) =>
              recalculateBossTierHps(
                prev,
                prev.scaling.bossBaseHp,
                prev.scaling.bossTierGrowthPercent,
                val
              )
            )
          }
        />
      </div>
    </div>
  );
}
