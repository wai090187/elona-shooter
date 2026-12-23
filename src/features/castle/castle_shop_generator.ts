import type { ArmorOffer, ArmorStatKey, GearStatRoll, WeaponOffer, WeaponStatKey } from '../../shared/castle_types';
import { runtimeConfig } from '../../shared/runtime_config';
import type { HeroClass } from '../../shared/types';

const WEAPON_NAMES: Record<HeroClass, readonly string[]> = {
  archer: ['Cung Săn Gió', 'Cung Bạc', 'Cung Long Vũ', 'Cung Bão Tuyết'],
  gunner: ['Súng Trường Thép', 'Tiểu Liên Bạc', 'Súng Xuyên Phá', 'Pháo Cầm Tay'],
  swordman: ['Kiếm Sắt Rèn', 'Kiếm Ánh Trăng', 'Thanh Long Đao', 'Kiếm Phong Lôi'],
  paladin: ['Búa Thánh Sắt', 'Chùy Quang Minh', 'Chiến Búa Hoàng Gia', 'Búa Phán Xét'],
  mage: ['Trượng Pha Lê', 'Trượng Hỏa Tinh', 'Trượng Lôi Vũ', 'Trượng Cổ Ngữ'],
  monk: ['Chuỗi Hạt Ngọc', 'Trượng Thiền Định', 'Quyền Trượng Hồi Sinh', 'Chuỗi Hạt Kim Cang'],
};

const ARMOR_NAMES: Record<HeroClass, readonly string[]> = {
  archer: ['Áo Choàng Lục', 'Giáp Da Sói', 'Áo Gió Nhẹ'],
  gunner: ['Áo Khoác Chiến', 'Giáp Chống Đạn', 'Áo Thép Nhẹ'],
  swordman: ['Giáp Vảy Bạc', 'Áo Chiến Binh', 'Giáp Thiết Huyết'],
  paladin: ['Giáp Thánh Kỵ', 'Chiến Giáp Vàng', 'Giáp Bất Khuất'],
  mage: ['Áo Choàng Ma Pháp', 'Áo Tinh Tú', 'Áo Pháp Sư'],
  monk: ['Áo Cà Sa Lụa', 'Áo Thiền Tông', 'Áo Kim Cương'],
};

export function rollInt(min: number, max: number, rng: () => number = Math.random): number {
  const lo = Math.ceil(Math.min(min, max));
  const hi = Math.floor(Math.max(min, max));
  return lo + Math.floor(rng() * (hi - lo + 1));
}

function makeRoll<K extends string>(
  key: K,
  label: string,
  baseValue: number,
  minPct: number,
  maxPct: number,
  rng: () => number,
  opts?: { decimals?: number; minValue?: number; maxValue?: number; lowerIsBetter?: boolean; unit?: string }
): GearStatRoll<K> {
  const deltaPercent = rollInt(minPct, maxPct, rng);
  const raw = baseValue * (1 + deltaPercent / 100);
  const factor = Math.pow(10, opts?.decimals ?? 0);
  let finalValue = Math.round(raw * factor) / factor;
  if (typeof opts?.minValue === 'number') finalValue = Math.max(opts.minValue, finalValue);
  if (typeof opts?.maxValue === 'number') finalValue = Math.min(opts.maxValue, finalValue);
  return {
    key,
    label,
    baseValue,
    deltaPercent,
    finalValue,
    lowerIsBetter: opts?.lowerIsBetter,
    unit: opts?.unit,
  };
}

function pickHeroClass(unlockedHeroes: readonly HeroClass[], rng: () => number): HeroClass {
  const pool = unlockedHeroes.length > 0 ? unlockedHeroes : (['archer'] as const);
  return pool[Math.floor(rng() * pool.length)];
}

export function rollWeaponOffer(
  id: string,
  unlockedHeroes: readonly HeroClass[],
  rng: () => number = Math.random,
  forcedHeroClass?: HeroClass
): WeaponOffer {
  const heroClass = forcedHeroClass ?? pickHeroClass(unlockedHeroes, rng);
  const cfg = runtimeConfig[heroClass];
  const minPct = runtimeConfig.castle.weaponRollMinPercent;
  const maxPct = runtimeConfig.castle.weaponRollMaxPercent;
  const names = WEAPON_NAMES[heroClass];
  const name = names[Math.floor(rng() * names.length)];

  const stats: GearStatRoll<WeaponStatKey>[] = [
    makeRoll('baseDamage', 'Sát thương cơ bản', cfg.baseDamage, minPct, maxPct, rng, { minValue: 1 }),
    makeRoll('attackCooldown', 'Hồi chiêu thường', cfg.attackCooldown, minPct, maxPct, rng, { decimals: 2, minValue: 0.05, lowerIsBetter: true, unit: 's' }),
  ];

  if (heroClass !== 'monk') {
    stats.push(
      makeRoll('critChancePercent', 'Tỷ lệ chí mạng', cfg.critChancePercent ?? 0, minPct, maxPct, rng, { decimals: 1, minValue: 0, maxValue: 100, unit: '%' }),
      makeRoll('critDamagePercent', 'ST chí mạng', cfg.critDamagePercent ?? 150, minPct, maxPct, rng, { minValue: 100, unit: '%' })
    );
  }
  if (heroClass === 'gunner') {
    stats.push(
      makeRoll('magSize', 'Băng đạn', cfg.magSize ?? 12, minPct, maxPct, rng, { minValue: 1 }),
      makeRoll('reloadTime', 'Thời gian nạp đạn', cfg.reloadTime ?? 1.2, minPct, maxPct, rng, { decimals: 2, minValue: 0.15, lowerIsBetter: true, unit: 's' })
    );
  }
  if (heroClass === 'swordman' || heroClass === 'paladin') {
    stats.push(
      makeRoll('moveSpeed', 'Tốc độ di chuyển', cfg.moveSpeed ?? 160, minPct, maxPct, rng, { minValue: 40 }),
      makeRoll('meleeRange', 'Tầm đánh cận chiến', cfg.meleeRange ?? 60, minPct, maxPct, rng, { minValue: 30, unit: 'px' })
    );
  }

  return {
    id,
    heroClass,
    name,
    priceCopper: Math.max(0, Math.round(runtimeConfig.castle.weaponPriceCopper)),
    purchased: false,
    stats,
  };
}

export function rollArmorOffer(
  id: string,
  unlockedHeroes: readonly HeroClass[],
  rng: () => number = Math.random,
  forcedHeroClass?: HeroClass
): ArmorOffer {
  const heroClass = forcedHeroClass ?? pickHeroClass(unlockedHeroes, rng);
  const cfg = runtimeConfig[heroClass];
  const minPct = runtimeConfig.castle.armorRollMinPercent;
  const maxPct = runtimeConfig.castle.armorRollMaxPercent;
  const names = ARMOR_NAMES[heroClass];
  const name = names[Math.floor(rng() * names.length)];

  const stats: GearStatRoll<ArmorStatKey>[] = [
    makeRoll('maxHp', 'Máu tối đa (HP)', cfg.maxHp, minPct, maxPct, rng, { minValue: 1 }),
    makeRoll('dodgeChancePercent', 'Tỷ lệ né tránh', cfg.dodgeChancePercent ?? 0, minPct, maxPct, rng, { decimals: 1, minValue: 0, maxValue: 100, unit: '%' }),
  ];

  const damageReductionPercent = rollInt(
    runtimeConfig.castle.armorDrMinPercent,
    runtimeConfig.castle.armorDrMaxPercent,
    rng
  );

  return {
    id,
    heroClass,
    name,
    priceCopper: Math.max(0, Math.round(runtimeConfig.castle.armorPriceCopper)),
    purchased: false,
    stats,
    damageReductionPercent,
  };
}
