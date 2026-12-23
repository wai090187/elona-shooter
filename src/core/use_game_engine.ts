import { useEffect, useMemo, useRef, useState, type RefObject } from 'react';
import { AudioEngine } from './audio';
import { createArenaAtlases } from './engine_atlases';
import {
  createInitialCastleSnapshot, createInitialCurrency, createInitialMercenarySnapshot, createInitialPlayerUi, createInitialSquadUi,
  createInitialStageProgress, type GameEngineInstance, type MapClearUiState,
} from './engine_types';
import { startEngineLoop } from './engine_loop_runner';
import { createSquadHero } from './hero_factory';
import { InputController } from './input';
import { BossManager } from '../features/bosses/boss_manager';
import { CastleManager } from '../features/castle/castle_manager';
import { CombatSystem } from '../features/combat/combat';
import { CombatDamageTracker } from '../features/combat/damage_tracker';
import { EnemyManager } from '../features/enemies/enemy_manager';
import { DefenseStage } from '../features/levels/defense_stage';
import { MercenaryManager } from '../features/mercenaries/mercenary_manager';
import levelStats from '../features/levels/stats.json';
import type { MonkSupportEffect } from '../features/player/monk_renderer';
import { SquadManager } from '../features/squad/squad_manager';
import { EventBus } from '../shared/event_bus';
import { runtimeConfig } from '../shared/runtime_config';
import type { GameSpeedMultiplier, HeroSlotId } from '../shared/types';

export function useGameEngine(
  canvasRef: RefObject<HTMLCanvasElement | null>,
  positioningSlotRef: RefObject<HeroSlotId | null>,
  onAutoPauseDefeat: () => void
) {
  const atlases = useMemo(() => createArenaAtlases(), []);
  const engineRef = useRef<GameEngineInstance | null>(null);
  const onDefeatRef = useRef(onAutoPauseDefeat);
  onDefeatRef.current = onAutoPauseDefeat;

  const [playerUi, setPlayerUi] = useState(createInitialPlayerUi);
  const [squadUi, setSquadUi] = useState(createInitialSquadUi);
  const [stageProgress, setStageProgress] = useState(createInitialStageProgress);
  const [currency, setCurrency] = useState(createInitialCurrency);
  const [castleState, setCastleState] = useState(createInitialCastleSnapshot);
  const [mercState, setMercState] = useState(createInitialMercenarySnapshot);
  const [mapClearState, setMapClearState] = useState<MapClearUiState | null>(null);
  const [castleUi, setCastleUi] = useState({
    hp: runtimeConfig.progression.castleMaxHp ?? 50,
    maxHp: runtimeConfig.progression.castleMaxHp ?? 50,
  });

  useEffect(() => {
    const bus = new EventBus();
    const input = new InputController(bus);
    const audio = new AudioEngine(bus);
    const enemies = new EnemyManager(bus, levelStats.targetDummy.stopX, levelStats.playerSpawnX, levelStats.playerSpawnY);
    const bosses = new BossManager(bus, levelStats.targetDummy.stopX);
    const stage = new DefenseStage(bus);
    const combat = new CombatSystem(bus, levelStats.width);
    const damageTracker = new CombatDamageTracker(bus);
    const squad = new SquadManager(bus, levelStats.width, createSquadHero);
    const castle = new CastleManager(bus);
    const mercenaries = new MercenaryManager(bus);

    let bossShakeTimer = 0;
    let bossFlashColor = '';
    let speedMultiplier: GameSpeedMultiplier = 1;
    const monkEffects: MonkSupportEffect[] = [];

    const unsubscribers = [
      bus.on('player:state_changed', (payload) => {
        const activeId = squad.getActiveHeroId();
        if (activeId && payload.id !== activeId) return;
        setPlayerUi(payload);
      }),
      bus.on('squad:updated', (payload) => setSquadUi({ ...payload, slots: squad.getSlotLayouts() })),
      bus.on('level:stage_progress', setStageProgress),
      bus.on('economy:currency_updated', setCurrency),
      bus.on('level:castle_updated', ({ hp, maxHp }) => setCastleUi({ hp, maxHp })),
      bus.on('castle:updated', setCastleState),
      bus.on('mercenary:updated', setMercState),
      bus.on('level:map_cleared', ({ mapNumber }) => {
        const totalMaps = Math.max(1, runtimeConfig.progression.totalMaps ?? 40);
        setMapClearState({
          mapNumber,
          nextMapNumber: Math.min(totalMaps, mapNumber + 1),
          completedAllMaps: mapNumber >= totalMaps,
          reports: damageTracker.getReports(mapNumber),
        });
      }),
      bus.on('level:phase_started', () => setMapClearState(null)),
      bus.on('level:castle_defeated', () => {
        onDefeatRef.current();
        bus.emit('input:toggle_pause', { paused: true });
      }),
      bus.on('enemy:boss_attacked', ({ kind }) => {
        bossShakeTimer = 0.24;
        bossFlashColor = kind === 'slime_boss' ? 'rgba(249, 115, 22, 0.16)' : 'rgba(34, 211, 238, 0.18)';
      }),
      bus.on('monk:support_cast', ({ skill, targets }) => {
        if (skill !== 'monk_heal_single' && skill !== 'monk_revive') return;
        const clip = atlases.monk.getEffectClip(skill);
        const minDur = skill === 'monk_revive' ? 0.85 : 0.55;
        const duration = clip ? Math.max(minDur, clip.frames.length / Math.max(1, clip.fps)) : minDur;
        for (const target of targets) monkEffects.push({ skill, x: target.x, y: target.y, age: 0, duration });
      }),
      bus.on('input:set_speed', ({ speed }) => { speedMultiplier = speed; }),
    ];

    input.attach();
    stage.seedInitialWave();
    squad.emitSquadUpdated();
    castle.emitUpdated();
    mercenaries.emitUpdated();
    const engine: GameEngineInstance = { bus, input, audio, squad, castle, mercenaries, enemies, bosses, combat, damageTracker, stage };
    engineRef.current = engine;

    const loop = startEngineLoop({
      engine, atlases, monkEffects, canvasRef, positioningSlotRef,
      getBossShake: () => ({ timer: bossShakeTimer, color: bossFlashColor }),
      tickBossShake: (dt) => { if (bossShakeTimer > 0) bossShakeTimer = Math.max(0, bossShakeTimer - dt); },
      getSpeedMultiplier: () => speedMultiplier,
    });

    return () => {
      loop.stop();
      unsubscribers.forEach((unsub) => unsub());
      input.detach();
      mercenaries.dispose();
      castle.dispose();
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

  return { atlases, engineRef, playerUi, squadUi, stageProgress, currency, castleUi, castleState, mercState, mapClearState, setMapClearState };
}
