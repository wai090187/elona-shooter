import type { ProgressionConfig, RuntimeGameConfig } from '../../../shared/runtime_config';
import { ToggleInput } from '../settings_inputs';

interface AutoTestRunSectionProps {
  progression: ProgressionConfig;
  onUpdateProgression: (patch: Partial<RuntimeGameConfig['progression']>) => void;
}

export function AutoTestRunSection({
  progression,
  onUpdateProgression,
}: AutoTestRunSectionProps) {
  return (
    <div className="rounded-lg border border-emerald-500/30 bg-slate-900/80 p-4">
      <div className="mb-3 border-b border-slate-800 pb-2">
        <h3 className="font-display text-sm font-semibold text-emerald-400">
          Chạy tự động toàn bộ quy trình (Auto Test)
        </h3>
        <p className="text-[11px] text-slate-400">
          Dành cho test cân bằng map và hero. Khi bật sẽ tự động nâng skill cho hero đang chọn, sửa tường thành, mua vũ khí chỉ số cao hơn, thuê lính đánh thuê, nâng cấp castle và tự qua map mới.
        </p>
      </div>
      <ToggleInput
        label="Bật Auto Test toàn bộ quy trình"
        description="Tự động nâng skill hero chính khi lên cấp, sửa nhà, mua vũ khí tốt hơn base & đồ đang mang, thuê lính, nâng cấp castle và tự chuyển sang map tiếp theo sau mỗi trận."
        checked={Boolean(progression.autoTestRun)}
        onChange={(checked) => onUpdateProgression({ autoTestRun: checked })}
      />
    </div>
  );
}
