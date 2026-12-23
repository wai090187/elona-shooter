import { getArmorDamageMultiplier } from '../../shared/damage_matrix';
import type { EventBus } from '../../shared/event_bus';
import { runtimeConfig } from '../../shared/runtime_config';
import type { DamageType, HeroSlotId } from '../../shared/types';
import { LANE_SLOT_IDS, type HeroController } from './squad_slots';

export function resolveArmorIgnoredDamage(
  hero: HeroController,
  damage: number,
  damageType: DamageType,
  ignoresHeavyArmor?: boolean
): number {
  if (!ignoresHeavyArmor || damage <= 0) return damage;
  const armorType = runtimeConfig[hero.heroClass]?.armorType;
  if (armorType !== 'heavy') return damage;
  const mult = getArmorDamageMultiplier(damageType, 'heavy');
  if (mult >= 1 || mult <= 0) return damage;
  return Math.max(damage, Math.round(damage / mult));
}

export function applyStunToHero(
  bus: EventBus,
  hero: HeroController,
  stunTimers: Map<string, number>,
  duration?: number
): void {
  if (!duration || duration <= 0 || !hero.isAlive()) return;
  const prev = stunTimers.get(hero.id) ?? 0;
  stunTimers.set(hero.id, Math.max(prev, duration));
  const sum = hero.getSummary();
  bus.emit('mercenary:notice', { text: 'CHOÁNG!', color: '#facc15', x: sum.x, y: sum.y - 68 });
}

export function collectExtraLaneTargets(params: {
  heroes: ReadonlyMap<HeroSlotId, HeroController>;
  primary: HeroController;
  pierceHeroes?: number;
  splashRadius?: number;
}): HeroController[] {
  const { heroes, primary, pierceHeroes = 1, splashRadius = 0 } = params;
  const primarySnap = primary.getSnapshot();
  const living = LANE_SLOT_IDS.map((id) => heroes.get(id)).filter(
    (h): h is HeroController => Boolean(h && h.isAlive() && h.id !== primary.id)
  );

  if (splashRadius > 0) {
    return living.filter((h) => {
      const s = h.getSnapshot();
      return Math.hypot(s.x - primarySnap.x, s.groundY - primarySnap.groundY) <= splashRadius;
    });
  }
  if (pierceHeroes > 1) {
    return living
      .filter((h) => {
        const s = h.getSnapshot();
        return s.x >= primarySnap.x - 16 && Math.abs(s.groundY - primarySnap.groundY) <= 72;
      })
      .sort((a, b) => a.getSnapshot().x - b.getSnapshot().x)
      .slice(0, pierceHeroes - 1);
  }
  return [];
}

export function applyPiercingBoltTick(params: {
  heroes: ReadonlyMap<HeroSlotId, HeroController>;
  prevX: number;
  nextX: number;
  laneY: number;
  damage: number;
  damageType: DamageType;
  ignoresHeavyArmor?: boolean;
  hitHeroIds: Set<string>;
  applyHit: (hero: HeroController, damage: number, damageType: DamageType) => void;
}): boolean {
  const { heroes, prevX, nextX, laneY, damage, damageType, ignoresHeavyArmor, hitHeroIds, applyHit } = params;
  const minX = Math.min(prevX, nextX) - 18;
  const maxX = Math.max(prevX, nextX) + 18;
  let anyHit = false;
  for (const slotId of LANE_SLOT_IDS) {
    const hero = heroes.get(slotId);
    if (!hero || !hero.isAlive() || hitHeroIds.has(hero.id)) continue;
    const snap = hero.getSnapshot();
    if (snap.x >= minX && snap.x <= maxX && Math.abs(snap.groundY - laneY) <= 46) {
      hitHeroIds.add(hero.id);
      const dmg = resolveArmorIgnoredDamage(hero, damage, damageType, ignoresHeavyArmor);
      applyHit(hero, dmg, damageType);
      anyHit = true;
    }
  }
  return anyHit;
}

export interface HeroBurnDot {
  dps: number;
  rem: number;
  tickAcc: number;
}

export function applyBurnToHero(
  bus: EventBus,
  hero: HeroController,
  burnDots: Map<string, HeroBurnDot>,
  dotDps?: number,
  dotDuration?: number
): void {
  if (!dotDps || dotDps <= 0 || !dotDuration || dotDuration <= 0 || !hero.isAlive()) return;
  const prev = burnDots.get(hero.id);
  burnDots.set(hero.id, { dps: Math.max(prev?.dps ?? 0, dotDps), rem: Math.max(prev?.rem ?? 0, dotDuration), tickAcc: prev?.tickAcc ?? 0 });
  const sum = hero.getSummary();
  bus.emit('mercenary:notice', { text: 'BỎNG!', color: '#fb923c', x: sum.x, y: sum.y - 76 });
}

export function stepHeroBurnDots(
  bus: EventBus | undefined,
  heroes: ReadonlyMap<HeroSlotId, HeroController>,
  burnDots: Map<string, HeroBurnDot> | undefined,
  dt: number,
  onHeroDamaged: (hero: HeroController, dmg: number) => void
): boolean {
  if (!burnDots || burnDots.size === 0) return false;
  let dirty = false;
  for (const [heroId, dot] of burnDots.entries()) {
    const hero = Array.from(heroes.values()).find((h) => h.id === heroId);
    if (!hero || !hero.isAlive()) { burnDots.delete(heroId); continue; }
    dot.rem -= dt;
    dot.tickAcc += dt;
    while (dot.tickAcc >= 1.0 && hero.isAlive()) {
      dot.tickAcc -= 1.0;
      const tickDmg = Math.max(1, Math.round(dot.dps));
      onHeroDamaged(hero, tickDmg);
      if (bus) {
        const sum = hero.getSummary();
        bus.emit('mercenary:notice', { text: `-${tickDmg}`, color: '#fb923c', x: sum.x, y: sum.y - 54 });
      }
      dirty = true;
    }
    if (dot.rem <= 0) burnDots.delete(heroId);
  }
  return dirty;
}
