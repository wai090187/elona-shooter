import { useState } from 'react';
import { ChevronDown, ChevronRight } from 'lucide-react';
import type {
  HeroSkillConfig,
  ProjectileStatConfig,
  RuntimeGameConfig,
} from '../../../shared/runtime_config';
import { NumberInput } from '../settings_inputs';

type HeroKey = 'archer' | 'gunner' | 'swordman' | 'paladin' | 'monk' | 'mage';

interface SkillCardProjectileParamsProps {
  heroKey: HeroKey;
  skill: HeroSkillConfig;
  projectile: ProjectileStatConfig;
  onUpdateProjectile: (
    projKey: keyof RuntimeGameConfig['projectiles'],
    patch: Partial<ProjectileStatConfig>
  ) => void;
}

export function SkillCardProjectileParams({
  heroKey,
  skill,
  projectile,
  onUpdateProjectile,
}: SkillCardProjectileParamsProps) {
  const [expanded, setExpanded] = useState(false);
  const pierceCount = skill.projectileType === 'wind_volley' ? 1 : projectile.pierce;

  return (
    <div className="mt-3 border-t border-slate-800/70 pt-2">
      <button
        type="button"
        onClick={() => setExpanded((prev) => !prev)}
        aria-expanded={expanded}
        className="flex w-full items-center justify-between gap-2 rounded px-1.5 py-1 text-left text-[11px] text-slate-300 transition-colors hover:bg-slate-800/60 cursor-pointer"
      >
        <span className="inline-flex items-center gap-1.5 font-medium text-slate-300">
          {expanded ? <ChevronDown className="h-3.5 w-3.5 text-slate-400" /> : <ChevronRight className="h-3.5 w-3.5 text-slate-400" />}
          Đạn ({skill.projectileType})
        </span>
        <span className="font-mono text-[10px] text-slate-400 tabular-nums">
          Tốc {projectile.speed} · Xuyên {pierceCount} · R {projectile.hitRadius}
        </span>
      </button>
      {expanded && (
        <div className="mt-2 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        <NumberInput
          label="Tốc độ bay"
          value={projectile.speed}
          step={20}
          min={0}
          onChange={(val) =>
            onUpdateProjectile(skill.projectileType, {
              speed: val,
              ...(val > 0 && typeof projectile.maxRange === 'number' && projectile.maxRange > 0
                ? { lifetime: Math.round((projectile.maxRange / val) * 100) / 100 }
                : {}),
            })
          }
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
          onChange={(val) => onUpdateProjectile(skill.projectileType, { hitRadius: val })}
        />
        {typeof projectile.splashRadius === 'number' && (
          <NumberInput
            label="Tầm nổ (Splash)"
            value={projectile.splashRadius}
            min={0}
            onChange={(val) => onUpdateProjectile(skill.projectileType, { splashRadius: val })}
          />
        )}
        {(heroKey === 'archer' || heroKey === 'gunner' || heroKey === 'mage' || typeof projectile.maxRange === 'number') && (
          <NumberInput
            label="Tầm bay xa (px)"
            value={
              projectile.maxRange ??
              (projectile.speed > 0 ? Math.round(projectile.speed * projectile.lifetime) : 1200)
            }
            step={20}
            min={40}
            onChange={(val) => {
              const nextRange = Math.max(40, Math.round(val));
              onUpdateProjectile(skill.projectileType, {
                maxRange: nextRange,
                ...(projectile.speed > 0
                  ? { lifetime: Math.round((nextRange / projectile.speed) * 100) / 100 }
                  : {}),
              });
            }}
          />
        )}
        {typeof projectile.splashRadius !== 'number' && (
          <NumberInput
            label="Tồn tại (s)"
            value={projectile.lifetime}
            step={0.1}
            min={0.1}
            onChange={(val) =>
              onUpdateProjectile(skill.projectileType, {
                lifetime: val,
                ...(projectile.speed > 0 ? { maxRange: Math.max(40, Math.round(projectile.speed * val)) } : {}),
              })
            }
          />
        )}
      </div>
      )}
    </div>
  );
}
