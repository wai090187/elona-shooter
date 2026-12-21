import { Coins, ShieldAlert, Trash2, Users } from 'lucide-react';
import type { LoadedMercenaryAtlas } from '../../features/mercenaries/mercenary_atlas';
import type { MercenaryStateSnapshot } from '../../shared/mercenary_types';
import { runtimeConfig } from '../../shared/runtime_config';
import { StatRollList } from './castle_stat_roll_list';

interface CastleMercenaryShopProps {
  mercState: MercenaryStateSnapshot;
  atlas?: LoadedMercenaryAtlas;
  totalCopper: number;
  onHire: (offerId: string) => void;
  onDismiss: (mercId: string) => void;
}

export function CastleMercenaryShop({ mercState, atlas, totalCopper, onHire, onDismiss }: CastleMercenaryShopProps) {
  const full = mercState.hired.length >= mercState.maxHired;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800 bg-slate-950/70 px-4 py-3 text-xs">
        <div className="flex flex-wrap items-center gap-4 font-mono tabular-nums text-slate-300">
          <span className="inline-flex items-center gap-1.5">
            <Users className="h-4 w-4 text-amber-300" />
            Đã thuê: <strong className="text-amber-300">{mercState.hired.length}/{mercState.maxHired}</strong>
          </span>
          <span>
            Lương/ngày: <strong className="text-rose-300">{mercState.totalDailySalary}Đ</strong>
          </span>
          <span>
            Random: <strong className="text-sky-300">{mercState.rollMinPercent}% → +{mercState.rollMaxPercent}%</strong>
          </span>
          {mercState.statBonusPercent > 0 && (
            <span>
              Buff Castle: <strong className="text-emerald-300">+{mercState.statBonusPercent}%</strong>
            </span>
          )}
        </div>
        <span className="text-[11px] text-slate-400">
          Trừ lương mỗi khi bắt đầu Map mới · Kéo thả lính trên sân để đổi vị trí
        </span>
      </div>

      {mercState.hired.length > 0 && (
        <div className="rounded-xl border border-slate-800 bg-slate-950/50 p-3">
          <h4 className="mb-2 text-[11px] font-bold uppercase tracking-wider text-slate-400">
            Lính đang phục vụ ({mercState.hired.length})
          </h4>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {mercState.hired.map((m) => {
              const portrait = atlas?.getPortraitUrl(m.kind);
              return (
                <div key={m.id} className="flex items-center justify-between gap-2 rounded-lg border border-slate-800 bg-slate-900/70 p-2">
                  <div className="flex min-w-0 items-center gap-2">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-slate-950">
                      {portrait && <img src={portrait} alt={m.name} className="h-8 w-8 object-contain" />}
                    </div>
                    <div className="min-w-0">
                      <div className="truncate text-xs font-bold text-slate-100">{m.name}</div>
                      <div className="font-mono text-[10px] tabular-nums text-slate-400">
                        HP {m.maxHp} · DMG {m.damage} · Tầm {m.range}px · {m.dailySalaryCopper}Đ/ngày
                      </div>
                      <div className="text-[10px] text-amber-300/90">
                        {m.revivesOnNextMap ? 'Hồi sinh khi qua map' : m.revivesLeft > 0 ? `Còn ${m.revivesLeft} hồi sinh` : '1 mạng'}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onDismiss(m.id)}
                    title="Cho nghỉ việc"
                    className="rounded-md bg-slate-800 p-1.5 text-slate-400 transition-colors hover:bg-rose-500/20 hover:text-rose-300 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {mercState.offers.length === 0 ? (
        <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-6 text-center text-xs text-slate-400">
          Chưa có lính đánh thuê trong shop. Hoàn thành 1 Map để làm mới danh sách.
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {mercState.offers.map((offer) => {
            const base = runtimeConfig.mercenaries.units[offer.kind];
            const portrait = atlas?.getPortraitUrl(offer.kind);
            const canBuy = !offer.purchased && !full && totalCopper >= offer.hireCostCopper;
            return (
              <div key={offer.id} className="flex flex-col justify-between rounded-xl border border-slate-800 bg-slate-950/70 p-4">
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-slate-900 ring-1 ring-slate-800">
                        {portrait && <img src={portrait} alt={offer.name} className="h-10 w-10 object-contain" />}
                      </div>
                      <div>
                        <h4 className="text-sm font-bold text-slate-100">{offer.name}</h4>
                        <p className="text-[11px] text-amber-300">{base.passiveLabel}</p>
                        <p className="mt-0.5 inline-flex items-center gap-1 font-mono text-[10px] tabular-nums text-rose-300">
                          <Coins className="h-3 w-3" /> Lương: {offer.dailySalaryCopper}Đ / ngày
                        </p>
                      </div>
                    </div>
                    <span className="shrink-0 rounded bg-slate-900 px-2 py-0.5 font-mono text-xs font-bold tabular-nums text-amber-300 ring-1 ring-slate-700">
                      {offer.hireCostCopper}Đ
                    </span>
                  </div>

                  <StatRollList stats={offer.stats} />
                </div>

                <div className="mt-3">
                  {full && !offer.purchased && (
                    <p className="mb-1.5 inline-flex items-center gap-1 text-[10px] text-amber-300">
                      <ShieldAlert className="h-3 w-3" /> Đã đạt giới hạn ({mercState.maxHired} lính) — nâng cấp trong Castle.
                    </p>
                  )}
                  <button
                    type="button"
                    disabled={!canBuy}
                    onClick={() => onHire(offer.id)}
                    className={`w-full whitespace-nowrap rounded-lg px-3 py-2 text-xs font-bold transition-colors ${
                      offer.purchased
                        ? 'bg-emerald-950/60 text-emerald-300 cursor-default'
                        : canBuy
                        ? 'bg-amber-500 text-slate-950 hover:bg-amber-400 cursor-pointer'
                        : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                    }`}
                  >
                    {offer.purchased ? 'Đã thuê' : full ? 'Đầy slot lính' : `Thuê · ${offer.hireCostCopper}Đ`}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
