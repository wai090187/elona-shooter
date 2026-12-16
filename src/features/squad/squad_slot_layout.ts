import squadStats from './stats.json';
import levelStats from '../levels/stats.json';
import type { HeroSlotId } from '../../shared/types';
import type { AliveHeroEntry } from './squad_monk_ai';
import {
  ALL_SLOT_IDS,
  LANE_SLOT_IDS,
  isMeleeHeroClass,
  type GroundBlocker,
  type HeroController,
  type SlotLayoutEntry,
} from './squad_slots';

export function buildSlotLayouts(
  slotPositions: ReadonlyMap<HeroSlotId, { x: number; y: number }>,
  heroes: ReadonlyMap<HeroSlotId, HeroController>
): SlotLayoutEntry[] {
  return ALL_SLOT_IDS.map((slotId) => {
    const cfg = (
      squadStats.slots as Record<
        HeroSlotId,
        { label: string; isTower: boolean; isWall?: boolean; meleeOnly?: boolean; monkOnly?: boolean }
      >
    )[slotId];
    const pos = slotPositions.get(slotId) ?? {
      x: levelStats.playerSpawnX,
      y: levelStats.playerSpawnY,
    };
    const hero = heroes.get(slotId);
    return {
      slotId,
      label: cfg.label,
      x: pos.x,
      y: pos.y,
      isTower: cfg.isTower,
      isWall: Boolean(cfg.isWall),
      meleeOnly: Boolean(cfg.meleeOnly),
      monkOnly: Boolean(cfg.monkOnly),
      heroClass: hero?.heroClass ?? null,
    };
  });
}

export function collectGroundBlockers(
  heroes: ReadonlyMap<HeroSlotId, HeroController>
): GroundBlocker[] {
  const blockers: GroundBlocker[] = [];
  for (const slotId of LANE_SLOT_IDS) {
    const hero = heroes.get(slotId);
    if (!hero || !hero.isAlive()) continue;
    const snap = hero.getSnapshot();
    const melee = isMeleeHeroClass(hero.heroClass);
    blockers.push({
      heroId: hero.id,
      x: snap.x,
      y: snap.groundY,
      hitRangeY: melee ? 46 : 38,
      isMelee: melee,
    });
  }
  return blockers;
}

export function collectTowerBlocker(
  heroes: ReadonlyMap<HeroSlotId, HeroController>
): { heroId: string; x: number; y: number } | null {
  const h = heroes.get('tower');
  if (!h || !h.isAlive()) return null;
  const s = h.getSnapshot();
  return { heroId: h.id, x: s.x, y: s.y };
}

export function collectSlotSnapshots(
  heroes: ReadonlyMap<HeroSlotId, HeroController>,
  slotIds: readonly HeroSlotId[]
) {
  return slotIds.flatMap((id) => {
    const hero = heroes.get(id);
    return hero ? [hero.getSnapshot()] : [];
  });
}

export function findSquadHeroById(
  heroes: ReadonlyMap<HeroSlotId, HeroController>,
  heroId: string
): HeroController | undefined {
  for (const h of heroes.values()) if (h.id === heroId) return h;
  return undefined;
}

export function findFirstSquadHero(
  heroes: ReadonlyMap<HeroSlotId, HeroController>
): HeroController | undefined {
  for (const id of ALL_SLOT_IDS) {
    const h = heroes.get(id);
    if (h) return h;
  }
  return undefined;
}

export function collectAliveHeroEntries(heroes: ReadonlyMap<HeroSlotId, HeroController>): AliveHeroEntry[] {
  return ALL_SLOT_IDS.flatMap((slotId) => {
    const hero = heroes.get(slotId);
    return hero && hero.isAlive() ? [{ slotId, hero, snap: hero.getSnapshot() }] : [];
  });
}

export function collectAllHeroEntries(heroes: ReadonlyMap<HeroSlotId, HeroController>): AliveHeroEntry[] {
  return ALL_SLOT_IDS.flatMap((slotId) => {
    const hero = heroes.get(slotId);
    return hero ? [{ slotId, hero, snap: hero.getSnapshot() }] : [];
  });
}


