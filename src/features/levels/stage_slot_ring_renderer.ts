import type { HeroSlotId } from '../../shared/types';

export interface SlotGuideEntry {
  slotId: HeroSlotId;
  x: number;
  y: number;
  isTower: boolean;
  isWall?: boolean;
  meleeOnly?: boolean;
  monkOnly?: boolean;
  heroClass: string | null;
}

export function renderSlotRingGuides(
  ctx: CanvasRenderingContext2D,
  slots: readonly SlotGuideEntry[],
  positioningSlotId: HeroSlotId | null
): void {
  for (const slot of slots) {
    if (slot.isTower) continue;
    if (slot.isWall) {
      if (!slot.heroClass) {
        ctx.strokeStyle = 'rgba(52, 211, 153, 0.42)';
        ctx.lineWidth = 1.5;
        ctx.setLineDash([4, 3]);
        ctx.beginPath();
        ctx.ellipse(slot.x, slot.y + 3, 18, 6, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = 'rgba(110, 231, 183, 0.65)';
        ctx.font = '600 9px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillText('Monk', slot.x, slot.y + 18);
      }
      continue;
    }

    const isMoving = positioningSlotId === slot.slotId;
    const isMelee = Boolean(slot.meleeOnly);
    ctx.strokeStyle = isMoving
      ? 'rgba(250, 204, 21, 0.85)'
      : isMelee
      ? slot.heroClass
        ? 'rgba(245, 158, 11, 0.45)'
        : 'rgba(245, 158, 11, 0.34)'
      : slot.heroClass
      ? 'rgba(148, 163, 184, 0.28)'
      : 'rgba(148, 163, 184, 0.16)';
    ctx.lineWidth = isMoving ? 2 : isMelee ? 1.5 : 1;
    ctx.setLineDash(isMelee && !slot.heroClass && !isMoving ? [4, 3] : []);
    ctx.beginPath();
    ctx.ellipse(slot.x, slot.y + 3, isMelee ? 22 : 18, isMelee ? 7 : 6, 0, 0, Math.PI * 2);
    ctx.stroke();

    if (isMelee && !slot.heroClass) {
      ctx.setLineDash([]);
      ctx.fillStyle = 'rgba(251, 191, 36, 0.5)';
      ctx.font = '600 9px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText('Cận chiến', slot.x, slot.y + 19);
    }
  }
  ctx.setLineDash([]);
}
