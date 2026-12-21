import type { EventBus } from '../../shared/event_bus';
import type { MercenaryKind } from '../../shared/mercenary_types';
import { clampMercPosition, getMercSlotPosition } from './mercenary_combat';
import { createMercUnitFromOffer, type MercUnit } from './mercenary_payroll';
import { rollMercenaryOffer } from './mercenary_shop_generator';

export function getCheatedMercPosition(slotIndex: number): { x: number; y: number } {
  const base = getMercSlotPosition(slotIndex % 5);
  const col = Math.floor(slotIndex / 5);
  if (col === 0) return base;
  return clampMercPosition(base.x - col * 48, base.y + (col % 2 === 1 ? -10 : 10));
}

export function cheatAddMercenary(params: {
  bus: EventBus;
  kind: MercenaryKind;
  hired: MercUnit[];
  rollMinPercent: number;
  rollMaxPercent: number;
  highestHeroLevel: number;
  statBonusPercent: number;
  rng: () => number;
  allocId: () => number;
}): MercUnit {
  const { bus, kind, hired, rollMinPercent, rollMaxPercent, highestHeroLevel, statBonusPercent, rng, allocId } = params;
  const offer = rollMercenaryOffer(`mo_${allocId()}`, rollMinPercent, rollMaxPercent, rng, kind, highestHeroLevel);
  const used = new Set(hired.map((h) => h.slotIndex));
  let slotIndex = 0;
  while (used.has(slotIndex)) slotIndex++;
  const unit = createMercUnitFromOffer(`merc_${allocId()}`, offer, slotIndex, statBonusPercent);
  const pos = getCheatedMercPosition(slotIndex);
  unit.x = pos.x;
  unit.y = pos.y;
  hired.push(unit);
  bus.emit('mercenary:notice', {
    text: `Cheat +${unit.name} Lv.${unit.level}`,
    color: '#38bdf8',
    x: unit.x,
    y: unit.y - 72,
  });
  return unit;
}
