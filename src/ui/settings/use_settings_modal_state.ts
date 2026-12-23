import { useEffect, useState, type ChangeEvent } from 'react';
import type { CastleConfig, CastleUpgradeConfig, CastleUpgradeId } from '../../shared/castle_types';
import type { MercenaryBaseStats, MercenaryConfig, MercenaryKind } from '../../shared/mercenary_types';
import { cloneArmorDamageMatrix } from '../../shared/damage_matrix';
import {
  getRuntimeConfigSnapshot,
  hasCustomDefaultConfig,
  parseImportedRuntimeConfig,
  type HeroSkillConfig,
  type HeroStatsConfig,
  type PersonalPassiveConfig,
  type ProjectileStatConfig,
  type RuntimeGameConfig,
  type SkillAudioConfig,
  type TeamPassiveConfig,
} from '../../shared/runtime_config';
import type { ArmorType, BossKind, DamageType, PersonalPassiveId, RegularEnemyKind, TeamPassiveId } from '../../shared/types';
import { applyHeroFieldDraft, applyProjectileFieldDraft, applySkillFieldDraft, type HeroConfigKey } from './settings_draft_updaters';
import type { SettingsNotice } from './settings_footer_section';

export type SettingsTab = 'gameplay' | 'castle' | 'mercenaries' | 'main' | 'skills' | 'passives' | 'monsters' | 'boss';

export function useSettingsModalState(isOpen: boolean) {
  const [tab, setTab] = useState<SettingsTab>('gameplay');
  const [draft, setDraft] = useState<RuntimeGameConfig>(() => getRuntimeConfigSnapshot());
  const [customDefaultActive, setCustomDefaultActive] = useState<boolean>(() => hasCustomDefaultConfig());
  const [notice, setNotice] = useState<SettingsNotice | null>(null);

  useEffect(() => {
    if (isOpen) {
      setDraft(getRuntimeConfigSnapshot());
      setCustomDefaultActive(hasCustomDefaultConfig());
      setNotice(null);
    }
  }, [isOpen]);

  const handleSaveToComputer = () => {
    try {
      const blob = new Blob([JSON.stringify(draft, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = 'silver-horn-settings.json';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      setNotice({ text: 'Đã tải file silver-horn-settings.json về máy.', tone: 'info' });
    } catch {
      setNotice({ text: 'Không thể xuất file cấu hình.', tone: 'error' });
    }
  };

  const handleLoadFromComputer = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    try {
      const imported = parseImportedRuntimeConfig(await file.text());
      setDraft(imported);
      setNotice({ text: `Đã nạp file "${file.name}". Nhấn "Đặt làm mặc định" hoặc "Lưu & Áp dụng".`, tone: 'info' });
    } catch (err) {
      setNotice({ text: err instanceof Error ? err.message : 'Không thể đọc file JSON.', tone: 'error' });
    }
  };

  return {
    tab, setTab, draft, setDraft, customDefaultActive, setCustomDefaultActive, notice, setNotice,
    handleSaveToComputer, handleLoadFromComputer,
    updateHeroField: (k: HeroConfigKey, p: Partial<HeroStatsConfig>) => setDraft((d) => applyHeroFieldDraft(d, k, p)),
    updateSkillField: (k: HeroConfigKey, sk: string, p: Partial<HeroSkillConfig>) => setDraft((d) => applySkillFieldDraft(d, k, sk, p)),
    updateProjectileField: (pk: keyof RuntimeGameConfig['projectiles'], p: Partial<ProjectileStatConfig>) => setDraft((d) => applyProjectileFieldDraft(d, pk, p)),
    updateTeamPassiveField: (id: TeamPassiveId, p: Partial<TeamPassiveConfig>) =>
      setDraft((d) => ({ ...d, passives: { ...d.passives, team: { ...d.passives.team, [id]: { ...d.passives.team[id], ...p } } } })),
    updatePersonalPassiveField: (id: PersonalPassiveId, p: Partial<PersonalPassiveConfig>) =>
      setDraft((d) => ({ ...d, passives: { ...d.passives, personal: { ...d.passives.personal, [id]: { ...d.passives.personal[id], ...p } } } })),
    updateMonsterField: (k: RegularEnemyKind, p: Partial<RuntimeGameConfig['monsters'][RegularEnemyKind]>) =>
      setDraft((d) => ({ ...d, monsters: { ...d.monsters, [k]: { ...d.monsters[k], ...p } } })),
    updateBossField: (k: BossKind, p: Partial<RuntimeGameConfig['bosses'][BossKind]>) =>
      setDraft((d) => ({ ...d, bosses: { ...d.bosses, [k]: { ...d.bosses[k], ...p } } })),
    updateProgressionField: (p: Partial<RuntimeGameConfig['progression']>) =>
      setDraft((d) => ({ ...d, progression: { ...d.progression, ...p } })),
    updateCastleField: (p: Partial<CastleConfig>) =>
      setDraft((d) => ({ ...d, castle: { ...d.castle, ...p } })),
    updateCastleUpgradeField: (id: CastleUpgradeId, p: Partial<CastleUpgradeConfig>) =>
      setDraft((d) => ({ ...d, castle: { ...d.castle, upgrades: { ...d.castle.upgrades, [id]: { ...d.castle.upgrades[id], ...p } } } })),
    updateVictoryAudio: (next: SkillAudioConfig) =>
      setDraft((d) => ({ ...d, castle: { ...d.castle, victoryAudio: next } })),
    updateMercGlobalField: (p: Partial<MercenaryConfig>) =>
      setDraft((d) => ({ ...d, mercenaries: { ...d.mercenaries, ...p } })),
    updateMercUnitField: (k: MercenaryKind, p: Partial<MercenaryBaseStats>) =>
      setDraft((d) => ({ ...d, mercenaries: { ...d.mercenaries, units: { ...d.mercenaries.units, [k]: { ...d.mercenaries.units[k], ...p } } } })),
    updateArmorMatrixCell: (dmg: DamageType, armor: ArmorType, mult: number) =>
      setDraft((d) => ({ ...d, armorMatrix: { ...d.armorMatrix, [dmg]: { ...d.armorMatrix[dmg], [armor]: mult } } })),
    resetArmorMatrix: () => setDraft((d) => ({ ...d, armorMatrix: cloneArmorDamageMatrix() })),
  };
}
