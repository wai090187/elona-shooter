import { useEffect, useMemo, useRef, useState, type MouseEvent, type PointerEvent } from 'react';
import { AudioEngine } from './core/audio';
import { GameLoop } from './core/game_loop';
import { InputController } from './core/input';
import { CombatSystem } from './features/combat/combat';
import { renderCombatProjectiles } from './features/combat/projectile_renderer';
import { createBossAtlas } from './features/bosses/boss_atlas';
import { BossManager, isBossKind } from './features/bosses/boss_manager';
import { renderBossActor } from './features/bosses/boss_renderer';
import { createEnemyAtlas } from './features/enemies/enemy_atlas';
import { EnemyManager } from './features/enemies/enemy_manager';
import { renderEnemyActor } from './features/enemies/enemy_renderer';
import { DefenseStage } from './features/levels/defense_stage';
import {
  renderDefenseSlotGuides,
  renderDefenseStageBackground,
  renderPopupsAndCrosshair,
} from './features/levels/stage_renderer';
import levelStats from './features/levels/stats.json';
import { createGunnerAtlas } from './features/player/gunner_atlas';
import { renderGunnerPlayer } from './features/player/gunner_renderer';
import { createMonkAtlas } from './features/player/monk_atlas';
import {
  renderHeroBuffEffects,
  renderHeroUnderfootBuffEffects,
  renderMonkPlayer,
  renderMonkSupportEffects,
  type MonkSupportEffect,
} from './features/player/monk_renderer';
import { renderArcherPlayer } from './features/player/player_renderer';
import { createSpriteAtlas } from './features/player/sprite_atlas';
import { createSwordmanAtlas } from './features/player/swordman_atlas';
import { renderSwordmanPlayer } from './features/player/swordman_renderer';
import { SquadManager, type SlotLayoutEntry } from './features/squad/squad_manager';
import squadStats from './features/squad/stats.json';
import { EventBus } from './shared/event_bus';
import {
  applyRuntimeConfig,
  resetRuntimeConfigToDefaults,
  resetRuntimeConfigToFactoryDefaults,
  runtimeConfig,
  saveAsDefaultRuntimeConfig,
  type RuntimeGameConfig,
} from './shared/runtime_config';
import type {
  HeroClass,
  HeroSlotId,
  HeroSummary,
  PersonalPassiveId,
  PlayerActionState,
  TeamPassiveId,
} from './shared/types';
import { ActionBar } from './ui/action_bar';
import { GameHud, type CurrencyUi, type StageProgressUi } from './ui/hud';
import { SettingsModal } from './ui/settings_modal';
import { SpriteInspector } from './ui/sprite_inspector';
import { SquadPanel } from './ui/squad_panel';

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const positioningSlotRef = useRef<HeroSlotId | null>(null);
  const draggingHeroRef = useRef<{
    slotId: HeroSlotId;
    startX: number;
    startY: number;
    grabDx: number;
    grabDy: number;
    moved: boolean;
  } | null>(null);
  const suppressNextClickRef = useRef(false);
  const atlas = useMemo(() => createSpriteAtlas(), []);
  const gunnerAtlas = useMemo(() => createGunnerAtlas(), []);
  const swordmanAtlas = useMemo(() => createSwordmanAtlas(), []);
  const monkAtlas = useMemo(() => createMonkAtlas(), []);
  const enemyAtlas = useMemo(() => createEnemyAtlas(), []);
  const bossAtlas = useMemo(() => createBossAtlas(), []);

  const engineRef = useRef<{
    bus: EventBus;
    input: InputController;
    audio: AudioEngine;
    squad: SquadManager;
    enemies: EnemyManager;
    bosses: BossManager;
    combat: CombatSystem;
    stage: DefenseStage;
  } | null>(null);

  const [playerUi, setPlayerUi] = useState<{
    id: string;
    heroClass: HeroClass;
    state: PlayerActionState;
    frameIndex: number;
    totalFrames: number;
    hp: number;
    maxHp: number;
    shield: number;
    maxShield: number;
    level: number;
    exp: number;
    expToNextLevel: number;
    ammo: number;
    maxAmmo: number;
    reloadRemaining: number;
    damageBuffPercent?: number;
    damageBuffRemaining?: number;
    shieldBuffRemaining?: number;
    healBuffRemaining?: number;
    healBuffPerSec?: number;
    cooldowns: Record<string, number>;
  }>({
    id: 'main_archer_1',
    heroClass: 'archer',
    state: 'idle',
    frameIndex: 0,
    totalFrames: 6,
    hp: runtimeConfig.archer.maxHp,
    maxHp: runtimeConfig.archer.maxHp,
    shield: 0,
    maxShield: runtimeConfig.archer.maxHp,
    level: 1,
    exp: 0,
    expToNextLevel: runtimeConfig.archer.expBase ?? 100,
    ammo: 0,
    maxAmmo: 0,
    reloadRemaining: 0,
    cooldowns: {},
  });

  const [squadUi, setSquadUi] = useState<{
    heroes: HeroSummary[];
    slots: SlotLayoutEntry[];
    activeHeroId: string;
    teamPassives: Record<TeamPassiveId, number>;
    nightsCleared: number;
    expMultiplier: number;
    coinMultiplier: number;
  }>({
    heroes: [],
    slots: [],
    activeHeroId: '',
    teamPassives: { cook: 1, insurance: 1, rich: 1, heal: 1, shield: 0 },
    nightsCleared: 0,
    expMultiplier: 1,
    coinMultiplier: 1,
  });

  const [stageProgress, setStageProgress] = useState<StageProgressUi>({
    mapNumber: 1,
    totalMaps: 20,
    phaseIndex: 1,
    totalPhases: 3,
    phaseRemaining: 7,
    phaseTotal: 7,
    mapRemaining: 20,
    mapTotal: 20,
    breakRemaining: 0,
    hasBossInPhase: false,
    completedAllMaps: false,
  });

  const [currency, setCurrency] = useState<CurrencyUi>({
    totalCopper: squadStats.startingCopper,
    gold: 0,
    silver: 5,
    copper: 0,
  });

  const [positioningSlotId, setPositioningSlotId] = useState<HeroSlotId | null>(null);
  const [isDraggingHero, setIsDraggingHero] = useState(false);
  const [isHoveringHero, setIsHoveringHero] = useState(false);
  const [selectedInspectorClip, setSelectedInspectorClip] = useState<PlayerActionState>('shoot');
  const [autoFire, setAutoFire] = useState(true);
  const [noCooldown, setNoCooldown] = useState(false);
  const [paused, setPaused] = useState(false);
  const [muted, setMuted] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [castleUi, setCastleUi] = useState<{ hp: number; maxHp: number }>({
    hp: runtimeConfig.progression.castleMaxHp ?? 50,
    maxHp: runtimeConfig.progression.castleMaxHp ?? 50,
  });
  const [isDefeated, setIsDefeated] = useState(false);

  useEffect(() => {
    positioningSlotRef.current = positioningSlotId;
  }, [positioningSlotId]);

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
    const squad = new SquadManager(bus, levelStats.width);

    const syncSquadState = (payload: {
      heroes: HeroSummary[];
      activeHeroId: string;
      teamPassives: Record<TeamPassiveId, number>;
      nightsCleared: number;
      expMultiplier: number;
      coinMultiplier: number;
    }) => {
      setSquadUi({
        ...payload,
        slots: squad.getSlotLayouts(),
      });
    };

    const unsubState = bus.on('player:state_changed', (payload) => {
      const activeId = squad.getActiveHeroId();
      if (activeId && payload.id !== activeId) return;
      setPlayerUi(payload);
    });
    const unsubSquad = bus.on('squad:updated', syncSquadState);
    const unsubStage = bus.on('level:stage_progress', (progress) => {
      setStageProgress(progress);
    });
    const unsubCurrency = bus.on('economy:currency_updated', (wallet) => {
      setCurrency(wallet);
    });
    const unsubCastle = bus.on('level:castle_updated', ({ hp, maxHp }) => {
      setCastleUi({ hp, maxHp });
    });
    const unsubCastleDefeated = bus.on('level:castle_defeated', () => {
      setIsDefeated(true);
      setPaused(true);
      bus.emit('input:toggle_pause', { paused: true });
    });

    let bossShakeTimer = 0;
    let bossFlashColor = '';
    const unsubBossAtk = bus.on('enemy:boss_attacked', ({ kind }) => {
      bossShakeTimer = 0.24;
      bossFlashColor = kind === 'slime_boss' ? 'rgba(249, 115, 22, 0.16)' : 'rgba(34, 211, 238, 0.18)';
    });

    const monkEffects: MonkSupportEffect[] = [];
    const unsubMonkSupport = bus.on('monk:support_cast', ({ skill, targets }) => {
      if (skill !== 'monk_heal_single') return;
      const clip = monkAtlas.getEffectClip(skill);
      const duration = clip ? Math.max(0.55, clip.frames.length / Math.max(1, clip.fps)) : 0.55;
      for (const target of targets) {
        monkEffects.push({
          skill,
          x: target.x,
          y: target.y,
          age: 0,
          duration,
        });
      }
    });

    input.attach();
    stage.seedInitialWave();
    squad.emitSquadUpdated();
    engineRef.current = { bus, input, audio, squad, enemies, bosses, combat, stage };

    const loop = new GameLoop((dt) => {
      stage.update(dt);
      const groundBlockers = squad.getGroundBlockers();
      const towerBlocker = squad.getTowerBlocker();
      enemies.update(dt, groundBlockers, towerBlocker);
      bosses.update(dt, groundBlockers);
      squad.update(dt);
      combat.update(dt);
      for (let i = monkEffects.length - 1; i >= 0; i--) {
        monkEffects[i].age += dt;
        if (monkEffects[i].age >= monkEffects[i].duration) {
          monkEffects.splice(i, 1);
        }
      }
      if (bossShakeTimer > 0) {
        bossShakeTimer = Math.max(0, bossShakeTimer - dt);
      }

      const canvas = canvasRef.current;
      const ctx = canvas?.getContext('2d');
      if (!ctx || !canvas) return;

      ctx.save();
      if (bossShakeTimer > 0) {
        const mag = (bossShakeTimer / 0.24) * 5;
        const shakeX = Math.round((Math.random() * 2 - 1) * mag);
        const shakeY = Math.round((Math.random() * 2 - 1) * mag);
        ctx.translate(shakeX, shakeY);
      }

      renderDefenseStageBackground(ctx, canvas.width, canvas.height);

      const allHeroSnaps = squad.getAllSnapshots();
      const activeHeroId = squad.getActiveHeroId();
      const focusedSnap = allHeroSnaps.find((h) => h.id === activeHeroId) ?? allHeroSnaps[0];
      const aimX = focusedSnap?.aimX ?? 520;
      const aimY = focusedSnap?.aimY ?? 380;

      // Ground slot rings, Castle HP bar, & hero bars
      renderDefenseSlotGuides(
        ctx,
        squad.getSlotLayouts(),
        activeHeroId,
        allHeroSnaps,
        positioningSlotRef.current,
        squad.getCastleStatus(),
        runtimeConfig.progression.showUnselectedHeroInfo
      );

      renderHeroUnderfootBuffEffects(ctx, monkAtlas, allHeroSnaps);

      // Render Watchtower hero on top of the upper Watchtower
      const towerSnap = squad.getTowerSnapshot();
      if (towerSnap) {
        if (towerSnap.heroClass === 'gunner') {
          renderGunnerPlayer(ctx, gunnerAtlas, towerSnap, towerSnap.id === activeHeroId);
        } else {
          renderArcherPlayer(ctx, atlas, towerSnap, towerSnap.id === activeHeroId);
        }
      }

      // Render Monk on top of the Stone Castle Wall
      const wallSnap = squad.getWallSnapshot();
      if (wallSnap) {
        renderMonkPlayer(ctx, monkAtlas, wallSnap, wallSnap.id === activeHeroId);
      }

      // Depth-sort all ground heroes, regular enemies, and bosses by Y coordinate
      const groundHeroSnaps = squad.getGroundSnapshots();
      type DrawEntry =
        | { kind: 'hero'; y: number; snap: (typeof groundHeroSnaps)[number] }
        | { kind: 'target'; y: number; target: ReturnType<EnemyManager['getEnemies']>[number] };

      const drawList: DrawEntry[] = [
        ...groundHeroSnaps.map((snap) => ({ kind: 'hero' as const, y: snap.y, snap })),
        ...enemies.getEnemies().map((target) => ({ kind: 'target' as const, y: target.y, target })),
        ...bosses.getBosses().map((target) => ({ kind: 'target' as const, y: target.y, target })),
      ].sort((a, b) => a.y - b.y);

      for (const entry of drawList) {
        if (entry.kind === 'hero') {
          if (entry.snap.heroClass === 'gunner') {
            renderGunnerPlayer(ctx, gunnerAtlas, entry.snap, entry.snap.id === activeHeroId);
          } else if (entry.snap.heroClass === 'swordman') {
            renderSwordmanPlayer(ctx, swordmanAtlas, entry.snap, entry.snap.id === activeHeroId);
          } else {
            renderArcherPlayer(ctx, atlas, entry.snap, entry.snap.id === activeHeroId);
          }
        } else if (isBossKind(entry.target.kind)) {
          renderBossActor(ctx, bossAtlas, entry.target, aimX, aimY);
        } else {
          renderEnemyActor(ctx, enemyAtlas, entry.target, aimX, aimY);
        }
      }

      renderCombatProjectiles(
        ctx,
        atlas,
        gunnerAtlas,
        enemyAtlas,
        combat.getProjectiles(),
        combat.getEnemyProjectiles(),
        combat.getEffects(),
        runtimeConfig.archer.spriteScale
      );

      renderMonkSupportEffects(ctx, monkAtlas, monkEffects);
      renderHeroBuffEffects(ctx, monkAtlas, allHeroSnaps);

      if (bossShakeTimer > 0 && bossFlashColor) {
        ctx.fillStyle = bossFlashColor;
        ctx.globalAlpha = bossShakeTimer / 0.24;
        ctx.fillRect(
          levelStats.barricadeX - 18,
          levelStats.laneTopY,
          36,
          levelStats.laneBottomY - levelStats.laneTopY
        );
        ctx.globalAlpha = 1;
      }

      const gunnerRangeGuide =
        focusedSnap && focusedSnap.heroClass === 'gunner' && focusedSnap.hp > 0 && !focusedSnap.autoFire
          ? {
              originX: focusedSnap.x,
              originY: focusedSnap.y - 30,
              maxRange: Math.round(levelStats.width * (2 / 3)),
            }
          : undefined;
      renderPopupsAndCrosshair(ctx, stage.getPopups(), aimX, aimY, gunnerRangeGuide);
      ctx.restore();
    });

    loop.start();

    return () => {
      loop.stop();
      unsubState();
      unsubSquad();
      unsubStage();
      unsubCurrency();
      unsubCastle();
      unsubCastleDefeated();
      unsubBossAtk();
      unsubMonkSupport();
      input.detach();
      squad.dispose();
      enemies.dispose();
      bosses.dispose();
      combat.dispose();
      stage.dispose();
      audio.dispose();
      bus.clear();
      engineRef.current = null;
    };
  }, [atlas, bossAtlas, enemyAtlas, gunnerAtlas, monkAtlas, swordmanAtlas]);

  const getCanvasCoords = (event: { clientX: number; clientY: number }) => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    return {
      x: (event.clientX - rect.left) * scaleX,
      y: (event.clientY - rect.top) * scaleY,
    };
  };

  const findHeroAtCoords = (x: number, y: number) =>
    engineRef.current?.squad
      .getAllSnapshots()
      .find((h) => Math.abs(x - h.x) <= 28 && y >= h.y - 72 && y <= h.y + 14) ?? null;

  const handleCanvasPointerDown = (event: PointerEvent<HTMLCanvasElement>) => {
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

  const handleCanvasPointerMove = (event: PointerEvent<HTMLCanvasElement>) => {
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

  const finishCanvasDrag = (event: PointerEvent<HTMLCanvasElement>) => {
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

    if (drag.moved) {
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
            groundSlots.find(
              (s) => Math.abs(coords.x - s.x) <= 32 && Math.abs(coords.y - s.y) <= 36
            ) ??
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
    }
  };

  const handleCanvasClick = (event: MouseEvent<HTMLCanvasElement>) => {
    if (suppressNextClickRef.current) {
      suppressNextClickRef.current = false;
      return;
    }

    const coords = getCanvasCoords(event);
    if (!coords) return;

    // 1. If user is placing a ground teammate's standing position via button, apply coordinates
    if (positioningSlotId && positioningSlotId !== 'tower' && positioningSlotId !== 'wall') {
      engineRef.current?.bus.emit('squad:set_position', {
        slotId: positioningSlotId,
        x: coords.x,
        y: coords.y,
      });
      setPositioningSlotId(null);
      return;
    }

    // 2. Clicking directly on a deployed hero selects/focuses that hero
    const clickedHero = findHeroAtCoords(coords.x, coords.y);
    if (clickedHero) {
      engineRef.current?.bus.emit('squad:select_hero', { heroId: clickedHero.id });
      return;
    }

    // 3. If Swordman is focused, clicking the battle lane moves him freely (even outside the barricade & across rows)
    if (playerUi.heroClass === 'swordman') {
      engineRef.current?.squad.moveHeroTo(playerUi.id, coords.x, coords.y);
      engineRef.current?.bus.emit('input:aim', coords);
      return;
    }

    // 4. Otherwise aim & fire focused hero
    engineRef.current?.bus.emit('input:aim', coords);
    handleTriggerAction('shoot');
  };

  const handleTriggerAction = (action: PlayerActionState) => {
    setSelectedInspectorClip(action);
    if (paused) {
      setPaused(false);
      engineRef.current?.bus.emit('input:toggle_pause', { paused: false });
    }
    engineRef.current?.input.triggerAction(action);
  };

  const handleToggleAutoFire = () => {
    const next = !autoFire;
    setAutoFire(next);
    engineRef.current?.bus.emit('input:toggle_auto_fire', { enabled: next });
  };

  const handleToggleNoCooldown = () => {
    const next = !noCooldown;
    setNoCooldown(next);
    engineRef.current?.bus.emit('input:toggle_no_cooldown', { enabled: next });
  };

  const handleTogglePause = () => {
    if (isDefeated) return;
    const next = !paused;
    setPaused(next);
    engineRef.current?.bus.emit('input:toggle_pause', { paused: next });
  };

  const handleToggleMute = () => {
    const next = !muted;
    setMuted(next);
    engineRef.current?.audio.setMuted(next);
  };

  const handleSelectMap = (mapNumber: number) => {
    setIsDefeated(false);
    setPaused(false);
    engineRef.current?.squad.resetCastle();
    engineRef.current?.squad.reviveAll();
    engineRef.current?.bus.emit('input:toggle_pause', { paused: false });
    engineRef.current?.bus.emit('level:set_map', { mapNumber });
  };

  const handleReviveOrReset = () => {
    setIsDefeated(false);
    setPaused(false);
    engineRef.current?.bus.emit('input:toggle_pause', { paused: false });
    if (isDefeated) {
      engineRef.current?.squad.resetAll();
      engineRef.current?.stage.resetLane();
      return;
    }
    if (playerUi.hp <= 0) {
      engineRef.current?.squad.reviveAll();
      engineRef.current?.stage.startMap(stageProgress.mapNumber);
      return;
    }
    engineRef.current?.squad.resetAll();
    engineRef.current?.stage.resetLane();
  };

  const handleSelectInspectorClip = (clip: PlayerActionState) => {
    setSelectedInspectorClip(clip);
    setPaused(false);
    engineRef.current?.bus.emit('input:toggle_pause', { paused: false });
    engineRef.current?.bus.emit('input:select_preview_clip', { clip });
  };

  const handleSelectInspectorFrame = (clip: PlayerActionState, frameIndex: number) => {
    setSelectedInspectorClip(clip);
    setPaused(true);
    engineRef.current?.bus.emit('input:toggle_pause', { paused: true });
    engineRef.current?.bus.emit('input:select_preview_clip', { clip, frameIndex });
  };

  const handleApplySettings = (next: RuntimeGameConfig) => {
    applyRuntimeConfig(next);
    engineRef.current?.bus.emit('settings:updated', {});
  };

  const handleSetAsDefaultSettings = (next: RuntimeGameConfig) => {
    const saved = saveAsDefaultRuntimeConfig(next);
    engineRef.current?.bus.emit('settings:updated', {});
    return saved;
  };

  const handleResetSettings = () => {
    const restored = resetRuntimeConfigToDefaults();
    engineRef.current?.bus.emit('settings:updated', {});
    return restored;
  };

  const handleResetFactorySettings = () => {
    const restored = resetRuntimeConfigToFactoryDefaults();
    engineRef.current?.bus.emit('settings:updated', {});
    return restored;
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <header className="border-b border-slate-800/80 bg-slate-950/90">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-8 px-6 py-4">
          <a
            href="#defense-arena"
            className="font-display text-lg font-bold tracking-tight text-slate-100 whitespace-nowrap shrink-0"
          >
            Silver Horn Defense
          </a>

          <nav className="hidden items-center gap-6 text-sm font-medium text-slate-400 md:flex">
            <a
              href="#defense-arena"
              className="transition-colors hover:text-slate-100 whitespace-nowrap shrink-0"
            >
              Defense Arena
            </a>
            <a
              href="#squad-passives"
              className="transition-colors hover:text-slate-100 whitespace-nowrap shrink-0"
            >
              Squad & Passives
            </a>
            <a
              href="#sprite-inspector"
              className="transition-colors hover:text-slate-100 whitespace-nowrap shrink-0"
            >
              Sprite Frames
            </a>
            <a
              href="#controls-guide"
              className="transition-colors hover:text-slate-100 whitespace-nowrap shrink-0"
            >
              Controls
            </a>
          </nav>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              className="rounded-md bg-slate-800 px-3.5 py-2 text-xs font-semibold text-slate-100 transition-colors hover:bg-slate-700 whitespace-nowrap shrink-0 cursor-pointer"
            >
              Setting
            </button>
            <button
              type="button"
              onClick={() => handleTriggerAction('shoot')}
              className="rounded-md bg-amber-500 px-4 py-2 text-xs font-semibold text-slate-950 transition-colors hover:bg-amber-400 whitespace-nowrap shrink-0 cursor-pointer"
            >
              Fire Weapon
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto flex max-w-6xl flex-col gap-8 px-6 py-8">
        <section
          id="defense-arena"
          className="overflow-hidden rounded-lg border border-slate-800 bg-slate-900"
        >
          <GameHud
            heroClass={playerUi.heroClass}
            hp={playerUi.hp}
            maxHp={playerUi.maxHp}
            shield={playerUi.shield}
            level={playerUi.level}
            exp={playerUi.exp}
            expToNextLevel={playerUi.expToNextLevel}
            ammo={playerUi.ammo}
            maxAmmo={playerUi.maxAmmo}
            reloadRemaining={playerUi.reloadRemaining}
            damageBuffPercent={playerUi.damageBuffPercent}
            damageBuffRemaining={playerUi.damageBuffRemaining}
            shieldBuffRemaining={playerUi.shieldBuffRemaining}
            healBuffRemaining={playerUi.healBuffRemaining}
            healBuffPerSec={playerUi.healBuffPerSec}
            castleHp={castleUi.hp}
            castleMaxHp={castleUi.maxHp}
            stageProgress={stageProgress}
            currency={currency}
            autoFire={autoFire}
            noCooldown={noCooldown}
            paused={paused}
            muted={muted}
            onSelectMap={handleSelectMap}
            onToggleAutoFire={handleToggleAutoFire}
            onToggleNoCooldown={handleToggleNoCooldown}
            onTogglePause={handleTogglePause}
            onToggleMute={handleToggleMute}
            onReviveOrReset={handleReviveOrReset}
          />

          <div className="relative w-full bg-slate-950">
            <canvas
              ref={canvasRef}
              width={levelStats.width}
              height={levelStats.height}
              onPointerDown={handleCanvasPointerDown}
              onPointerMove={handleCanvasPointerMove}
              onPointerUp={finishCanvasDrag}
              onPointerCancel={finishCanvasDrag}
              onClick={handleCanvasClick}
              className={`block h-auto w-full select-none ${
                isDraggingHero
                  ? 'cursor-grabbing'
                  : isHoveringHero
                  ? 'cursor-grab'
                  : 'cursor-crosshair'
              }`}
            />
            {isDefeated && (
              <div className="absolute inset-0 flex items-center justify-center bg-slate-950/75 backdrop-blur-xs">
                <div className="flex flex-col items-center gap-3 rounded-xl border border-rose-500/40 bg-slate-900/95 px-8 py-6 text-center shadow-2xl">
                  <h2 className="font-display text-2xl font-bold text-rose-400">
                    THẤT BẠI
                  </h2>
                  <p className="text-sm text-slate-300">
                    Castle đã hết máu! Tất cả lực lượng đã sụp đổ.
                  </p>
                  <button
                    type="button"
                    onClick={handleReviveOrReset}
                    className="mt-1 rounded-md bg-rose-600 px-5 py-2 text-xs font-semibold text-white transition-colors hover:bg-rose-500 cursor-pointer"
                  >
                    Chơi lại
                  </button>
                </div>
              </div>
            )}
          </div>

          <ActionBar
            heroClass={playerUi.heroClass}
            activeState={playerUi.state}
            cooldowns={playerUi.cooldowns}
            ammo={playerUi.ammo}
            maxAmmo={playerUi.maxAmmo}
            reloadRemaining={playerUi.reloadRemaining}
            onTriggerAction={handleTriggerAction}
          />
        </section>

        <div id="squad-passives">
          <SquadPanel
            heroes={squadUi.heroes}
            slots={squadUi.slots}
            activeHeroId={squadUi.activeHeroId}
            positioningSlotId={positioningSlotId}
            teamPassives={squadUi.teamPassives}
            nightsCleared={squadUi.nightsCleared}
            expMultiplier={squadUi.expMultiplier}
            coinMultiplier={squadUi.coinMultiplier}
            totalCopper={currency.totalCopper}
            onSelectHero={(heroId) => engineRef.current?.bus.emit('squad:select_hero', { heroId })}
            onSetSlot={(slotId, heroClass) =>
              engineRef.current?.bus.emit('squad:set_slot', { slotId, heroClass })
            }
            onStartPositioning={(slotId) => setPositioningSlotId(slotId)}
            onNudgePosition={(slotId, dx, dy) => {
              const slot = squadUi.slots.find((s) => s.slotId === slotId);
              if (!slot) return;
              engineRef.current?.bus.emit('squad:set_position', {
                slotId,
                x: slot.x + dx,
                y: slot.y + dy,
              });
            }}
            onUpgradeTeamPassive={(passiveId) =>
              engineRef.current?.bus.emit('squad:upgrade_team_passive', { passiveId })
            }
            onUpgradePersonalPassive={(heroId, passiveId) =>
              engineRef.current?.bus.emit('squad:upgrade_personal_passive', { heroId, passiveId })
            }
          />
        </div>

        <SpriteInspector
          heroClass={playerUi.heroClass}
          atlas={atlas}
          gunnerAtlas={gunnerAtlas}
          swordmanAtlas={swordmanAtlas}
          monkAtlas={monkAtlas}
          selectedClip={selectedInspectorClip}
          currentFrameIndex={playerUi.state === selectedInspectorClip ? playerUi.frameIndex : -1}
          onSelectClip={handleSelectInspectorClip}
          onSelectFrame={handleSelectInspectorFrame}
        />

        <section
          id="controls-guide"
          className="grid gap-6 border-t border-slate-800/80 pt-6 md:grid-cols-2"
        >
          <div>
            <h3 className="font-display text-base font-semibold text-slate-100">
              Watchtower &amp; Squad Controls
            </h3>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-400">
              Click any deployed Archer, Gunner, Swordman, or Wall Monk on the canvas (or in Squad &amp; Passives) to focus their skills. Swordman can roam freely outside the wall and change rows with WASD/Arrows or canvas clicks.
            </p>
          </div>
          <div>
            <h3 className="font-display text-base font-semibold text-slate-100">
              Hero Arsenals
            </h3>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-400">
              Archer unleashes elemental bow skills, Gunner fires 30-round bursts with heavy explosives, Swordman holds the frontline with 5 blade arts, and Monk stands untargetable atop the wall to heal, shield, and buff allies.
            </p>
          </div>
        </section>
      </main>

      <SettingsModal
        isOpen={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        onApply={handleApplySettings}
        onSetAsDefault={handleSetAsDefaultSettings}
        onReset={handleResetSettings}
        onResetFactory={handleResetFactorySettings}
      />
    </div>
  );
}
