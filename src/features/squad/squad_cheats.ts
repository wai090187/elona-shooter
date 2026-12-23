import type { SavedHeroState } from '../../shared/save_types';
import type { HeroSlotId } from '../../shared/types';
import type { HeroController } from './squad_slots';

export function unlockSquadHeroSkills(
  heroes: Map<HeroSlotId, HeroController>,
  heroId?: string
): boolean {
  let unlockedAny = false;
  for (const hero of heroes.values()) {
    if (heroId && hero.id !== heroId) continue;
    const sum = hero.getSummary();
    if (sum.allSkillsUnlocked) continue;
    const saved: SavedHeroState = {
      id: sum.id,
      heroClass: sum.heroClass,
      slotId: sum.slotId,
      x: sum.x,
      y: sum.y,
      hp: sum.hp,
      maxHp: sum.maxHp,
      shield: sum.shield,
      maxShield: sum.maxShield,
      level: sum.level,
      exp: sum.exp,
      expToNextLevel: sum.expToNextLevel,
      ammo: sum.ammo,
      maxAmmo: sum.maxAmmo,
      reviveRemaining: sum.reviveRemaining,
      reviveTotal: sum.reviveTotal,
      personalPassives: { ...sum.personalPassives },
      skillLevels: { ...sum.skillLevels },
      disabledSkills: [...(sum.disabledSkills ?? [])],
      allSkillsUnlocked: true,
    };
    hero.restoreSaveState(saved);
    unlockedAny = true;
  }
  return unlockedAny;
}
