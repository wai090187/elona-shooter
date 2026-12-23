import type { EventBus } from '../../shared/event_bus';
import type { MercenaryKind } from '../../shared/mercenary_types';
import { MERC_ROW_X, MERC_ROW_YS } from './mercenary_combat';
import { createMercUnitFromOffer, type MercUnit } from './mercenary_payroll';
import { rollMercenaryOffer } from './mercenary_shop_generator';

export function getCheatedMercPosition(slotIndex: number, kind?: MercenaryKind, occupied?: ReadonlySet<string>): { x: number; y: number } {
  const preferFront = kind === 'militia' || kind === 'lancer' || kind === 'shield';
  const rows: Array<'front' | 'wall'> = preferFront ? ['front', 'wall'] : ['wall', 'front'];
  if (occupied) {
    for (const row of rows) {
      for (const y of MERC_ROW_YS) {
        const x = MERC_ROW_X[row];
        if (!occupied.has(`${x},${y}`)) return { x, y };
      }
    }
  }
  const row = rows[Math.floor(slotIndex / MERC_ROW_YS.length) % 2];
  return { x: MERC_ROW_X[row], y: MERC_ROW_YS[slotIndex % MERC_ROW_YS.length] };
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
  const occupied = new Set(hired.map((h) => `${h.x},${h.y}`));
  let slotIndex = 0;
  while (used.has(slotIndex)) slotIndex++;
  const unit = createMercUnitFromOffer(`merc_${allocId()}`, offer, slotIndex, statBonusPercent);
  const pos = getCheatedMercPosition(slotIndex, kind, occupied);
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
