import type { MercenaryKind, MercenaryOffer, MercenaryRollKey, MercenaryStatRoll } from '../../shared/mercenary_types';
import { runtimeConfig } from '../../shared/runtime_config';
import { MERCENARY_ORDER } from '../../shared/runtime_config/mercenary_normalize';
import { computeMercStatsForLevel } from './mercenary_leveling';

function rollInt(min: number, max: number, rng: () => number): number {
  const lo = Math.ceil(Math.min(min, max));
  const hi = Math.floor(Math.max(min, max));
  return lo + Math.floor(rng() * (hi - lo + 1));
}

function makeMercRoll(
  key: MercenaryRollKey,
  label: string,
  baseValue: number,
  minPct: number,
  maxPct: number,
  rng: () => number,
  opts?: { decimals?: number; minValue?: number; maxValue?: number; lowerIsBetter?: boolean; unit?: string }
): MercenaryStatRoll {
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

export function rollMercenaryOffer(
  id: string,
  minPct: number,
  maxPct: number,
  rng: () => number = Math.random,
  forcedKind?: MercenaryKind,
  highestHeroLevel = 1,
  forcedLevel?: number
): MercenaryOffer {
  const kind = forcedKind ?? MERCENARY_ORDER[Math.floor(rng() * MERCENARY_ORDER.length)];
  const base = runtimeConfig.mercenaries.units[kind];
  const spread = Math.max(0, Math.round(runtimeConfig.mercenaries.shopLevelSpread ?? 3));
  const minLv = Math.max(1, Math.round(highestHeroLevel) - spread);
  const maxLv = Math.max(minLv, Math.round(highestHeroLevel) + spread);
  const level = forcedLevel !== undefined ? Math.max(1, Math.round(forcedLevel)) : rollInt(minLv, maxLv, rng);
  const leveled = computeMercStatsForLevel(base, level, rng);

  const hpRoll = makeMercRoll('maxHp', 'Máu (HP)', leveled.maxHp, minPct, maxPct, rng, { minValue: 1 });
  const dmgRoll = leveled.damage <= 0
    ? makeMercRoll('damage', 'Sát thương', 0, 0, 0, rng, { minValue: 0 })
    : makeMercRoll('damage', 'Sát thương', leveled.damage, minPct, maxPct, rng, { minValue: 1 });
  const cdRoll = makeMercRoll('attackCooldown', 'Hồi đánh', leveled.attackCooldown, minPct, maxPct, rng, {
    decimals: 2, minValue: 0.15, lowerIsBetter: true, unit: 's',
  });
  const critRoll = makeMercRoll('critChancePercent', 'Tỷ lệ chí mạng', leveled.critChancePercent, minPct, maxPct, rng, {
    decimals: 1, minValue: 0, maxValue: 100, unit: '%',
  });
  const critDmgRoll = makeMercRoll('critDamagePercent', 'ST chí mạng', leveled.critDamagePercent, minPct, maxPct, rng, {
    minValue: 100, unit: '%',
  });

  return {
    id,
    kind,
    name: base.displayName,
    level,
    hireCostCopper: Math.max(0, Math.round(base.hireCostCopper)),
    dailySalaryCopper: Math.max(0, Math.round(base.dailySalaryCopper)),
    purchased: false,
    stats: [hpRoll, dmgRoll, cdRoll, critRoll, critDmgRoll],
    maxHp: hpRoll.finalValue,
    damage: dmgRoll.finalValue,
    attackCooldown: cdRoll.finalValue,
    critChancePercent: critRoll.finalValue,
    critDamagePercent: critDmgRoll.finalValue,
  };
}
