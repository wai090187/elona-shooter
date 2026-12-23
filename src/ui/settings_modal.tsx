import type { RuntimeGameConfig } from '../shared/runtime_config';
import { SettingsFooterSection } from './settings/settings_footer_section';
import { SettingsTabContent } from './settings/settings_tab_content';
import { useSettingsModalState, type SettingsTab } from './settings/use_settings_modal_state';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  onApply: (next: RuntimeGameConfig) => void;
  onSetAsDefault: (next: RuntimeGameConfig) => RuntimeGameConfig;
  onReset: () => RuntimeGameConfig;
  onResetFactory: () => RuntimeGameConfig;
}

const TAB_ITEMS: readonly { id: SettingsTab; label: string }[] = [
  { id: 'gameplay', label: 'Gameplay' },
  { id: 'castle', label: 'Castle & Shop' },
  { id: 'mercenaries', label: 'Lính đánh thuê' },
  { id: 'main', label: 'Main Heroes' },
  { id: 'skills', label: 'Skills & Đạn' },
  { id: 'passives', label: 'Bị động' },
  { id: 'monsters', label: 'Monsters' },
  { id: 'boss', label: 'Boss' },
];

export function SettingsModal({
  isOpen,
  onClose,
  onApply,
  onSetAsDefault,
  onReset,
  onResetFactory,
}: SettingsModalProps) {
  const s = useSettingsModalState(isOpen);
  if (!isOpen) return null;

  const blurActive = () => {
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Game Settings"
    >
      <div className="flex max-h-[90vh] w-full max-w-5xl flex-col overflow-hidden rounded-xl border border-slate-800 bg-slate-900 shadow-2xl">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 px-5 py-4">
          <div>
            <h2 className="font-display text-base font-bold text-slate-100">Cài đặt thông số (Settings)</h2>
            <p className="text-xs text-slate-400">
              Chỉnh sửa trực tiếp thông số Main, Skill, Monster, Boss và áp dụng ngay.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-300 transition-colors hover:bg-slate-700 cursor-pointer"
          >
            Đóng
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2 border-b border-slate-800 bg-slate-950/60 px-5 py-2.5">
          {TAB_ITEMS.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => s.setTab(item.id)}
              className={`rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                s.tab === item.id ? 'bg-amber-500 text-slate-950' : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <SettingsTabContent s={s} />

        <SettingsFooterSection
          notice={s.notice}
          customDefaultActive={s.customDefaultActive}
          onSaveToComputer={s.handleSaveToComputer}
          onLoadFromComputer={s.handleLoadFromComputer}
          onSetAsDefault={() => {
            s.setDraft(onSetAsDefault(s.draft));
            s.setCustomDefaultActive(true);
            s.setNotice({ text: 'Đã chuyển cấu hình hiện tại thành Mặc định (Default) và áp dụng.', tone: 'info' });
          }}
          onReset={() => {
            s.setDraft(onReset());
            s.setNotice({
              text: s.customDefaultActive ? 'Đã khôi phục về cấu hình Mặc định của bạn.' : 'Đã khôi phục về mặc định gốc.',
              tone: 'info',
            });
          }}
          onResetFactory={() => {
            s.setDraft(onResetFactory());
            s.setCustomDefaultActive(false);
            s.setNotice({ text: 'Đã xóa mặc định tùy chỉnh và trở về mặc định gốc.', tone: 'info' });
          }}
          onClose={onClose}
          onSaveOnly={() => {
            blurActive();
            onApply(s.draft);
            s.setNotice({ text: 'Đã lưu và áp dụng cài đặt.', tone: 'info' });
          }}
          onApply={() => {
            blurActive();
            onApply(s.draft);
            onClose();
          }}
        />
      </div>
    </div>
  );
}
