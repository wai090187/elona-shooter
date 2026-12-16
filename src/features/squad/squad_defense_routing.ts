import squadStats from './stats.json';
import levelStats from '../levels/stats.json';
import type { EventBus } from '../../shared/event_bus';
import { runtimeConfig } from '../../shared/runtime_config';
import type { DamageType, HeroSlotId } from '../../shared/types';
import {
  GROUND_SLOT_IDS,
  LANE_SLOT_IDS,
  isMeleeHeroClass,
  type HeroController,
} from './squad_slots';

export function nearestGroundRowIndex(y: number): number {
  const rowYs = GROUND_SLOT_IDS.map(
    (id) => (squadStats.slots as Record<HeroSlotId, { y: number }>)[id].y
  );
  let bestIdx = 0;
  let bestDist = Infinity;
  for (let i = 0; i < rowYs.length; i++) {
    const dist = Math.abs(y - rowYs[i]);
    if (dist < bestDist) {
      bestDist = dist;
      bestIdx = i;
    }
  }
  return bestIdx;
}

export function findGroundLaneDefender(
  heroes: ReadonlyMap<HeroSlotId, HeroController>,
  laneY: number
): HeroController | null {
  const rowIndex = nearestGroundRowIndex(laneY);
  const canonicalSlot = GROUND_SLOT_IDS[rowIndex];
  const candidates: Array<{ hero: HeroController; x: number; dy: number; isCanonical: boolean }> =
    [];

  for (const slotId of LANE_SLOT_IDS) {
    const hero = heroes.get(slotId);
    if (!hero || !hero.isAlive()) continue;
    const snap = hero.getSnapshot();
    const maxRangeY = isMeleeHeroClass(hero.heroClass) ? 46 : 38;
    const dy = Math.abs(snap.groundY - laneY);
    if (dy <= maxRangeY || nearestGroundRowIndex(snap.groundY) === rowIndex) {
      candidates.push({
        hero,
        x: snap.x,
        dy,
        isCanonical: slotId === canonicalSlot,
      });
    }
  }

  if (candidates.length === 0) return null;
  candidates.sort((a, b) => {
    if (Math.abs(a.x - b.x) > 12) return a.x - b.x;
    if (Math.abs(a.dy - b.dy) > 4) return a.dy - b.dy;
    if (a.isCanonical !== b.isCanonical) return a.isCanonical ? -1 : 1;
    return 0;
  });
  return candidates[0].hero;
}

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

export function routeEnemyAttack(params: {
  bus: EventBus;
  heroes: ReadonlyMap<HeroSlotId, HeroController>;
  slotPositions: ReadonlyMap<HeroSlotId, { x: number; y: number }>;
  getHeroById: (heroId: string) => HeroController | undefined;
  castleHp: number;
  castleMaxHp: number;
  insuranceRank: number;
  payload: {
    damage: number;
    damageType?: DamageType;
    isFlying?: boolean;
    attackerY?: number;
    attackerX?: number;
    targetHeroId?: string;
    hitsWall?: boolean;
  };
  onHeroDamaged: () => void;
  onCastleDamaged: (nextHp: number) => void;
}): void {
  const {
    bus,
    heroes,
    slotPositions,
    getHeroById,
    castleHp,
    castleMaxHp,
    insuranceRank,
    payload,
    onHeroDamaged,
    onCastleDamaged,
  } = params;
  const { damage, damageType = 'slash', isFlying, attackerY, targetHeroId, hitsWall } = payload;
  if (castleHp <= 0 || damage <= 0) return;

  const wallX = levelStats.barricadeX - 8;
  const applyCastle = (wx: number, wy: number) => {
    const nextHp = damageCastle({
      bus,
      castleHp,
      castleMaxHp,
      insuranceRank,
      damage,
      x: wx,
      y: wy,
    });
    onCastleDamaged(nextHp);
  };

  if (hitsWall) {
    const wallY =
      typeof attackerY === 'number'
        ? attackerY - (isFlying ? 110 : 24)
        : levelStats.groundY - 24;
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
      const towerPos = slotPositions.get('tower') ?? {
        x: squadStats.slots.tower.x,
        y: squadStats.slots.tower.y,
      };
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
    const rowIndex = nearestGroundRowIndex(laneY);
    const rowY = (squadStats.slots as Record<HeroSlotId, { y: number }>)[
      GROUND_SLOT_IDS[rowIndex]
    ].y;
    applyCastle(wallX, rowY - 24);
  }
}
