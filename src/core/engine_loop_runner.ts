import type { RefObject } from 'react';
import { renderArenaFrame } from '../features/levels/arena_canvas_renderer';
import type { MonkSupportEffect } from '../features/player/monk_renderer';
import type { HeroSlotId } from '../shared/types';
import type { ArenaAtlases, GameEngineInstance } from './engine_types';
import { computeSubSteppedTicks, GameLoop, type GameSpeedMultiplier } from './game_loop';

export function startEngineLoop(params: {
  engine: GameEngineInstance;
  atlases: ArenaAtlases;
  monkEffects: MonkSupportEffect[];
  canvasRef: RefObject<HTMLCanvasElement | null>;
  positioningSlotRef: RefObject<HeroSlotId | null>;
  getBossShake: () => { timer: number; color: string };
  tickBossShake: (dt: number) => void;
  getSpeedMultiplier: () => GameSpeedMultiplier;
}): GameLoop {
  const {
    engine,
    atlases,
    monkEffects,
    canvasRef,
    positioningSlotRef,
    getBossShake,
    tickBossShake,
    getSpeedMultiplier,
  } = params;

  const loop = new GameLoop((dt) => {
    const { steps, stepDt } = computeSubSteppedTicks(dt, getSpeedMultiplier());
    for (let s = 0; s < steps; s++) {
      const groundBlockers = [...engine.squad.getGroundBlockers(), ...engine.mercenaries.getGroundBlockers()];
      engine.stage.update(stepDt);
      engine.enemies.update(stepDt, groundBlockers, engine.squad.getTowerBlocker());
      engine.bosses.update(stepDt, groundBlockers);
      engine.squad.update(stepDt);
      engine.mercenaries.update(stepDt);
      engine.combat.update(stepDt);

      for (let i = monkEffects.length - 1; i >= 0; i--) {
        monkEffects[i].age += stepDt;
        if (monkEffects[i].age >= monkEffects[i].duration) monkEffects.splice(i, 1);
      }
      tickBossShake(stepDt);
    }

    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!ctx || !canvas) return;
    const shake = getBossShake();
    renderArenaFrame({
      ctx,
      width: canvas.width,
      height: canvas.height,
      engine,
      atlases,
      monkEffects,
      positioningSlotId: positioningSlotRef.current,
      bossShakeTimer: shake.timer,
      bossFlashColor: shake.color,
    });
  });

  loop.start();
  return loop;
}
