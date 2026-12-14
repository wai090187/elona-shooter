import { useEffect, useMemo, useRef, useState, type RefObject } from 'react';
import { AudioEngine } from './audio';
import {
  createInitialCurrency,
  createInitialPlayerUi,
  createInitialSquadUi,
  createInitialStageProgress,
  type ArenaAtlases,
  type GameEngineInstance,
} from './engine_types';
import { GameLoop } from './game_loop';
import { InputController } from './input';
import { createBossAtlas } from '../features/bosses/boss_atlas';
import { BossManager } from '../features/bosses/boss_manager';
import { CombatSystem } from '../features/combat/combat';
import { CombatDamageTracker } from '../features/combat/damage_tracker';
import { createEnemyAtlas } from '../features/enemies/enemy_atlas';
import { EnemyManager } from '../features/enemies/enemy_manager';
import { renderArenaFrame } from '../features/levels/arena_canvas_renderer';
import { DefenseStage } from '../features/levels/defense_stage';
import levelStats from '../features/levels/stats.json';
import { createGunnerAtlas } from '../features/player/gunner_atlas';
import { createMageAtlas } from '../features/player/mage_atlas';
import { createMonkAtlas } from '../features/player/monk_atlas';
import type { MonkSupportEffect } from '../features/player/monk_renderer';
import { createPaladinAtlas } from '../features/player/paladin_atlas';
import { createSpriteAtlas } from '../features/player/sprite_atlas';
import { createSwordmanAtlas } from '../features/player/swordman_atlas';
import { SquadManager } from '../features/squad/squad_manager';
import { EventBus } from '../shared/event_bus';
import { runtimeConfig } from '../shared/runtime_config';
import type { HeroSlotId } from '../shared/types';

export function useGameEngine(
  canvasRef: RefObject<HTMLCanvasElement | null>,
  positioningSlotRef: RefObject<HeroSlotId | null>,
  onAutoPauseDefeat: () => void
) {
  const atlases = useMemo<ArenaAtlases>(
    () => ({
      archer: createSpriteAtlas(),
      gunner: createGunnerAtlas(),
      swordman: createSwordmanAtlas(),
      monk: createMonkAtlas(),
      mage: createMageAtlas(),
      paladin: createPaladinAtlas(),
      enemy: createEnemyAtlas(),
      boss: createBossAtlas(),
    }),
    []
  );

  const engineRef = useRef<GameEngineInstance | null>(null);
  const onDefeatRef = useRef(onAutoPauseDefeat);
  onDefeatRef.current = onAutoPauseDefeat;

  const [playerUi, setPlayerUi] = useState(createInitialPlayerUi);
  const [squadUi, setSquadUi] = useState(createInitialSquadUi);
  const [stageProgress, setStageProgress] = useState(createInitialStageProgress);
  const [currency, setCurrency] = useState(createInitialCurrency);
  const [castleUi, setCastleUi] = useState({
    hp: runtimeConfig.progression.castleMaxHp ?? 50,
    maxHp: runtimeConfig.progression.castleMaxHp ?? 50,
  });

  useEffect(() => {
    const bus = new EventBus();
    const input = new InputController(bus);
    const audio = new AudioEngine(bus);
    const enemies = new EnemyManager(
      bus,
      levelStats.targetDummy.stopX,
      levelStats.playerSpawnX,
      levelStats.playerSpawnY
    );
    const bosses = new BossManager(bus, levelStats.targetDummy.stopX);
    const stage = new DefenseStage(bus);
    const combat = new CombatSystem(bus, levelStats.width);
    const damageTracker = new CombatDamageTracker(bus);
    const squad = new SquadManager(bus, levelStats.width);

    let bossShakeTimer = 0;
    let bossFlashColor = '';
    const monkEffects: MonkSupportEffect[] = [];

    const unsubscribers = [
      bus.on('player:state_changed', (payload) => {
        const activeId = squad.getActiveHeroId();
        if (activeId && payload.id !== activeId) return;
        setPlayerUi(payload);
      }),
      bus.on('squad:updated', (payload) => {
        setSquadUi({ ...payload, slots: squad.getSlotLayouts() });
      }),
      bus.on('level:stage_progress', setStageProgress),
      bus.on('economy:currency_updated', setCurrency),
      bus.on('level:castle_updated', ({ hp, maxHp }) => setCastleUi({ hp, maxHp })),
      bus.on('level:castle_defeated', () => {
        onDefeatRef.current();
        bus.emit('input:toggle_pause', { paused: true });
      }),
      bus.on('enemy:boss_attacked', ({ kind }) => {
        bossShakeTimer = 0.24;
        bossFlashColor =
          kind === 'slime_boss' ? 'rgba(249, 115, 22, 0.16)' : 'rgba(34, 211, 238, 0.18)';
      }),
      bus.on('monk:support_cast', ({ skill, targets }) => {
        if (skill !== 'monk_heal_single') return;
        const clip = atlases.monk.getEffectClip(skill);
        const duration = clip ? Math.max(0.55, clip.frames.length / Math.max(1, clip.fps)) : 0.55;
        for (const target of targets) {
          monkEffects.push({ skill, x: target.x, y: target.y, age: 0, duration });
        }
      }),
    ];

    input.attach();
    stage.seedInitialWave();
    squad.emitSquadUpdated();
    const engine: GameEngineInstance = {
      bus,
      input,
      audio,
      squad,
      enemies,
      bosses,
      combat,
      damageTracker,
      stage,
    };
    engineRef.current = engine;

    const loop = new GameLoop((dt) => {
      stage.update(dt);
      enemies.update(dt, squad.getGroundBlockers(), squad.getTowerBlocker());
      bosses.update(dt, squad.getGroundBlockers());
      squad.update(dt);
      combat.update(dt);
      for (let i = monkEffects.length - 1; i >= 0; i--) {
        monkEffects[i].age += dt;
        if (monkEffects[i].age >= monkEffects[i].duration) monkEffects.splice(i, 1);
      }
      if (bossShakeTimer > 0) bossShakeTimer = Math.max(0, bossShakeTimer - dt);

      const canvas = canvasRef.current;
      const ctx = canvas?.getContext('2d');
      if (!ctx || !canvas) return;
      renderArenaFrame({
        ctx,
        width: canvas.width,
        height: canvas.height,
        engine,
        atlases,
        monkEffects,
        positioningSlotId: positioningSlotRef.current,
        bossShakeTimer,
        bossFlashColor,
      });
    });
    loop.start();

    return () => {
      loop.stop();
      unsubscribers.forEach((unsub) => unsub());
      input.detach();
      squad.dispose();
      enemies.dispose();
      bosses.dispose();
      combat.dispose();
      damageTracker.dispose();
      stage.dispose();
      audio.dispose();
      bus.clear();
      engineRef.current = null;
    };
  }, [atlases, canvasRef, positioningSlotRef]);

  return { atlases, engineRef, playerUi, squadUi, stageProgress, currency, castleUi };
}
