import { Sparkles, X } from 'lucide-react';
import { formatCurrencyDrop } from '../features/levels/map_progression';
import type { PendingSkillOffer, SkillOfferCategory } from '../shared/progression';
import type { HeroClass } from '../shared/types';

const HERO_LABELS: Record<HeroClass, string> = {
  archer: 'Archer',
  gunner: 'Gunner',
  swordman: 'Swordman',
  monk: 'Monk',
  mage: 'Mage',
  paladin: 'Paladin',
};

const CATEGORY_META: Record<SkillOfferCategory, { text: string; badgeClass: string }> = {
  hero_skill: {
    text: 'Skill Hero',
    badgeClass: 'bg-amber-500/20 text-amber-300 border-amber-500/40',
  },
  personal_passive: {
    text: 'Bị động',
    badgeClass: 'bg-sky-500/20 text-sky-300 border-sky-500/40',
  },
  team_passive: {
    text: 'Skill Team',
    badgeClass: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40',
  },
};

interface SkillOfferBannerProps {
  offers: readonly PendingSkillOffer[];
  totalCopper: number;
  onBuyOption: (offerId: string, optionId: string) => void;
  onDismissOffer: (offerId: string) => void;
}

export function SkillOfferBanner({
  offers,
  totalCopper,
  onBuyOption,
  onDismissOffer,
}: SkillOfferBannerProps) {
  const offer = offers[0];
  if (!offer) return null;

  return (
    <div className="border-t border-amber-500/40 bg-slate-900/95 px-5 py-3">
      <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <Sparkles className="h-4 w-4 text-amber-400" />
          <span className="text-xs font-semibold text-amber-200">
            {HERO_LABELS[offer.heroClass]} đạt Lv.{offer.heroLevel} · Chọn mua 1/3 kỹ năng ngẫu nhiên (+10%/cấp, tối đa Lv.10)
          </span>
          {offers.length > 1 && (
            <span className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[10px] text-slate-300">
              +{offers.length - 1} lượt chờ
            </span>
          )}
        </div>
        <button
          type="button"
          onClick={() => onDismissOffer(offer.offerId)}
          className="inline-flex items-center gap-1 rounded border border-slate-700 bg-slate-800 px-2 py-1 text-[11px] font-medium text-slate-300 hover:bg-slate-700 cursor-pointer"
        >
          <X className="h-3 w-3" />
          Bỏ qua
        </button>
      </div>

      <div className="grid gap-2.5 sm:grid-cols-3">
        {offer.options.map((opt) => {
          const cat = CATEGORY_META[opt.category];
          const canAfford = totalCopper >= opt.costCopper;
          return (
            <div
              key={opt.id}
              className="flex flex-col justify-between gap-2 rounded-md border border-slate-700/80 bg-slate-950/80 p-3"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className={`rounded border px-1.5 py-0.5 text-[10px] font-semibold ${cat.badgeClass}`}>
                    {cat.text}
                  </span>
                  <span className="font-mono text-[11px] font-semibold text-emerald-300">
                    Lv.{opt.currentLevel} → Lv.{opt.nextLevel}/{opt.maxLevel}
                  </span>
                </div>
                <div className="mt-1.5 text-xs font-semibold text-slate-100">{opt.label}</div>
                <p className="mt-0.5 text-[11px] text-slate-400">{opt.description}</p>
              </div>
              <button
                type="button"
                disabled={!canAfford}
                onClick={() => onBuyOption(offer.offerId, opt.id)}
                className={`w-full rounded px-2.5 py-1.5 font-mono text-[11px] font-semibold transition-colors cursor-pointer ${
                  canAfford
                    ? 'bg-amber-500 text-slate-950 hover:bg-amber-400'
                    : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                }`}
              >
                Mua · {formatCurrencyDrop(opt.costCopper).replace('+', '')}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
