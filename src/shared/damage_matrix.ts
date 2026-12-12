import type { ArmorType, DamageType } from './types';

export const ARMOR_TYPES: readonly ArmorType[] = ['light', 'medium', 'heavy'];
export const DAMAGE_TYPES: readonly DamageType[] = ['slash', 'thrust', 'crush', 'magic'];

export const ARMOR_LABELS: Record<ArmorType, string> = {
  light: 'Light Armor',
  medium: 'Medium Armor',
  heavy: 'Heavy Armor',
};

export const DAMAGE_LABELS: Record<DamageType, string> = {
  slash: 'Slash',
  thrust: 'Thrust',
  crush: 'Crush',
  magic: 'Magic',
};

export type ArmorDamageMatrix = Record<DamageType, Record<ArmorType, number>>;

export const ARMOR_DAMAGE_MULTIPLIERS: ArmorDamageMatrix = {
  slash: { light: 1.25, medium: 1.0, heavy: 0.75 },
  thrust: { light: 1.0, medium: 1.25, heavy: 0.75 },
  crush: { light: 0.75, medium: 1.0, heavy: 1.25 },
  magic: { light: 1.25, medium: 0.75, heavy: 1.5 },
};

export function cloneArmorDamageMatrix(
  source: ArmorDamageMatrix = ARMOR_DAMAGE_MULTIPLIERS
): ArmorDamageMatrix {
  return {
    slash: { ...source.slash },
    thrust: { ...source.thrust },
    crush: { ...source.crush },
    magic: { ...source.magic },
  };
}

let activeArmorMatrix: ArmorDamageMatrix = cloneArmorDamageMatrix();

export function setActiveArmorMatrix(matrix: ArmorDamageMatrix): void {
  activeArmorMatrix = cloneArmorDamageMatrix(matrix);
}

export function isArmorType(value: unknown): value is ArmorType {
  return value === 'light' || value === 'medium' || value === 'heavy';
}

export function isDamageType(value: unknown): value is DamageType {
  return value === 'slash' || value === 'thrust' || value === 'crush' || value === 'magic';
}

export function getArmorDamageMultiplier(
  damageType: DamageType,
  armorType: ArmorType
): number {
  return activeArmorMatrix[damageType]?.[armorType] ?? 1.0;
}

export function computeArmorDamage(
  rawDamage: number,
  damageType: DamageType,
  armorType: ArmorType
): number {
  if (rawDamage <= 0) return 0;
  const mult = getArmorDamageMultiplier(damageType, armorType);
  return Math.max(1, Math.round(rawDamage * mult));
}
