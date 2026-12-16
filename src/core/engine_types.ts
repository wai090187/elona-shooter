import type { AudioEngine } from './audio';
import type { InputController } from './input';
import type { LoadedBossAtlas } from '../features/bosses/boss_atlas';
import type { BossManager } from '../features/bosses/boss_manager';
import type { CombatSystem } from '../features/combat/combat';
import type { CombatDamageTracker } from '../features/combat/damage_tracker';
import type { LoadedEnemyAtlas } from '../features/enemies/enemy_atlas';
import type { EnemyManager } from '../features/enemies/enemy_manager';
import type { DefenseStage } from '../features/levels/defense_stage';
import type { LoadedGunnerAtlas } from '../features/player/gunner_atlas';
import type { LoadedMageAtlas } from '../features/player/mage_atlas';
import type { LoadedMonkAtlas } from '../features/player/monk_atlas';
import type { LoadedPaladinAtlas } from '../features/player/paladin_atlas';
import type { LoadedSpriteAtlas } from '../features/player/sprite_atlas';
import type { LoadedSwordmanAtlas } from '../features/player/swordman_atlas';
import type { SlotLayoutEntry, SquadManager } from '../features/squad/squad_manager';
import squadStats from '../features/squad/stats.json';
import type { EventBus } from '../shared/event_bus';
import { INITIAL_UNLOCKED_HEROES, type PendingSkillOffer } from '../shared/progression';
import { runtimeConfig } from '../shared/runtime_config';
import type { HeroClass, HeroSummary, PlayerActionState, TeamPassiveId } from '../shared/types';
import type { CurrencyUi, StageProgressUi } from '../ui/hud';

export interface GameEngineInstance {
  bus: EventBus;
  input: InputController;
  audio: AudioEngine;
  squad: SquadManager;
  enemies: EnemyManager;
  bosses: BossManager;
  combat: CombatSystem;
  damageTracker: CombatDamageTracker;
  stage: DefenseStage;
}

export interface ArenaAtlases {
  archer: LoadedSpriteAtlas;
  gunner: LoadedGunnerAtlas;
  swordman: LoadedSwordmanAtlas;
  monk: LoadedMonkAtlas;
  mage: LoadedMageAtlas;
  paladin: LoadedPaladinAtlas;
  enemy: LoadedEnemyAtlas;
  boss: LoadedBossAtlas;
}

export interface PlayerUiState {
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
  skillLevels?: Record<string, number>;
}

export interface SquadUiState {
  heroes: HeroSummary[];
  slots: SlotLayoutEntry[];
  activeHeroId: string;
  teamPassives: Record<TeamPassiveId, number>;
  nightsCleared: number;
  expMultiplier: number;
  coinMultiplier: number;
  unlockedHeroes: HeroClass[];
  pendingSkillOffers: PendingSkillOffer[];
}

export function createInitialPlayerUi(): PlayerUiState {
  return {
    id: 'main_archer_1',
    heroClass: 'archer',
    state: 'idle',
    frameIndex: 0,
    totalFrames: 6,
    hp: runtimeConfig.archer.maxHp,
    maxHp: runtimeConfig.archer.maxHp,
    shield: 0,
    maxShield: runtimeConfig.archer.maxHp,
    level: 1,
    exp: 0,
    expToNextLevel: runtimeConfig.archer.expBase ?? 100,
    ammo: 0,
    maxAmmo: 0,
    reloadRemaining: 0,
    cooldowns: {},
    skillLevels: {},
  };
}

export function createInitialSquadUi(): SquadUiState {
  return {
    heroes: [],
    slots: [],
    activeHeroId: '',
    teamPassives: { cook: 1, insurance: 1, rich: 1, heal: 1, shield: 0 },
    nightsCleared: 0,
    expMultiplier: 1,
    coinMultiplier: 1,
    unlockedHeroes: [...INITIAL_UNLOCKED_HEROES],
    pendingSkillOffers: [],
  };
}

export function createInitialStageProgress(): StageProgressUi {
  return {
    mapNumber: 1,
    totalMaps: 20,
    phaseIndex: 1,
    totalPhases: 3,
    phaseRemaining: 7,
    phaseTotal: 7,
    mapRemaining: 20,
    mapTotal: 20,
    breakRemaining: 0,
    hasBossInPhase: false,
    completedAllMaps: false,
  };
}

export function createInitialCurrency(): CurrencyUi {
  return {
    totalCopper: squadStats.startingCopper,
    gold: 0,
    silver: 5,
    copper: 0,
  };
}
