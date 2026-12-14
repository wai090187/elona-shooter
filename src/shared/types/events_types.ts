import type {
  BossKind,
  EnemyKind,
  EnemyProjectileKind,
  RegularEnemyKind,
  TargetSnapshot,
} from './enemy_types';
import type {
  DamageType,
  FacingDirection,
  HeroClass,
  HeroSlotId,
  HeroSummary,
  PersonalPassiveId,
  PlayerActionState,
  ProjectileKind,
  TeamPassiveId,
} from './hero_types';

export interface GameEvents {
  'input:move': { axis: -1 | 0 | 1; axisY?: -1 | 0 | 1 };
  'input:jump': Record<string, never>;
  'input:aim': { x: number; y: number };
  'input:action': { action: PlayerActionState; heroId?: string };
  'input:revive': Record<string, never>;
  'input:toggle_auto_fire': { enabled: boolean };
  'input:toggle_no_cooldown': { enabled: boolean };
  'input:toggle_pause': { paused: boolean };
  'input:select_preview_clip': { clip: PlayerActionState; frameIndex?: number };

  'player:state_changed': {
    id: string;
    heroClass: HeroClass;
    state: PlayerActionState;
    frameIndex: number;
    totalFrames: number;
    hp: number;
    maxHp: number;
    shield: number;
    maxShield: number;
    level: number;
    exp: number;
    expToNextLevel: number;
    ammo: number;
    maxAmmo: number;
    reloadRemaining: number;
    damageBuffPercent?: number;
    damageBuffRemaining?: number;
    shieldBuffRemaining?: number;
    healBuffRemaining?: number;
    healBuffPerSec?: number;
    damageReductionPercent?: number;
    damageReductionRemaining?: number;
    invulnerableRemaining?: number;
    cooldowns: Record<string, number>;
    disabledSkills?: string[];
  };
  'player:leveled_up': {
    id: string;
    level: number;
    exp: number;
    expToNextLevel: number;
    x?: number;
    y?: number;
  };
  'player:bow_draw': { action: PlayerActionState };
  'player:projectile_spawned': {
    attackerId: string;
    projectileType: ProjectileKind;
    x: number;
    y: number;
    direction: FacingDirection;
    angle: number;
    aimX: number;
    aimY: number;
    damage: number;
    damageType?: DamageType;
    groundY: number;
    critChancePercent?: number;
    critDamagePercent?: number;
    knockbackX?: number;
    dotDps?: number;
    dotDuration?: number;
    slowPercent?: number;
    slowDuration?: number;
    freezeDuration?: number;
    chainCount?: number;
    fuseSeconds?: number;
    useLinearBullet?: boolean;
    maxRange?: number;
  };
  'player:died': { heroId?: string };
  'player:revived': { heroId?: string };
  'player:reloading': { heroId: string; duration: number };
  'player:melee_attack': {
    attackerId: string;
    kind: ProjectileKind;
    x: number;
    y: number;
    direction: FacingDirection;
    radius: number;
    comboStep?: 1 | 2 | 3;
    suppressAudio?: boolean;
  };
  'player:paladin_audio': {
    sound: 'pala_holy_jump_takeoff' | 'pala_holy_jump_land';
  };
  'monk:support_cast': {
    casterId: string;
    skill: 'monk_heal_single' | 'monk_shield_single' | 'monk_buff_damage' | 'monk_heal_all';
    targets: Array<{ heroId: string; x: number; y: number; label: string }>;
  };
  'monk:heal_tick': {
    heroId: string;
    x: number;
    y: number;
    amount: number;
  };
  'hero:damaged': {
    heroId: string;
    heroClass: HeroClass;
    slotId: HeroSlotId;
    damageType: DamageType;
    rawDamage: number;
    mitigatedDamage: number;
    shieldAbsorbed: number;
    hpDamage: number;
  };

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
  };
  'squad:select_hero': { heroId: string };
  'squad:set_slot': { slotId: HeroSlotId; heroClass: HeroClass | null };
  'squad:set_position': { slotId: HeroSlotId; x: number; y: number };
  'squad:swap_slots': { fromSlotId: HeroSlotId; toSlotId: HeroSlotId; x?: number; y?: number };
  'squad:upgrade_team_passive': { passiveId: TeamPassiveId };
  'squad:upgrade_personal_passive': { heroId: string; passiveId: PersonalPassiveId };
  'squad:toggle_hero_skill': { heroId: string; skillKey: string; enabled: boolean };
  'settings:updated': Record<string, never>;
}
