import type { GameEngineInstance } from '../core/engine_types';
import levelStats from '../features/levels/stats.json';
import squadStats from '../features/squad/stats.json';
import type { HeroSlotId } from '../shared/types';

export function getCanvasCoordsFromEvent(
  canvas: HTMLCanvasElement | null,
  event: { clientX: number; clientY: number }
): { x: number; y: number } | null {
  if (!canvas) return null;
  const rect = canvas.getBoundingClientRect();
  return {
    x: (event.clientX - rect.left) * (canvas.width / rect.width),
    y: (event.clientY - rect.top) * (canvas.height / rect.height),
  };
}

export function findHeroSnapshotAtCoords(
  engine: GameEngineInstance | null,
  x: number,
  y: number
) {
  return (
    engine?.squad
      .getAllSnapshots()
      .find((h) => Math.abs(x - h.x) <= 28 && y >= h.y - 72 && y <= h.y + 14) ?? null
  );
}

export function findMercenaryAtCoords(
  engine: GameEngineInstance | null,
  x: number,
  y: number
) {
  return (
    engine?.mercenaries
      .getSnapshot()
      .hired.find((m) => m.alive && Math.abs(x - m.x) <= 26 && y >= m.y - 68 && y <= m.y + 14) ?? null
  );
}

export function emitHeroDropSwapIfApplicable(
  engine: GameEngineInstance | null,
  dragSlotId: HeroSlotId,
  coords: { x: number; y: number }
): void {
  if (!engine || dragSlotId === 'wall') return;
  const towerSlot = squadStats.slots.tower;
  const nearTower =
    Math.abs(coords.x - towerSlot.x) <= 58 && coords.y <= levelStats.laneTopY - 24;

  if (dragSlotId !== 'tower' && nearTower) {
    engine.bus.emit('squad:swap_slots', {
      fromSlotId: dragSlotId,
      toSlotId: 'tower',
    });
    return;
  }

  if (
    dragSlotId === 'tower' &&
    coords.y >= levelStats.laneTopY - 10 &&
    coords.x >= squadStats.groundBounds.minX - 24
  ) {
    const slots = engine.squad.getSlotLayouts();
    const groundSlots = slots.filter((s) => !s.isTower && !s.isWall && !s.meleeOnly);
    const hitTargetSlot =
      groundSlots.find((s) => Math.abs(coords.x - s.x) <= 32 && Math.abs(coords.y - s.y) <= 36) ??
      groundSlots.find((s) => s.heroClass === null) ??
      groundSlots[0];
    if (hitTargetSlot) {
      engine.bus.emit('squad:swap_slots', {
        fromSlotId: 'tower',
        toSlotId: hitTargetSlot.slotId,
        x: coords.x,
        y: coords.y,
      });
    }
  }
}
