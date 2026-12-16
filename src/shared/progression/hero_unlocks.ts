import type { HeroClass, HeroSlotId } from '../types';

export interface HeroMapUnlockDef {
  mapNumber: number;
  heroClass: HeroClass;
  displayName: string;
  preferredSlotId: HeroSlotId;
  slotLabel: string;
}

export const INITIAL_UNLOCKED_HEROES: readonly HeroClass[] = ['archer'];

export const HERO_MAP_UNLOCKS: readonly HeroMapUnlockDef[] = [
  {
    mapNumber: 2,
    heroClass: 'swordman',
    displayName: 'Swordman',
    preferredSlotId: 'melee_0',
    slotLabel: 'Cận chiến slot 1',
  },
  {
    mapNumber: 4,
    heroClass: 'gunner',
    displayName: 'Gunner',
    preferredSlotId: 'tower',
    slotLabel: 'Trên tháp',
  },
  {
    mapNumber: 6,
    heroClass: 'monk',
    displayName: 'Monk',
    preferredSlotId: 'wall',
    slotLabel: 'Trên tường thành',
  },
  {
    mapNumber: 8,
    heroClass: 'paladin',
    displayName: 'Paladin',
    preferredSlotId: 'melee_1',
    slotLabel: 'Cận chiến slot 2',
  },
  {
    mapNumber: 10,
    heroClass: 'mage',
    displayName: 'Mage',
    preferredSlotId: 'ground_1',
    slotLabel: 'Dưới tháp',
  },
];

export function getHeroUnlockMap(heroClass: HeroClass): number {
  const entry = HERO_MAP_UNLOCKS.find((item) => item.heroClass === heroClass);
  return entry ? entry.mapNumber : 1;
}

export function getUnlockDefForMap(mapNumber: number): HeroMapUnlockDef | null {
  return HERO_MAP_UNLOCKS.find((item) => item.mapNumber === mapNumber) ?? null;
}

export function isHeroClassUnlocked(
  unlockedHeroes: readonly HeroClass[] | ReadonlySet<HeroClass> | undefined,
  heroClass: HeroClass
): boolean {
  if (!unlockedHeroes) return heroClass === 'archer';
  if (Array.isArray(unlockedHeroes)) return unlockedHeroes.includes(heroClass);
  return (unlockedHeroes as ReadonlySet<HeroClass>).has(heroClass);
}
