import type { EventBus } from '../../../shared/event_bus';
import { runtimeConfig } from '../../../shared/runtime_config';
import type { HeroClass, PlayerActionState } from '../../../shared/types';
import { applyHeroFlatHeal } from './hero_heal_and_shield';
import type { HeroActorState } from './hero_actor_state';

export function computeHeroLevelPassiveBonus(heroClass: HeroClass, level: number): number {
  const cfg = runtimeConfig[heroClass]?.levelPassive;
  if (!cfg) return 0;
  const maxLevels = Math.max(0, Math.round(cfg.maxLevels ?? 0));
  const perLevel = Math.max(0, Number.isFinite(cfg.perLevel) ? cfg.perLevel : 0);
  const stacks = Math.min(maxLevels, Math.max(0, Math.round(level) - 1));
  return perLevel * stacks;
}

export function doesHeroPassiveApplyToAction(
  heroClass: HeroClass,
  action: PlayerActionState | string
): boolean {
  const cfg = runtimeConfig[heroClass]?.levelPassive;
  if (!cfg) return false;
  if (cfg.kind === 'damage_reduction') return true;
  const scope = cfg.applyScope ?? 'normal';
  return scope === 'all' ? true : action === 'shoot';
}

export function applyHeroLifestealFromDamage(
  bus: EventBus,
  s: HeroActorState,
  action: PlayerActionState | string,
  totalDealtDamage: number
): number {
  if (totalDealtDamage <= 0 || s.hp <= 0 || s.hp >= s.maxHp) return 0;
  if (!doesHeroPassiveApplyToAction(s.heroClass, action)) return 0;
  const pct = computeHeroLevelPassiveBonus(s.heroClass, s.level);
  if (pct <= 0) return 0;

  const pool = (s.lifestealPool ?? 0) + (totalDealtDamage * pct) / 100;
  const wholeHeal = Math.floor(pool);
  s.lifestealPool = pool - wholeHeal;
  if (wholeHeal <= 0) return 0;

  const healed = applyHeroFlatHeal(s, wholeHeal);
  if (healed > 0) {
    bus.emit('monk:heal_tick', { heroId: s.id, x: s.x, y: s.groundY, amount: healed });
  }
  return healed;
}
