import { Check, Shield } from 'lucide-react';
import type { ArmorOffer } from '../../shared/castle_types';
import { runtimeConfig } from '../../shared/runtime_config';
import { StatRollList } from './castle_stat_roll_list';

interface ArmorShopGridProps {
  offers: readonly ArmorOffer[];
  totalCopper: number;
  onBuyArmor: (offerId: string) => void;
}

export function ArmorShopGrid({ offers, totalCopper, onBuyArmor }: ArmorShopGridProps) {
  if (offers.length === 0) {
    return (
      <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-6 text-center text-xs text-slate-400">
        Shop áo sẽ được làm mới sau khi hoàn thành 1 Map.
      </div>
    );
  }

  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {offers.map((offer) => {
        const heroName = runtimeConfig[offer.heroClass]?.displayName ?? offer.heroClass;
        const canBuy = !offer.purchased && totalCopper >= offer.priceCopper;
        return (
          <div
            key={offer.id}
            className={`flex flex-col justify-between rounded-xl border p-4 ${
              offer.purchased
                ? 'border-emerald-500/35 bg-slate-950/50 opacity-85'
                : 'border-slate-800 bg-slate-950/75'
            }`}
          >
            <div>
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Shield className="h-4 w-4 shrink-0 text-sky-300" />
                  <div>
                    <h4 className="text-sm font-bold text-slate-100">{offer.name}</h4>
                    <p className="text-[11px] text-slate-400">Dành cho: {heroName}</p>
                  </div>
                </div>
                <span className="font-mono text-xs font-bold tabular-nums text-amber-300">
                  {offer.priceCopper}Đ
                </span>
              </div>
              <p className="mt-1.5 text-[10px] text-slate-500">
                HP &amp; Né tránh random {runtimeConfig.castle.armorRollMinPercent}% đến +{runtimeConfig.castle.armorRollMaxPercent}% · Giảm sát thương +{runtimeConfig.castle.armorDrMinPercent}%–{runtimeConfig.castle.armorDrMaxPercent}%
              </p>
              <StatRollList stats={offer.stats} />
              <div className="mt-1 flex items-center justify-between gap-2 rounded bg-sky-950/45 px-2 py-1 text-[11px]">
                <span className="text-sky-200">Giảm % sát thương nhận vào</span>
                <span className="font-mono font-bold tabular-nums text-emerald-300">
                  +{offer.damageReductionPercent}%
                </span>
              </div>
            </div>

            <button
              type="button"
              disabled={!canBuy}
              onClick={() => onBuyArmor(offer.id)}
              className={`mt-3 inline-flex w-full items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-2 text-xs font-bold transition-colors ${
                offer.purchased
                  ? 'bg-emerald-500/20 text-emerald-300 cursor-default'
                  : canBuy
                    ? 'bg-sky-500 text-slate-950 hover:bg-sky-400 cursor-pointer'
                    : 'bg-slate-800 text-slate-500 cursor-not-allowed'
              }`}
            >
              {offer.purchased ? (
                <>
                  <Check className="h-3.5 w-3.5" /> Đã mua &amp; trang bị
                </>
              ) : (
                `Mua & trang bị · ${offer.priceCopper}Đ`
              )}
            </button>
          </div>
        );
      })}
    </div>
  );
}
