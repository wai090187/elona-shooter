import type { EventBus } from '../../shared/event_bus';
import { runtimeConfig } from '../../shared/runtime_config';
import type { HeroClass, HeroSlotId } from '../../shared/types';
import levelStats from '../levels/stats.json';
import { executeMonkSupportSkill, shouldAutoCastMonkSkill, type AliveHeroEntry } from './squad_monk_ai';
import { clampSlotCoordinates, isHeroAllowedInSlot, type HeroController, type HeroFactory } from './squad_slots';

export function setSquadSlotHero(params: {
  bus: EventBus;
  stageWidth: number;
  heroFactory: HeroFactory;
  heroes: Map<HeroSlotId, HeroController>;
  slotPositions: Map<HeroSlotId, { x: number; y: number }>;
  slotId: HeroSlotId;
  heroClass: HeroClass | null;
  nextHeroSeq: number;
  activeHeroId: string;
  expMultiplier: number;
  shieldRank: number;
  getAliveHeroes: () => AliveHeroEntry[];
  getHeroById: (id: string) => HeroController | undefined;
  getFirstHero: () => HeroController | undefined;
  onEmitSquadUpdated: () => void;
}): { nextHeroSeq: number; activeHeroId: string } | null {
  const {
    bus,
    stageWidth,
    heroFactory,
    heroes,
    slotPositions,
    slotId,
    heroClass,
    expMultiplier,
    shieldRank,
    getAliveHeroes,
    getHeroById,
    getFirstHero,
    onEmitSquadUpdated,
  } = params;
  let { nextHeroSeq, activeHeroId } = params;
  if (!isHeroAllowedInSlot(slotId, heroClass)) return null;

  const existing = heroes.get(slotId);
  if (existing) {
    existing.dispose();
    heroes.delete(slotId);
  }

  if (heroClass !== null) {
    const pos = slotPositions.get(slotId) ?? { x: levelStats.playerSpawnX, y: levelStats.playerSpawnY };
    const hero = heroFactory({
      bus,
      stageWidth,
      slotId,
      heroClass,
      pos,
      id: `main_${heroClass}_${nextHeroSeq++}`,
      monkBridge: {
        shouldAutoCast: (skill, hasEnemies) => shouldAutoCastMonkSkill(getAliveHeroes(), skill, hasEnemies),
        executeSupportSkill: (supportParams) => {
          const targets = executeMonkSupportSkill(getAliveHeroes(), supportParams);
          if (targets.length > 0) onEmitSquadUpdated();
          return targets;
        },
      },
    });
    hero.setExpMultiplier(expMultiplier);
    if (shieldRank > 0) {
      const shieldStep = (runtimeConfig.passives.team.shield.stepPercent ?? 5) / 100;
      hero.applyPhaseShield(shieldStep * shieldRank);
    }
    heroes.set(slotId, hero);

    if (!activeHeroId || !getHeroById(activeHeroId)) {
      activeHeroId = hero.id;
      hero.setFocused(true);
    } else {
      hero.setFocused(false);
    }
  } else if (!getHeroById(activeHeroId)) {
    const fallback = getFirstHero();
    activeHeroId = fallback?.id ?? '';
    fallback?.setFocused(true);
  }

  return { nextHeroSeq, activeHeroId };
}

export function swapSquadSlotHeroes(
  heroes: Map<HeroSlotId, HeroController>,
  slotPositions: Map<HeroSlotId, { x: number; y: number }>,
  fromSlotId: HeroSlotId,
  toSlotId: HeroSlotId,
  dropX?: number,
  dropY?: number
): boolean {
  if (fromSlotId === toSlotId) return false;
  const fromHero = heroes.get(fromSlotId);
  if (!fromHero || !isHeroAllowedInSlot(toSlotId, fromHero.heroClass)) return false;
  const toHero = heroes.get(toSlotId);
  if (toHero && !isHeroAllowedInSlot(fromSlotId, toHero.heroClass)) return false;

  if (toSlotId !== 'tower' && toSlotId !== 'wall' && typeof dropX === 'number' && typeof dropY === 'number') {
    slotPositions.set(toSlotId, clampSlotCoordinates(toSlotId, fromHero.heroClass, dropX, dropY));
  }

  const toPos = slotPositions.get(toSlotId)!;
  const fromPos = slotPositions.get(fromSlotId)!;
  heroes.delete(fromSlotId);
  heroes.delete(toSlotId);
  fromHero.setPosition(toSlotId, toPos.x, toPos.y);
  heroes.set(toSlotId, fromHero);
  if (toHero) {
    toHero.setPosition(fromSlotId, fromPos.x, fromPos.y);
    heroes.set(fromSlotId, toHero);
  }
  return true;
}

export function setSquadSlotPosition(
  heroes: Map<HeroSlotId, HeroController>,
  slotPositions: Map<HeroSlotId, { x: number; y: number }>,
  slotId: HeroSlotId,
  x: number,
  y: number
): boolean {
  if (slotId === 'tower' || slotId === 'wall') return false;
  const hero = heroes.get(slotId);
  const clamped = clampSlotCoordinates(slotId, hero?.heroClass ?? null, x, y);
  slotPositions.set(slotId, clamped);
  if (hero) hero.setPosition(slotId, clamped.x, clamped.y);
  return true;
}

export function selectSquadHero(heroes: ReadonlyMap<HeroSlotId, HeroController>, heroId: string): boolean {
  let found = false;
  for (const hero of heroes.values()) {
    const match = hero.id === heroId;
    hero.setFocused(match);
    if (match) found = true;
  }
  return found;
}

