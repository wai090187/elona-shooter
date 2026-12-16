import squadStats from './stats.json';
import levelStats from '../levels/stats.json';
import type { EventBus } from '../../shared/event_bus';
import { runtimeConfig } from '../../shared/runtime_config';
import type { DamageType, HeroSlotId } from '../../shared/types';
import { findGroundLaneDefender, nearestGroundRowIndex } from './squad_lane_targeting';
import { GROUND_SLOT_IDS, type HeroController } from './squad_slots';

export function applyHeroDamage(
  bus: EventBus,
  hero: HeroController,
  damage: number,
  damageType: DamageType
): void {
  if (hero.heroClass === 'monk') return;
  const result = hero.takeDamage(damage, damageType);
  if (result.shieldAbsorbed > 0 || result.hpDamage > 0) {
    bus.emit('hero:damaged', {
      heroId: hero.id,
      heroClass: hero.heroClass,
      slotId: hero.slotId,
      damageType,
      rawDamage: damage,
      mitigatedDamage: result.mitigatedDamage,
      shieldAbsorbed: result.shieldAbsorbed,
      hpDamage: result.hpDamage,
    });
  }
}

export function damageCastle(params: {
  bus: EventBus;
  castleHp: number;
  castleMaxHp: number;
  insuranceRank: number;
  damage: number;
  x: number;
  y: number;
}): number {
  const { bus, castleHp, castleMaxHp, insuranceRank, damage, x, y } = params;
  if (damage <= 0 || castleHp <= 0) return castleHp;
  const nextCastleHp = Math.max(0, castleHp - damage);
  bus.emit('level:castle_damaged', {
    damage,
    hp: nextCastleHp,
    maxHp: castleMaxHp,
    x,
    y,
  });
  if (insuranceRank > 0) {
    const stepCopper = Math.max(0, runtimeConfig.passives.team.insurance.stepCopper ?? 1);
    const payout = Math.round(insuranceRank * stepCopper);
    if (payout > 0) {
      bus.emit('economy:add_copper', {
        amount: payout,
        reason: 'Insurance',
        x,
        y: y - 34,
      });
    }
  }
  return nextCastleHp;
}

export interface RouteEnemyAttackParams {
  bus: EventBus;
  heroes: ReadonlyMap<HeroSlotId, HeroController>;
  slotPositions: ReadonlyMap<HeroSlotId, { x: number; y: number }>;
  getHeroById: (heroId: string) => HeroController | undefined;
  castleHp: number;
  castleMaxHp: number;
  insuranceRank: number;
  payload: { damage: number; damageType?: DamageType; isFlying?: boolean; attackerY?: number; attackerX?: number; targetHeroId?: string; hitsWall?: boolean };
  onHeroDamaged: () => void;
  onCastleDamaged: (nextHp: number) => void;
}

export function routeEnemyAttack(params: RouteEnemyAttackParams): void {
  const { bus, heroes, slotPositions, getHeroById, castleHp, castleMaxHp, insuranceRank, payload, onHeroDamaged, onCastleDamaged } = params;
  const { damage, damageType = 'slash', isFlying, attackerY, targetHeroId, hitsWall } = payload;
  if (castleHp <= 0 || damage <= 0) return;

  const wallX = levelStats.barricadeX - 8;
  const applyCastle = (wx: number, wy: number) => {
    onCastleDamaged(damageCastle({ bus, castleHp, castleMaxHp, insuranceRank, damage, x: wx, y: wy }));
  };

  if (hitsWall) {
    const wallY = typeof attackerY === 'number' ? attackerY - (isFlying ? 110 : 24) : levelStats.groundY - 24;
    applyCastle(wallX, wallY);
    return;
  }

  if (targetHeroId) {
    const targetHero = getHeroById(targetHeroId);
    if (targetHero && targetHero.isAlive()) {
      applyHeroDamage(bus, targetHero, damage, damageType);
      onHeroDamaged();
      return;
    }
  }

  if (isFlying) {
    const towerHero = heroes.get('tower');
    if (towerHero && towerHero.isAlive()) {
      applyHeroDamage(bus, towerHero, damage, damageType);
      onHeroDamaged();
    } else {
      const towerPos = slotPositions.get('tower') ?? { x: squadStats.slots.tower.x, y: squadStats.slots.tower.y };
      applyCastle(wallX, towerPos.y - 16);
    }
    return;
  }

  const laneY = typeof attackerY === 'number' ? attackerY : squadStats.slots.ground_0.y;
  const defender = findGroundLaneDefender(heroes, laneY);
  if (defender) {
    applyHeroDamage(bus, defender, damage, damageType);
    onHeroDamaged();
  } else {
    const rowY = (squadStats.slots as Record<HeroSlotId, { y: number }>)[GROUND_SLOT_IDS[nearestGroundRowIndex(laneY)]].y;
    applyCastle(wallX, rowY - 24);
  }
}
