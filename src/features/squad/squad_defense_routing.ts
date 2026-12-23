import squadStats from './stats.json';
import levelStats from '../levels/stats.json';
import type { EventBus } from '../../shared/event_bus';
import { runtimeConfig } from '../../shared/runtime_config';
import type { DamageType, HeroSlotId } from '../../shared/types';
import { applyBurnToHero, applyStunToHero, collectExtraLaneTargets, resolveArmorIgnoredDamage, type HeroBurnDot } from './squad_enemy_effects';
import { findGroundLaneDefender, nearestGroundRowIndex } from './squad_lane_targeting';
import { GROUND_SLOT_IDS, type HeroController } from './squad_slots';

export function applyHeroDamage(bus: EventBus, hero: HeroController, damage: number, damageType: DamageType): void {
  if (hero.heroClass === 'monk') return;
  const res = hero.takeDamage(damage, damageType);
  if (res.dodged) {
    const sum = hero.getSummary();
    bus.emit('combat:dodged', { x: sum.x, y: sum.y - 54, isHero: true, heroId: hero.id });
    return;
  }
  if (res.shieldAbsorbed > 0 || res.hpDamage > 0) {
    bus.emit('hero:damaged', {
      heroId: hero.id, heroClass: hero.heroClass, slotId: hero.slotId, damageType,
      rawDamage: damage, mitigatedDamage: res.mitigatedDamage, shieldAbsorbed: res.shieldAbsorbed, hpDamage: res.hpDamage,
    });
  }
}

export function damageCastle(params: {
  bus: EventBus; castleHp: number; castleMaxHp: number; insuranceRank: number;
  defenderRank?: number; reflectRank?: number; wallDrPercent?: number; attackerId?: number; rng?: () => number;
  damage: number; x: number; y: number;
}): number {
  const { bus, castleHp, castleMaxHp, insuranceRank, defenderRank = 0, reflectRank = 0, wallDrPercent = 0, attackerId, rng = Math.random, damage, x, y } = params;
  if (damage <= 0 || castleHp <= 0) return castleHp;

  if (reflectRank > 0 && typeof attackerId === 'number') {
    const reflectDamage = Math.round(reflectRank * Math.max(0, runtimeConfig.passives.team.reflect?.stepDamage ?? 1));
    if (reflectDamage > 0) bus.emit('combat:wall_reflect_hit', { targetId: attackerId, damage: reflectDamage });
  }

  const defenderChance = Math.min(100, Math.max(0, defenderRank * (runtimeConfig.passives.team.defender?.stepPercent ?? 3)));
  if (defenderChance > 0 && rng() * 100 < defenderChance) {
    bus.emit('level:castle_blocked', { x, y });
    return castleHp;
  }

  const reducedDamage =
    wallDrPercent > 0
      ? Math.max(1, Math.round(damage * (1 - Math.min(95, Math.max(0, wallDrPercent)) / 100)))
      : Math.max(1, Math.round(damage));
  const nextCastleHp = Math.max(0, castleHp - reducedDamage);
  bus.emit('level:castle_damaged', { damage: reducedDamage, hp: nextCastleHp, maxHp: castleMaxHp, x, y });
  if (insuranceRank > 0) {
    const payout = Math.round(insuranceRank * Math.max(0, runtimeConfig.passives.team.insurance.stepCopper ?? 1));
    if (payout > 0) bus.emit('economy:add_copper', { amount: payout, reason: 'Insurance', x, y: y - 34 });
  }
  return nextCastleHp;
}

export interface RouteEnemyAttackParams {
  bus: EventBus;
  heroes: ReadonlyMap<HeroSlotId, HeroController>;
  slotPositions: ReadonlyMap<HeroSlotId, { x: number; y: number }>;
  getHeroById: (heroId: string) => HeroController | undefined;
  stunTimers?: Map<string, number>;
  burnDots?: Map<string, HeroBurnDot>;
  castleHp: number; castleMaxHp: number; insuranceRank: number;
  defenderRank?: number; reflectRank?: number; wallDrPercent?: number; rng?: () => number;
  payload: { attackerId?: number; damage: number; damageType?: DamageType; isFlying?: boolean; attackerY?: number; attackerX?: number; targetHeroId?: string; hitsWall?: boolean; pierceHeroes?: number; splashRadius?: number; ignoresHeavyArmor?: boolean; isReflect?: boolean; stunDuration?: number; dotDps?: number; dotDuration?: number };
  onHeroDamaged: () => void;
  onCastleDamaged: (nextHp: number) => void;
}

export function routeEnemyAttack(params: RouteEnemyAttackParams): void {
  const { bus, heroes, slotPositions, getHeroById, stunTimers, burnDots, castleHp, castleMaxHp, insuranceRank, defenderRank, reflectRank, wallDrPercent, rng, payload, onHeroDamaged, onCastleDamaged } = params;
  const { attackerId, damage, damageType = 'slash', isFlying, attackerY, targetHeroId, hitsWall, pierceHeroes, splashRadius, ignoresHeavyArmor, isReflect, stunDuration, dotDps, dotDuration } = payload;
  if (castleHp <= 0 || damage <= 0) return;

  const wallX = levelStats.barricadeX - 8;
  const applyCastle = (x: number, y: number) => {
    onCastleDamaged(damageCastle({ bus, castleHp, castleMaxHp, insuranceRank, defenderRank, reflectRank, wallDrPercent, attackerId, rng, damage, x, y }));
  };
  const hitHeroGroup = (primary: HeroController) => {
    const targets = [primary, ...collectExtraLaneTargets({ heroes, primary, pierceHeroes, splashRadius })];
    for (const h of targets) {
      applyHeroDamage(bus, h, resolveArmorIgnoredDamage(h, damage, damageType, ignoresHeavyArmor), damageType);
      if (stunTimers && stunDuration) applyStunToHero(bus, h, stunTimers, stunDuration);
      if (burnDots && dotDps && dotDuration) applyBurnToHero(bus, h, burnDots, dotDps, dotDuration);
    }
    onHeroDamaged();
  };

  if (hitsWall) {
    applyCastle(wallX, typeof attackerY === 'number' ? attackerY - (isFlying ? 110 : 24) : levelStats.groundY - 24);
    return;
  }

  if (targetHeroId) {
    if (targetHeroId.startsWith('merc_')) return;
    const targetHero = getHeroById(targetHeroId);
    if (targetHero && targetHero.isAlive()) { hitHeroGroup(targetHero); return; }
    if (isReflect) return;
  }

  if (isFlying) {
    const towerHero = heroes.get('tower');
    if (towerHero && towerHero.isAlive()) { hitHeroGroup(towerHero); }
    else {
      const towerPos = slotPositions.get('tower') ?? { x: squadStats.slots.tower.x, y: squadStats.slots.tower.y };
      applyCastle(wallX, towerPos.y - 16);
    }
    return;
  }

  const laneY = typeof attackerY === 'number' ? attackerY : squadStats.slots.ground_0.y;
  const defender = findGroundLaneDefender(heroes, laneY);
  if (defender) hitHeroGroup(defender);
  else {
    const rowY = (squadStats.slots as Record<HeroSlotId, { y: number }>)[GROUND_SLOT_IDS[nearestGroundRowIndex(laneY)]].y;
    applyCastle(wallX, rowY - 24);
  }
}
