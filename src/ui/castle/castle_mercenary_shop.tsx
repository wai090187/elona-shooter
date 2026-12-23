import { Coins, ShieldAlert, Users } from 'lucide-react';
import type { LoadedMercenaryAtlas } from '../../features/mercenaries/mercenary_atlas';
import type { MercenaryStateSnapshot } from '../../shared/mercenary_types';
import { runtimeConfig } from '../../shared/runtime_config';
import { CastleMercenaryHiredList } from './castle_mercenary_hired';
import { MercCheatBar } from './merc_cheat_bar';
import { StatRollList } from './castle_stat_roll_list';
import type { MercenaryKind } from '../../shared/mercenary_types';

interface CastleMercenaryShopProps {
  mercState: MercenaryStateSnapshot;
  atlas?: LoadedMercenaryAtlas;
  totalCopper: number;
  onHire: (offerId: string) => void;
  onRebuy: (mercId: string) => void;
  onDismiss: (mercId: string) => void;
  onCheatAddMerc?: (kind: MercenaryKind) => void;
  onCheatMaxMercSlots?: () => void;
}

export function CastleMercenaryShop({ mercState, atlas, totalCopper, onHire, onRebuy, onDismiss, onCheatAddMerc, onCheatMaxMercSlots }: CastleMercenaryShopProps) {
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
          Cấp shop ±{runtimeConfig.mercenaries.shopLevelSpread} so với hero cao nhất · Kéo thả lính vào 2 hàng cố định (trước hero đánh xa / sát tường)
        </span>
      </div>

      {onCheatAddMerc && onCheatMaxMercSlots && (
        <MercCheatBar
          hiredCount={mercState.hired.length}
          maxHired={mercState.maxHired}
          onCheatAddMerc={onCheatAddMerc}
          onCheatMaxMercSlots={onCheatMaxMercSlots}
        />
      )}

      <CastleMercenaryHiredList
        hired={mercState.hired}
        atlas={atlas}
        totalCopper={totalCopper}
        onRebuy={onRebuy}
        onDismiss={onDismiss}
      />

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
                        <div className="flex items-center gap-2">
                          <h4 className="text-sm font-bold text-slate-100">{offer.name}</h4>
                          <span className="rounded bg-amber-500/15 px-1.5 py-0.5 font-mono text-[10px] font-bold text-amber-300">
                            Lv.{offer.level}
                          </span>
                        </div>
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
