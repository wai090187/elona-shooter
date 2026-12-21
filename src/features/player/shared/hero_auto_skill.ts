import { runtimeConfig, type HeroSkillConfig } from '../../../shared/runtime_config';
import type { PlayerActionState } from '../../../shared/types';
import type { HeroActorState } from './player_snapshot';

export function computeAutoSkillFailChancePercent(focusRank = 0): number {
  const baseFail = Math.max(
    0,
    Math.min(100, runtimeConfig.progression.autoSkillFailChancePercent ?? 50)
  );
  const step = Math.max(0, runtimeConfig.passives.team.focus?.stepPercent ?? 5);
  return Math.max(0, Math.min(100, baseFail - Math.max(0, focusRank) * step));
}

export function rollAutoSkillMisfire(
  s: HeroActorState,
  skillKey: PlayerActionState,
  skillsCfg: Record<string, HeroSkillConfig>,
  minCooldown = 0,
  rng: () => number = Math.random
): boolean {
  if (s.noCooldown && s.isFocusedHero) return false;
  const failChance = computeAutoSkillFailChancePercent(s.teamFocusRank ?? 0);
  if (failChance <= 0 || rng() * 100 >= failChance) return false;

  const cfg = skillsCfg[skillKey];
  if (cfg) {
    const speedStep = (runtimeConfig.passives.personal.speed.stepPercent ?? 5) / 100;
    const speedMult = 1 + speedStep * (s.personalPassives.speed ?? 0);
    s.cooldowns[skillKey] = Math.max(minCooldown, cfg.cooldown / speedMult);
  }
  return true;
}

export function tryAutoSkillWithFallback(params: {
  s: HeroActorState;
  readySkills: readonly PlayerActionState[];
  skillsCfg: Record<string, HeroSkillConfig>;
  canShoot: boolean;
  onTriggerSkill: (skillKey: PlayerActionState) => void;
  onTriggerShoot: () => void;
  rng?: () => number;
}): void {
  const {
    s,
    readySkills,
    skillsCfg,
    canShoot,
    onTriggerSkill,
    onTriggerShoot,
    rng = Math.random,
  } = params;
  if (readySkills.length > 0) {
    const picked = readySkills[Math.floor(rng() * readySkills.length)];
    if (!rollAutoSkillMisfire(s, picked, skillsCfg, 0, rng)) {
      onTriggerSkill(picked);
      return;
    }
  }
  if (canShoot && s.cooldowns.shoot <= 0) {
    onTriggerShoot();
  }
}
