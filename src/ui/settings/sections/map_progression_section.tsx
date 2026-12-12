import type { ProgressionConfig, RuntimeGameConfig } from '../../../shared/runtime_config';
import { NumberInput } from '../settings_inputs';

interface MapProgressionSectionProps {
  progression: ProgressionConfig;
  onUpdateProgression: (patch: Partial<RuntimeGameConfig['progression']>) => void;
}

export function MapProgressionSection({
  progression,
  onUpdateProgression,
}: MapProgressionSectionProps) {
  return (
    <div className="rounded-lg border border-slate-800 bg-slate-900/70 p-4">
      <h3 className="mb-3 border-b border-slate-800 pb-2 font-display text-sm font-semibold text-sky-400">
        Cấu hình Map &amp; Phần thưởng
      </h3>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <NumberInput
          label="Máu Castle mặc định (HP)"
          value={progression.castleMaxHp}
          min={1}
          onChange={(val) => onUpdateProgression({ castleMaxHp: Math.round(val) })}
        />
        <NumberInput
          label="Tổng số Map"
          value={progression.totalMaps}
          min={1}
          onChange={(val) => onUpdateProgression({ totalMaps: Math.round(val) })}
        />
        <NumberInput
          label="Số quái Base (Map 1)"
          value={progression.baseMonsterCount}
          min={1}
          onChange={(val) => onUpdateProgression({ baseMonsterCount: Math.round(val) })}
        />
        <NumberInput
          label="Tăng số quái / map (%)"
          value={progression.mapGrowthPercent}
          min={0}
          onChange={(val) => onUpdateProgression({ mapGrowthPercent: val })}
        />
        <NumberInput
          label="Số Phase / Map"
          value={progression.fixedPhasesPerMap}
          min={1}
          onChange={(val) => onUpdateProgression({ fixedPhasesPerMap: Math.round(val) })}
        />
        <NumberInput
          label="Nghỉ giữa Phase (s)"
          value={progression.phaseBreakSeconds}
          step={0.5}
          min={0}
          onChange={(val) => onUpdateProgression({ phaseBreakSeconds: val })}
        />
        <NumberInput
          label="Boss mỗi N map"
          value={progression.bossEveryMaps}
          min={1}
          onChange={(val) => onUpdateProgression({ bossEveryMaps: Math.round(val) })}
        />
        <NumberInput
          label="Tỉ lệ rơi tiền (0 - 1)"
          value={progression.dropChance}
          step={0.01}
          min={0}
          onChange={(val) => onUpdateProgression({ dropChance: Math.min(1, val) })}
        />
      </div>
    </div>
  );
}
