import type { AudioEngine } from './audio';
import type { InputController } from './input';
import type { LoadedBossAtlas } from '../features/bosses/boss_atlas';
import type { BossManager } from '../features/bosses/boss_manager';
import type { CastleManager } from '../features/castle/castle_manager';
import type { CombatSystem } from '../features/combat/combat';
import type { CombatDamageTracker, HeroDamageReport } from '../features/combat/damage_tracker';
import type { LoadedEnemyAtlas } from '../features/enemies/enemy_atlas';
import type { EnemyManager } from '../features/enemies/enemy_manager';
import type { DefenseStage } from '../features/levels/defense_stage';
import type { LoadedMercenaryAtlas } from '../features/mercenaries/mercenary_atlas';
import type { MercenaryManager } from '../features/mercenaries/mercenary_manager';
import type { LoadedGunnerAtlas } from '../features/player/gunner_atlas';
import type { LoadedMageAtlas } from '../features/player/mage_atlas';
import type { LoadedMonkAtlas } from '../features/player/monk_atlas';
import type { LoadedPaladinAtlas } from '../features/player/paladin_atlas';
import type { LoadedSpriteAtlas } from '../features/player/sprite_atlas';
import type { LoadedSwordmanAtlas } from '../features/player/swordman_atlas';
import type { SlotLayoutEntry, SquadManager } from '../features/squad/squad_manager';
import type { EventBus } from '../shared/event_bus';
import type { PendingSkillOffer } from '../shared/progression';
import type { HeroClass, HeroSummary, PlayerActionState, TeamPassiveId } from '../shared/types';
export {
  createInitialCastleSnapshot, createInitialCurrency, createInitialMercenarySnapshot,
  createInitialPlayerUi, createInitialSquadUi, createInitialStageProgress,
} from './engine_initial_state';

export interface MapClearUiState {
  mapNumber: number;
  nextMapNumber: number;
  completedAllMaps: boolean;
  reports: HeroDamageReport[];
}

export interface GameEngineInstance {
  bus: EventBus;
  input: InputController;
  audio: AudioEngine;
  squad: SquadManager;
  castle: CastleManager;
  mercenaries: MercenaryManager;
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
  mercenary: LoadedMercenaryAtlas;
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
  allSkillsUnlocked?: boolean;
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
