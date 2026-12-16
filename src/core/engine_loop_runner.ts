import type { RefObject } from 'react';
import { renderArenaFrame } from '../features/levels/arena_canvas_renderer';
import type { MonkSupportEffect } from '../features/player/monk_renderer';
import type { HeroSlotId } from '../shared/types';
import type { ArenaAtlases, GameEngineInstance } from './engine_types';
import { GameLoop } from './game_loop';

export function startEngineLoop(params: {
  engine: GameEngineInstance;
  atlases: ArenaAtlases;
  monkEffects: MonkSupportEffect[];
  canvasRef: RefObject<HTMLCanvasElement | null>;
  positioningSlotRef: RefObject<HeroSlotId | null>;
  getBossShake: () => { timer: number; color: string };
  tickBossShake: (dt: number) => void;
}): GameLoop {
  const {
    engine,
    atlases,
    monkEffects,
    canvasRef,
    positioningSlotRef,
    getBossShake,
    tickBossShake,
  } = params;

  const loop = new GameLoop((dt) => {
    engine.stage.update(dt);
    engine.enemies.update(dt, engine.squad.getGroundBlockers(), engine.squad.getTowerBlocker());
    engine.bosses.update(dt, engine.squad.getGroundBlockers());
    engine.squad.update(dt);
    engine.combat.update(dt);

    for (let i = monkEffects.length - 1; i >= 0; i--) {
      monkEffects[i].age += dt;
      if (monkEffects[i].age >= monkEffects[i].duration) monkEffects.splice(i, 1);
    }
    tickBossShake(dt);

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
