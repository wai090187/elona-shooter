import { useEffect, useMemo, useRef, useState, type MouseEvent } from 'react';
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
import { renderArcherPlayer } from './features/player/player_renderer';
import { createSpriteAtlas } from './features/player/sprite_atlas';
import playerStats from './features/player/stats.json';
import { SquadManager, type SlotLayoutEntry } from './features/squad/squad_manager';
import squadStats from './features/squad/stats.json';
import { EventBus } from './shared/event_bus';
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
import { SpriteInspector } from './ui/sprite_inspector';
import { SquadPanel } from './ui/squad_panel';

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const positioningSlotRef = useRef<HeroSlotId | null>(null);
  const atlas = useMemo(() => createSpriteAtlas(), []);
  const gunnerAtlas = useMemo(() => createGunnerAtlas(), []);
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
    cooldowns: Record<string, number>;
  }>({
    id: 'main_archer_1',
    heroClass: 'archer',
    state: 'idle',
    frameIndex: 0,
    totalFrames: 6,
    hp: playerStats.maxHp,
    maxHp: playerStats.maxHp,
    shield: 0,
    maxShield: playerStats.maxHp,
    level: 1,
    exp: 0,
    expToNextLevel: playerStats.expBase ?? 100,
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
    teamPassives: { cook: 1, insurance: 1, rich: 1, heal: 1, shield: 1 },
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
  const [selectedInspectorClip, setSelectedInspectorClip] = useState<PlayerActionState>('shoot');
  const [totalDefeated, setTotalDefeated] = useState(0);
  const [totalFired, setTotalFired] = useState(0);
  const [autoFire, setAutoFire] = useState(true);
  const [paused, setPaused] = useState(false);
  const [muted, setMuted] = useState(false);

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
      setPlayerUi(payload);
    });
    const unsubSquad = bus.on('squad:updated', syncSquadState);
    const unsubDefeated = bus.on('level:target_defeated', ({ totalDefeated: count }) => {
      setTotalDefeated(count);
    });
    const unsubFired = bus.on('combat:projectile_fired_count', ({ totalFired: count }) => {
      setTotalFired(count);
    });
    const unsubStage = bus.on('level:stage_progress', (progress) => {
      setStageProgress(progress);
    });
    const unsubCurrency = bus.on('economy:currency_updated', (wallet) => {
      setCurrency(wallet);
    });

    let bossShakeTimer = 0;
    let bossFlashColor = '';
    const unsubBossAtk = bus.on('enemy:boss_attacked', ({ kind }) => {
      bossShakeTimer = 0.24;
      bossFlashColor = kind === 'slime_boss' ? 'rgba(249, 115, 22, 0.16)' : 'rgba(34, 211, 238, 0.18)';
    });

    input.attach();
    stage.seedInitialWave();
    squad.emitSquadUpdated();
    engineRef.current = { bus, input, audio, squad, enemies, bosses, combat, stage };

    const loop = new GameLoop((dt) => {
      stage.update(dt);
      enemies.update(dt);
      bosses.update(dt);
      squad.update(dt);
      combat.update(dt);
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

      // Ground slot rings & hero bars
      renderDefenseSlotGuides(
        ctx,
        squad.getSlotLayouts(),
        activeHeroId,
        allHeroSnaps,
        positioningSlotRef.current
      );

      // Render Watchtower hero on top of the upper Watchtower first (or above wall)
      const towerSnap = squad.getTowerSnapshot();
      if (towerSnap) {
        if (towerSnap.heroClass === 'gunner') {
          renderGunnerPlayer(ctx, gunnerAtlas, towerSnap, towerSnap.id === activeHeroId);
        } else {
          renderArcherPlayer(ctx, atlas, towerSnap, towerSnap.id === activeHeroId);
        }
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
        playerStats.spriteScale
      );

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

      renderPopupsAndCrosshair(ctx, stage.getPopups(), aimX, aimY);
      ctx.restore();
    });

    loop.start();

    return () => {
      loop.stop();
      unsubState();
      unsubSquad();
      unsubDefeated();
      unsubFired();
      unsubStage();
      unsubCurrency();
      unsubBossAtk();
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
  }, [atlas, bossAtlas, enemyAtlas, gunnerAtlas]);

  const getCanvasCoords = (event: MouseEvent<HTMLCanvasElement>) => {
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

  const updateCanvasAim = (event: MouseEvent<HTMLCanvasElement>) => {
    const coords = getCanvasCoords(event);
    if (!coords) return;
    engineRef.current?.bus.emit('input:aim', coords);
  };

  const handleCanvasClick = (event: MouseEvent<HTMLCanvasElement>) => {
    const coords = getCanvasCoords(event);
    if (!coords) return;

    // 1. If user is placing a ground teammate's standing position, apply coordinates on right side
    if (positioningSlotId && positioningSlotId !== 'tower') {
      engineRef.current?.bus.emit('squad:set_position', {
        slotId: positioningSlotId,
        x: coords.x,
        y: coords.y,
      });
      setPositioningSlotId(null);
      return;
    }

    // 2. Clicking directly on a deployed hero selects/focuses that hero
    const clickedHero = engineRef.current?.squad
      .getAllSnapshots()
      .find((h) => Math.abs(coords.x - h.x) <= 28 && coords.y >= h.y - 72 && coords.y <= h.y + 14);
    if (clickedHero) {
      engineRef.current?.bus.emit('squad:select_hero', { heroId: clickedHero.id });
      return;
    }

    // 3. Otherwise aim & fire focused hero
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

  const handleTogglePause = () => {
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
    setPaused(false);
    engineRef.current?.bus.emit('input:toggle_pause', { paused: false });
    engineRef.current?.bus.emit('level:set_map', { mapNumber });
  };

  const handleReviveOrReset = () => {
    setPaused(false);
    engineRef.current?.bus.emit('input:toggle_pause', { paused: false });
    if (playerUi.hp <= 0) {
      engineRef.current?.squad.reviveAll();
      engineRef.current?.stage.startMap(stageProgress.mapNumber);
      return;
    }
    engineRef.current?.squad.resetAll();
    engineRef.current?.stage.resetLane();
    setTotalDefeated(0);
    setTotalFired(0);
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

          <div className="flex items-center shrink-0">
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
            state={playerUi.state}
            frameIndex={playerUi.frameIndex}
            totalFrames={playerUi.totalFrames}
            totalDefeated={totalDefeated}
            totalFired={totalFired}
            stageProgress={stageProgress}
            currency={currency}
            autoFire={autoFire}
            paused={paused}
            muted={muted}
            onSelectMap={handleSelectMap}
            onToggleAutoFire={handleToggleAutoFire}
            onTogglePause={handleTogglePause}
            onToggleMute={handleToggleMute}
            onReviveOrReset={handleReviveOrReset}
          />

          <div className="relative w-full bg-slate-950">
            <canvas
              ref={canvasRef}
              width={levelStats.width}
              height={levelStats.height}
              onMouseMove={updateCanvasAim}
              onClick={handleCanvasClick}
              className="block h-auto w-full cursor-crosshair select-none"
            />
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
              Watchtower & Squad Controls
            </h3>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-400">
              Click any deployed Archer or Gunner on the canvas (or in Squad & Passives) to focus their 1–5 skills. Assign up to 1 hero on the upper Watchtower for anti-air diagonal fire and up to 4 ground teammates below.
            </p>
          </div>
          <div>
            <h3 className="font-display text-base font-semibold text-slate-100">
              Archer & Gunner Arsenals
            </h3>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-400">
              Archer unleashes elemental bow skills, while Gunner fires 30-round rapid bursts (2s reload) with Recoil Piercer, Long Bazooka, Knockback Shotgun, DOT Flamethrower, and 3x 1s Timed Grenades.
            </p>
          </div>
        </section>
      </main>
    </div>
  );
}
