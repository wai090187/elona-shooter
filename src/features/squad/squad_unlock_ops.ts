import { HERO_MAP_UNLOCKS, getUnlockDefForMap } from '../../shared/progression';
import type { HeroClass, HeroSlotId } from '../../shared/types';
import { GROUND_SLOT_IDS, isHeroAllowedInSlot, type HeroController } from './squad_slots';

export function unlockAndAssignHeroForMap(params: {
  mapNumber: number;
  unlockedHeroes: Set<HeroClass>;
  heroes: Map<HeroSlotId, HeroController>;
  setSlot: (slotId: HeroSlotId, heroClass: HeroClass | null, emit?: boolean) => void;
  swapSlots: (fromSlotId: HeroSlotId, toSlotId: HeroSlotId) => void;
}): { heroClass: HeroClass; displayName: string; slotId: HeroSlotId; slotLabel: string } | null {
  const { mapNumber, unlockedHeroes, heroes, setSlot, swapSlots } = params;
  const def = getUnlockDefForMap(mapNumber);
  if (!def || unlockedHeroes.has(def.heroClass)) return null;

  unlockedHeroes.add(def.heroClass);

  let targetSlot: HeroSlotId = def.preferredSlotId;
  if (def.heroClass === 'mage') {
    const preferredOrder: HeroSlotId[] = ['ground_1', 'ground_2', 'ground_3', 'ground_0'];
    targetSlot = preferredOrder.find((s) => !heroes.has(s)) ?? 'ground_1';
  }

  const occupant = heroes.get(targetSlot);
  if (occupant && occupant.heroClass !== def.heroClass) {
    const emptyRelocation = GROUND_SLOT_IDS.find(
      (s) => !heroes.has(s) && isHeroAllowedInSlot(s, occupant.heroClass)
    );
    if (emptyRelocation) {
      swapSlots(targetSlot, emptyRelocation);
    }
  }

  if (heroes.get(targetSlot)?.heroClass !== def.heroClass) {
    setSlot(targetSlot, def.heroClass, false);
  }

  return {
    heroClass: def.heroClass,
    displayName: def.displayName,
    slotId: targetSlot,
    slotLabel: def.slotLabel,
  };
}

export function unlockAndAssignHeroesUpToMap(params: {
  mapNumber: number;
  unlockedHeroes: Set<HeroClass>;
  heroes: Map<HeroSlotId, HeroController>;
  setSlot: (slotId: HeroSlotId, heroClass: HeroClass | null, emit?: boolean) => void;
  swapSlots: (fromSlotId: HeroSlotId, toSlotId: HeroSlotId) => void;
}): Array<{ heroClass: HeroClass; displayName: string; slotId: HeroSlotId; slotLabel: string }> {
  const unlockedList: Array<{ heroClass: HeroClass; displayName: string; slotId: HeroSlotId; slotLabel: string }> = [];
  for (const def of HERO_MAP_UNLOCKS) {
    if (def.mapNumber > params.mapNumber) continue;
    const unlocked = unlockAndAssignHeroForMap({ ...params, mapNumber: def.mapNumber });
    if (unlocked) unlockedList.push(unlocked);
  }
  return unlockedList;
}
