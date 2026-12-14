import { useRef, type ChangeEvent } from 'react';

export interface SettingsNotice {
  text: string;
  tone: 'info' | 'error';
}

interface SettingsFooterSectionProps {
  notice: SettingsNotice | null;
  customDefaultActive: boolean;
  onSaveToComputer: () => void;
  onLoadFromComputer: (event: ChangeEvent<HTMLInputElement>) => void;
  onSetAsDefault: () => void;
  onReset: () => void;
  onResetFactory: () => void;
  onClose: () => void;
  onSaveOnly: () => void;
  onApply: () => void;
}

export function SettingsFooterSection({
  notice,
  customDefaultActive,
  onSaveToComputer,
  onLoadFromComputer,
  onSetAsDefault,
  onReset,
  onResetFactory,
  onClose,
  onSaveOnly,
  onApply,
}: SettingsFooterSectionProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  return (
    <div className="flex flex-col gap-3 border-t border-slate-800 bg-slate-950/80 px-5 py-3.5">
      {notice && (
        <div
          className={`rounded-md border px-3 py-2 text-xs ${
            notice.tone === 'error'
              ? 'border-rose-500/40 bg-rose-950/50 text-rose-300'
              : 'border-emerald-500/35 bg-emerald-950/40 text-emerald-300'
          }`}
        >
          {notice.text}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            onChange={onLoadFromComputer}
            className="hidden"
          />
          <button
            type="button"
            onClick={onSaveToComputer}
            className="rounded-md bg-slate-800 px-3 py-2 text-xs font-medium text-sky-300 transition-colors hover:bg-slate-700 cursor-pointer"
          >
            Lưu file về máy
          </button>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="rounded-md bg-slate-800 px-3 py-2 text-xs font-medium text-slate-200 transition-colors hover:bg-slate-700 cursor-pointer"
          >
            Tải file từ máy
          </button>
          <button
            type="button"
            onClick={onSetAsDefault}
            className="rounded-md bg-emerald-600 px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-emerald-500 cursor-pointer"
          >
            Đặt làm mặc định
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onReset}
            className="rounded-md bg-slate-800 px-3 py-2 text-xs font-medium text-slate-300 transition-colors hover:bg-slate-700 cursor-pointer"
          >
            {customDefaultActive ? 'Khôi phục mặc định (của bạn)' : 'Khôi phục mặc định'}
          </button>
          {customDefaultActive && (
            <button
              type="button"
              onClick={onResetFactory}
              className="rounded-md bg-slate-800/70 px-3 py-2 text-xs font-medium text-rose-300 transition-colors hover:bg-slate-700 cursor-pointer"
            >
              Mặc định gốc
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="rounded-md bg-slate-800 px-3.5 py-2 text-xs font-medium text-slate-300 transition-colors hover:bg-slate-700 cursor-pointer"
          >
            Hủy
          </button>
          <button
            type="button"
            onClick={onSaveOnly}
            className="rounded-md bg-sky-600 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-sky-500 cursor-pointer"
          >
            Lưu
          </button>
          <button
            type="button"
            onClick={onApply}
            className="rounded-md bg-amber-500 px-4 py-2 text-xs font-semibold text-slate-950 transition-colors hover:bg-amber-400 cursor-pointer"
          >
            Lưu & Áp dụng
          </button>
        </div>
      </div>
    </div>
  );
}
