import type { ProgressionConfig, RuntimeGameConfig } from '../../../shared/runtime_config';
import { ToggleInput } from '../settings_inputs';

interface HeroDisplaySectionProps {
  progression: ProgressionConfig;
  onUpdateProgression: (patch: Partial<RuntimeGameConfig['progression']>) => void;
}

export function HeroDisplaySection({
  progression,
  onUpdateProgression,
}: HeroDisplaySectionProps) {
  return (
    <div className="rounded-lg border border-sky-500/30 bg-slate-900/80 p-4">
      <div className="mb-3 border-b border-slate-800 pb-2">
        <h3 className="font-display text-sm font-semibold text-sky-400">
          Hiển thị thông tin Hero trên sân
        </h3>
        <p className="text-[11px] text-slate-400">
          Tùy chỉnh hiển thị cấp độ và chỉ số máu của các Hero chưa được chọn.
        </p>
      </div>
      <ToggleInput
        label="Hiện Level & số HP cho hero không được chọn"
        description="Hiển thị thêm Lv và số máu hiện tại/tối đa phía trên thanh HP của các đồng đội đang không được chọn."
        checked={progression.showUnselectedHeroInfo}
        onChange={(checked) => onUpdateProgression({ showUnselectedHeroInfo: checked })}
      />
    </div>
  );
}
