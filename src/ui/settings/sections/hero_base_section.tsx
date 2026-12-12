import type { HeroStatsConfig } from '../../../shared/runtime_config';
import { NumberInput, TextInput } from '../settings_inputs';

type HeroKey = 'archer' | 'gunner' | 'swordman' | 'monk';

interface HeroBaseSectionProps {
  heroKey: HeroKey;
  hero: HeroStatsConfig;
  onUpdateHero: (heroKey: HeroKey, patch: Partial<HeroStatsConfig>) => void;
}

export function HeroBaseSection({ heroKey, hero, onUpdateHero }: HeroBaseSectionProps) {
  return (
    <div>
      <h4 className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-slate-400">
        Chỉ số chiến đấu &amp; Vũ khí
      </h4>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <TextInput
          label="Tên hiển thị"
          value={hero.displayName}
          onChange={(val) => onUpdateHero(heroKey, { displayName: val })}
        />
        <NumberInput
          label="Máu tối đa (HP)"
          value={hero.maxHp}
          min={1}
          onChange={(val) => onUpdateHero(heroKey, { maxHp: Math.round(val) })}
        />
        <NumberInput
          label={heroKey === 'monk' ? 'Sức mạnh hỗ trợ cơ bản' : 'Sát thương cơ bản'}
          value={hero.baseDamage}
          min={1}
          onChange={(val) => onUpdateHero(heroKey, { baseDamage: val })}
        />
        <NumberInput
          label="Tỷ lệ Crit (%)"
          value={hero.critChancePercent ?? 0}
          step={1}
          min={0}
          onChange={(val) =>
            onUpdateHero(heroKey, { critChancePercent: Math.max(0, Math.min(100, val)) })
          }
        />
        <NumberInput
          label="Sát thương Crit (%)"
          value={hero.critDamagePercent ?? 150}
          step={10}
          min={100}
          onChange={(val) =>
            onUpdateHero(heroKey, { critDamagePercent: Math.max(100, val) })
          }
        />
        {heroKey !== 'monk' && (
          <NumberInput
            label="Cooldown đánh thường (s)"
            value={hero.attackCooldown}
            step={0.05}
            min={0.05}
            onChange={(val) => onUpdateHero(heroKey, { attackCooldown: val })}
          />
        )}
        {heroKey === 'archer' && typeof hero.quickShotCooldown === 'number' && (
          <NumberInput
            label="Quick Shot Cooldown (s)"
            value={hero.quickShotCooldown}
            step={0.05}
            min={0.05}
            onChange={(val) => onUpdateHero(heroKey, { quickShotCooldown: val })}
          />
        )}
        {heroKey === 'gunner' && (
          <>
            <NumberInput
              label="Số đạn / băng (Ammo)"
              value={hero.magSize ?? 30}
              min={1}
              onChange={(val) => onUpdateHero(heroKey, { magSize: Math.round(val) })}
            />
            <NumberInput
              label="Thời gian thay đạn (s)"
              value={hero.reloadTime ?? 4}
              step={0.1}
              min={0.2}
              onChange={(val) => onUpdateHero(heroKey, { reloadTime: val })}
            />
          </>
        )}
        {heroKey === 'swordman' && (
          <>
            <NumberInput
              label="Tốc độ di chuyển"
              value={hero.moveSpeed ?? 180}
              step={10}
              min={40}
              onChange={(val) => onUpdateHero(heroKey, { moveSpeed: val })}
            />
            <NumberInput
              label="Tầm đánh cận chiến (px)"
              value={hero.meleeRange ?? 78}
              step={4}
              min={36}
              onChange={(val) => onUpdateHero(heroKey, { meleeRange: val })}
            />
          </>
        )}
      </div>
    </div>
  );
}
