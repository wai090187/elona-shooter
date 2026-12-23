import type { ArmorOffer, EquippedHeroGear, WeaponOffer, WeaponStatKey } from './castle_types';
import { runtimeConfig } from './runtime_config';
import type { HeroClass } from './types/hero_types';

const equippedRegistry: Partial<Record<HeroClass, EquippedHeroGear>> = {};

export function setEquippedWeapon(heroClass: HeroClass, weapon: WeaponOffer | null): void {
  const entry = (equippedRegistry[heroClass] ??= { weapon: null, armor: null });
  entry.weapon = weapon ? { ...weapon, stats: weapon.stats.map((s) => ({ ...s })) } : null;
}

export function setEquippedArmor(heroClass: HeroClass, armor: ArmorOffer | null): void {
  const entry = (equippedRegistry[heroClass] ??= { weapon: null, armor: null });
  entry.armor = armor ? { ...armor, stats: armor.stats.map((s) => ({ ...s })) } : null;
}

export function getEquippedGear(heroClass: HeroClass): EquippedHeroGear {
  return equippedRegistry[heroClass] ?? { weapon: null, armor: null };
}

export function getAllEquippedGear(): Partial<Record<HeroClass, EquippedHeroGear>> {
  const copy: Partial<Record<HeroClass, EquippedHeroGear>> = {};
  for (const [k, v] of Object.entries(equippedRegistry)) {
    if (!v) continue;
    copy[k as HeroClass] = {
      weapon: v.weapon ? { ...v.weapon, stats: v.weapon.stats.map((s) => ({ ...s })) } : null,
      armor: v.armor ? { ...v.armor, stats: v.armor.stats.map((s) => ({ ...s })) } : null,
    };
  }
  return copy;
}

export function clearAllEquippedGear(): void {
  for (const key of Object.keys(equippedRegistry) as HeroClass[]) {
    delete equippedRegistry[key];
  }
}

function getWeaponRollFinal(heroClass: HeroClass, key: WeaponStatKey): number | undefined {
  const weapon = equippedRegistry[heroClass]?.weapon;
  if (!weapon) return undefined;
  return weapon.stats.find((s) => s.key === key)?.finalValue;
}

export function getEffectiveHeroMaxHp(heroClass: HeroClass): number {
  const base = runtimeConfig[heroClass].maxHp;
  const roll = equippedRegistry[heroClass]?.armor?.stats.find((s) => s.key === 'maxHp');
  if (!roll) return base;
  return Math.max(1, Math.round(base * (1 + roll.deltaPercent / 100)));
}

export function getEffectiveHeroBaseDamage(heroClass: HeroClass): number {
  const base = runtimeConfig[heroClass].baseDamage;
  const roll = equippedRegistry[heroClass]?.weapon?.stats.find((s) => s.key === 'baseDamage');
  if (!roll) return base;
  return Math.max(1, Math.round(base * (1 + roll.deltaPercent / 100)));
}

export function getEffectiveHeroAttackCooldown(heroClass: HeroClass): number {
  const base = runtimeConfig[heroClass].attackCooldown;
  const roll = equippedRegistry[heroClass]?.weapon?.stats.find((s) => s.key === 'attackCooldown');
  if (!roll) return base;
  return Math.max(0.05, Math.round(base * (1 + roll.deltaPercent / 100) * 100) / 100);
}

export function getEffectiveHeroSkillCooldown(heroClass: HeroClass, action: string, baseCooldown: number): number {
  return action === 'shoot' ? getEffectiveHeroAttackCooldown(heroClass) : baseCooldown;
}

export function getEffectiveHeroCritChance(heroClass: HeroClass): number {
  const base = runtimeConfig[heroClass].critChancePercent ?? 0;
  const roll = equippedRegistry[heroClass]?.weapon?.stats.find((s) => s.key === 'critChancePercent');
  if (!roll) return base;
  return Math.max(0, Math.min(100, Math.round(base * (1 + roll.deltaPercent / 100) * 10) / 10));
}

export function getEffectiveHeroCritDamage(heroClass: HeroClass): number {
  const base = runtimeConfig[heroClass].critDamagePercent ?? 150;
  const roll = equippedRegistry[heroClass]?.weapon?.stats.find((s) => s.key === 'critDamagePercent');
  if (!roll) return base;
  return Math.max(100, Math.round(base * (1 + roll.deltaPercent / 100)));
}

export function getEffectiveHeroMagSize(heroClass: HeroClass): number {
  const base = runtimeConfig[heroClass].magSize ?? 1;
  const roll = equippedRegistry[heroClass]?.weapon?.stats.find((s) => s.key === 'magSize');
  if (!roll) return base;
  return Math.max(1, Math.round(base * (1 + roll.deltaPercent / 100)));
}

export function getEffectiveHeroReloadTime(heroClass: HeroClass): number {
  const base = runtimeConfig[heroClass].reloadTime ?? 1;
  const roll = equippedRegistry[heroClass]?.weapon?.stats.find((s) => s.key === 'reloadTime');
  if (!roll) return base;
  return Math.max(0.15, Math.round(base * (1 + roll.deltaPercent / 100) * 100) / 100);
}

export function getEffectiveHeroMoveSpeed(heroClass: HeroClass): number {
  const base = runtimeConfig[heroClass].moveSpeed ?? 0;
  const roll = equippedRegistry[heroClass]?.weapon?.stats.find((s) => s.key === 'moveSpeed');
  if (!roll) return base;
  return Math.max(0, Math.round(base * (1 + roll.deltaPercent / 100)));
}

export function getEffectiveHeroMeleeRange(heroClass: HeroClass): number {
  const base = runtimeConfig[heroClass].meleeRange ?? 60;
  const roll = equippedRegistry[heroClass]?.weapon?.stats.find((s) => s.key === 'meleeRange');
  if (!roll) return base;
  return Math.max(30, Math.round(base * (1 + roll.deltaPercent / 100)));
}

export function getEffectiveHeroDodge(heroClass: HeroClass): number {
  const base = runtimeConfig[heroClass].dodgeChancePercent ?? 0;
  const roll = equippedRegistry[heroClass]?.armor?.stats.find((s) => s.key === 'dodgeChancePercent');
  if (!roll) return base;
  return Math.max(0, Math.min(100, Math.round(base * (1 + roll.deltaPercent / 100) * 10) / 10));
}

export function getEffectiveHeroArmorDr(heroClass: HeroClass): number {
  return Math.max(0, Math.min(90, equippedRegistry[heroClass]?.armor?.damageReductionPercent ?? 0));
}

export { getWeaponRollFinal };
