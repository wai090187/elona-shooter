import {
  ARMOR_LABELS,
  ARMOR_TYPES,
  DAMAGE_LABELS,
  DAMAGE_TYPES,
} from '../../../shared/damage_matrix';
import type { HeroStatsConfig } from '../../../shared/runtime_config';
import { NumberInput, SelectInput, TextInput } from '../settings_inputs';

type HeroKey = 'archer' | 'gunner' | 'swordman' | 'paladin' | 'monk' | 'mage';

const ARMOR_OPTIONS = ARMOR_TYPES.map((value) => ({ value, label: ARMOR_LABELS[value] }));
const DAMAGE_OPTIONS = DAMAGE_TYPES.map((value) => ({ value, label: DAMAGE_LABELS[value] }));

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
        <SelectInput
          label="Loại giáp (Armor)"
          value={hero.armorType}
          options={ARMOR_OPTIONS}
          onChange={(val) => onUpdateHero(heroKey, { armorType: val })}
        />
        <SelectInput
          label="Loại sát thương chính"
          value={hero.damageType}
          options={DAMAGE_OPTIONS}
          onChange={(val) => onUpdateHero(heroKey, { damageType: val })}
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
        <NumberInput
          label="Tỷ lệ né tránh (%)"
          value={hero.dodgeChancePercent ?? 0}
          step={1}
          min={0}
          onChange={(val) =>
            onUpdateHero(heroKey, { dodgeChancePercent: Math.max(0, Math.min(100, val)) })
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
        {(heroKey === 'archer' || heroKey === 'gunner' || heroKey === 'mage') && (
          <NumberInput
            label="Tầm bay xa đạn thường (px)"
            value={hero.normalRange ?? (heroKey === 'gunner' ? 747 : heroKey === 'mage' ? 1050 : 1150)}
            step={20}
            min={80}
            onChange={(val) =>
              onUpdateHero(heroKey, { normalRange: Math.max(80, Math.round(val)) })
            }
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
        {(heroKey === 'swordman' || heroKey === 'paladin') && (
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
            <NumberInput
              label="Tầm di chuyển (% map)"
              value={hero.moveRangePercent ?? (heroKey === 'paladin' ? 75 : 67)}
              step={1}
              min={20}
              onChange={(val) => onUpdateHero(heroKey, { moveRangePercent: Math.max(20, Math.min(100, Math.round(val))) })}
            />
          </>
        )}
      </div>
    </div>
  );
}
