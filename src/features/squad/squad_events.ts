import type { EventBus } from '../../shared/event_bus';
import { runtimeConfig } from '../../shared/runtime_config';
import type {
  DamageType,
  HeroClass,
  HeroSlotId,
  PersonalPassiveId,
  TeamPassiveId,
} from '../../shared/types';

export interface SquadEventBindings {
  selectHero: (heroId: string) => void;
  setSlot: (slotId: HeroSlotId, heroClass: HeroClass | null, emitUpdate: boolean) => void;
  setPosition: (slotId: HeroSlotId, x: number, y: number) => void;
  swapSlots: (fromSlotId: HeroSlotId, toSlotId: HeroSlotId, x?: number, y?: number) => void;
  upgradeTeamPassive: (passiveId: TeamPassiveId) => boolean;
  upgradePersonalPassive: (heroId: string, passiveId: PersonalPassiveId) => boolean;
  toggleHeroSkill: (heroId: string, skillKey: string, enabled: boolean) => void;
  buyLevelSkillOffer: (offerId: string, optionId: string) => void;
  dismissLevelSkillOffer: (offerId: string) => void;
  onCurrencyUpdated: (totalCopper: number) => void;
  onPhaseStarted: (mapNumber: number, phaseIndex: number) => void;
  onPhaseCleared: () => void;
  onMapCleared: (mapNumber: number) => void;
  onHeroLeveledUp: (payload: { id: string; level: number; previousLevel?: number }) => void;
  markExpDirty: () => void;
  onEnemyAttack: (payload: {
    damage: number;
    damageType?: DamageType;
    isFlying?: boolean;
    attackerY?: number;
    attackerX?: number;
    targetHeroId?: string;
    hitsWall?: boolean;
  }) => void;
  onSettingsUpdated: (nextCastleMaxHp: number) => void;
}

export function bindSquadEvents(
  bus: EventBus,
  handlers: SquadEventBindings
): Array<() => void> {
  return [
    bus.on('squad:select_hero', ({ heroId }) => handlers.selectHero(heroId)),
    bus.on('squad:set_slot', ({ slotId, heroClass }) => handlers.setSlot(slotId, heroClass, true)),
    bus.on('squad:set_position', ({ slotId, x, y }) => handlers.setPosition(slotId, x, y)),
    bus.on('squad:swap_slots', ({ fromSlotId, toSlotId, x, y }) =>
      handlers.swapSlots(fromSlotId, toSlotId, x, y)
    ),
    bus.on('squad:upgrade_team_passive', ({ passiveId }) =>
      handlers.upgradeTeamPassive(passiveId)
    ),
    bus.on('squad:upgrade_personal_passive', ({ heroId, passiveId }) =>
      handlers.upgradePersonalPassive(heroId, passiveId)
    ),
    bus.on('squad:toggle_hero_skill', ({ heroId, skillKey, enabled }) =>
      handlers.toggleHeroSkill(heroId, skillKey, enabled)
    ),
    bus.on('squad:buy_level_skill_offer', ({ offerId, optionId }) =>
      handlers.buyLevelSkillOffer(offerId, optionId)
    ),
    bus.on('squad:dismiss_level_skill_offer', ({ offerId }) =>
      handlers.dismissLevelSkillOffer(offerId)
    ),
    bus.on('economy:currency_updated', ({ totalCopper }) =>
      handlers.onCurrencyUpdated(totalCopper)
    ),
    bus.on('level:phase_started', ({ mapNumber, phaseIndex }) => handlers.onPhaseStarted(mapNumber, phaseIndex)),
    bus.on('level:phase_cleared', () => handlers.onPhaseCleared()),
    bus.on('level:map_cleared', ({ mapNumber }) => handlers.onMapCleared(mapNumber)),
    bus.on('level:target_defeated', () => handlers.markExpDirty()),
    bus.on('player:leveled_up', (payload) => handlers.onHeroLeveledUp(payload)),
    bus.on('monk:heal_tick', () => handlers.markExpDirty()),
    bus.on('level:target_attacked_player', (payload) => handlers.onEnemyAttack(payload)),
    bus.on('settings:updated', () => {
      const nextCastleMax = Math.max(1, Math.round(runtimeConfig.progression.castleMaxHp ?? 50));
      handlers.onSettingsUpdated(nextCastleMax);
    }),
  ];
}
