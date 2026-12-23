import type { MercenaryOffer } from '../../shared/mercenary_types';
import { runtimeConfig } from '../../shared/runtime_config';
import type { SavedMercenaryState, SavedMercenaryUnit } from '../../shared/save_types';
import { clampMercPosition } from './mercenary_combat';
import { computeMercExpToNext } from './mercenary_leveling';
import type { MercUnit } from './mercenary_payroll';

export function exportMercSaveData(state: {
  hired: MercUnit[];
  offers: MercenaryOffer[];
  lastPaidMap: number;
  shopMap: number;
  seq: number;
}): SavedMercenaryState {
  const hired: SavedMercenaryUnit[] = state.hired.map((h) => ({
    id: h.id, kind: h.kind, name: h.name, level: h.level, exp: h.exp, expToNextLevel: h.expToNextLevel,
    slotIndex: h.slotIndex, x: h.x, y: h.y,
    baseMaxHp: h.baseMaxHp, baseDamage: h.baseDamage, maxHp: h.maxHp, hp: h.hp,
    damage: h.damage, damageType: h.damageType, attackCooldown: h.attackCooldown,
    range: h.range, critChancePercent: h.critChancePercent, critDamagePercent: h.critDamagePercent,
    dodgeChancePercent: h.dodgeChancePercent, dailySalaryCopper: h.dailySalaryCopper,
    alive: h.alive, animState: h.animState, revivesLeft: h.revivesLeft,
    reviveTimer: h.reviveTimer, revivesOnNextMap: h.revivesOnNextMap,
    rolls: h.rolls.map((r) => ({ ...r })),
  }));
  return {
    hired,
    offers: state.offers.map((o) => ({ ...o, stats: o.stats.map((s) => ({ ...s })) })),
    lastPaidMap: state.lastPaidMap,
    shopMap: state.shopMap,
    seq: state.seq,
  };
}

export function restoreMercSaveData(data: SavedMercenaryState): {
  hired: MercUnit[];
  offers: MercenaryOffer[];
  lastPaidMap: number;
  shopMap: number;
  seq: number;
} {
  const hired: MercUnit[] = (data.hired ?? []).map((h) => {
    const level = Math.max(1, Math.round(h.level ?? 1));
    const unitCfg = runtimeConfig.mercenaries.units[h.kind];
    return {
      id: h.id, kind: h.kind, name: h.name, level, exp: Math.max(0, Math.round(h.exp ?? 0)),
      expToNextLevel: Math.max(1, Math.round(h.expToNextLevel ?? computeMercExpToNext(level, unitCfg))),
      slotIndex: h.slotIndex, ...clampMercPosition(h.x, h.y),
      baseMaxHp: h.baseMaxHp, baseDamage: h.baseDamage, maxHp: h.maxHp, hp: h.hp,
      damage: h.damage, damageType: h.damageType, attackCooldown: h.attackCooldown,
      range: h.range, critChancePercent: h.critChancePercent, critDamagePercent: h.critDamagePercent,
      dodgeChancePercent: h.dodgeChancePercent, dailySalaryCopper: h.dailySalaryCopper,
      alive: h.alive, animState: h.alive ? 'idle' : 'death', animTime: 0, frameIndex: h.alive ? 0 : 3,
      attackTimer: 0.25, revivesLeft: h.revivesLeft, reviveTimer: h.reviveTimer,
      revivesOnNextMap: h.revivesOnNextMap, rolls: (h.rolls ?? []).map((r) => ({ ...r })),
    };
  });
  return {
    hired,
    offers: (data.offers ?? []).map((o) => ({ ...o, level: Math.max(1, Math.round(o.level ?? 1)), stats: o.stats.map((s) => ({ ...s })) })),
    lastPaidMap: Math.max(1, Math.round(data.lastPaidMap ?? 1)),
    shopMap: Math.max(0, Math.round(data.shopMap ?? 0)),
    seq: Math.max(1, Math.round(data.seq ?? 1)),
  };
}
