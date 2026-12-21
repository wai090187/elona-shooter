import { DAMAGE_LABELS, DAMAGE_TYPES } from '../../../shared/damage_matrix';
import type {
  HeroSkillConfig,
  ProjectileStatConfig,
  RuntimeGameConfig,
} from '../../../shared/runtime_config';
import { NumberInput, SelectInput, TextInput } from '../settings_inputs';
import { SkillAudioSection } from './skill_audio_section';
import { SkillCardExtraParams } from './skill_card_extra_params';
import { SkillCardProjectileParams } from './skill_card_projectile_params';

const DAMAGE_OPTIONS = DAMAGE_TYPES.map((value) => ({ value, label: DAMAGE_LABELS[value] }));

type HeroKey = 'archer' | 'gunner' | 'swordman' | 'paladin' | 'monk' | 'mage';

interface SkillCardSectionProps {
  heroKey: HeroKey;
  skillKey: string;
  skill: HeroSkillConfig;
  baseDamage: number;
  projectile: ProjectileStatConfig | undefined;
  onUpdateSkill: (heroKey: HeroKey, skillKey: string, patch: Partial<HeroSkillConfig>) => void;
  onUpdateProjectile: (
    projKey: keyof RuntimeGameConfig['projectiles'],
    patch: Partial<ProjectileStatConfig>
  ) => void;
}

export function SkillCardSection({
  heroKey,
  skillKey,
  skill,
  baseDamage,
  projectile,
  onUpdateSkill,
  onUpdateProjectile,
}: SkillCardSectionProps) {
  const effectiveDmg = Math.max(1, Math.round((baseDamage * skill.damagePercent) / 100));
  const canToggle = skillKey !== 'shoot';
  const skillEnabled = skill.enabled !== false;

  return (
    <div
      className={`rounded-lg border p-3.5 transition-opacity ${
        skillEnabled
          ? 'border-slate-800 bg-slate-900/70'
          : 'border-slate-800/60 bg-slate-950/60 opacity-75'
      }`}
    >
      <div className="mb-2.5 flex items-center justify-between gap-2 border-b border-slate-800 pb-2">
        <div className="flex items-center gap-2">
          <span className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-amber-300">
            {skill.hotkey}
          </span>
          <span className="text-xs font-semibold text-slate-100">{skill.label}</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="font-mono text-[11px] text-emerald-400 tabular-nums">
            {heroKey === 'monk'
              ? skillKey === 'monk_heal_single'
                ? `Heal (= Dame): ${effectiveDmg}`
                : skillKey === 'monk_shield_single'
                  ? `Shield (= Dame): ${effectiveDmg}`
                  : `PWR: ${effectiveDmg}`
              : typeof skill.comboHits === 'number' && skill.comboHits > 1
                ? `DMG: ${effectiveDmg} × ${skill.comboHits} = ${effectiveDmg * skill.comboHits}`
                : skill.projectileType === 'mage_lightning_strike'
                  ? `DMG: ~${Math.max(1, Math.round(effectiveDmg / 5))} × 5 đợt = ${effectiveDmg}`
                  : `DMG: ${effectiveDmg}`}
          </span>
          {canToggle && (
            <button
              type="button"
              onClick={() => onUpdateSkill(heroKey, skillKey, { enabled: !skillEnabled })}
              className={`rounded px-2 py-0.5 text-[11px] font-semibold transition-colors cursor-pointer ${
                skillEnabled
                  ? 'bg-emerald-500/20 text-emerald-300 hover:bg-emerald-500/30'
                  : 'bg-slate-800 text-slate-400 hover:bg-slate-700'
              }`}
            >
              {skillEnabled ? 'Bật' : 'Tắt'}
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
        <TextInput
          label="Tên skill"
          value={skill.label}
          onChange={(val) => onUpdateSkill(heroKey, skillKey, { label: val })}
        />
        <NumberInput
          label="Cooldown (s)"
          value={skill.cooldown}
          step={0.1}
          min={0.05}
          onChange={(val) => onUpdateSkill(heroKey, skillKey, { cooldown: val })}
        />
        <NumberInput
          label={heroKey === 'monk' ? '% Sức mạnh' : '% Sát thương'}
          value={skill.damagePercent}
          step={10}
          min={1}
          onChange={(val) => onUpdateSkill(heroKey, skillKey, { damagePercent: val })}
        />
        {heroKey !== 'monk' && (
          <SelectInput
            label="Loại sát thương"
            value={skill.damageType ?? 'slash'}
            options={DAMAGE_OPTIONS}
            onChange={(val) => onUpdateSkill(heroKey, skillKey, { damageType: val })}
          />
        )}
        <SkillCardExtraParams
          heroKey={heroKey}
          skillKey={skillKey}
          skill={skill}
          onUpdateSkill={onUpdateSkill}
        />
      </div>

      {projectile && (
        <SkillCardProjectileParams
          heroKey={heroKey}
          skill={skill}
          projectile={projectile}
          onUpdateProjectile={onUpdateProjectile}
        />
      )}

      <SkillAudioSection
        heroKey={heroKey}
        skillKey={skillKey}
        skill={skill}
        onUpdateAudio={(nextAudio) => onUpdateSkill(heroKey, skillKey, { audio: nextAudio })}
      />
    </div>
  );
}
