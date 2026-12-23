import type {
  HeroLevelPassiveConfig,
  HeroLevelPassiveKind,
  HeroPassiveApplyScope,
  HeroStatsConfig,
} from '../../../shared/runtime_config';
import { NumberInput, SelectInput, type SelectOption } from '../settings_inputs';

type HeroKey = 'archer' | 'gunner' | 'swordman' | 'paladin' | 'monk' | 'mage';

interface HeroLevelPassiveSectionProps {
  heroKey: HeroKey;
  hero: HeroStatsConfig;
  onUpdateHero: (heroKey: HeroKey, patch: Partial<HeroStatsConfig>) => void;
}

const PASSIVE_META: Record<
  HeroLevelPassiveKind,
  { title: string; perLevelLabel: string; unit: string; step: number }
> = {
  crit_chance: {
    title: 'Tăng Tỷ Lệ Chí Mạng theo cấp',
    perLevelLabel: 'Chí mạng / cấp (%)',
    unit: '%',
    step: 0.5,
  },
  attack_range: {
    title: 'Tăng Tầm Bắn theo cấp',
    perLevelLabel: 'Tầm bắn / cấp (px)',
    unit: 'px',
    step: 5,
  },
  lifesteal: {
    title: 'Hút Máu theo cấp',
    perLevelLabel: 'Hút máu / cấp (%)',
    unit: '%',
    step: 0.5,
  },
  damage_percent: {
    title: 'Tăng Sát Thương theo cấp',
    perLevelLabel: 'Sát thương / cấp (%)',
    unit: '%',
    step: 1,
  },
  damage_reduction: {
    title: 'Giảm Sát Thương nhận vào theo cấp',
    perLevelLabel: 'Giảm ST / cấp (%)',
    unit: '%',
    step: 0.5,
  },
};

const APPLY_SCOPE_OPTIONS: readonly SelectOption<HeroPassiveApplyScope>[] = [
  { value: 'normal', label: 'Chỉ đánh thường (Normal Attack)' },
  { value: 'all', label: 'Đánh thường + Tất cả Skill' },
];

export function HeroLevelPassiveSection({
  heroKey,
  hero,
  onUpdateHero,
}: HeroLevelPassiveSectionProps) {
  const passive = hero.levelPassive;
  if (!passive) return null;

  const meta = PASSIVE_META[passive.kind];
  const isDamageReduction = passive.kind === 'damage_reduction';
  const maxBonus = Math.round(passive.perLevel * passive.maxLevels * 100) / 100;

  const updatePassive = (patch: Partial<HeroLevelPassiveConfig>) => {
    onUpdateHero(heroKey, {
      levelPassive: { ...passive, ...patch },
    });
  };

  return (
    <div className="border-t border-slate-800/80 pt-3">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <h4 className="text-[11px] font-semibold uppercase tracking-wide text-amber-300/90">
          Nội tại theo cấp — {meta.title}
        </h4>
        <span className="rounded bg-slate-800/80 px-2 py-0.5 font-mono text-[10px] text-emerald-300">
          Tối đa +{maxBonus}
          {meta.unit} ({passive.maxLevels} cấp)
        </span>
      </div>
      <div className={`grid grid-cols-2 gap-3 ${isDamageReduction ? 'sm:grid-cols-2' : 'sm:grid-cols-3'}`}>
        <NumberInput
          label={meta.perLevelLabel}
          value={passive.perLevel}
          min={0}
          step={meta.step}
          onChange={(val) => updatePassive({ perLevel: Math.max(0, val) })}
        />
        <NumberInput
          label="Số cấp tăng tối đa"
          value={passive.maxLevels}
          min={0}
          step={1}
          onChange={(val) => updatePassive({ maxLevels: Math.max(0, Math.round(val)) })}
        />
        {!isDamageReduction && (
          <SelectInput
            label="Phạm vi áp dụng"
            value={passive.applyScope ?? 'normal'}
            options={APPLY_SCOPE_OPTIONS}
            onChange={(val) => updatePassive({ applyScope: val })}
          />
        )}
      </div>
    </div>
  );
}
