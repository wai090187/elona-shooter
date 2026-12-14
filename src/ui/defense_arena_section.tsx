import type { MouseEvent, PointerEvent, RefObject } from 'react';
import type { PlayerUiState } from '../core/engine_types';
import levelStats from '../features/levels/stats.json';
import type { PlayerActionState } from '../shared/types';
import { ActionBar } from './action_bar';
import { GameHud, type CurrencyUi, type StageProgressUi } from './hud';

interface DefenseArenaSectionProps {
  canvasRef: RefObject<HTMLCanvasElement | null>;
  playerUi: PlayerUiState;
  castleUi: { hp: number; maxHp: number };
  stageProgress: StageProgressUi;
  currency: CurrencyUi;
  autoFire: boolean;
  noCooldown: boolean;
  paused: boolean;
  muted: boolean;
  isDefeated: boolean;
  isDraggingHero: boolean;
  isHoveringHero: boolean;
  onSelectMap: (mapNumber: number) => void;
  onToggleAutoFire: () => void;
  onToggleNoCooldown: () => void;
  onTogglePause: () => void;
  onToggleMute: () => void;
  onReviveOrReset: () => void;
  onTriggerAction: (action: PlayerActionState) => void;
  onPointerDown: (event: PointerEvent<HTMLCanvasElement>) => void;
  onPointerMove: (event: PointerEvent<HTMLCanvasElement>) => void;
  onPointerUp: (event: PointerEvent<HTMLCanvasElement>) => void;
  onPointerCancel: (event: PointerEvent<HTMLCanvasElement>) => void;
  onClick: (event: MouseEvent<HTMLCanvasElement>) => void;
}

export function DefenseArenaSection({
  canvasRef,
  playerUi,
  castleUi,
  stageProgress,
  currency,
  autoFire,
  noCooldown,
  paused,
  muted,
  isDefeated,
  isDraggingHero,
  isHoveringHero,
  onSelectMap,
  onToggleAutoFire,
  onToggleNoCooldown,
  onTogglePause,
  onToggleMute,
  onReviveOrReset,
  onTriggerAction,
  onPointerDown,
  onPointerMove,
  onPointerUp,
  onPointerCancel,
  onClick,
}: DefenseArenaSectionProps) {
  return (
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
        damageReductionPercent={playerUi.damageReductionPercent}
        damageReductionRemaining={playerUi.damageReductionRemaining}
        invulnerableRemaining={playerUi.invulnerableRemaining}
        castleHp={castleUi.hp}
        castleMaxHp={castleUi.maxHp}
        stageProgress={stageProgress}
        currency={currency}
        autoFire={autoFire}
        noCooldown={noCooldown}
        paused={paused}
        muted={muted}
        onSelectMap={onSelectMap}
        onToggleAutoFire={onToggleAutoFire}
        onToggleNoCooldown={onToggleNoCooldown}
        onTogglePause={onTogglePause}
        onToggleMute={onToggleMute}
        onReviveOrReset={onReviveOrReset}
      />

      <div className="relative w-full bg-slate-950">
        <canvas
          ref={canvasRef}
          width={levelStats.width}
          height={levelStats.height}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerCancel}
          onClick={onClick}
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
              <h2 className="font-display text-2xl font-bold text-rose-400">THẤT BẠI</h2>
              <p className="text-sm text-slate-300">
                Castle đã hết máu! Tất cả lực lượng đã sụp đổ.
              </p>
              <button
                type="button"
                onClick={onReviveOrReset}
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
        disabledSkills={playerUi.disabledSkills}
        onTriggerAction={onTriggerAction}
      />
    </section>
  );
}
