import type { EventBus } from '../../shared/event_bus';
import type { HeroClass, HeroSlotId, PersonalPassiveId, TeamPassiveId } from '../../shared/types';
import { bindSquadEvents } from './squad_events';
import { routeEnemyAttack } from './squad_defense_routing';
import { applyPhaseClearHeal, applyPhaseStartShield, syncHeroExpMultipliers } from './squad_passives';
import type { HeroController } from './squad_slots';

export function attachSquadManagerSubscriptions(params: {
  bus: EventBus;
  heroes: Map<HeroSlotId, HeroController>;
  slotPositions: Map<HeroSlotId, { x: number; y: number }>;
  teamPassives: Record<TeamPassiveId, number>;
  getCastleState: () => { hp: number; maxHp: number };
  setCastleState: (hp: number, maxHp?: number) => void;
  getExpMultiplier: () => number;
  getHeroById: (heroId: string) => HeroController | undefined;
  selectHero: (heroId: string) => void;
  setSlot: (slotId: HeroSlotId, heroClass: HeroClass | null, emit?: boolean) => void;
  setPosition: (slotId: HeroSlotId, x: number, y: number) => void;
  swapSlots: (from: HeroSlotId, to: HeroSlotId, x?: number, y?: number) => void;
  upgradeTeamPassive: (passiveId: TeamPassiveId) => boolean;
  upgradePersonalPassive: (heroId: string, passiveId: PersonalPassiveId) => boolean;
  toggleHeroSkill: (heroId: string, skillKey: string, enabled: boolean) => void;
  buyLevelSkillOffer: (offerId: string, optionId: string) => void;
  dismissLevelSkillOffer: (offerId: string) => void;
  onCopperUpdated: (totalCopper: number) => void;
  onNightCleared: (mapNumber: number) => void;
  onHeroLeveledUp: (payload: { id: string; level: number; previousLevel?: number }) => void;
  markExpDirty: () => void;
  emitSquadUpdated: () => void;
  emitCastleUpdated: () => void;
}): Array<() => void> {
  const {
    bus,
    heroes,
    slotPositions,
    teamPassives,
    getCastleState,
    setCastleState,
    getExpMultiplier,
    getHeroById,
    selectHero,
    setSlot,
    setPosition,
    swapSlots,
    upgradeTeamPassive,
    upgradePersonalPassive,
    toggleHeroSkill,
    buyLevelSkillOffer,
    dismissLevelSkillOffer,
    onCopperUpdated,
    onNightCleared,
    onHeroLeveledUp,
    markExpDirty,
    emitSquadUpdated,
    emitCastleUpdated,
  } = params;

  return bindSquadEvents(bus, {
    selectHero,
    setSlot,
    setPosition,
    swapSlots,
    upgradeTeamPassive,
    upgradePersonalPassive,
    toggleHeroSkill,
    buyLevelSkillOffer,
    dismissLevelSkillOffer,
    onCurrencyUpdated: onCopperUpdated,
    onPhaseStarted: () => {
      if (applyPhaseStartShield(heroes, teamPassives.shield)) emitSquadUpdated();
    },
    onPhaseCleared: () => {
      if (applyPhaseClearHeal(heroes, teamPassives.heal)) emitSquadUpdated();
    },
    onMapCleared: (mapNumber) => {
      onNightCleared(mapNumber);
      syncHeroExpMultipliers(heroes, getExpMultiplier());
      emitSquadUpdated();
    },
    onHeroLeveledUp: (payload) => {
      markExpDirty();
      onHeroLeveledUp(payload);
    },
    markExpDirty,
    onEnemyAttack: (payload) => {
      const castle = getCastleState();
      routeEnemyAttack({
        bus,
        heroes,
        slotPositions,
        getHeroById,
        castleHp: castle.hp,
        castleMaxHp: castle.maxHp,
        insuranceRank: teamPassives.insurance,
        payload,
        onHeroDamaged: emitSquadUpdated,
        onCastleDamaged: (nextHp) => {
          setCastleState(nextHp);
          emitCastleUpdated();
          if (nextHp <= 0) bus.emit('level:castle_defeated', {});
        },
      });
    },
    onSettingsUpdated: (nextCastleMax) => {
      const castle = getCastleState();
      if (castle.maxHp !== nextCastleMax) {
        const ratio = castle.maxHp > 0 ? castle.hp / castle.maxHp : 1;
        const nextHp = castle.hp <= 0 ? 0 : Math.min(nextCastleMax, Math.max(1, Math.round(nextCastleMax * ratio)));
        setCastleState(nextHp, nextCastleMax);
        emitCastleUpdated();
      }
      syncHeroExpMultipliers(heroes, getExpMultiplier());
      emitSquadUpdated();
    },
  });
}
