import type { ProgressionConfig, RuntimeGameConfig } from '../../../shared/runtime_config';
import { NumberInput } from '../settings_inputs';

interface HeroReviveSectionProps {
  progression: ProgressionConfig;
  onUpdateProgression: (patch: Partial<RuntimeGameConfig['progression']>) => void;
}

export function HeroReviveSection({
  progression,
  onUpdateProgression,
}: HeroReviveSectionProps) {
  return (
    <div className="rounded-lg border border-emerald-500/30 bg-slate-900/80 p-4">
      <div className="mb-3 border-b border-slate-800 pb-2">
        <h3 className="font-display text-sm font-semibold text-emerald-400">
          Cơ chế Tự Hồi Sinh Hero
        </h3>
        <p className="text-[11px] text-slate-400">
          Khi Hero hết máu, Hero sẽ chết và tự động hồi sinh sau thời gian chờ với phần trăm máu tối đa.
        </p>
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-2">
        <NumberInput
          label="Thời gian hồi sinh (s)"
          value={progression.heroReviveSeconds}
          step={0.5}
          min={0.5}
          onChange={(val) => onUpdateProgression({ heroReviveSeconds: val })}
        />
        <NumberInput
          label="% Máu khi hồi sinh"
          value={progression.heroReviveHpPercent}
          step={5}
          min={1}
          onChange={(val) =>
            onUpdateProgression({ heroReviveHpPercent: Math.min(100, Math.max(1, val)) })
          }
        />
      </div>
    </div>
  );
}
