import type { EventBus } from '../../shared/event_bus';
import type { HeroClass, HeroSlotId, PersonalPassiveId, TeamPassiveId } from '../../shared/types';
import { bindSquadEvents } from './squad_events';
import { routeEnemyAttack } from './squad_defense_routing';
import { applyPhaseClearHeal, applyPhaseStartShield, syncHeroExpMultipliers } from './squad_passives';
import { unlockSquadHeroSkills } from './squad_cheats';
import type { HeroController } from './squad_slots';

export function attachSquadManagerSubscriptions(params: {
  bus: EventBus;
  heroes: Map<HeroSlotId, HeroController>;
  slotPositions: Map<HeroSlotId, { x: number; y: number }>;
  teamPassives: Record<TeamPassiveId, number>;
  getCastleState: () => { hp: number; maxHp: number };
  getWallDrPercent: () => number;
  getWallAutoRepairPerPhase: () => number;
  onCastleUpgradesUpdated: (bonusHpPct: number, wallDrPct: number, autoRepairPerPhase: number) => void;
  onRepairWallRequested: () => void;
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
  onMapReached: (mapNumber: number) => boolean;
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
    getWallDrPercent,
    getWallAutoRepairPerPhase,
    onCastleUpgradesUpdated,
    onRepairWallRequested,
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
    onMapReached,
    onNightCleared,
    onHeroLeveledUp,
    markExpDirty,
    emitSquadUpdated,
    emitCastleUpdated,
  } = params;

  const unsubs = bindSquadEvents(bus, {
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
    onPhaseStarted: (mapNumber) => {
      const unlockedAny = onMapReached(mapNumber);
      const shieldedAny = applyPhaseStartShield(heroes, teamPassives.shield);
      if (unlockedAny || shieldedAny) emitSquadUpdated();
    },
    onPhaseCleared: () => {
      const healNeeded = applyPhaseClearHeal(heroes, teamPassives.heal);
      const autoRepair = getWallAutoRepairPerPhase();
      if (autoRepair > 0) {
        const castle = getCastleState();
        if (castle.hp > 0 && castle.hp < castle.maxHp) {
          const nextHp = Math.min(castle.maxHp, castle.hp + autoRepair);
          setCastleState(nextHp);
          emitCastleUpdated();
          bus.emit('castle:repaired', { amount: nextHp - castle.hp, hp: nextHp, maxHp: castle.maxHp, cost: 0 });
        }
      }
      if (healNeeded) emitSquadUpdated();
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
        defenderRank: teamPassives.defender,
        reflectRank: teamPassives.reflect,
        wallDrPercent: getWallDrPercent(),
        payload,
        onHeroDamaged: emitSquadUpdated,
        onCastleDamaged: (nextHp) => {
          setCastleState(nextHp);
          emitCastleUpdated();
          if (nextHp <= 0) bus.emit('level:castle_defeated', {});
        },
      });
    },
    onSettingsUpdated: () => {
      onCastleUpgradesUpdated(undefined as unknown as number, undefined as unknown as number, undefined as unknown as number);
      syncHeroExpMultipliers(heroes, getExpMultiplier());
      emitSquadUpdated();
    },
  });
  unsubs.push(
    bus.on('castle:updated', (snap) => {
      onCastleUpgradesUpdated(snap.wallHpBonusPercent, snap.wallDamageReductionPercent, snap.wallAutoRepairPerPhase);
    }),
    bus.on('castle:repair_wall', () => onRepairWallRequested()),
    bus.on('squad:unlock_hero_skills', ({ heroId }) => {
      if (unlockSquadHeroSkills(heroes, heroId)) emitSquadUpdated();
    })
  );
  return unsubs;
}
