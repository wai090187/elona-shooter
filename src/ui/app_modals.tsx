import type { RefObject } from 'react';
import type { GameEngineInstance, MapClearUiState } from '../core/engine_types';
import type { useEngineActions } from '../core/use_engine_actions';
import type { LoadedMercenaryAtlas } from '../features/mercenaries/mercenary_atlas';
import type { CastleStateSnapshot } from '../shared/castle_types';
import type { MercenaryStateSnapshot } from '../shared/mercenary_types';
import { CastleManagementModal } from './castle/castle_management_modal';
import { MapClearOverlay } from './castle/map_clear_overlay';
import { DamageSummaryModal } from './damage_summary_modal';
import type { useSaveSlots } from '../core/use_save_slots';
import { SaveLoadModal } from './save_load_modal';
import { SettingsModal } from './settings_modal';
import { SkillOfferBanner } from './skill_offer_banner';
import { useDamageReports } from './use_damage_reports';
import type { useSkillOfferModal } from './use_skill_offer_modal';

interface AppModalsProps {
  engineRef: RefObject<GameEngineInstance | null>;
  settingsOpen: boolean;
  onCloseSettings: () => void;
  damageSummaryOpen: boolean;
  onCloseDamageSummary: () => void;
  mapClearState: MapClearUiState | null;
  onContinueToCastle: () => void;
  castleOpen: boolean;
  castleNextMapNumber: number;
  castleCompletedAllMaps: boolean;
  castleState: CastleStateSnapshot;
  mercState: MercenaryStateSnapshot;
  mercenaryAtlas: LoadedMercenaryAtlas;
  castleUi: { hp: number; maxHp: number };
  onCloseCastleAndContinue: () => void;
  actions: ReturnType<typeof useEngineActions>;
  skillModal: ReturnType<typeof useSkillOfferModal>;
  saveSlots: ReturnType<typeof useSaveSlots>;
  totalCopper: number;
}

export function AppModals({
  engineRef,
  settingsOpen,
  onCloseSettings,
  damageSummaryOpen,
  onCloseDamageSummary,
  mapClearState,
  onContinueToCastle,
  castleOpen,
  castleNextMapNumber,
  castleCompletedAllMaps,
  castleState,
  mercState,
  mercenaryAtlas,
  castleUi,
  onCloseCastleAndContinue,
  actions,
  skillModal,
  saveSlots,
  totalCopper,
}: AppModalsProps) {
  const damageSummary = useDamageReports(engineRef, damageSummaryOpen);

  return (
    <>
      <SettingsModal
        isOpen={settingsOpen}
        onClose={onCloseSettings}
        onApply={actions.handleApplySettings}
        onSetAsDefault={actions.handleSetAsDefaultSettings}
        onReset={actions.handleResetSettings}
        onResetFactory={actions.handleResetFactorySettings}
      />

      <DamageSummaryModal
        isOpen={damageSummaryOpen}
        onClose={onCloseDamageSummary}
        {...damageSummary}
      />

      <SaveLoadModal
        isOpen={saveSlots.saveModalOpen}
        slots={saveSlots.slots}
        statusMessage={saveSlots.statusMessage}
        onClose={() => saveSlots.setSaveModalOpen(false)}
        onSaveSlot={saveSlots.handleSaveSlot}
        onLoadSlot={saveSlots.handleLoadSlot}
        onDeleteSlot={saveSlots.handleDeleteSlot}
      />

      <SkillOfferBanner
        offer={skillModal.activeOffer}
        heroOfferCount={skillModal.activeHeroOfferCount}
        totalCopper={totalCopper}
        onBuyOption={skillModal.buyOption}
        onDismissOffer={skillModal.dismissOffer}
        onClose={skillModal.closeModal}
      />

      <MapClearOverlay state={mapClearState} onContinue={onContinueToCastle} />

      <CastleManagementModal
        isOpen={castleOpen}
        nextMapNumber={castleNextMapNumber}
        completedAllMaps={castleCompletedAllMaps}
        castleState={castleState}
        mercState={mercState}
        mercenaryAtlas={mercenaryAtlas}
        castleHp={castleUi.hp}
        castleMaxHp={castleUi.maxHp}
        totalCopper={totalCopper}
        onUpgrade={(upgradeId) => engineRef.current?.bus.emit('castle:upgrade', { upgradeId })}
        onRepairWall={() => engineRef.current?.bus.emit('castle:repair_wall', {})}
        onBuyWeapon={(offerId) => engineRef.current?.bus.emit('castle:buy_weapon', { offerId })}
        onBuyArmor={(offerId) => engineRef.current?.bus.emit('castle:buy_armor', { offerId })}
        onHireMerc={(offerId) => engineRef.current?.bus.emit('mercenary:hire', { offerId })}
        onRebuyMerc={(mercId) => engineRef.current?.bus.emit('mercenary:rebuy', { mercId })}
        onDismissMerc={(mercId) => engineRef.current?.bus.emit('mercenary:dismiss', { mercId })}
        onCheatAddMerc={(kind) => engineRef.current?.bus.emit('mercenary:cheat_add', { kind })}
        onCheatMaxMercSlots={() => engineRef.current?.bus.emit('mercenary:cheat_max_slots', {})}
        onContinueNextMap={onCloseCastleAndContinue}
      />
    </>
  );
}
