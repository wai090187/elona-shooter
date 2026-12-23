import { BossMapTab } from './boss_map_tab';
import { CastleTab } from './castle_tab';
import { GameplayTab } from './gameplay_tab';
import { MainHeroesTab } from './main_heroes_tab';
import { MercenariesSettingsSection } from './mercenaries_section';
import { MonstersTab } from './monsters_tab';
import { PassivesTab } from './passives_tab';
import { SkillsTab } from './skills_tab';
import type { useSettingsModalState } from './use_settings_modal_state';

interface SettingsTabContentProps {
  s: ReturnType<typeof useSettingsModalState>;
}

export function SettingsTabContent({ s }: SettingsTabContentProps) {
  return (
    <div className="flex-1 overflow-y-auto p-5">
      {s.tab === 'gameplay' && (
        <GameplayTab
          draft={s.draft}
          onUpdateProgression={s.updateProgressionField}
          onUpdateArmorMatrixCell={s.updateArmorMatrixCell}
          onResetArmorMatrix={s.resetArmorMatrix}
        />
      )}
      {s.tab === 'castle' && (
        <CastleTab
          castle={s.draft.castle}
          onUpdateCastle={s.updateCastleField}
          onUpdateUpgrade={s.updateCastleUpgradeField}
          onUpdateVictoryAudio={s.updateVictoryAudio}
        />
      )}
      {s.tab === 'mercenaries' && (
        <MercenariesSettingsSection
          mercenaries={s.draft.mercenaries}
          onUpdateGlobal={s.updateMercGlobalField}
          onUpdateUnit={s.updateMercUnitField}
        />
      )}
      {s.tab === 'main' && <MainHeroesTab draft={s.draft} onUpdateHero={s.updateHeroField} />}
      {s.tab === 'skills' && (
        <SkillsTab draft={s.draft} onUpdateSkill={s.updateSkillField} onUpdateProjectile={s.updateProjectileField} />
      )}
      {s.tab === 'passives' && (
        <PassivesTab
          draft={s.draft}
          onUpdateTeamPassive={s.updateTeamPassiveField}
          onUpdatePersonalPassive={s.updatePersonalPassiveField}
        />
      )}
      {s.tab === 'monsters' && (
        <MonstersTab draft={s.draft} onUpdateScaling={s.setDraft} onUpdateMonster={s.updateMonsterField} />
      )}
      {s.tab === 'boss' && (
        <BossMapTab draft={s.draft} onUpdateScaling={s.setDraft} onUpdateBoss={s.updateBossField} />
      )}
    </div>
  );
}
