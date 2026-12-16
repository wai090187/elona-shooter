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
  ProjectileKind,
  TeamPassiveId,
} from './hero_types';
import type { PlayerAndInputEvents } from './player_events_types';

export interface GameEvents extends PlayerAndInputEvents {
  'level:spawn_enemy': { kind: RegularEnemyKind; x: number; y: number };
  'level:spawn_boss': { kind: BossKind; x: number; y: number };
  'level:reset_enemies': Record<string, never>;
  'level:set_map': { mapNumber: number };
  'level:targets_updated': { targets: TargetSnapshot[] };
  'level:bosses_updated': { targets: TargetSnapshot[] };
  'level:target_attacked_player': {
    damage: number;
    damageType?: DamageType;
    isFlying?: boolean;
    attackerY?: number;
    attackerX?: number;
    targetHeroId?: string;
    hitsWall?: boolean;
  };
  'level:castle_updated': { hp: number; maxHp: number; defeated: boolean };
  'level:castle_damaged': { damage: number; hp: number; maxHp: number; x: number; y: number };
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
    kind: EnemyProjectileKind;
    x: number;
    y: number;
    targetX: number;
    targetY: number;
    laneY?: number;
    targetHeroId?: string;
    hitsWall?: boolean;
    damage: number;
    damageType?: DamageType;
    speed: number;
  };
  'enemy:boss_attacked': {
    kind: BossKind;
    x: number;
    y: number;
    damage: number;
    damageType?: DamageType;
  };

  'combat:projectile_hit': {
    targetId: number;
    attackerId?: string;
    damage: number;
    damageType?: DamageType;
    damageMultiplier?: number;
    projectileType: ProjectileKind;
    x: number;
    y: number;
    isCrit?: boolean;
    isWeakSpot?: boolean;
    knockbackX?: number;
    dotDps?: number;
    dotDuration?: number;
    slowPercent?: number;
    slowDuration?: number;
    freezeDuration?: number;
    stunDuration?: number;
  };
  'combat:dot_tick': {
    x: number;
    y: number;
    damage: number;
    attackerId?: string;
    projectileType?: ProjectileKind;
  };
  'combat:explosion': {
    kind: 'fire' | 'bazooka' | 'grenade';
    x: number;
    y: number;
  };
  'combat:projectile_fired_count': { totalFired: number };
  'economy:currency_updated': {
    totalCopper: number;
    gold: number;
    silver: number;
    copper: number;
  };
  'economy:add_copper': { amount: number; reason?: string; x?: number; y?: number };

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
  'squad:buy_level_skill_offer': { offerId: string; optionId: string };
  'squad:dismiss_level_skill_offer': { offerId: string };
  'squad:hero_unlocked': { heroClass: HeroClass; displayName: string; slotId: HeroSlotId; slotLabel: string };
  'settings:updated': Record<string, never>;
}
