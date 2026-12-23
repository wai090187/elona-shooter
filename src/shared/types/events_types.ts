import type { CastleStateSnapshot, CastleUpgradeId } from '../castle_types';
import type { MercenaryKind, MercenaryStateSnapshot } from '../mercenary_types';
import type { CombatAndEconomyEvents } from './combat_events_types';
import type {
  BossKind,
  EnemyKind,
  EnemyProjectileKind,
  RegularEnemyKind,
  TargetSnapshot,
} from './enemy_types';
import type { PendingSkillOffer } from '../progression';
import type {
  DamageType,
  HeroClass,
  HeroSlotId,
  HeroSummary,
  PersonalPassiveId,
  TeamPassiveId,
} from './hero_types';
import type { PlayerAndInputEvents } from './player_events_types';

export interface GameEvents extends PlayerAndInputEvents, CombatAndEconomyEvents {
  'level:spawn_enemy': { kind: RegularEnemyKind; x: number; y: number };
  'level:spawn_boss': { kind: BossKind; x: number; y: number };
  'level:reset_enemies': Record<string, never>;
  'level:set_map': { mapNumber: number };
  'level:targets_updated': { targets: TargetSnapshot[] };
  'level:bosses_updated': { targets: TargetSnapshot[] };
  'level:target_attacked_player': {
    attackerId?: number;
    damage: number;
    damageType?: DamageType;
    isFlying?: boolean;
    attackerY?: number;
    attackerX?: number;
    targetHeroId?: string;
    hitsWall?: boolean;
    pierceHeroes?: number;
    splashRadius?: number;
    ignoresHeavyArmor?: boolean;
    isReflect?: boolean;
    stunDuration?: number;
    dotDps?: number;
    dotDuration?: number;
  };
  'level:castle_updated': { hp: number; maxHp: number; defeated: boolean };
  'level:castle_damaged': { damage: number; hp: number; maxHp: number; x: number; y: number };
  'level:castle_blocked': { x: number; y: number };
  'level:castle_defeated': Record<string, never>;
  'level:phase_started': { mapNumber: number; phaseIndex: number };
  'level:phase_cleared': { mapNumber: number; phaseIndex: number };
  'level:map_cleared': { mapNumber: number };
  'level:target_defeated': {
    id: number;
    kind: EnemyKind;
    score: number;
    killerId?: string;
    x: number;
    y: number;
    totalDefeated: number;
  };
  'level:stage_progress': {
    mapNumber: number;
    totalMaps: number;
    phaseIndex: number;
    totalPhases: number;
    phaseRemaining: number;
    phaseTotal: number;
    mapRemaining: number;
    mapTotal: number;
    breakRemaining: number;
    hasBossInPhase: boolean;
    completedAllMaps: boolean;
  };

  'enemy:projectile_spawned': {
    attackerId?: number;
    kind: EnemyProjectileKind;
    x: number;
    y: number;
    targetX: number;
    targetY: number;
    laneY?: number;
    targetHeroId?: string;
    hitsWall?: boolean;
    ignoresHeavyArmor?: boolean;
    pierceAllHeroesToWall?: boolean;
    damage: number;
    damageType?: DamageType;
    speed: number;
    splashRadius?: number;
    dotDps?: number;
    dotDuration?: number;
  };
  'enemy:healed': { targetId: number; x: number; y: number; amount: number };
  'enemy:piercing_bolt_tick': {
    attackerId?: number; prevX: number; nextX: number; laneY: number;
    damage: number; damageType: DamageType; ignoresHeavyArmor?: boolean; hitHeroIds: Set<string>;
  };
  'enemy:boss_attacked': {
    kind: BossKind;
    x: number;
    y: number;
    damage: number;
    damageType?: DamageType;
  };

  'squad:updated': {
    heroes: HeroSummary[];
    activeHeroId: string;
    teamPassives: Record<TeamPassiveId, number>;
    nightsCleared: number;
    expMultiplier: number;
    coinMultiplier: number;
    unlockedHeroes: HeroClass[];
    pendingSkillOffers: PendingSkillOffer[];
  };
  'squad:select_hero': { heroId: string };
  'squad:set_slot': { slotId: HeroSlotId; heroClass: HeroClass | null };
  'squad:set_position': { slotId: HeroSlotId; x: number; y: number };
  'squad:swap_slots': { fromSlotId: HeroSlotId; toSlotId: HeroSlotId; x?: number; y?: number };
  'squad:upgrade_team_passive': { passiveId: TeamPassiveId };
  'squad:upgrade_personal_passive': { heroId: string; passiveId: PersonalPassiveId };
  'squad:toggle_hero_skill': { heroId: string; skillKey: string; enabled: boolean };
  'squad:unlock_hero_skills': { heroId?: string };
  'squad:buy_level_skill_offer': { offerId: string; optionId: string };
  'squad:dismiss_level_skill_offer': { offerId: string };
  'squad:hero_unlocked': { heroClass: HeroClass; displayName: string; slotId: HeroSlotId; slotLabel: string };
  'squad:auto_skill_picked': { heroId: string; label: string; nextLevel: number; x: number; y: number };
  'castle:updated': CastleStateSnapshot;
  'castle:upgrade': { upgradeId: CastleUpgradeId };
  'castle:repair_wall': Record<string, never>;
  'castle:buy_weapon': { offerId: string };
  'castle:buy_armor': { offerId: string };
  'castle:repaired': { amount: number; hp: number; maxHp: number; cost: number };
  'castle:continue_next_map': { nextMapNumber: number };
  'mercenary:updated': MercenaryStateSnapshot;
  'mercenary:hire': { offerId: string };
  'mercenary:cheat_add': { kind: MercenaryKind };
  'mercenary:cheat_max_slots': Record<string, never>;
  'mercenary:rebuy': { mercId: string };
  'mercenary:dismiss': { mercId: string };
  'mercenary:set_position': { mercId: string; x: number; y: number };
  'mercenary:notice': { text: string; color: string; x?: number; y?: number };
  'settings:updated': Record<string, never>;
}
