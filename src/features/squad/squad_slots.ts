import squadStats from './stats.json';
import levelStats from '../levels/stats.json';
import type { EventBus } from '../../shared/event_bus';
import type { HeroClass, HeroSlotId } from '../../shared/types';
import { ArcherPlayer } from '../player/player';
import { GunnerPlayer } from '../player/gunner';
import { MagePlayer } from '../player/mage';
import { MonkPlayer, type MonkSupportHandlers } from '../player/monk';
import { PaladinPlayer } from '../player/paladin';
import { SwordmanPlayer } from '../player/swordman';

export type HeroController =
  | ArcherPlayer
  | GunnerPlayer
  | SwordmanPlayer
  | PaladinPlayer
  | MonkPlayer
  | MagePlayer;

export const GROUND_SLOT_IDS: readonly HeroSlotId[] = [
  'ground_0',
  'ground_1',
  'ground_2',
  'ground_3',
];
export const MELEE_SLOT_IDS: readonly HeroSlotId[] = ['melee_0', 'melee_1'];
export const LANE_SLOT_IDS: readonly HeroSlotId[] = [...GROUND_SLOT_IDS, ...MELEE_SLOT_IDS];
export const ALL_SLOT_IDS: readonly HeroSlotId[] = [
  'tower',
  'wall',
  ...GROUND_SLOT_IDS,
  ...MELEE_SLOT_IDS,
];

export interface SlotLayoutEntry {
  slotId: HeroSlotId;
  label: string;
  x: number;
  y: number;
  isTower: boolean;
  isWall: boolean;
  meleeOnly: boolean;
  monkOnly: boolean;
  heroClass: HeroClass | null;
}

export interface GroundBlocker {
  heroId: string;
  x: number;
  y: number;
  hitRangeY: number;
  isMelee: boolean;
}

export function isMeleeHeroClass(heroClass: HeroClass): boolean {
  return heroClass === 'swordman' || heroClass === 'paladin';
}

export function isMeleeOnlySlot(slotId: HeroSlotId): boolean {
  return slotId === 'melee_0' || slotId === 'melee_1';
}

export function isWallOnlySlot(slotId: HeroSlotId): boolean {
  return slotId === 'wall';
}

export function isHeroAllowedInSlot(slotId: HeroSlotId, heroClass: HeroClass | null): boolean {
  if (heroClass === null) return true;
  if (isWallOnlySlot(slotId)) return heroClass === 'monk';
  if (heroClass === 'monk') return false;
  if (slotId === 'tower') return !isMeleeHeroClass(heroClass);
  if (isMeleeOnlySlot(slotId)) return isMeleeHeroClass(heroClass);
  return true;
}

export function createInitialSlotPositions(): Map<HeroSlotId, { x: number; y: number }> {
  const positions = new Map<HeroSlotId, { x: number; y: number }>();
  for (const slotId of ALL_SLOT_IDS) {
    const cfg = (squadStats.slots as Record<HeroSlotId, { x: number; y: number }>)[slotId];
    positions.set(slotId, { x: cfg.x, y: cfg.y });
  }
  return positions;
}

export function clampSlotCoordinates(
  slotId: HeroSlotId,
  heroClass: HeroClass | null,
  x: number,
  y: number
): { x: number; y: number } {
  const bounds = isMeleeOnlySlot(slotId)
    ? squadStats.meleeBounds
    : heroClass && isMeleeHeroClass(heroClass)
    ? squadStats.swordmanBounds
    : squadStats.groundBounds;
  return {
    x: Math.round(Math.max(bounds.minX, Math.min(bounds.maxX, x))),
    y: Math.round(Math.max(bounds.minY, Math.min(bounds.maxY, y))),
  };
}

export function createHeroForSlot(params: {
  bus: EventBus;
  stageWidth: number;
  slotId: HeroSlotId;
  heroClass: HeroClass;
  pos: { x: number; y: number };
  id: string;
  monkBridge: MonkSupportHandlers;
}): HeroController {
  const { bus, stageWidth, slotId, heroClass, pos, id, monkBridge } = params;
  if (heroClass === 'archer') {
    return new ArcherPlayer(bus, stageWidth, pos.y, pos.x, id, slotId, true);
  }
  if (heroClass === 'gunner') {
    return new GunnerPlayer(bus, stageWidth, pos.y, pos.x, id, slotId);
  }
  if (heroClass === 'swordman') {
    return new SwordmanPlayer(bus, stageWidth, pos.y, pos.x, id, slotId);
  }
  if (heroClass === 'paladin') {
    return new PaladinPlayer(bus, stageWidth, pos.y, pos.x, id, slotId);
  }
  if (heroClass === 'mage') {
    return new MagePlayer(bus, stageWidth, pos.y, pos.x, id, slotId);
  }
  return new MonkPlayer(bus, pos.y, pos.x, monkBridge, id, slotId);
}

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
