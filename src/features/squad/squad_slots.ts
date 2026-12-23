import squadStats from './stats.json';
import type { EventBus } from '../../shared/event_bus';
import type { HeroClass, HeroSlotId } from '../../shared/types';
import type { GunnerPlayer } from '../player/gunner';
import type { MagePlayer } from '../player/mage';
import type { MonkPlayer, MonkSupportHandlers } from '../player/monk';
import type { PaladinPlayer } from '../player/paladin';
import type { ArcherPlayer } from '../player/player';
import type { SwordmanPlayer } from '../player/swordman';

export type HeroController =
  | ArcherPlayer
  | GunnerPlayer
  | SwordmanPlayer
  | PaladinPlayer
  | MonkPlayer
  | MagePlayer;

export interface CreateHeroParams {
  bus: EventBus;
  stageWidth: number;
  slotId: HeroSlotId;
  heroClass: HeroClass;
  pos: { x: number; y: number };
  id: string;
  monkBridge: MonkSupportHandlers;
}

export type HeroFactory = (params: CreateHeroParams) => HeroController;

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
    : heroClass === 'paladin'
    ? squadStats.paladinBounds
    : heroClass === 'swordman'
    ? squadStats.swordmanBounds
    : squadStats.groundBounds;
  return {
    x: Math.round(Math.max(bounds.minX, Math.min(bounds.maxX, x))),
    y: Math.round(Math.max(bounds.minY, Math.min(bounds.maxY, y))),
  };
}
