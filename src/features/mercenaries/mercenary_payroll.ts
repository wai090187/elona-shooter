import type { EventBus } from '../../shared/event_bus';
import type { MercenaryAnimState, MercenaryKind, MercenaryOffer, MercenaryStatRoll } from '../../shared/mercenary_types';
import { runtimeConfig } from '../../shared/runtime_config';
import type { DamageType } from '../../shared/types';
import { getMercSlotPosition } from './mercenary_combat';
import { computeMercExpToNext, computeMercRebuyCost } from './mercenary_leveling';

export interface MercUnit {
  id: string; kind: MercenaryKind; name: string; level: number; exp: number; expToNextLevel: number;
  slotIndex: number; x: number; y: number;
  baseMaxHp: number; baseDamage: number; maxHp: number; hp: number; damage: number; damageType: DamageType;
  attackCooldown: number; range: number; critChancePercent: number; critDamagePercent: number;
  dodgeChancePercent: number; dailySalaryCopper: number; alive: boolean; animState: MercenaryAnimState;
  animTime: number; frameIndex: number; attackTimer: number; revivesLeft: number; reviveTimer: number;
  revivesOnNextMap: boolean; rolls: MercenaryStatRoll[];
}

export function processMercenaryNewDay(params: {
  bus: EventBus;
  hired: MercUnit[];
  mapNumber: number;
  lastPaidMap: number;
  totalCopper: number;
}): { hired: MercUnit[]; lastPaidMap: number; totalCopper: number } {
  const { bus, mapNumber } = params;
  let { hired, lastPaidMap, totalCopper } = params;

  for (const h of hired) {
    if (!h.alive && h.revivesOnNextMap) {
      h.alive = true;
      h.hp = h.maxHp;
      h.animState = 'idle';
      h.frameIndex = 0;
      bus.emit('mercenary:notice', { text: `${h.name} hồi sinh!`, color: '#fde047', x: h.x, y: h.y - 68 });
    } else if (h.alive && h.hp < h.maxHp) {
      h.hp = h.maxHp;
    }
  }

  if (mapNumber > lastPaidMap && hired.length > 0) {
    lastPaidMap = mapNumber;
    const kept: MercUnit[] = [];
    let paidTotal = 0;
    for (const h of hired) {
      if (!h.alive) { kept.push(h); continue; }
      const salary = Math.max(0, runtimeConfig.mercenaries.units[h.kind].dailySalaryCopper);
      h.dailySalaryCopper = salary;
      if (totalCopper >= salary) {
        totalCopper -= salary;
        paidTotal += salary;
        kept.push(h);
      } else {
        bus.emit('mercenary:notice', { text: `${h.name} rời đội (thiếu lương)`, color: '#f43f5e', x: h.x, y: h.y - 72 });
      }
    }
    if (paidTotal > 0) {
      bus.emit('economy:add_copper', { amount: -paidTotal });
      bus.emit('mercenary:notice', { text: `Trả lương lính: -${paidTotal}Đ`, color: '#fbbf24' });
    }
    hired = kept;
  }

  return { hired, lastPaidMap, totalCopper };
}

export function toHiredMercSnapshot(h: MercUnit) {
  return {
    id: h.id, kind: h.kind, name: h.name, level: h.level, exp: h.exp, expToNextLevel: h.expToNextLevel,
    rebuyCostCopper: computeMercRebuyCost(h.kind, h.level),
    slotIndex: h.slotIndex, x: h.x, y: h.y,
    hp: h.hp, maxHp: h.maxHp, damage: h.damage, damageType: h.damageType,
    attackCooldown: h.attackCooldown, range: h.range, critChancePercent: h.critChancePercent,
    critDamagePercent: h.critDamagePercent, dodgeChancePercent: h.dodgeChancePercent,
    dailySalaryCopper: h.dailySalaryCopper, alive: h.alive, animState: h.animState,
    frameIndex: h.frameIndex, revivesLeft: h.revivesLeft, reviveTimer: h.reviveTimer,
    revivesOnNextMap: h.revivesOnNextMap, rolls: h.rolls,
  };
}

export function createMercUnitFromOffer(id: string, offer: MercenaryOffer, slotIndex: number, statBonusPercent: number): MercUnit {
  const base = runtimeConfig.mercenaries.units[offer.kind];
  const pos = getMercSlotPosition(slotIndex, offer.kind);
  const mult = 1 + statBonusPercent / 100;
  const maxHp = Math.max(1, Math.round(offer.maxHp * mult));
  const level = Math.max(1, Math.round(offer.level ?? 1));
  return {
    id, kind: offer.kind, name: offer.name, level, exp: 0, expToNextLevel: computeMercExpToNext(level, base),
    slotIndex, x: pos.x, y: pos.y,
    baseMaxHp: offer.maxHp, baseDamage: offer.damage, maxHp, hp: maxHp,
    damage: base.damage <= 0 || offer.damage <= 0 ? 0 : Math.max(1, Math.round(offer.damage * mult)), damageType: base.damageType,
    attackCooldown: offer.attackCooldown, range: base.range,
    critChancePercent: offer.critChancePercent, critDamagePercent: offer.critDamagePercent,
    dodgeChancePercent: base.dodgeChancePercent, dailySalaryCopper: base.dailySalaryCopper,
    alive: true, animState: 'idle', animTime: 0, frameIndex: 0, attackTimer: 0.25,
    revivesLeft: Math.max(0, Math.round(runtimeConfig.mercenaries.maxRevives)), reviveTimer: 0,
    revivesOnNextMap: Boolean(base.revivesOnNextMap), rolls: offer.stats.map((s) => ({ ...s })),
  };
}
