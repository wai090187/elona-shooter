import type { HeroDamageReport } from '../features/combat/damage_tracker';

export function formatDamageNum(value: number): string {
  return Math.round(value).toLocaleString('en-US');
}

interface DamageSummaryDetailProps {
  selected: HeroDamageReport | null;
}

export function DamageSummaryDetail({ selected }: DamageSummaryDetailProps) {
  if (!selected) {
    return (
      <div className="rounded-lg border border-slate-800 bg-slate-950/60 p-6 text-center text-xs text-slate-500">
        Chọn một Hero ở danh sách bên trái để xem chi tiết.
      </div>
    );
  }

  return (
    <>
      <div className="rounded-lg border border-slate-800 bg-slate-950/60 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2.5">
          <div>
            <h3 className="text-sm font-bold text-slate-100">
              {selected.displayName} — {selected.slotLabel}
            </h3>
            <p className="text-[11px] text-slate-400">
              {selected.heroClass === 'monk' ? 'Chi tiết Hồi máu, Khiên & Hỗ trợ' : 'Chi tiết Đánh thường & từng Skill'}
            </p>
          </div>
          {selected.heroClass === 'monk' ? (
            <div className="font-mono text-xs tabular-nums text-emerald-300">
              Hồi máu: {formatDamageNum(selected.totalHealing)} · Khiên: {formatDamageNum(selected.totalShielding)} · {selected.totalHits} lần cast
            </div>
          ) : (
            <div className="font-mono text-xs tabular-nums text-amber-300">
              Tổng: {formatDamageNum(selected.totalDamageDealt)} dame · {selected.totalHits} hit ·{' '}
              {selected.critHits} chí mạng
            </div>
          )}
        </div>

        <div className="mt-3 overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-800 text-[11px] text-slate-400">
                <th className="py-1.5 pr-2 font-medium">Phím</th>
                <th className="py-1.5 pr-2 font-medium">{selected.heroClass === 'monk' ? 'Kỹ năng hỗ trợ' : 'Nguồn sát thương'}</th>
                <th className="py-1.5 px-2 text-right font-medium">{selected.heroClass === 'monk' ? 'Tổng hồi / khiên' : 'Sát thương'}</th>
                <th className="py-1.5 px-2 text-right font-medium">Tỉ lệ</th>
                <th className="py-1.5 px-2 text-right font-medium">{selected.heroClass === 'monk' ? 'Lần cast' : 'Hit'}</th>
                <th className="py-1.5 pl-2 text-right font-medium">Crit</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60 font-mono tabular-nums">
              {selected.sources.map((src) => {
                const denom = selected.heroClass === 'monk' ? selected.totalHealing + selected.totalShielding : selected.totalDamageDealt;
                const pct = denom > 0 ? (src.damage / denom) * 100 : 0;
                return (
                  <tr key={src.sourceKey}>
                    <td className="py-2 pr-2 text-slate-400">{src.hotkey}</td>
                    <td className="py-2 pr-2 font-sans">
                      <span className={src.isNormalAttack ? 'font-semibold text-sky-300' : 'font-medium text-slate-200'}>
                        {src.label}
                      </span>
                    </td>
                    <td className={`py-2 px-2 text-right font-semibold ${selected.heroClass === 'monk' ? 'text-emerald-300' : 'text-amber-300'}`}>
                      {formatDamageNum(src.damage)}
                    </td>
                    <td className="py-2 px-2 text-right text-slate-300">{pct.toFixed(1)}%</td>
                    <td className="py-2 px-2 text-right text-slate-300">{src.hits}</td>
                    <td className="py-2 pl-2 text-right text-emerald-300">{src.crits}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      <div className="rounded-lg border border-slate-800 bg-slate-950/60 p-4">
        <h4 className="border-b border-slate-800 pb-2 text-xs font-semibold uppercase tracking-wider text-slate-300">
          Chi tiết sát thương nhận vào
        </h4>
        <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          <div className="rounded border border-slate-800 bg-slate-900/70 p-2.5">
            <div className="text-[11px] text-slate-400">Tổng nhận</div>
            <div className="mt-0.5 font-mono text-sm font-bold tabular-nums text-rose-300">
              {formatDamageNum(selected.totalDamageTaken)}
            </div>
          </div>
          <div className="rounded border border-slate-800 bg-slate-900/70 p-2.5">
            <div className="text-[11px] text-slate-400">Mất máu (HP)</div>
            <div className="mt-0.5 font-mono text-sm font-bold tabular-nums text-red-400">
              {formatDamageNum(selected.hpTaken)}
            </div>
          </div>
          <div className="rounded border border-slate-800 bg-slate-900/70 p-2.5">
            <div className="text-[11px] text-slate-400">Khiên hấp thụ</div>
            <div className="mt-0.5 font-mono text-sm font-bold tabular-nums text-sky-300">
              {formatDamageNum(selected.shieldAbsorbed)}
            </div>
          </div>
          <div className="rounded border border-slate-800 bg-slate-900/70 p-2.5">
            <div className="text-[11px] text-slate-400">Số đòn trúng</div>
            <div className="mt-0.5 font-mono text-sm font-bold tabular-nums text-slate-200">
              {formatDamageNum(selected.hitsTaken)}
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
