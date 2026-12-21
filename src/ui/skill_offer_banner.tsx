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
  offer: PendingSkillOffer | null;
  heroOfferCount: number;
  totalCopper: number;
  onBuyOption: (offerId: string, optionId: string) => void;
  onDismissOffer: (offerId: string) => void;
  onClose: () => void;
}

export function SkillOfferBanner({
  offer,
  heroOfferCount,
  totalCopper,
  onBuyOption,
  onDismissOffer,
  onClose,
}: SkillOfferBannerProps) {
  if (!offer) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Chọn kỹ năng Level Up"
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-xs"
    >
      <div className="w-full max-w-2xl rounded-lg border border-amber-500/45 bg-slate-900 p-5 shadow-2xl">
        <div className="mb-3 flex flex-wrap items-start justify-between gap-3 border-b border-slate-800 pb-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <Sparkles className="h-4 w-4 text-amber-400" />
              <h3 className="font-display text-sm font-semibold text-amber-200">
                {HERO_LABELS[offer.heroClass]} đạt Lv.{offer.heroLevel}
              </h3>
              {heroOfferCount > 1 && (
                <span className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[10px] text-amber-300">
                  +{heroOfferCount - 1} lượt chờ
                </span>
              )}
            </div>
            <p className="mt-1 text-xs text-slate-400">
              Chọn mua 1/3 kỹ năng ngẫu nhiên (+10% chỉ số/cấp, tối đa Lv.10) · Hiện có:{' '}
              <span className="font-mono font-semibold text-amber-300">
                {formatCurrencyDrop(totalCopper).replace('+', '')}
              </span>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng"
            className="rounded border border-slate-700 bg-slate-800 p-1.5 text-slate-300 hover:bg-slate-700 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          {offer.options.map((opt) => {
            const cat = CATEGORY_META[opt.category];
            const canAfford = totalCopper >= opt.costCopper;
            return (
              <div
                key={opt.id}
                className="flex flex-col justify-between gap-2.5 rounded-md border border-slate-700/80 bg-slate-950/85 p-3"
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
                  <div className="mt-2 text-xs font-semibold text-slate-100">{opt.label}</div>
                  <p className="mt-1 text-[11px] text-slate-400">{opt.description}</p>
                </div>
                <button
                  type="button"
                  disabled={!canAfford}
                  onClick={() => onBuyOption(offer.offerId, opt.id)}
                  className={`w-full rounded px-2.5 py-1.5 font-mono text-[11px] font-semibold transition-colors ${
                    canAfford
                      ? 'bg-amber-500 text-slate-950 hover:bg-amber-400 cursor-pointer'
                      : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                  }`}
                >
                  Mua · {formatCurrencyDrop(opt.costCopper).replace('+', '')}
                </button>
              </div>
            );
          })}
        </div>

        <div className="mt-4 flex items-center justify-between border-t border-slate-800 pt-3">
          <button
            type="button"
            onClick={() => onDismissOffer(offer.offerId)}
            className="rounded border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-300 hover:bg-slate-700 cursor-pointer"
          >
            Bỏ qua lượt này
          </button>
          <button
            type="button"
            onClick={onClose}
            className="rounded border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-800 cursor-pointer"
          >
            Để sau
          </button>
        </div>
      </div>
    </div>
  );
}
