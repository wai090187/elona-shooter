import type { MouseEvent, PointerEvent, RefObject } from 'react';
import type { PlayerUiState } from '../core/engine_types';
import levelStats from '../features/levels/stats.json';
import type { PendingSkillOffer } from '../shared/progression';
import type { GameSpeedMultiplier, PlayerActionState } from '../shared/types';
import { ActionBar } from './action_bar';
import { ArenaDefeatOverlay } from './arena_defeat_overlay';
import { GameHud, type CurrencyUi, type StageProgressUi } from './hud';
import { SkillOfferBanner } from './skill_offer_banner';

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
  speedMultiplier: GameSpeedMultiplier;
  isDefeated: boolean;
  isDraggingHero: boolean;
  isHoveringHero: boolean;
  pendingSkillOffers: readonly PendingSkillOffer[];
  onBuySkillOffer: (offerId: string, optionId: string) => void;
  onDismissSkillOffer: (offerId: string) => void;
  onSelectMap: (mapNumber: number) => void;
  onToggleAutoFire: () => void;
  onToggleNoCooldown: () => void;
  onTogglePause: () => void;
  onSelectSpeed: (speed: GameSpeedMultiplier) => void;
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
  canvasRef, playerUi, castleUi, stageProgress, currency,
  autoFire, noCooldown, paused, muted, speedMultiplier,
  isDefeated, isDraggingHero, isHoveringHero, pendingSkillOffers,
  onBuySkillOffer, onDismissSkillOffer, onSelectMap,
  onToggleAutoFire, onToggleNoCooldown, onTogglePause, onSelectSpeed,
  onToggleMute, onReviveOrReset, onTriggerAction,
  onPointerDown, onPointerMove, onPointerUp, onPointerCancel, onClick,
}: DefenseArenaSectionProps) {
  return (
    <section id="defense-arena" className="overflow-hidden rounded-lg border border-slate-800 bg-slate-900">
      <GameHud
        heroClass={playerUi.heroClass} hp={playerUi.hp} maxHp={playerUi.maxHp} shield={playerUi.shield}
        level={playerUi.level} exp={playerUi.exp} expToNextLevel={playerUi.expToNextLevel}
        ammo={playerUi.ammo} maxAmmo={playerUi.maxAmmo} reloadRemaining={playerUi.reloadRemaining}
        damageBuffPercent={playerUi.damageBuffPercent} damageBuffRemaining={playerUi.damageBuffRemaining}
        shieldBuffRemaining={playerUi.shieldBuffRemaining} healBuffRemaining={playerUi.healBuffRemaining}
        healBuffPerSec={playerUi.healBuffPerSec} damageReductionPercent={playerUi.damageReductionPercent}
        damageReductionRemaining={playerUi.damageReductionRemaining} invulnerableRemaining={playerUi.invulnerableRemaining}
        castleHp={castleUi.hp} castleMaxHp={castleUi.maxHp} stageProgress={stageProgress} currency={currency}
        autoFire={autoFire} noCooldown={noCooldown} paused={paused} muted={muted} speedMultiplier={speedMultiplier}
        onSelectMap={onSelectMap} onToggleAutoFire={onToggleAutoFire} onToggleNoCooldown={onToggleNoCooldown}
        onTogglePause={onTogglePause} onSelectSpeed={onSelectSpeed} onToggleMute={onToggleMute}
        onReviveOrReset={onReviveOrReset}
      />

      <div className="relative w-full bg-slate-950">
        <canvas
          ref={canvasRef} width={levelStats.width} height={levelStats.height}
          onPointerDown={onPointerDown} onPointerMove={onPointerMove}
          onPointerUp={onPointerUp} onPointerCancel={onPointerCancel} onClick={onClick}
          className={`block h-auto w-full select-none ${isDraggingHero ? 'cursor-grabbing' : isHoveringHero ? 'cursor-grab' : 'cursor-crosshair'}`}
        />
        {isDefeated && <ArenaDefeatOverlay onReviveOrReset={onReviveOrReset} />}
      </div>

      <SkillOfferBanner
        offers={pendingSkillOffers} totalCopper={currency.totalCopper}
        onBuyOption={onBuySkillOffer} onDismissOffer={onDismissSkillOffer}
      />

      <ActionBar
        heroClass={playerUi.heroClass} heroLevel={playerUi.level} activeState={playerUi.state}
        cooldowns={playerUi.cooldowns} ammo={playerUi.ammo} maxAmmo={playerUi.maxAmmo}
        reloadRemaining={playerUi.reloadRemaining} disabledSkills={playerUi.disabledSkills}
        skillLevels={playerUi.skillLevels} onTriggerAction={onTriggerAction}
      />
    </section>
  );
}
