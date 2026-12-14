import { useEffect, useState } from 'react';
import { Shield, Swords } from 'lucide-react';
import type { HeroDamageReport } from '../features/combat/damage_tracker';

interface DamageSummaryModalProps {
  isOpen: boolean;
  onClose: () => void;
  reports: readonly HeroDamageReport[];
  onResetStats: () => void;
}

function formatNum(value: number): string {
  return Math.round(value).toLocaleString('en-US');
}

export function DamageSummaryModal({
  isOpen,
  onClose,
  reports,
  onResetStats,
}: DamageSummaryModalProps) {
  const [selectedHeroId, setSelectedHeroId] = useState<string>('');

  useEffect(() => {
    if (!isOpen) return;
    if (reports.length === 0) {
      setSelectedHeroId('');
      return;
    }
    const stillExists = reports.some((r) => r.heroId === selectedHeroId);
    if (!stillExists) {
      setSelectedHeroId(reports[0].heroId);
    }
  }, [isOpen, reports, selectedHeroId]);

  if (!isOpen) return null;

  const teamDealt = reports.reduce((sum, r) => sum + r.totalDamageDealt, 0);
  const teamTaken = reports.reduce((sum, r) => sum + r.totalDamageTaken, 0);
  const selected = reports.find((r) => r.heroId === selectedHeroId) ?? reports[0] ?? null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Bảng tổng hợp sát thương"
    >
      <div className="flex max-h-[88vh] w-full max-w-5xl flex-col overflow-hidden rounded-xl border border-slate-800 bg-slate-900 shadow-2xl">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 px-5 py-4">
          <div>
            <h2 className="font-display text-base font-bold text-slate-100">
              Bảng tổng hợp sát thương (Dame &amp; Chống chịu)
            </h2>
            <p className="text-xs text-slate-400">
              Bấm vào từng Hero để xem chi tiết Đánh thường, từng Skill và lượng sát thương nhận vào.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onResetStats}
              className="rounded-md bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-300 transition-colors hover:bg-slate-700 cursor-pointer"
            >
              Xóa thống kê
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-md bg-amber-500 px-3.5 py-1.5 text-xs font-semibold text-slate-950 transition-colors hover:bg-amber-400 cursor-pointer"
            >
              Đóng
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 border-b border-slate-800 bg-slate-950/60 px-5 py-3">
          <div className="flex items-center justify-between rounded-md border border-slate-800 bg-slate-900/80 px-3.5 py-2">
            <span className="flex items-center gap-2 text-xs font-medium text-slate-300">
              <Swords className="h-4 w-4 text-amber-400" />
              Tổng Dame toàn đội gây ra
            </span>
            <span className="font-mono text-sm font-bold tabular-nums text-amber-300">
              {formatNum(teamDealt)}
            </span>
          </div>
          <div className="flex items-center justify-between rounded-md border border-slate-800 bg-slate-900/80 px-3.5 py-2">
            <span className="flex items-center gap-2 text-xs font-medium text-slate-300">
              <Shield className="h-4 w-4 text-rose-400" />
              Tổng Dame toàn đội nhận vào
            </span>
            <span className="font-mono text-sm font-bold tabular-nums text-rose-300">
              {formatNum(teamTaken)}
            </span>
          </div>
        </div>

        <div className="grid flex-1 gap-4 overflow-y-auto p-5 lg:grid-cols-12">
          <div className="flex flex-col gap-2.5 lg:col-span-5">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Tổng hợp theo từng Hero ({reports.length})
            </h3>
            {reports.length === 0 ? (
              <div className="rounded-lg border border-slate-800 bg-slate-950/60 p-4 text-xs text-slate-500">
                Chưa có dữ liệu sát thương. Hãy để các Hero chiến đấu.
              </div>
            ) : (
              reports.map((hero) => {
                const isSelected = selected?.heroId === hero.heroId;
                const dealtShare = teamDealt > 0 ? (hero.totalDamageDealt / teamDealt) * 100 : 0;
                const takenShare = teamTaken > 0 ? (hero.totalDamageTaken / teamTaken) * 100 : 0;
                return (
                  <button
                    key={hero.heroId}
                    type="button"
                    onClick={() => setSelectedHeroId(hero.heroId)}
                    className={`flex flex-col gap-2 rounded-lg border p-3 text-left transition-colors cursor-pointer ${
                      isSelected
                        ? 'border-amber-400 bg-slate-800/90'
                        : 'border-slate-800 bg-slate-950/60 hover:border-slate-700 hover:bg-slate-800/50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-slate-100">
                        {hero.displayName}
                        <span className="ml-1.5 font-normal text-slate-400">· {hero.slotLabel}</span>
                      </span>
                      <span className="font-mono text-[11px] tabular-nums text-amber-300">
                        {dealtShare.toFixed(1)}% dame
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-2 text-[11px] font-mono tabular-nums">
                      <div>
                        <div className="text-slate-400">Gây ra</div>
                        <div className="font-semibold text-amber-300">
                          {formatNum(hero.totalDamageDealt)}
                        </div>
                      </div>
                      <div>
                        <div className="text-slate-400">Nhận vào ({takenShare.toFixed(0)}%)</div>
                        <div className="font-semibold text-rose-300">
                          {formatNum(hero.totalDamageTaken)}
                        </div>
                      </div>
                    </div>

                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                      <div
                        className="h-full bg-amber-400 transition-all"
                        style={{ width: `${Math.min(100, dealtShare)}%` }}
                      />
                    </div>
                  </button>
                );
              })
            )}
          </div>

          <div className="flex flex-col gap-4 lg:col-span-7">
            {selected ? (
              <>
                <div className="rounded-lg border border-slate-800 bg-slate-950/60 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2.5">
                    <div>
                      <h3 className="text-sm font-bold text-slate-100">
                        {selected.displayName} — {selected.slotLabel}
                      </h3>
                      <p className="text-[11px] text-slate-400">
                        Chi tiết Đánh thường &amp; từng Skill
                      </p>
                    </div>
                    <div className="font-mono text-xs tabular-nums text-amber-300">
                      Tổng: {formatNum(selected.totalDamageDealt)} dame · {selected.totalHits} hit ·{' '}
                      {selected.critHits} chí mạng
                    </div>
                  </div>

                  {selected.sources.length === 0 ? (
                    <p className="mt-3 text-xs text-slate-400">
                      Monk là tướng hỗ trợ trên tường thành (Hồi máu, Khiên, Buff Dame), không gây sát thương trực tiếp.
                    </p>
                  ) : (
                    <div className="mt-3 overflow-x-auto">
                      <table className="w-full border-collapse text-left text-xs">
                        <thead>
                          <tr className="border-b border-slate-800 text-[11px] text-slate-400">
                            <th className="py-1.5 pr-2 font-medium">Phím</th>
                            <th className="py-1.5 pr-2 font-medium">Nguồn sát thương</th>
                            <th className="py-1.5 px-2 text-right font-medium">Sát thương</th>
                            <th className="py-1.5 px-2 text-right font-medium">Tỉ lệ</th>
                            <th className="py-1.5 px-2 text-right font-medium">Hit</th>
                            <th className="py-1.5 pl-2 text-right font-medium">Crit</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-800/60 font-mono tabular-nums">
                          {selected.sources.map((src) => {
                            const pct =
                              selected.totalDamageDealt > 0
                                ? (src.damage / selected.totalDamageDealt) * 100
                                : 0;
                            return (
                              <tr key={src.sourceKey}>
                                <td className="py-2 pr-2 text-slate-400">{src.hotkey}</td>
                                <td className="py-2 pr-2 font-sans">
                                  <span
                                    className={
                                      src.isNormalAttack
                                        ? 'font-semibold text-sky-300'
                                        : 'font-medium text-slate-200'
                                    }
                                  >
                                    {src.label}
                                  </span>
                                </td>
                                <td className="py-2 px-2 text-right font-semibold text-amber-300">
                                  {formatNum(src.damage)}
                                </td>
                                <td className="py-2 px-2 text-right text-slate-300">
                                  {pct.toFixed(1)}%
                                </td>
                                <td className="py-2 px-2 text-right text-slate-300">{src.hits}</td>
                                <td className="py-2 pl-2 text-right text-emerald-300">{src.crits}</td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>

                <div className="rounded-lg border border-slate-800 bg-slate-950/60 p-4">
                  <h4 className="border-b border-slate-800 pb-2 text-xs font-semibold uppercase tracking-wider text-slate-300">
                    Chi tiết sát thương nhận vào
                  </h4>
                  <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                    <div className="rounded border border-slate-800 bg-slate-900/70 p-2.5">
                      <div className="text-[11px] text-slate-400">Tổng nhận</div>
                      <div className="mt-0.5 font-mono text-sm font-bold tabular-nums text-rose-300">
                        {formatNum(selected.totalDamageTaken)}
                      </div>
                    </div>
                    <div className="rounded border border-slate-800 bg-slate-900/70 p-2.5">
                      <div className="text-[11px] text-slate-400">Mất máu (HP)</div>
                      <div className="mt-0.5 font-mono text-sm font-bold tabular-nums text-red-400">
                        {formatNum(selected.hpTaken)}
                      </div>
                    </div>
                    <div className="rounded border border-slate-800 bg-slate-900/70 p-2.5">
                      <div className="text-[11px] text-slate-400">Khiên hấp thụ</div>
                      <div className="mt-0.5 font-mono text-sm font-bold tabular-nums text-sky-300">
                        {formatNum(selected.shieldAbsorbed)}
                      </div>
                    </div>
                    <div className="rounded border border-slate-800 bg-slate-900/70 p-2.5">
                      <div className="text-[11px] text-slate-400">Số đòn trúng</div>
                      <div className="mt-0.5 font-mono text-sm font-bold tabular-nums text-slate-200">
                        {formatNum(selected.hitsTaken)}
                      </div>
                    </div>
                  </div>
                </div>
              </>
            ) : (
              <div className="rounded-lg border border-slate-800 bg-slate-950/60 p-6 text-center text-xs text-slate-500">
                Chọn một Hero ở danh sách bên trái để xem chi tiết.
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
