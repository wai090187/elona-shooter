import type { RuntimeGameConfig } from '../../../shared/runtime_config';
import { NumberInput } from '../settings_inputs';

interface MonsterMapScalingSectionProps {
  draft: RuntimeGameConfig;
  onUpdateScaling: (updater: (prev: RuntimeGameConfig) => RuntimeGameConfig) => void;
}

export function MonsterMapScalingSection({
  draft,
  onUpdateScaling,
}: MonsterMapScalingSectionProps) {
  const interval = Math.max(1, Math.round(draft.scaling.mapScalingInterval ?? 5));
  const hpPct = draft.scaling.mapMonsterHpPercent ?? 20;
  const dmgPct = draft.scaling.mapMonsterDamagePercent ?? 50;
  const spdPct = draft.scaling.mapMonsterSpeedPercent ?? 10;

  const patchScaling = (patch: Partial<RuntimeGameConfig['scaling']>) => {
    onUpdateScaling((prev) => ({
      ...prev,
      scaling: {
        ...prev.scaling,
        ...patch,
      },
    }));
  };

  return (
    <div className="mt-4 border-t border-slate-800 pt-3">
      <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h4 className="font-display text-xs font-semibold text-amber-300">
            Tăng chỉ số Quái sau mỗi {interval} Map (làm tròn lên)
          </h4>
          <p className="text-[11px] text-slate-400">
            Từ Map {interval + 1}, {interval * 2 + 1}... tăng cố định theo % trên chỉ số base (không lũy kế).
          </p>
        </div>
        <span className="font-mono text-[11px] text-sky-300 tabular-nums">
          Map {interval + 1}+: HP +{hpPct}% · Dame +{dmgPct}% · Tốc +{spdPct}%
        </span>
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <NumberInput
          label="Mỗi N Map tăng 1 lần"
          value={interval}
          min={1}
          step={1}
          onChange={(val) => patchScaling({ mapScalingInterval: Math.max(1, Math.round(val)) })}
        />
        <NumberInput
          label="Tăng HP Quái (%)"
          value={hpPct}
          min={0}
          step={5}
          onChange={(val) => patchScaling({ mapMonsterHpPercent: Math.max(0, val) })}
        />
        <NumberInput
          label="Tăng Dame Quái (%)"
          value={dmgPct}
          min={0}
          step={5}
          onChange={(val) => patchScaling({ mapMonsterDamagePercent: Math.max(0, val) })}
        />
        <NumberInput
          label="Tăng Tốc độ Quái (%)"
          value={spdPct}
          min={0}
          step={5}
          onChange={(val) => patchScaling({ mapMonsterSpeedPercent: Math.max(0, val) })}
        />
      </div>
    </div>
  );
}
