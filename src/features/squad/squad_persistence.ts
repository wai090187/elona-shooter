import type { EventBus } from '../../shared/event_bus';
import type { PendingSkillOffer } from '../../shared/progression';
import type { SavedHeroState, SavedSquadState } from '../../shared/save_types';
import type { HeroClass, HeroSlotId, TeamPassiveId } from '../../shared/types';
import type { SquadCastleState } from './squad_castle_ops';
import { createInitialTeamPassives, getTeamExpMultiplier } from './squad_passives';
import { createInitialSlotPositions, type HeroController, type HeroFactory } from './squad_slots';
import { executeMonkSupportSkill, shouldAutoCastMonkSkill } from './squad_monk_ai';
import { collectAllHeroEntries } from './squad_slot_layout';

export function exportSquadSaveData(state: {
  heroes: Map<HeroSlotId, HeroController>;
  slotPositions: Map<HeroSlotId, { x: number; y: number }>;
  castle: SquadCastleState;
  nightsCleared: number;
  unlockedHeroes: Set<HeroClass>;
  teamPassives: Record<TeamPassiveId, number>;
  activeHeroId: string;
  nextHeroSeq: number;
  nextOfferSeq: number;
  pendingSkillOffers: PendingSkillOffer[];
}): SavedSquadState {
  const slotPositions: Partial<Record<HeroSlotId, { x: number; y: number }>> = {};
  for (const [slotId, pos] of state.slotPositions.entries()) slotPositions[slotId] = { x: pos.x, y: pos.y };
  const heroes: SavedHeroState[] = [];
  for (const hero of state.heroes.values()) {
    const sum = hero.getSummary();
    heroes.push({
      id: sum.id, heroClass: sum.heroClass, slotId: sum.slotId, x: sum.x, y: sum.y,
      hp: sum.hp, maxHp: sum.maxHp, shield: sum.shield, maxShield: sum.maxShield,
      level: sum.level, exp: sum.exp, expToNextLevel: sum.expToNextLevel,
      ammo: sum.ammo, maxAmmo: sum.maxAmmo, reviveRemaining: sum.reviveRemaining, reviveTotal: sum.reviveTotal,
      personalPassives: { ...sum.personalPassives }, skillLevels: { ...sum.skillLevels }, disabledSkills: [...(sum.disabledSkills ?? [])],
      allSkillsUnlocked: Boolean(sum.allSkillsUnlocked),
    });
  }
  return {
    nightsCleared: state.nightsCleared, unlockedHeroes: Array.from(state.unlockedHeroes),
    teamPassives: { ...state.teamPassives }, activeHeroId: state.activeHeroId, slotPositions,
    nextHeroSeq: state.nextHeroSeq, nextOfferSeq: state.nextOfferSeq,
    pendingSkillOffers: state.pendingSkillOffers.map((o) => ({ ...o, options: o.options.map((opt) => ({ ...opt })) })),
    castleHp: state.castle.castleHp, castleMaxHp: state.castle.castleMaxHp,
    wallHpBonusPercent: state.castle.wallHpBonusPercent, wallDrPercent: state.castle.wallDrPercent,
    wallAutoRepairPerPhase: state.castle.wallAutoRepairPerPhase, heroes,
  };
}

export function restoreSquadSaveData(params: {
  bus: EventBus;
  stageWidth: number;
  heroFactory: HeroFactory;
  heroes: Map<HeroSlotId, HeroController>;
  slotPositions: Map<HeroSlotId, { x: number; y: number }>;
  castle: SquadCastleState;
  data: SavedSquadState;
  onEmitSquadUpdated: () => void;
}): {
  nightsCleared: number;
  unlockedHeroes: Set<HeroClass>;
  teamPassives: Record<TeamPassiveId, number>;
  activeHeroId: string;
  nextHeroSeq: number;
  nextOfferSeq: number;
  pendingSkillOffers: PendingSkillOffer[];
} {
  const { bus, stageWidth, heroFactory, heroes, slotPositions, castle, data, onEmitSquadUpdated } = params;
  for (const h of heroes.values()) h.dispose();
  heroes.clear();
  const basePositions = createInitialSlotPositions();
  slotPositions.clear();
  for (const [slotId, pos] of basePositions.entries()) slotPositions.set(slotId, pos);
  for (const [slotId, pos] of Object.entries(data.slotPositions ?? {}) as Array<[HeroSlotId, { x: number; y: number } | undefined]>) {
    if (pos) slotPositions.set(slotId, { x: pos.x, y: pos.y });
  }
  castle.castleMaxHp = Math.max(1, Math.round(data.castleMaxHp));
  castle.castleHp = Math.max(0, Math.min(castle.castleMaxHp, Math.round(data.castleHp)));
  castle.wallHpBonusPercent = Math.max(0, data.wallHpBonusPercent ?? 0);
  castle.wallDrPercent = Math.min(95, Math.max(0, data.wallDrPercent ?? 0));
  castle.wallAutoRepairPerPhase = Math.max(0, data.wallAutoRepairPerPhase ?? 0);
  const teamPassives = { ...createInitialTeamPassives(), ...(data.teamPassives ?? {}) };
  const nightsCleared = Math.max(0, Math.round(data.nightsCleared ?? 0));
  const expMult = getTeamExpMultiplier(nightsCleared, teamPassives);
  let firstId = '';
  for (const sh of data.heroes ?? []) {
    const pos = { x: sh.x, y: sh.y };
    slotPositions.set(sh.slotId, pos);
    const monkBridge = {
      shouldAutoCast: (skill: Parameters<typeof shouldAutoCastMonkSkill>[1], hasEnemies: boolean) =>
        shouldAutoCastMonkSkill(collectAllHeroEntries(heroes), skill, hasEnemies),
      executeSupportSkill: (supportParams: Parameters<typeof executeMonkSupportSkill>[1]) => {
        const targets = executeMonkSupportSkill(collectAllHeroEntries(heroes), supportParams);
        if (targets.length > 0) onEmitSquadUpdated();
        return targets;
      },
    };
    const hero = heroFactory({ bus, stageWidth, slotId: sh.slotId, heroClass: sh.heroClass, pos, id: sh.id, monkBridge });
    hero.setExpMultiplier(expMult);
    hero.restoreSaveState(sh);
    heroes.set(sh.slotId, hero);
    if (!firstId) firstId = hero.id;
  }
  const activeHeroId = (data.activeHeroId && Array.from(heroes.values()).some((h) => h.id === data.activeHeroId))
    ? data.activeHeroId
    : firstId;
  for (const hero of heroes.values()) hero.setFocused(hero.id === activeHeroId);
  return {
    nightsCleared,
    unlockedHeroes: new Set<HeroClass>(data.unlockedHeroes?.length ? data.unlockedHeroes : ['archer']),
    teamPassives, activeHeroId,
    nextHeroSeq: Math.max(1, Math.round(data.nextHeroSeq ?? 1)),
    nextOfferSeq: Math.max(1, Math.round(data.nextOfferSeq ?? 1)),
    pendingSkillOffers: (data.pendingSkillOffers ?? []).map((o) => ({ ...o, options: o.options.map((opt) => ({ ...opt })) })),
  };
}
