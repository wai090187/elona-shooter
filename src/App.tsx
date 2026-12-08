import { useEffect, useMemo, useRef, useState, type MouseEvent } from 'react';
import { AudioEngine } from './core/audio';
import { GameLoop } from './core/game_loop';
import { InputController } from './core/input';
import { CombatSystem } from './features/combat/combat';
import { renderCombatProjectiles } from './features/combat/projectile_renderer';
import { createEnemyAtlas } from './features/enemies/enemy_atlas';
import { EnemyManager } from './features/enemies/enemy_manager';
import { renderEnemyActor } from './features/enemies/enemy_renderer';
import { DefenseStage } from './features/levels/defense_stage';
import { renderDefenseStageBackground, renderPopupsAndCrosshair } from './features/levels/stage_renderer';
import levelStats from './features/levels/stats.json';
import { ArcherPlayer } from './features/player/player';
import { renderArcherPlayer } from './features/player/player_renderer';
import { createSpriteAtlas } from './features/player/sprite_atlas';
import playerStats from './features/player/stats.json';
import { EventBus } from './shared/event_bus';
import type { PlayerActionState } from './shared/types';
import { ActionBar } from './ui/action_bar';
import { GameHud } from './ui/hud';
import { SpriteInspector } from './ui/sprite_inspector';

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const atlas = useMemo(() => createSpriteAtlas(), []);
  const enemyAtlas = useMemo(() => createEnemyAtlas(), []);

  const engineRef = useRef<{
    bus: EventBus;
    input: InputController;
    audio: AudioEngine;
    player: ArcherPlayer;
    enemies: EnemyManager;
    combat: CombatSystem;
    stage: DefenseStage;
  } | null>(null);

  const [playerUi, setPlayerUi] = useState<{
    state: PlayerActionState;
    frameIndex: number;
    totalFrames: number;
    hp: number;
    maxHp: number;
    cooldowns: Record<string, number>;
  }>({
    state: 'idle',
    frameIndex: 0,
    totalFrames: 6,
    hp: playerStats.maxHp,
    maxHp: playerStats.maxHp,
    cooldowns: {},
  });

  const [selectedInspectorClip, setSelectedInspectorClip] = useState<PlayerActionState>('shoot');
  const [totalDefeated, setTotalDefeated] = useState(0);
  const [totalFired, setTotalFired] = useState(0);
  const [autoFire, setAutoFire] = useState(true);
  const [paused, setPaused] = useState(false);
  const [muted, setMuted] = useState(false);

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
    const stage = new DefenseStage(bus);
    const combat = new CombatSystem(bus, levelStats.width);
    const player = new ArcherPlayer(
      bus,
      levelStats.width,
      levelStats.playerSpawnY,
      levelStats.playerSpawnX
    );

    stage.seedInitialWave();

    engineRef.current = { bus, input, audio, player, enemies, combat, stage };
    input.attach();

    let bossShakeTimer = 0;
    let bossFlashColor = '';

    const unsubState = bus.on('player:state_changed', (payload) => {
      setPlayerUi(payload);
    });
    const unsubDefeated = bus.on('level:target_defeated', ({ totalDefeated: count }) => {
      setTotalDefeated(count);
    });
    const unsubFired = bus.on('combat:projectile_fired_count', ({ totalFired: count }) => {
      setTotalFired(count);
    });
    const unsubBossAtk = bus.on('enemy:boss_attacked', ({ kind }) => {
      bossShakeTimer = 0.24;
      bossFlashColor = kind === 'slime_boss' ? 'rgba(249, 115, 22, 0.16)' : 'rgba(34, 211, 238, 0.18)';
    });

    const loop = new GameLoop((dt) => {
      stage.update(dt);
      enemies.update(dt);
      player.update(dt);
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

      // Depth-sort all enemies and stationary Archer by ground Y coordinate
      const playerSnap = player.getSnapshot();
      const sortedEnemies = [...enemies.getEnemies()].sort((a, b) => a.y - b.y);
      let playerDrawn = false;
      for (const enemy of sortedEnemies) {
        if (!playerDrawn && enemy.y >= playerSnap.groundY) {
          renderArcherPlayer(ctx, atlas, playerSnap);
          playerDrawn = true;
        }
        renderEnemyActor(ctx, enemyAtlas, enemy);
      }
      if (!playerDrawn) {
        renderArcherPlayer(ctx, atlas, playerSnap);
      }

      renderCombatProjectiles(
        ctx,
        atlas,
        enemyAtlas,
        combat.getProjectiles(),
        combat.getEnemyProjectiles(),
        combat.getEffects(),
        playerStats.spriteScale
      );

      if (bossShakeTimer > 0 && bossFlashColor) {
        ctx.fillStyle = bossFlashColor;
        ctx.globalAlpha = bossShakeTimer / 0.24;
        ctx.fillRect(levelStats.barricadeX - 18, levelStats.laneTopY, 36, levelStats.laneBottomY - levelStats.laneTopY);
        ctx.globalAlpha = 1;
      }

      renderPopupsAndCrosshair(ctx, stage.getPopups(), playerSnap.aimX, playerSnap.aimY);
      ctx.restore();
    });

    loop.start();

    return () => {
      loop.stop();
      unsubState();
      unsubDefeated();
      unsubFired();
      unsubBossAtk();
      input.detach();
      player.dispose();
      enemies.dispose();
      combat.dispose();
      stage.dispose();
      audio.dispose();
      bus.clear();
      engineRef.current = null;
    };
  }, [atlas, enemyAtlas]);

  const updateCanvasAim = (event: MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    const x = (event.clientX - rect.left) * scaleX;
    const y = (event.clientY - rect.top) * scaleY;
    engineRef.current?.bus.emit('input:aim', { x, y });
  };

  const handleCanvasClick = (event: MouseEvent<HTMLCanvasElement>) => {
    updateCanvasAim(event);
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

  const handleReviveOrReset = () => {
    setPaused(false);
    engineRef.current?.bus.emit('input:toggle_pause', { paused: false });
    engineRef.current?.bus.emit('input:revive', {});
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
              Fire Bow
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
            hp={playerUi.hp}
            maxHp={playerUi.maxHp}
            state={playerUi.state}
            frameIndex={playerUi.frameIndex}
            totalFrames={playerUi.totalFrames}
            totalDefeated={totalDefeated}
            totalFired={totalFired}
            autoFire={autoFire}
            paused={paused}
            muted={muted}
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
            activeState={playerUi.state}
            cooldowns={playerUi.cooldowns}
            onTriggerAction={handleTriggerAction}
          />
        </section>

        <SpriteInspector
          atlas={atlas}
          selectedClip={selectedInspectorClip}
          currentFrameIndex={
            playerUi.state === selectedInspectorClip ? playerUi.frameIndex : -1
          }
          onSelectClip={handleSelectInspectorClip}
          onSelectFrame={handleSelectInspectorFrame}
        />

        <section
          id="controls-guide"
          className="grid gap-6 border-t border-slate-800/80 pt-6 md:grid-cols-2"
        >
          <div>
            <h3 className="font-display text-base font-semibold text-slate-100">
              Aiming & Combat Controls
            </h3>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-400">
              Move the cursor across the wide defense corridor to aim anywhere ahead of the barricade, click or press J to shoot along that angle, Q for Quick Shot, Space to jump, and keys 1 through 5 for elemental bow skills.
            </p>
          </div>
          <div>
            <h3 className="font-display text-base font-semibold text-slate-100">
              Enemy Roster
            </h3>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-400">
              Mouse-Pikes dash fastest with light HP, Goblin raiders rush fast, Slimes hold steady, White Bears tank harder, Sky Hawks fly overhead, Stone Monkeys throw rocks, and melee Slime Bosses & Ghost Blade Bosses lead heavy assaults.
            </p>
          </div>
        </section>
      </main>
    </div>
  );
}
