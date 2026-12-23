import { useEffect, useState } from 'react';
import { Shield, Swords } from 'lucide-react';
import type { HeroDamageReport, MapDamageSummary } from '../features/combat/damage_tracker';
import { DamageMapSelector } from './damage_map_selector';
import { DamageSummaryDetail, formatDamageNum } from './damage_summary_detail';

interface DamageSummaryModalProps {
  isOpen: boolean;
  onClose: () => void;
  reports: readonly HeroDamageReport[];
  mapSummaries: readonly MapDamageSummary[];
  currentMapNumber: number;
  selectedMap: number | 'all';
  onSelectMap: (map: number | 'all') => void;
  onResetStats: () => void;
}

export function DamageSummaryModal({
  isOpen,
  onClose,
  reports,
  mapSummaries,
  currentMapNumber,
  selectedMap,
  onSelectMap,
  onResetStats,
}: DamageSummaryModalProps) {
  const [selectedHeroId, setSelectedHeroId] = useState<string>('');

  useEffect(() => {
    if (!isOpen) return;
    if (reports.length === 0) { setSelectedHeroId(''); return; }
    if (!reports.some((r) => r.heroId === selectedHeroId)) setSelectedHeroId(reports[0].heroId);
  }, [isOpen, reports, selectedHeroId]);

  if (!isOpen) return null;

  const teamDealt = reports.reduce((sum, r) => sum + r.totalDamageDealt, 0);
  const teamTaken = reports.reduce((sum, r) => sum + r.totalDamageTaken, 0);
  const selected = reports.find((r) => r.heroId === selectedHeroId) ?? reports[0] ?? null;
  const scopeLabel = selectedMap === 'all' ? 'Tổng tất cả Map' : `Map ${selectedMap}`;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm" role="dialog" aria-modal="true" aria-label="Bảng tổng hợp sát thương">
      <div className="flex max-h-[88vh] w-full max-w-5xl flex-col overflow-hidden rounded-xl border border-slate-800 bg-slate-900 shadow-2xl">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 px-5 py-4">
          <div>
            <h2 className="font-display text-base font-bold text-slate-100">
              Bảng tổng hợp sát thương — {scopeLabel}
            </h2>
            <p className="text-xs text-slate-400">Chọn từng Map hoặc Tất cả Map để xem Đánh thường, từng Skill và sát thương nhận vào.</p>
          </div>
          <div className="flex items-center gap-2">
            <button type="button" onClick={onResetStats} className="rounded-md bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-300 transition-colors hover:bg-slate-700 cursor-pointer">
              Xóa thống kê
            </button>
            <button type="button" onClick={onClose} className="rounded-md bg-amber-500 px-3.5 py-1.5 text-xs font-semibold text-slate-950 transition-colors hover:bg-amber-400 cursor-pointer">
              Đóng
            </button>
          </div>
        </div>

        <DamageMapSelector
          mapSummaries={mapSummaries}
          currentMapNumber={currentMapNumber}
          selectedMap={selectedMap}
          onSelectMap={onSelectMap}
        />

        <div className="grid grid-cols-2 gap-3 border-b border-slate-800 bg-slate-950/60 px-5 py-3">
          <div className="flex items-center justify-between rounded-md border border-slate-800 bg-slate-900/80 px-3.5 py-2">
            <span className="flex items-center gap-2 text-xs font-medium text-slate-300">
              <Swords className="h-4 w-4 text-amber-400" />Tổng Dame ({scopeLabel})
            </span>
            <span className="font-mono text-sm font-bold tabular-nums text-amber-300">{formatDamageNum(teamDealt)}</span>
          </div>
          <div className="flex items-center justify-between rounded-md border border-slate-800 bg-slate-900/80 px-3.5 py-2">
            <span className="flex items-center gap-2 text-xs font-medium text-slate-300">
              <Shield className="h-4 w-4 text-rose-400" />Chống chịu ({scopeLabel})
            </span>
            <span className="font-mono text-sm font-bold tabular-nums text-rose-300">{formatDamageNum(teamTaken)}</span>
          </div>
        </div>

        <div className="grid flex-1 gap-4 overflow-y-auto p-5 lg:grid-cols-12">
          <div className="flex flex-col gap-2.5 lg:col-span-5">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">Tổng hợp theo Hero ({reports.length})</h3>
            {reports.length === 0 ? (
              <div className="rounded-lg border border-slate-800 bg-slate-950/60 p-4 text-xs text-slate-500">Chưa có dữ liệu sát thương ở {scopeLabel}.</div>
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
                      isSelected ? 'border-amber-400 bg-slate-800/90' : 'border-slate-800 bg-slate-950/60 hover:border-slate-700 hover:bg-slate-800/50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-slate-100">
                        {hero.displayName}<span className="ml-1.5 font-normal text-slate-400">· {hero.slotLabel}</span>
                      </span>
                      {hero.heroClass === 'monk' ? (
                        <span className="font-mono text-[11px] tabular-nums text-emerald-300">Hồi máu / Khiên</span>
                      ) : (
                        <span className="font-mono text-[11px] tabular-nums text-amber-300">{dealtShare.toFixed(1)}% dame</span>
                      )}
                    </div>
                    <div className="grid grid-cols-2 gap-2 text-[11px] font-mono tabular-nums">
                      <div>
                        <div className="text-slate-400">{hero.heroClass === 'monk' ? 'Hồi máu (Heal)' : 'Gây ra'}</div>
                        <div className={`font-semibold ${hero.heroClass === 'monk' ? 'text-emerald-300' : 'text-amber-300'}`}>
                          {formatDamageNum(hero.heroClass === 'monk' ? hero.totalHealing : hero.totalDamageDealt)}
                        </div>
                      </div>
                      <div>
                        <div className="text-slate-400">{hero.heroClass === 'monk' ? 'Tạo khiên' : `Nhận vào (${takenShare.toFixed(0)}%)`}</div>
                        <div className={`font-semibold ${hero.heroClass === 'monk' ? 'text-sky-300' : 'text-rose-300'}`}>
                          {formatDamageNum(hero.heroClass === 'monk' ? hero.totalShielding : hero.totalDamageTaken)}
                        </div>
                      </div>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                      <div className={`h-full transition-all ${hero.heroClass === 'monk' ? 'bg-emerald-400' : 'bg-amber-400'}`} style={{ width: `${Math.min(100, hero.heroClass === 'monk' ? (hero.totalHealing + hero.totalShielding > 0 ? 100 : 0) : dealtShare)}%` }} />
                    </div>
                  </button>
                );
              })
            )}
          </div>

          <div className="flex flex-col gap-4 lg:col-span-7">
            <DamageSummaryDetail selected={selected} />
          </div>
        </div>
      </div>
    </div>
  );
}
