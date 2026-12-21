import type { HeroStatsConfig } from '../../../shared/runtime_config';
import { NumberInput } from '../settings_inputs';

type HeroKey = 'archer' | 'gunner' | 'swordman' | 'paladin' | 'monk' | 'mage';

interface HeroProgressionSectionProps {
  heroKey: HeroKey;
  hero: HeroStatsConfig;
  onUpdateHero: (heroKey: HeroKey, patch: Partial<HeroStatsConfig>) => void;
}

export function HeroProgressionSection({
  heroKey,
  hero,
  onUpdateHero,
}: HeroProgressionSectionProps) {
  return (
    <div className="border-t border-slate-800/80 pt-3">
      <h4 className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-slate-400">
        Tăng cấp &amp; Hiển thị
      </h4>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <NumberInput
          label="EXP cấp 1"
          value={hero.expBase}
          min={10}
          onChange={(val) => onUpdateHero(heroKey, { expBase: Math.round(val) })}
        />
        <NumberInput
          label="Tăng EXP mỗi cấp (%)"
          value={hero.expGrowthPercent}
          min={1}
          onChange={(val) => onUpdateHero(heroKey, { expGrowthPercent: val })}
        />
        <NumberInput
          label="Tỷ lệ rớt tiền (%)"
          value={hero.dropChancePercent ?? 10}
          min={0}
          step={1}
          onChange={(val) => onUpdateHero(heroKey, { dropChancePercent: Math.max(0, Math.min(100, val)) })}
        />
        <NumberInput
          label="Kích thước Sprite"
          value={hero.spriteScale}
          step={0.01}
          min={0.1}
          onChange={(val) => onUpdateHero(heroKey, { spriteScale: val })}
        />
      </div>
    </div>
  );
}
