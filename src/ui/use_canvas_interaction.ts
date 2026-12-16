import { useEffect, useRef, useState, type MouseEvent, type PointerEvent, type RefObject } from 'react';
import type { GameEngineInstance, PlayerUiState } from '../core/engine_types';
import type { HeroSlotId, PlayerActionState } from '../shared/types';
import {
  emitHeroDropSwapIfApplicable,
  findHeroSnapshotAtCoords,
  getCanvasCoordsFromEvent,
} from './canvas_pointer_helpers';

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

  useEffect(() => { positioningSlotRef.current = positioningSlotId; }, [positioningSlotId]);

  const handlePointerDown = (event: PointerEvent<HTMLCanvasElement>) => {
    if (event.button !== 0 || positioningSlotId) return;
    const coords = getCanvasCoordsFromEvent(canvasRef.current, event);
    const hitHero = coords ? findHeroSnapshotAtCoords(engineRef.current, coords.x, coords.y) : null;
    if (!coords || !hitHero) return;

    engineRef.current?.bus.emit('squad:select_hero', { heroId: hitHero.id });
    draggingHeroRef.current = {
      slotId: hitHero.slotId, startX: coords.x, startY: coords.y,
      grabDx: hitHero.x - coords.x, grabDy: hitHero.y - coords.y, moved: false,
    };
    try { event.currentTarget.setPointerCapture(event.pointerId); } catch { /* Ignore synthetic capture */ }
  };

  const handlePointerMove = (event: PointerEvent<HTMLCanvasElement>) => {
    const coords = getCanvasCoordsFromEvent(canvasRef.current, event);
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
          slotId: drag.slotId, x: coords.x + drag.grabDx, y: coords.y + drag.grabDy,
        });
      }
      return;
    }

    setIsHoveringHero(Boolean(findHeroSnapshotAtCoords(engineRef.current, coords.x, coords.y)));
    engineRef.current?.bus.emit('input:aim', coords);
  };

  const finishDrag = (event: PointerEvent<HTMLCanvasElement>) => {
    const drag = draggingHeroRef.current;
    if (!drag) return;
    draggingHeroRef.current = null;
    try {
      if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
    } catch { /* Ignore release errors */ }

    if (!drag.moved) return;
    suppressNextClickRef.current = true;
    const coords = getCanvasCoordsFromEvent(canvasRef.current, event);
    if (coords) emitHeroDropSwapIfApplicable(engineRef.current, drag.slotId, coords);
    setPositioningSlotId(null);
    setIsDraggingHero(false);
  };

  const handleClick = (event: MouseEvent<HTMLCanvasElement>) => {
    if (suppressNextClickRef.current) { suppressNextClickRef.current = false; return; }
    const coords = getCanvasCoordsFromEvent(canvasRef.current, event);
    if (!coords) return;

    if (positioningSlotId && positioningSlotId !== 'tower' && positioningSlotId !== 'wall') {
      engineRef.current?.bus.emit('squad:set_position', { slotId: positioningSlotId, x: coords.x, y: coords.y });
      setPositioningSlotId(null);
      return;
    }

    const clickedHero = findHeroSnapshotAtCoords(engineRef.current, coords.x, coords.y);
    if (clickedHero) { engineRef.current?.bus.emit('squad:select_hero', { heroId: clickedHero.id }); return; }

    if (playerUi.heroClass === 'swordman' || playerUi.heroClass === 'paladin') {
      engineRef.current?.squad.moveHeroTo(playerUi.id, coords.x, coords.y);
      engineRef.current?.bus.emit('input:aim', coords);
      return;
    }

    engineRef.current?.bus.emit('input:aim', coords);
    onTriggerAction('shoot');
  };

  return {
    positioningSlotId, setPositioningSlotId, positioningSlotRef, isDraggingHero, isHoveringHero,
    handlePointerDown, handlePointerMove, finishDrag, handleClick,
  };
}
