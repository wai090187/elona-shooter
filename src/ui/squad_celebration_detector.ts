import { getHeroActiveSkillKeys, isHeroSkillUnlocked } from '../shared/progression';
import type { HeroClass, HeroSlotId, HeroSummary } from '../shared/types';

export type SquadCelebrationKind = 'level_up' | 'tier_unlock';
export type SquadCelebrationReason = 'level_up' | 'skill_tier' | 'hero_unlock' | 'tier_upgrade';

export interface SquadCelebrationEvent {
  slotId: HeroSlotId;
  heroId: string;
  kind: SquadCelebrationKind;
  reason: SquadCelebrationReason;
  label: string;
  burstKey: number;
}

export interface HeroProgressSnapshot {
  level: number;
  unlockedSkillCount: number;
  skillLevelSum: number;
  passiveRankSum: number;
}

export interface SquadProgressBaseline {
  initialized: boolean;
  heroesById: Map<string, HeroProgressSnapshot>;
  unlockedClasses: Set<HeroClass>;
}

export function createSquadProgressBaseline(): SquadProgressBaseline {
  return {
    initialized: false,
    heroesById: new Map(),
    unlockedClasses: new Set(),
  };
}

export function snapshotHeroProgress(hero: HeroSummary): HeroProgressSnapshot {
  const unlockedSkillCount = getHeroActiveSkillKeys(hero.heroClass).filter((key) =>
    isHeroSkillUnlocked(hero.heroClass, key, hero.level)
  ).length;
  const skillLevelSum = Object.values(hero.skillLevels ?? {}).reduce((sum, lv) => sum + lv, 0);
  const passiveRankSum = Object.values(hero.personalPassives ?? {}).reduce((sum, rank) => sum + rank, 0);
  return {
    level: hero.level,
    unlockedSkillCount,
    skillLevelSum,
    passiveRankSum,
  };
}

export function detectSquadCelebrations(
  prev: SquadProgressBaseline,
  heroes: readonly HeroSummary[],
  unlockedHeroes: readonly HeroClass[],
  nextKey: () => number
): { events: SquadCelebrationEvent[]; nextBaseline: SquadProgressBaseline } {
  const nextHeroesById = new Map<string, HeroProgressSnapshot>();
  for (const hero of heroes) {
    nextHeroesById.set(hero.id, snapshotHeroProgress(hero));
  }
  const nextUnlocked = new Set<HeroClass>(unlockedHeroes);
  const events: SquadCelebrationEvent[] = [];

  if (prev.initialized) {
    const newlyUnlocked = new Set<HeroClass>();
    for (const heroClass of nextUnlocked) {
      if (!prev.unlockedClasses.has(heroClass)) newlyUnlocked.add(heroClass);
    }

    for (const hero of heroes) {
      const curr = nextHeroesById.get(hero.id)!;
      const old = prev.heroesById.get(hero.id);

      if (!old && newlyUnlocked.has(hero.heroClass)) {
        events.push({
          slotId: hero.slotId,
          heroId: hero.id,
          kind: 'tier_unlock',
          reason: 'hero_unlock',
          label: 'Mở khóa Hero!',
          burstKey: nextKey(),
        });
        continue;
      }

      if (!old) continue;

      if (curr.level > old.level) {
        const unlockedNewSkill = curr.unlockedSkillCount > old.unlockedSkillCount;
        events.push({
          slotId: hero.slotId,
          heroId: hero.id,
          kind: unlockedNewSkill ? 'tier_unlock' : 'level_up',
          reason: unlockedNewSkill ? 'skill_tier' : 'level_up',
          label: unlockedNewSkill ? `Lv.${curr.level} · Bậc mới!` : `Level Up · Lv.${curr.level}`,
          burstKey: nextKey(),
        });
      } else if (
        curr.skillLevelSum > old.skillLevelSum ||
        curr.passiveRankSum > old.passiveRankSum
      ) {
        events.push({
          slotId: hero.slotId,
          heroId: hero.id,
          kind: 'tier_unlock',
          reason: 'tier_upgrade',
          label: 'Thăng bậc kỹ năng!',
          burstKey: nextKey(),
        });
      }
    }
  }

  return {
    events,
    nextBaseline: {
      initialized: true,
      heroesById: nextHeroesById,
      unlockedClasses: nextUnlocked,
    },
  };
}
