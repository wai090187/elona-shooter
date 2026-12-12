import { DAMAGE_LABELS, DAMAGE_TYPES } from '../../../shared/damage_matrix';
import type {
  HeroSkillConfig,
  ProjectileStatConfig,
  RuntimeGameConfig,
} from '../../../shared/runtime_config';
import { NumberInput, SelectInput, TextInput } from '../settings_inputs';

const DAMAGE_OPTIONS = DAMAGE_TYPES.map((value) => ({ value, label: DAMAGE_LABELS[value] }));

type HeroKey = 'archer' | 'gunner' | 'swordman' | 'monk';

interface SkillCardSectionProps {
  heroKey: HeroKey;
  skillKey: string;
  skill: HeroSkillConfig;
  baseDamage: number;
  projectile: ProjectileStatConfig | undefined;
  onUpdateSkill: (
    heroKey: HeroKey,
    skillKey: string,
    patch: Partial<HeroSkillConfig>
  ) => void;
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

  return (
    <div className="rounded-lg border border-slate-800 bg-slate-900/70 p-3.5">
      <div className="mb-2.5 flex items-center justify-between gap-2 border-b border-slate-800 pb-2">
        <div className="flex items-center gap-2">
          <span className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-amber-300">
            {skill.hotkey}
          </span>
          <span className="text-xs font-semibold text-slate-100">{skill.label}</span>
        </div>
        <span className="font-mono text-[11px] text-emerald-400 tabular-nums">
          {heroKey === 'monk'
            ? `PWR: ${effectiveDmg}`
            : typeof skill.comboHits === 'number' && skill.comboHits > 1
              ? `DMG: ${effectiveDmg} × ${skill.comboHits} = ${effectiveDmg * skill.comboHits}`
              : `DMG: ${effectiveDmg}`}
        </span>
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
        {typeof skill.comboHits === 'number' && (
          <NumberInput
            label="Số nhát chém"
            value={skill.comboHits}
            min={1}
            onChange={(val) =>
              onUpdateSkill(heroKey, skillKey, { comboHits: Math.max(1, Math.round(val)) })
            }
          />
        )}
        {typeof skill.ammoCost === 'number' && (
          <NumberInput
            label="Tiêu hao đạn"
            value={skill.ammoCost}
            min={0}
            onChange={(val) =>
              onUpdateSkill(heroKey, skillKey, { ammoCost: Math.round(val) })
            }
          />
        )}
        {typeof skill.pelletCount === 'number' && (
          <NumberInput
            label={heroKey === 'archer' ? 'Số mũi tên' : 'Số viên đạn'}
            value={skill.pelletCount}
            min={1}
            onChange={(val) =>
              onUpdateSkill(heroKey, skillKey, { pelletCount: Math.round(val) })
            }
          />
        )}
        {typeof skill.dashDistance === 'number' && (
          <NumberInput
            label="Chiều dài Dash (px)"
            value={skill.dashDistance}
            step={8}
            min={0}
            onChange={(val) =>
              onUpdateSkill(heroKey, skillKey, { dashDistance: Math.max(0, Math.round(val)) })
            }
          />
        )}
        {typeof skill.knockbackX === 'number' && (
          <NumberInput
            label="Đẩy lùi (px)"
            value={skill.knockbackX}
            min={0}
            onChange={(val) => onUpdateSkill(heroKey, skillKey, { knockbackX: val })}
          />
        )}
        {typeof skill.dotDps === 'number' && (
          <NumberInput
            label="DOT / giây"
            value={skill.dotDps}
            min={0}
            onChange={(val) => onUpdateSkill(heroKey, skillKey, { dotDps: val })}
          />
        )}
        {typeof skill.dotDuration === 'number' && (
          <NumberInput
            label="Thời gian DOT (s)"
            value={skill.dotDuration}
            step={0.5}
            min={0.5}
            onChange={(val) => onUpdateSkill(heroKey, skillKey, { dotDuration: val })}
          />
        )}
        {typeof skill.grenadeCount === 'number' && (
          <NumberInput
            label="Số lựu đạn"
            value={skill.grenadeCount}
            min={1}
            onChange={(val) =>
              onUpdateSkill(heroKey, skillKey, { grenadeCount: Math.round(val) })
            }
          />
        )}
        {typeof skill.fuseSeconds === 'number' && (
          <NumberInput
            label="Thời gian nổ (s)"
            value={skill.fuseSeconds}
            step={0.1}
            min={0.1}
            onChange={(val) => onUpdateSkill(heroKey, skillKey, { fuseSeconds: val })}
          />
        )}
        {typeof skill.buffPercent === 'number' && (
          <NumberInput
            label="% Buff Dame"
            value={skill.buffPercent}
            step={5}
            min={1}
            onChange={(val) => onUpdateSkill(heroKey, skillKey, { buffPercent: val })}
          />
        )}
        {typeof skill.buffDuration === 'number' && (
          <NumberInput
            label="Thời gian Buff (s)"
            value={skill.buffDuration}
            step={0.5}
            min={1}
            onChange={(val) => onUpdateSkill(heroKey, skillKey, { buffDuration: val })}
          />
        )}
        {typeof skill.slowPercent === 'number' && (
          <NumberInput
            label="% Làm chậm"
            value={skill.slowPercent}
            step={5}
            min={0}
            onChange={(val) =>
              onUpdateSkill(heroKey, skillKey, {
                slowPercent: Math.max(0, Math.min(90, Math.round(val))),
              })
            }
          />
        )}
        {typeof skill.slowDuration === 'number' && (
          <NumberInput
            label="Thời gian chậm (s)"
            value={skill.slowDuration}
            step={0.5}
            min={0.5}
            onChange={(val) => onUpdateSkill(heroKey, skillKey, { slowDuration: val })}
          />
        )}
      </div>

      {projectile && (
        <div className="mt-3 border-t border-slate-800/70 pt-2.5">
          <div className="mb-2 text-[11px] font-medium text-slate-400">
            Đạn ({skill.projectileType})
          </div>
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            <NumberInput
              label="Tốc độ bay"
              value={projectile.speed}
              step={20}
              min={0}
              onChange={(val) => onUpdateProjectile(skill.projectileType, { speed: val })}
            />
            <NumberInput
              label="Xuyên mục tiêu"
              value={skill.projectileType === 'wind_volley' ? 1 : projectile.pierce}
              min={1}
              disabled={skill.projectileType === 'wind_volley'}
              onChange={(val) =>
                onUpdateProjectile(skill.projectileType, {
                  pierce: skill.projectileType === 'wind_volley' ? 1 : Math.round(val),
                })
              }
            />
            <NumberInput
              label="Bán kính trúng"
              value={projectile.hitRadius}
              min={1}
              onChange={(val) =>
                onUpdateProjectile(skill.projectileType, { hitRadius: val })
              }
            />
            {typeof projectile.splashRadius === 'number' ? (
              <NumberInput
                label="Tầm nổ (Splash)"
                value={projectile.splashRadius}
                min={0}
                onChange={(val) =>
                  onUpdateProjectile(skill.projectileType, { splashRadius: val })
                }
              />
            ) : (
              <NumberInput
                label="Tồn tại (s)"
                value={projectile.lifetime}
                step={0.1}
                min={0.1}
                onChange={(val) =>
                  onUpdateProjectile(skill.projectileType, { lifetime: val })
                }
              />
            )}
          </div>
        </div>
      )}
    </div>
  );
}
