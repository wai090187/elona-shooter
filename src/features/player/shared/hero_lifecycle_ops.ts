import { computeArmorDamage } from '../../../shared/damage_matrix';
import { rollDodge } from '../../../shared/dodge';
import type { EventBus } from '../../../shared/event_bus';
import { getEffectiveHeroArmorDr, getEffectiveHeroDodge } from '../../../shared/hero_equipment';
import { runtimeConfig } from '../../../shared/runtime_config';
import type { ArmorType, DamageType, HeroClass } from '../../../shared/types';
import { applyHeroFlatHeal, type HeroMutableVitals } from './hero_heal_and_shield';
import { computeHeroLevelPassiveBonus } from './hero_level_passive';

export type { HeroMutableVitals };

export function applyHeroDamage(params: {
  bus: EventBus;
  heroId: string;
  armorType: ArmorType;
  v: HeroMutableVitals & { heroClass?: HeroClass };
  damage: number;
  damageType: DamageType;
  useDamageReduction?: boolean;
  onDied: () => void;
}): { mitigatedDamage: number; shieldAbsorbed: number; hpDamage: number; died: boolean; dodged?: boolean; hitFlashTimer?: number } {
  const { bus, heroId, armorType, v, damage, damageType, useDamageReduction, onDied } = params;
  if (v.state === 'death' || v.hp <= 0 || damage <= 0) {
    return { mitigatedDamage: 0, shieldAbsorbed: 0, hpDamage: 0, died: false };
  }
  const bf = v.buffs.getFields();
  if (useDamageReduction && bf.invulnerableRemaining > 0) {
    return { mitigatedDamage: 0, shieldAbsorbed: 0, hpDamage: 0, died: false };
  }
  const dodgeChance = v.heroClass ? getEffectiveHeroDodge(v.heroClass) : 0;
  if (rollDodge(dodgeChance, damageType)) {
    return { mitigatedDamage: 0, shieldAbsorbed: 0, hpDamage: 0, died: false, dodged: true };
  }
  let mitigatedDamage = computeArmorDamage(damage, damageType, armorType);
  const passiveCfg = v.heroClass ? runtimeConfig[v.heroClass]?.levelPassive : undefined;
  const passiveDrPct =
    v.heroClass && passiveCfg?.kind === 'damage_reduction'
      ? computeHeroLevelPassiveBonus(v.heroClass, v.level)
      : 0;
  const armorDrPct = v.heroClass ? getEffectiveHeroArmorDr(v.heroClass) : 0;
  const activeDrPct =
    useDamageReduction && bf.damageReductionRemaining > 0 && bf.damageReductionPercent > 0
      ? bf.damageReductionPercent
      : 0;
  const totalDrPct = Math.min(90, passiveDrPct + activeDrPct + armorDrPct);
  if (totalDrPct > 0) {
    mitigatedDamage = Math.max(1, Math.round(mitigatedDamage * (1 - totalDrPct / 100)));
  }

  let remaining = mitigatedDamage;
  let shieldAbsorbed = 0;
  if (v.shield > 0) {
    shieldAbsorbed = Math.min(v.shield, remaining);
    v.shield -= shieldAbsorbed;
    remaining -= shieldAbsorbed;
    v.buffs.absorbShieldDamage(shieldAbsorbed, v.shield);
  }
  let hpDamage = 0;
  if (remaining > 0) {
    const prevHp = v.hp;
    v.hp = Math.max(0, v.hp - remaining);
    hpDamage = prevHp - v.hp;
  }

  if (v.hp <= 0) {
    v.shield = 0;
    v.buffs.reset();
    v.reviveTotal = Math.max(0.5, runtimeConfig.progression.heroReviveSeconds ?? 10);
    v.reviveRemaining = v.reviveTotal;
    onDied();
    bus.emit('player:died', { heroId });
    return { mitigatedDamage, shieldAbsorbed, hpDamage, died: true };
  }
  return { mitigatedDamage, shieldAbsorbed, hpDamage, died: false, hitFlashTimer: remaining > 0 ? 0.14 : undefined };
}

export function applyHeroExpGain(params: {
  bus: EventBus;
  heroId: string;
  x: number;
  y: number;
  v: HeroMutableVitals;
  amount: number;
  growthPercent: number;
  baseMaxHpForScaling?: number;
}): boolean {
  const { bus, heroId, x, y, v, amount, growthPercent, baseMaxHpForScaling } = params;
  if (amount <= 0) return false;
  const previousLevel = v.level;
  v.exp += amount;
  let leveledUp = false;
  while (v.exp >= v.expToNextLevel) {
    v.exp -= v.expToNextLevel;
    v.level += 1;
    v.expToNextLevel = Math.max(10, Math.round(v.expToNextLevel * (1 + growthPercent / 100)));
    if (typeof baseMaxHpForScaling === 'number') {
      const nextMaxHp = Math.max(1, Math.round(baseMaxHpForScaling * (1 + (v.level - 1) * 0.1)));
      const delta = Math.max(0, nextMaxHp - v.maxHp);
      v.maxHp = nextMaxHp;
      v.maxShield = nextMaxHp;
      v.hp = Math.min(v.maxHp, v.hp + delta);
    }
    leveledUp = true;
  }
  if (leveledUp) {
    bus.emit('player:leveled_up', {
      id: heroId, level: v.level, previousLevel, exp: v.exp, expToNextLevel: v.expToNextLevel, x, y,
    });
  }
  return true;
}

export function stepHeroBuffUpdate(
  bus: EventBus, heroId: string, x: number, groundY: number, dt: number, v: HeroMutableVitals, emitState: () => void
): void {
  const buffStep = v.buffs.update(dt, v.shield);
  v.shield = buffStep.nextShield;
  if (buffStep.healTickAmount > 0 && v.hp > 0) {
    const healed = applyHeroFlatHeal(v, buffStep.healTickAmount);
    if (healed > 0) bus.emit('monk:heal_tick', { heroId, x, y: groundY, amount: healed });
    else if (buffStep.stateDirty) emitState();
  } else if (buffStep.stateDirty) {
    emitState();
  }
}
