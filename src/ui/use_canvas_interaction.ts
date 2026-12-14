import { useEffect, useRef, useState, type MouseEvent, type PointerEvent, type RefObject } from 'react';
import type { GameEngineInstance, PlayerUiState } from '../core/engine_types';
import levelStats from '../features/levels/stats.json';
import squadStats from '../features/squad/stats.json';
import type { HeroSlotId, PlayerActionState } from '../shared/types';

interface DragHeroState {
  slotId: HeroSlotId;
  startX: number;
  startY: number;
  grabDx: number;
  grabDy: number;
  moved: boolean;
}

export function useCanvasInteraction(
  canvasRef: RefObject<HTMLCanvasElement | null>,
  engineRef: RefObject<GameEngineInstance | null>,
  playerUi: PlayerUiState,
  onTriggerAction: (action: PlayerActionState) => void
) {
  const [positioningSlotId, setPositioningSlotId] = useState<HeroSlotId | null>(null);
  const [isDraggingHero, setIsDraggingHero] = useState(false);
  const [isHoveringHero, setIsHoveringHero] = useState(false);

  const positioningSlotRef = useRef<HeroSlotId | null>(null);
  const draggingHeroRef = useRef<DragHeroState | null>(null);
  const suppressNextClickRef = useRef(false);

  useEffect(() => {
    positioningSlotRef.current = positioningSlotId;
  }, [positioningSlotId]);

  const getCanvasCoords = (event: { clientX: number; clientY: number }) => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    return {
      x: (event.clientX - rect.left) * (canvas.width / rect.width),
      y: (event.clientY - rect.top) * (canvas.height / rect.height),
    };
  };

  const findHeroAtCoords = (x: number, y: number) =>
    engineRef.current?.squad
      .getAllSnapshots()
      .find((h) => Math.abs(x - h.x) <= 28 && y >= h.y - 72 && y <= h.y + 14) ?? null;

  const handlePointerDown = (event: PointerEvent<HTMLCanvasElement>) => {
    if (event.button !== 0 || positioningSlotId) return;
    const coords = getCanvasCoords(event);
    if (!coords) return;

    const hitHero = findHeroAtCoords(coords.x, coords.y);
    if (!hitHero) return;

    engineRef.current?.bus.emit('squad:select_hero', { heroId: hitHero.id });
    draggingHeroRef.current = {
      slotId: hitHero.slotId,
      startX: coords.x,
      startY: coords.y,
      grabDx: hitHero.x - coords.x,
      grabDy: hitHero.y - coords.y,
      moved: false,
    };
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      // Ignore synthetic pointer capture issues
    }
  };

  const handlePointerMove = (event: PointerEvent<HTMLCanvasElement>) => {
    const coords = getCanvasCoords(event);
    if (!coords) return;

    const drag = draggingHeroRef.current;
    if (drag) {
      if (!drag.moved && Math.hypot(coords.x - drag.startX, coords.y - drag.startY) >= 5) {
        drag.moved = true;
        setIsDraggingHero(true);
        setPositioningSlotId(drag.slotId);
      }
      if (drag.moved && drag.slotId !== 'tower' && drag.slotId !== 'wall') {
        engineRef.current?.bus.emit('squad:set_position', {
          slotId: drag.slotId,
          x: coords.x + drag.grabDx,
          y: coords.y + drag.grabDy,
        });
      }
      return;
    }

    setIsHoveringHero(Boolean(findHeroAtCoords(coords.x, coords.y)));
    engineRef.current?.bus.emit('input:aim', coords);
  };

  const finishDrag = (event: PointerEvent<HTMLCanvasElement>) => {
    const drag = draggingHeroRef.current;
    if (!drag) return;
    draggingHeroRef.current = null;
    try {
      if (event.currentTarget.hasPointerCapture(event.pointerId)) {
        event.currentTarget.releasePointerCapture(event.pointerId);
      }
    } catch {
      // Ignore release errors
    }

    if (!drag.moved) return;
    suppressNextClickRef.current = true;
    const coords = getCanvasCoords(event);
    if (coords && drag.slotId !== 'wall') {
      const towerSlot = squadStats.slots.tower;
      const nearTower =
        Math.abs(coords.x - towerSlot.x) <= 58 && coords.y <= levelStats.laneTopY - 24;

      if (drag.slotId !== 'tower' && nearTower) {
        engineRef.current?.bus.emit('squad:swap_slots', {
          fromSlotId: drag.slotId,
          toSlotId: 'tower',
        });
      } else if (
        drag.slotId === 'tower' &&
        coords.y >= levelStats.laneTopY - 10 &&
        coords.x >= squadStats.groundBounds.minX - 24
      ) {
        const slots = engineRef.current?.squad.getSlotLayouts() ?? [];
        const groundSlots = slots.filter((s) => !s.isTower && !s.isWall && !s.meleeOnly);
        const hitTargetSlot =
          groundSlots.find((s) => Math.abs(coords.x - s.x) <= 32 && Math.abs(coords.y - s.y) <= 36) ??
          groundSlots.find((s) => s.heroClass === null) ??
          groundSlots[0];
        if (hitTargetSlot) {
          engineRef.current?.bus.emit('squad:swap_slots', {
            fromSlotId: 'tower',
            toSlotId: hitTargetSlot.slotId,
            x: coords.x,
            y: coords.y,
          });
        }
      }
    }
    setPositioningSlotId(null);
    setIsDraggingHero(false);
  };

  const handleClick = (event: MouseEvent<HTMLCanvasElement>) => {
    if (suppressNextClickRef.current) {
      suppressNextClickRef.current = false;
      return;
    }
    const coords = getCanvasCoords(event);
    if (!coords) return;

    if (positioningSlotId && positioningSlotId !== 'tower' && positioningSlotId !== 'wall') {
      engineRef.current?.bus.emit('squad:set_position', {
        slotId: positioningSlotId,
        x: coords.x,
        y: coords.y,
      });
      setPositioningSlotId(null);
      return;
    }

    const clickedHero = findHeroAtCoords(coords.x, coords.y);
    if (clickedHero) {
      engineRef.current?.bus.emit('squad:select_hero', { heroId: clickedHero.id });
      return;
    }

    if (playerUi.heroClass === 'swordman' || playerUi.heroClass === 'paladin') {
      engineRef.current?.squad.moveHeroTo(playerUi.id, coords.x, coords.y);
      engineRef.current?.bus.emit('input:aim', coords);
      return;
    }

    engineRef.current?.bus.emit('input:aim', coords);
    onTriggerAction('shoot');
  };

  return {
    positioningSlotId,
    setPositioningSlotId,
    positioningSlotRef,
    isDraggingHero,
    isHoveringHero,
    handlePointerDown,
    handlePointerMove,
    finishDrag,
    handleClick,
  };
}
