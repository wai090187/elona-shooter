import { useState } from 'react';
import { Download, Save, Trash2 } from 'lucide-react';
import { MAX_SAVE_SLOTS, type SaveSlotEntry } from '../shared/save_types';

interface SaveLoadModalProps {
  isOpen: boolean;
  slots: Array<SaveSlotEntry | null>;
  statusMessage: string | null;
  onClose: () => void;
  onSaveSlot: (slotId: number, label?: string) => void;
  onLoadSlot: (slotId: number) => void;
  onDeleteSlot: (slotId: number) => void;
}

function formatSavedTime(ts: number): string {
  try {
    return new Date(ts).toLocaleString('vi-VN', {
      hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit',
    });
  } catch {
    return '';
  }
}

export function SaveLoadModal({
  isOpen,
  slots,
  statusMessage,
  onClose,
  onSaveSlot,
  onLoadSlot,
  onDeleteSlot,
}: SaveLoadModalProps) {
  const [labelDrafts, setLabelDrafts] = useState<Record<number, string>>({});

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm"
      role="dialog" aria-modal="true" aria-label="Lưu và tải quá trình chơi"
    >
      <div className="flex max-h-[88vh] w-full max-w-3xl flex-col overflow-hidden rounded-xl border border-slate-800 bg-slate-900 shadow-2xl">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 px-5 py-4">
          <div>
            <h2 className="font-display text-base font-bold text-slate-100">
              Lưu / Tải quá trình chơi ({MAX_SAVE_SLOTS} slot)
            </h2>
            <p className="text-xs text-slate-400">
              Dữ liệu được lưu trên trình duyệt này. Nút Quick Save sẽ ghi đè slot dùng gần nhất.
            </p>
          </div>
          <div className="flex items-center gap-3">
            {statusMessage && <span className="text-xs font-medium text-emerald-400">{statusMessage}</span>}
            <button type="button" onClick={onClose} className="rounded-md bg-amber-500 px-3.5 py-1.5 text-xs font-semibold text-slate-950 transition-colors hover:bg-amber-400 cursor-pointer">
              Đóng
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-2.5 overflow-y-auto p-5 sm:grid-cols-2">
          {slots.map((entry, idx) => {
            const slotId = idx + 1;
            const draft = labelDrafts[slotId] ?? '';
            return (
              <div key={slotId} className="flex flex-col justify-between gap-2.5 rounded-lg border border-slate-800 bg-slate-950/70 p-3.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-bold text-amber-400">#{slotId}</span>
                      <span className="truncate text-sm font-semibold text-slate-100">{entry ? entry.label : 'Slot trống'}</span>
                    </div>
                    {entry ? (
                      <div className="mt-1 space-y-0.5 text-[11px] text-slate-400">
                        <div>Map {entry.summary.mapNumber} · {entry.summary.totalCopper.toLocaleString()}Đ · Tường {entry.summary.castleHp}/{entry.summary.castleMaxHp}</div>
                        <div>{entry.summary.heroCount} Hero · {entry.summary.mercCount} Lính · {formatSavedTime(entry.savedAt)}</div>
                      </div>
                    ) : (
                      <p className="mt-1 text-[11px] text-slate-500">Chưa có dữ liệu lưu</p>
                    )}
                  </div>
                  {entry?.isQuickSave && (
                    <span className="shrink-0 rounded bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-300">Quick</span>
                  )}
                </div>

                <input
                  type="text" value={draft} maxLength={32}
                  onChange={(e) => setLabelDrafts((prev) => ({ ...prev, [slotId]: e.target.value }))}
                  placeholder={entry ? entry.label : `Đặt tên slot ${slotId} (tùy chọn)`}
                  className="w-full rounded border border-slate-800 bg-slate-900 px-2.5 py-1 text-xs text-slate-100 placeholder:text-slate-600 focus:border-amber-500 focus:outline-none"
                />

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => { onSaveSlot(slotId, draft || entry?.label); setLabelDrafts((prev) => ({ ...prev, [slotId]: '' })); }}
                    className="flex flex-1 items-center justify-center gap-1.5 rounded-md bg-amber-500/90 px-2.5 py-1.5 text-xs font-semibold text-slate-950 transition-colors hover:bg-amber-400 cursor-pointer"
                  >
                    <Save className="h-3.5 w-3.5" />Lưu
                  </button>
                  <button
                    type="button" disabled={!entry} onClick={() => onLoadSlot(slotId)}
                    className="flex flex-1 items-center justify-center gap-1.5 rounded-md bg-slate-800 px-2.5 py-1.5 text-xs font-semibold text-slate-100 transition-colors hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
                  >
                    <Download className="h-3.5 w-3.5" />Tải
                  </button>
                  <button
                    type="button" disabled={!entry} aria-label={`Xóa slot ${slotId}`} onClick={() => onDeleteSlot(slotId)}
                    className="flex items-center justify-center rounded-md bg-slate-800 p-1.5 text-rose-400 transition-colors hover:bg-rose-500/20 disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
