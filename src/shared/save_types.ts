import type { ArmorOffer, CastleUpgradeId, EquippedHeroGear, WeaponOffer } from './castle_types';
import type { MercenaryOffer, MercenaryStatRoll, MercenaryKind, MercenaryAnimState } from './mercenary_types';
import type { PendingSkillOffer } from './progression';
import type { DamageType, HeroClass, HeroSlotId, PersonalPassiveId, TeamPassiveId } from './types';

export const MAX_SAVE_SLOTS = 10;
export const SAVE_VERSION = 1;

export interface SavedHeroState {
  id: string;
  heroClass: HeroClass;
  slotId: HeroSlotId;
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  shield: number;
  maxShield: number;
  level: number;
  exp: number;
  expToNextLevel: number;
  ammo: number;
  maxAmmo: number;
  reviveRemaining: number;
  reviveTotal: number;
  personalPassives: Record<PersonalPassiveId, number>;
  skillLevels: Record<string, number>;
  disabledSkills: string[];
  allSkillsUnlocked?: boolean;
}

export interface SavedSquadState {
  nightsCleared: number;
  unlockedHeroes: HeroClass[];
  teamPassives: Record<TeamPassiveId, number>;
  activeHeroId: string;
  slotPositions: Partial<Record<HeroSlotId, { x: number; y: number }>>;
  nextHeroSeq: number;
  nextOfferSeq: number;
  pendingSkillOffers: PendingSkillOffer[];
  castleHp: number;
  castleMaxHp: number;
  wallHpBonusPercent: number;
  wallDrPercent: number;
  wallAutoRepairPerPhase: number;
  heroes: SavedHeroState[];
}

export interface SavedStageState {
  mapNumber: number;
  totalCopper: number;
  coinMultiplier: number;
}

export interface SavedCastleState {
  upgrades: Record<CastleUpgradeId, number>;
  weaponOffers: WeaponOffer[];
  armorOffers: ArmorOffer[];
  equippedByHero: Partial<Record<HeroClass, EquippedHeroGear>>;
  shopMapNumber: number;
  nextOfferSeq: number;
}

export interface SavedMercenaryUnit {
  id: string;
  kind: MercenaryKind;
  name: string;
  level?: number;
  exp?: number;
  expToNextLevel?: number;
  slotIndex: number;
  x: number;
  y: number;
  baseMaxHp: number;
  baseDamage: number;
  maxHp: number;
  hp: number;
  damage: number;
  damageType: DamageType;
  attackCooldown: number;
  range: number;
  critChancePercent: number;
  critDamagePercent: number;
  dodgeChancePercent: number;
  dailySalaryCopper: number;
  alive: boolean;
  animState: MercenaryAnimState;
  revivesLeft: number;
  reviveTimer: number;
  revivesOnNextMap: boolean;
  rolls: MercenaryStatRoll[];
}

export interface SavedMercenaryState {
  hired: SavedMercenaryUnit[];
  offers: MercenaryOffer[];
  lastPaidMap: number;
  shopMap: number;
  seq: number;
}

export interface GameSaveData {
  version: number;
  stage: SavedStageState;
  squad: SavedSquadState;
  castle: SavedCastleState;
  mercenaries: SavedMercenaryState;
}

export interface SaveSlotSummary {
  mapNumber: number;
  totalCopper: number;
  castleHp: number;
  castleMaxHp: number;
  heroCount: number;
  mercCount: number;
  activeHeroClass: HeroClass;
}

export interface SaveSlotEntry {
  slotId: number;
  savedAt: number;
  label: string;
  isQuickSave?: boolean;
  summary: SaveSlotSummary;
  data: GameSaveData;
}
