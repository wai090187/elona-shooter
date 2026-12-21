import type { MercenaryOffer } from '../../shared/mercenary_types';
import type { SavedMercenaryState, SavedMercenaryUnit } from '../../shared/save_types';
import type { MercUnit } from './mercenary_payroll';

export function exportMercSaveData(state: {
  hired: MercUnit[];
  offers: MercenaryOffer[];
  lastPaidMap: number;
  shopMap: number;
  seq: number;
}): SavedMercenaryState {
  const hired: SavedMercenaryUnit[] = state.hired.map((h) => ({
    id: h.id, kind: h.kind, name: h.name, slotIndex: h.slotIndex, x: h.x, y: h.y,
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
  const hired: MercUnit[] = (data.hired ?? []).map((h) => ({
    id: h.id, kind: h.kind, name: h.name, slotIndex: h.slotIndex, x: h.x, y: h.y,
    baseMaxHp: h.baseMaxHp, baseDamage: h.baseDamage, maxHp: h.maxHp, hp: h.hp,
    damage: h.damage, damageType: h.damageType, attackCooldown: h.attackCooldown,
    range: h.range, critChancePercent: h.critChancePercent, critDamagePercent: h.critDamagePercent,
    dodgeChancePercent: h.dodgeChancePercent, dailySalaryCopper: h.dailySalaryCopper,
    alive: h.alive, animState: h.alive ? 'idle' : 'death', animTime: 0, frameIndex: h.alive ? 0 : 3,
    attackTimer: 0.25, revivesLeft: h.revivesLeft, reviveTimer: h.reviveTimer,
    revivesOnNextMap: h.revivesOnNextMap, rolls: (h.rolls ?? []).map((r) => ({ ...r })),
  }));
  return {
    hired,
    offers: (data.offers ?? []).map((o) => ({ ...o, stats: o.stats.map((s) => ({ ...s })) })),
    lastPaidMap: Math.max(1, Math.round(data.lastPaidMap ?? 1)),
    shopMap: Math.max(0, Math.round(data.shopMap ?? 0)),
    seq: Math.max(1, Math.round(data.seq ?? 1)),
  };
}
