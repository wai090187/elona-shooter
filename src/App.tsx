import { useCallback, useEffect, useRef, useState } from 'react';
import { useAutoTestRunner } from './core/use_auto_test_runner'; import { useEngineActions } from './core/use_engine_actions';
import { useGameEngine } from './core/use_game_engine'; import { useSaveSlots } from './core/use_save_slots';
import type { HeroSlotId } from './shared/types';
import { AppHeader } from './ui/app_header'; import { AppModals } from './ui/app_modals';
import { ControlsGuideSection } from './ui/controls_guide_section'; import { DefenseArenaSection } from './ui/defense_arena_section';
import { SpriteInspector } from './ui/sprite_inspector'; import { SquadPanel } from './ui/squad_panel';
import { useCanvasInteraction } from './ui/use_canvas_interaction'; import { useSkillOfferModal } from './ui/use_skill_offer_modal';

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const positioningSlotRef = useRef<HeroSlotId | null>(null);
  const defeatHandlerRef = useRef<() => void>(() => {});
  const onAutoPauseDefeat = useCallback(() => defeatHandlerRef.current(), []);

  const { atlases, engineRef, playerUi, squadUi, stageProgress, currency, castleUi, castleState, mercState, mapClearState, setMapClearState } =
    useGameEngine(canvasRef, positioningSlotRef, onAutoPauseDefeat);

  const actions = useEngineActions(engineRef, playerUi, stageProgress.mapNumber);
  defeatHandlerRef.current = actions.markDefeated;

  const canvasInteraction = useCanvasInteraction(canvasRef, engineRef, playerUi, actions.handleTriggerAction);

  useEffect(() => {
    positioningSlotRef.current = canvasInteraction.positioningSlotId;
  }, [canvasInteraction.positioningSlotId]);

  const [settingsOpen, setSettingsOpen] = useState(false);
  const [damageSummaryOpen, setDamageSummaryOpen] = useState(false);
  const [castleSession, setCastleSession] = useState<{ nextMapNumber: number; completedAllMaps: boolean } | null>(null);
  const skillModal = useSkillOfferModal(
    squadUi.pendingSkillOffers,
    (offerId, optionId) => engineRef.current?.bus.emit('squad:buy_level_skill_offer', { offerId, optionId }),
    (offerId) => engineRef.current?.bus.emit('squad:dismiss_level_skill_offer', { offerId })
  );
  useAutoTestRunner({
    engineRef, squadUi, activeHeroClass: playerUi.heroClass, totalCopper: currency.totalCopper,
    mapClearState, castleSession, isDefeated: actions.isDefeated, setMapClearState, setCastleSession,
  });
  const saveSlots = useSaveSlots({
    engineRef, setMapClearState,
    clearOverlaysOnLoad: () => { setCastleSession(null); setSettingsOpen(false); setDamageSummaryOpen(false); },
    onAfterLoadResume: actions.clearDefeatedAndResume,
  });

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <AppHeader
        onQuickSave={saveSlots.handleQuickSave} onOpenSaveLoad={saveSlots.openSaveModal} saveStatusMessage={saveSlots.statusMessage}
        onOpenDamageSummary={() => setDamageSummaryOpen(true)} onOpenSettings={() => setSettingsOpen(true)} onFireWeapon={() => actions.handleTriggerAction('shoot')}
      />

      <main className="mx-auto flex max-w-6xl flex-col gap-8 px-6 py-8">
        <DefenseArenaSection
          canvasRef={canvasRef}
          playerUi={playerUi}
          castleUi={castleUi}
          stageProgress={stageProgress}
          currency={currency}
          autoFire={actions.autoFire}
          noCooldown={actions.noCooldown}
          paused={actions.paused}
          muted={actions.muted}
          speedMultiplier={actions.speedMultiplier}
          isDefeated={actions.isDefeated}
          isDraggingHero={canvasInteraction.isDraggingHero}
          isHoveringHero={canvasInteraction.isHoveringHero}
          activeHeroOfferCount={skillModal.countForHero(squadUi.activeHeroId)}
          onOpenActiveHeroOffer={() => skillModal.openForHero(squadUi.activeHeroId)}
          onSelectMap={actions.handleSelectMap}
          onToggleAutoFire={actions.handleToggleAutoFire}
          onToggleNoCooldown={actions.handleToggleNoCooldown}
          onTogglePause={actions.handleTogglePause}
          onSelectSpeed={actions.handleSelectSpeed}
          onToggleMute={actions.handleToggleMute}
          onReviveOrReset={actions.handleReviveOrReset}
          onTriggerAction={actions.handleTriggerAction}
          onPointerDown={canvasInteraction.handlePointerDown}
          onPointerMove={canvasInteraction.handlePointerMove}
          onPointerUp={canvasInteraction.finishDrag}
          onPointerCancel={canvasInteraction.finishDrag}
          onClick={canvasInteraction.handleClick}
        />

        <div id="squad-passives">
          <SquadPanel
            heroes={squadUi.heroes}
            slots={squadUi.slots}
            activeHeroId={squadUi.activeHeroId}
            positioningSlotId={canvasInteraction.positioningSlotId}
            unlockedHeroes={squadUi.unlockedHeroes}
            teamPassives={squadUi.teamPassives}
            nightsCleared={squadUi.nightsCleared}
            expMultiplier={squadUi.expMultiplier}
            coinMultiplier={squadUi.coinMultiplier}
            totalCopper={currency.totalCopper}
            pendingSkillOffers={squadUi.pendingSkillOffers}
            onTierUpgradeSound={() => engineRef.current?.audio.playCelebrationSound('tier_unlock')}
            onOpenLevelUpOffer={skillModal.openForHero}
            onSelectHero={(heroId) => engineRef.current?.bus.emit('squad:select_hero', { heroId })}
            onSetSlot={(slotId, heroClass) => engineRef.current?.bus.emit('squad:set_slot', { slotId, heroClass })}
            onStartPositioning={(slotId) => canvasInteraction.setPositioningSlotId(slotId)}
            onNudgePosition={(slotId, dx, dy) => {
              const slot = squadUi.slots.find((s) => s.slotId === slotId);
              if (slot) engineRef.current?.bus.emit('squad:set_position', { slotId, x: slot.x + dx, y: slot.y + dy });
            }}
            onUpgradeTeamPassive={(passiveId) => engineRef.current?.bus.emit('squad:upgrade_team_passive', { passiveId })}
            onUpgradePersonalPassive={(heroId, passiveId) => engineRef.current?.bus.emit('squad:upgrade_personal_passive', { heroId, passiveId })}
            onToggleHeroSkill={(heroId, skillKey, enabled) => engineRef.current?.bus.emit('squad:toggle_hero_skill', { heroId, skillKey, enabled })}
            onUnlockHeroSkills={(heroId) => engineRef.current?.bus.emit('squad:unlock_hero_skills', { heroId })}
            mercCount={mercState.hired.length} mercMaxHired={mercState.maxHired}
            onCheatAddMerc={(kind) => engineRef.current?.bus.emit('mercenary:cheat_add', { kind })}
            onCheatMaxMercSlots={() => engineRef.current?.bus.emit('mercenary:cheat_max_slots', {})}
          />
        </div>

        <SpriteInspector
          heroClass={playerUi.heroClass}
          atlas={atlases.archer} gunnerAtlas={atlases.gunner} swordmanAtlas={atlases.swordman}
          paladinAtlas={atlases.paladin} monkAtlas={atlases.monk} mageAtlas={atlases.mage}
          selectedClip={actions.selectedInspectorClip}
          currentFrameIndex={playerUi.state === actions.selectedInspectorClip ? playerUi.frameIndex : -1}
          onSelectClip={actions.handleSelectInspectorClip}
          onSelectFrame={actions.handleSelectInspectorFrame}
        />

        <ControlsGuideSection />
      </main>

      <AppModals
        engineRef={engineRef} settingsOpen={settingsOpen} onCloseSettings={() => setSettingsOpen(false)}
        damageSummaryOpen={damageSummaryOpen} onCloseDamageSummary={() => setDamageSummaryOpen(false)}
        mapClearState={mapClearState}
        onContinueToCastle={() => {
          if (!mapClearState) return;
          setCastleSession({ nextMapNumber: mapClearState.nextMapNumber, completedAllMaps: mapClearState.completedAllMaps });
          setMapClearState(null);
        }}
        castleOpen={Boolean(castleSession)} castleNextMapNumber={castleSession?.nextMapNumber ?? stageProgress.mapNumber + 1}
        castleCompletedAllMaps={Boolean(castleSession?.completedAllMaps)} castleState={castleState} mercState={mercState} mercenaryAtlas={atlases.mercenary} castleUi={castleUi}
        onCloseCastleAndContinue={() => {
          const session = castleSession; setCastleSession(null);
          if (session && !session.completedAllMaps) engineRef.current?.bus.emit('castle:continue_next_map', { nextMapNumber: session.nextMapNumber });
        }}
        actions={actions} skillModal={skillModal} saveSlots={saveSlots} totalCopper={currency.totalCopper}
      />
    </div>
  );
}
