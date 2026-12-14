import { useEffect, useState, type ChangeEvent } from 'react';
import { cloneArmorDamageMatrix } from '../shared/damage_matrix';
import {
  getRuntimeConfigSnapshot,
  hasCustomDefaultConfig,
  parseImportedRuntimeConfig,
  type HeroSkillConfig,
  type HeroStatsConfig,
  type PersonalPassiveConfig,
  type ProjectileStatConfig,
  type RuntimeGameConfig,
  type TeamPassiveConfig,
} from '../shared/runtime_config';
import type {
  ArmorType,
  BossKind,
  DamageType,
  PersonalPassiveId,
  RegularEnemyKind,
  TeamPassiveId,
} from '../shared/types';
import { BossMapTab } from './settings/boss_map_tab';
import { GameplayTab } from './settings/gameplay_tab';
import { MainHeroesTab } from './settings/main_heroes_tab';
import { MonstersTab } from './settings/monsters_tab';
import { PassivesTab } from './settings/passives_tab';
import { SettingsFooterSection, type SettingsNotice } from './settings/settings_footer_section';
import { SkillsTab } from './settings/skills_tab';

type SettingsTab = 'gameplay' | 'main' | 'skills' | 'passives' | 'monsters' | 'boss';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  onApply: (next: RuntimeGameConfig) => void;
  onSetAsDefault: (next: RuntimeGameConfig) => RuntimeGameConfig;
  onReset: () => RuntimeGameConfig;
  onResetFactory: () => RuntimeGameConfig;
}

const TAB_ITEMS: readonly { id: SettingsTab; label: string }[] = [
  { id: 'gameplay', label: 'Gameplay' },
  { id: 'main', label: 'Main Heroes' },
  { id: 'skills', label: 'Skills & Đạn' },
  { id: 'passives', label: 'Bị động' },
  { id: 'monsters', label: 'Monsters' },
  { id: 'boss', label: 'Boss' },
];

export function SettingsModal({
  isOpen,
  onClose,
  onApply,
  onSetAsDefault,
  onReset,
  onResetFactory,
}: SettingsModalProps) {
  const [tab, setTab] = useState<SettingsTab>('gameplay');
  const [draft, setDraft] = useState<RuntimeGameConfig>(() => getRuntimeConfigSnapshot());
  const [customDefaultActive, setCustomDefaultActive] = useState<boolean>(() =>
    hasCustomDefaultConfig()
  );
  const [notice, setNotice] = useState<SettingsNotice | null>(null);

  useEffect(() => {
    if (isOpen) {
      setDraft(getRuntimeConfigSnapshot());
      setCustomDefaultActive(hasCustomDefaultConfig());
      setNotice(null);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleSaveToComputer = () => {
    try {
      const json = JSON.stringify(draft, null, 2);
      const blob = new Blob([json], { type: 'application/json' });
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
      const text = await file.text();
      const imported = parseImportedRuntimeConfig(text);
      setDraft(imported);
      setNotice({
        text: `Đã nạp file "${file.name}". Nhấn "Đặt làm mặc định" hoặc "Lưu & Áp dụng".`,
        tone: 'info',
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Không thể đọc file JSON.';
      setNotice({ text: message, tone: 'error' });
    }
  };

  const updateHeroField = (
    heroKey: 'archer' | 'gunner' | 'swordman' | 'paladin' | 'monk' | 'mage',
    patch: Partial<HeroStatsConfig>
  ) => {
    setDraft((prev) => {
      const nextHero = { ...prev[heroKey], ...patch };
      let nextProjectiles = prev.projectiles;
      if (typeof patch.normalRange === 'number') {
        if (heroKey === 'archer') {
          const arrow = prev.projectiles.arrow;
          nextProjectiles = {
            ...prev.projectiles,
            arrow: {
              ...arrow,
              maxRange: patch.normalRange,
              ...(arrow.speed > 0
                ? { lifetime: Math.round((patch.normalRange / arrow.speed) * 100) / 100 }
                : {}),
            },
          };
        } else if (heroKey === 'gunner') {
          const bullet = prev.projectiles.bullet;
          nextProjectiles = {
            ...prev.projectiles,
            bullet: {
              ...bullet,
              maxRange: patch.normalRange,
            },
          };
        } else if (heroKey === 'mage') {
          const bolt = prev.projectiles.mage_bolt;
          nextProjectiles = {
            ...prev.projectiles,
            mage_bolt: {
              ...bolt,
              maxRange: patch.normalRange,
              ...(bolt.speed > 0
                ? { lifetime: Math.round((patch.normalRange / bolt.speed) * 100) / 100 }
                : {}),
            },
          };
        }
      }
      return {
        ...prev,
        [heroKey]: nextHero,
        projectiles: nextProjectiles,
      };
    });
  };

  const updateSkillField = (
    heroKey: 'archer' | 'gunner' | 'swordman' | 'paladin' | 'monk' | 'mage',
    skillKey: string,
    patch: Partial<HeroSkillConfig>
  ) => {
    setDraft((prev) => {
      const hero = prev[heroKey];
      const currentSkill = hero.skills[skillKey];
      const nextSkill: HeroSkillConfig = {
        ...currentSkill,
        ...patch,
      };
      nextSkill.damage = Math.max(
        1,
        Math.round((hero.baseDamage * nextSkill.damagePercent) / 100)
      );
      return {
        ...prev,
        [heroKey]: {
          ...hero,
          skills: {
            ...hero.skills,
            [skillKey]: nextSkill,
          },
        },
      };
    });
  };

  const updateTeamPassiveField = (
    passiveId: TeamPassiveId,
    patch: Partial<TeamPassiveConfig>
  ) => {
    setDraft((prev) => ({
      ...prev,
      passives: {
        ...prev.passives,
        team: {
          ...prev.passives.team,
          [passiveId]: {
            ...prev.passives.team[passiveId],
            ...patch,
          },
        },
      },
    }));
  };

  const updatePersonalPassiveField = (
    passiveId: PersonalPassiveId,
    patch: Partial<PersonalPassiveConfig>
  ) => {
    setDraft((prev) => ({
      ...prev,
      passives: {
        ...prev.passives,
        personal: {
          ...prev.passives.personal,
          [passiveId]: {
            ...prev.passives.personal[passiveId],
            ...patch,
          },
        },
      },
    }));
  };

  const updateProjectileField = (
    projKey: keyof RuntimeGameConfig['projectiles'],
    patch: Partial<ProjectileStatConfig>
  ) => {
    setDraft((prev) => {
      const nextProj = {
        ...prev.projectiles[projKey],
        ...patch,
      };
      const syncedRange = nextProj.maxRange;
      return {
        ...prev,
        ...(projKey === 'arrow' && typeof syncedRange === 'number'
          ? { archer: { ...prev.archer, normalRange: syncedRange } }
          : {}),
        ...(projKey === 'bullet' && typeof syncedRange === 'number'
          ? { gunner: { ...prev.gunner, normalRange: syncedRange } }
          : {}),
        ...(projKey === 'mage_bolt' && typeof syncedRange === 'number'
          ? { mage: { ...prev.mage, normalRange: syncedRange } }
          : {}),
        projectiles: {
          ...prev.projectiles,
          [projKey]: nextProj,
        },
      };
    });
  };

  const updateMonsterField = (
    kind: RegularEnemyKind,
    patch: Partial<RuntimeGameConfig['monsters'][RegularEnemyKind]>
  ) => {
    setDraft((prev) => ({
      ...prev,
      monsters: {
        ...prev.monsters,
        [kind]: {
          ...prev.monsters[kind],
          ...patch,
        },
      },
    }));
  };

  const updateBossField = (
    kind: BossKind,
    patch: Partial<RuntimeGameConfig['bosses'][BossKind]>
  ) => {
    setDraft((prev) => ({
      ...prev,
      bosses: {
        ...prev.bosses,
        [kind]: {
          ...prev.bosses[kind],
          ...patch,
        },
      },
    }));
  };

  const updateProgressionField = (patch: Partial<RuntimeGameConfig['progression']>) => {
    setDraft((prev) => ({
      ...prev,
      progression: {
        ...prev.progression,
        ...patch,
      },
    }));
  };

  const updateArmorMatrixCell = (
    damageType: DamageType,
    armorType: ArmorType,
    multiplier: number
  ) => {
    setDraft((prev) => ({
      ...prev,
      armorMatrix: {
        ...prev.armorMatrix,
        [damageType]: {
          ...prev.armorMatrix[damageType],
          [armorType]: multiplier,
        },
      },
    }));
  };

  const resetArmorMatrix = () => {
    setDraft((prev) => ({
      ...prev,
      armorMatrix: cloneArmorDamageMatrix(),
    }));
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Game Settings"
    >
      <div className="flex max-h-[90vh] w-full max-w-5xl flex-col overflow-hidden rounded-xl border border-slate-800 bg-slate-900 shadow-2xl">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 px-5 py-4">
          <div>
            <h2 className="font-display text-base font-bold text-slate-100">
              Cài đặt thông số (Settings)
            </h2>
            <p className="text-xs text-slate-400">
              Chỉnh sửa trực tiếp thông số Main, Skill, Monster, Boss và áp dụng ngay.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-300 transition-colors hover:bg-slate-700 cursor-pointer"
          >
            Đóng
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2 border-b border-slate-800 bg-slate-950/60 px-5 py-2.5">
          {TAB_ITEMS.map((item) => {
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                  active
                    ? 'bg-amber-500 text-slate-950'
                    : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>

        <div className="flex-1 overflow-y-auto p-5">
          {tab === 'gameplay' && (
            <GameplayTab
              draft={draft}
              onUpdateProgression={updateProgressionField}
              onUpdateArmorMatrixCell={updateArmorMatrixCell}
              onResetArmorMatrix={resetArmorMatrix}
            />
          )}

          {tab === 'main' && (
            <MainHeroesTab
              draft={draft}
              onUpdateHero={updateHeroField}
            />
          )}

          {tab === 'skills' && (
            <SkillsTab
              draft={draft}
              onUpdateSkill={updateSkillField}
              onUpdateProjectile={updateProjectileField}
            />
          )}

          {tab === 'passives' && (
            <PassivesTab
              draft={draft}
              onUpdateTeamPassive={updateTeamPassiveField}
              onUpdatePersonalPassive={updatePersonalPassiveField}
            />
          )}

          {tab === 'monsters' && (
            <MonstersTab
              draft={draft}
              onUpdateScaling={setDraft}
              onUpdateMonster={updateMonsterField}
            />
          )}

          {tab === 'boss' && (
            <BossMapTab
              draft={draft}
              onUpdateScaling={setDraft}
              onUpdateBoss={updateBossField}
            />
          )}
        </div>

        <SettingsFooterSection
          notice={notice}
          customDefaultActive={customDefaultActive}
          onSaveToComputer={handleSaveToComputer}
          onLoadFromComputer={handleLoadFromComputer}
          onSetAsDefault={() => {
            const saved = onSetAsDefault(draft);
            setDraft(saved);
            setCustomDefaultActive(true);
            setNotice({
              text: 'Đã chuyển cấu hình hiện tại thành Mặc định (Default) và áp dụng.',
              tone: 'info',
            });
          }}
          onReset={() => {
            const restored = onReset();
            setDraft(restored);
            setNotice({
              text: customDefaultActive
                ? 'Đã khôi phục về cấu hình Mặc định của bạn.'
                : 'Đã khôi phục về mặc định gốc.',
              tone: 'info',
            });
          }}
          onResetFactory={() => {
            const factory = onResetFactory();
            setDraft(factory);
            setCustomDefaultActive(false);
            setNotice({
              text: 'Đã xóa mặc định tùy chỉnh và trở về mặc định gốc.',
              tone: 'info',
            });
          }}
          onClose={onClose}
          onSaveOnly={() => {
            if (document.activeElement instanceof HTMLElement) {
              document.activeElement.blur();
            }
            onApply(draft);
            setNotice({
              text: 'Đã lưu và áp dụng cài đặt.',
              tone: 'info',
            });
          }}
          onApply={() => {
            if (document.activeElement instanceof HTMLElement) {
              document.activeElement.blur();
            }
            onApply(draft);
            onClose();
          }}
        />
      </div>
    </div>
  );
}
