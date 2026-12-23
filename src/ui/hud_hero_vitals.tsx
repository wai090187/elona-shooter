import { Shield } from 'lucide-react';
import type { HeroClass } from '../shared/types';
import { HudBuffBadges } from './hud_buff_badges';
import { LevelUpOfferButton } from './level_up_offer_button';

const HERO_HP_LABELS: Record<HeroClass, string> = {
  archer: 'Archer HP',
  gunner: 'Gunner HP',
  swordman: 'Swordman HP',
  paladin: 'Paladin HP',
  monk: 'Monk HP',
  mage: 'Mage HP',
};

interface HudHeroVitalsProps {
  heroClass: HeroClass;
  hp: number;
  maxHp: number;
  shield: number;
  castleHp: number;
  castleMaxHp: number;
  damageBuffPercent: number;
  damageBuffRemaining: number;
  shieldBuffRemaining: number;
  healBuffRemaining: number;
  healBuffPerSec: number;
  damageReductionPercent: number;
  damageReductionRemaining: number;
  invulnerableRemaining: number;
  levelUpOfferCount?: number;
  onOpenLevelUpOffer?: () => void;
}

export function HudHeroVitals(p: HudHeroVitalsProps) {
  const hpPercent = Math.max(0, Math.min(100, (p.hp / Math.max(1, p.maxHp)) * 100));
  const shieldPercent = Math.max(0, Math.min(100, (p.shield / Math.max(1, p.maxHp)) * 100));
  const statusText = p.hp <= 0 ? 'FALLEN' : hpPercent < 35 ? 'CRITICAL' : 'READY';

  return (
    <>
      <div className="flex items-center gap-2">
        <span className="text-xs font-medium text-rose-300">Castle</span>
        <div className="h-2.5 w-20 overflow-hidden rounded-sm bg-slate-800">
          <div
            className="h-full origin-left bg-rose-500 transition-transform duration-150"
            style={{ transform: `scaleX(${Math.max(0, Math.min(1, p.castleHp / Math.max(1, p.castleMaxHp)))})` }}
          />
        </div>
        <span className="font-mono text-xs font-medium tabular-nums text-rose-200">
          {p.castleHp}/{p.castleMaxHp}
        </span>
      </div>

      <div className="flex items-center gap-2.5">
        <LevelUpOfferButton
          count={p.levelUpOfferCount ?? 0}
          onClick={() => p.onOpenLevelUpOffer?.()}
        />
        <span className="text-xs font-medium text-slate-400">{HERO_HP_LABELS[p.heroClass]}</span>
        <div className="relative h-2.5 w-24 overflow-hidden rounded-sm bg-slate-800">
          <div
            className={`h-full transition-transform duration-150 origin-left ${p.hp <= 0 ? 'bg-slate-600' : hpPercent < 35 ? 'bg-rose-500' : 'bg-emerald-500'}`}
            style={{ transform: `scaleX(${hpPercent / 100})` }}
          />
          {p.shield > 0 && (
            <div
              className="pointer-events-none absolute inset-0 origin-left bg-gradient-to-r from-slate-300/95 via-slate-100/95 to-slate-300/90 shadow-[inset_0_1px_0_rgba(255,255,255,0.85)] transition-transform duration-150"
              style={{ transform: `scaleX(${shieldPercent / 100})` }}
            />
          )}
        </div>
        <span className="font-mono text-xs font-medium tabular-nums text-slate-200">
          {p.hp}/{p.maxHp}
        </span>
        {p.shield > 0 && (
          <span className="inline-flex items-center gap-1 font-mono text-xs tabular-nums text-slate-200">
            <Shield className="h-3 w-3 text-slate-300" />+{p.shield}
          </span>
        )}
        <HudBuffBadges
          damageBuffPercent={p.damageBuffPercent}
          damageBuffRemaining={p.damageBuffRemaining}
          shieldBuffRemaining={p.shieldBuffRemaining}
          healBuffRemaining={p.healBuffRemaining}
          healBuffPerSec={p.healBuffPerSec}
          damageReductionPercent={p.damageReductionPercent}
          damageReductionRemaining={p.damageReductionRemaining}
          invulnerableRemaining={p.invulnerableRemaining}
        />
        <span className="font-mono text-[11px] text-slate-400">· {statusText}</span>
      </div>
    </>
  );
}
