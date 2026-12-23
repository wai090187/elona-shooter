import type { ProgressionConfig, RuntimeGameConfig } from '../../../shared/runtime_config';
import { NumberInput } from '../settings_inputs';

interface HeroAutoSkillSectionProps {
  progression: ProgressionConfig;
  onUpdateProgression: (patch: Partial<RuntimeGameConfig['progression']>) => void;
}

export function HeroAutoSkillSection({
  progression,
  onUpdateProgression,
}: HeroAutoSkillSectionProps) {
  return (
    <div className="rounded-lg border border-amber-500/30 bg-slate-900/80 p-4">
      <div className="mb-3 border-b border-slate-800 pb-2">
        <h3 className="font-display text-sm font-semibold text-amber-400">
          Chế độ Tự động dùng Skill (Auto Skill)
        </h3>
        <p className="text-[11px] text-slate-400">
          Khi Hero ở chế độ tự động đánh và hết hồi chiêu, tỷ lệ này quyết định xác suất skill không kích hoạt (giảm bởi bị động Tập Trung của Team).
        </p>
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <NumberInput
          label="Tỷ lệ không ra skill khi tự động đánh (%)"
          value={progression.autoSkillFailChancePercent ?? 50}
          step={5}
          min={0}
          onChange={(val) =>
            onUpdateProgression({
              autoSkillFailChancePercent: Math.min(100, Math.max(0, Math.round(val))),
            })
          }
        />
      </div>
    </div>
  );
}
