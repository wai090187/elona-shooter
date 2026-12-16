import squadStats from './stats.json';
import type { EventBus } from '../../shared/event_bus';
import { runtimeConfig } from '../../shared/runtime_config';
import type { HeroClass, HeroSlotId, PersonalPassiveId, TeamPassiveId } from '../../shared/types';
import type { PlayerSnapshot } from '../player/player';
import {
  buildSlotLayouts, collectAliveHeroEntries, collectGroundBlockers, collectSlotSnapshots, collectTowerBlocker, findFirstSquadHero, findSquadHeroById,
} from './squad_slot_layout';
import {
  ALL_SLOT_IDS, GROUND_SLOT_IDS, LANE_SLOT_IDS, MELEE_SLOT_IDS, createInitialSlotPositions,
  isHeroAllowedInSlot, isMeleeHeroClass, isMeleeOnlySlot, isWallOnlySlot,
  type GroundBlocker, type HeroController, type HeroFactory, type SlotLayoutEntry,
} from './squad_slots';
import { createInitialTeamPassives, getPersonalPassiveUpgradeCost, getTeamExpMultiplier, getTeamPassiveUpgradeCost } from './squad_passives';
import { attachSquadManagerSubscriptions } from './squad_manager_bindings';
import { selectSquadHero, setSquadSlotHero, setSquadSlotPosition, swapSquadSlotHeroes } from './squad_slot_operations';
import { emitSquadSnapshot, resetSquadHeroesProgress, stepSquadHeroes, upgradeSquadPersonalPassive, upgradeSquadTeamPassive } from './squad_state_ops';

export { ALL_SLOT_IDS, GROUND_SLOT_IDS, LANE_SLOT_IDS, MELEE_SLOT_IDS, getTeamPassiveUpgradeCost, isHeroAllowedInSlot, isMeleeHeroClass, isMeleeOnlySlot, isWallOnlySlot, type GroundBlocker, type HeroController, type SlotLayoutEntry };

export class SquadManager {
  private readonly bus: EventBus;
  private readonly stageWidth: number;
  private readonly heroFactory: HeroFactory;
  private heroes = new Map<HeroSlotId, HeroController>();
  private slotPositions: Map<HeroSlotId, { x: number; y: number }>;
  private activeHeroId = '';
  private nextHeroSeq = 1;
  private castleMaxHp: number = Math.max(1, runtimeConfig.progression.castleMaxHp ?? 50);
  private castleHp: number = this.castleMaxHp;
  private tickState = { reviveUiThrottle: 0, expUiSyncDirty: false };
  private nightsCleared = 0;
  private totalCopper = squadStats.startingCopper;
  private teamPassives: Record<TeamPassiveId, number> = createInitialTeamPassives();
  private unsubscribers: Array<() => void> = [];

  constructor(bus: EventBus, stageWidth: number, heroFactory: HeroFactory) {
    this.bus = bus;
    this.stageWidth = stageWidth;
    this.heroFactory = heroFactory;
    this.slotPositions = createInitialSlotPositions();
    this.setSlot('ground_0', 'archer', false);
    const firstHero = this.heroes.get('ground_0');
    if (firstHero) this.selectHero(firstHero.id);

    this.unsubscribers = attachSquadManagerSubscriptions({
      bus: this.bus, heroes: this.heroes, slotPositions: this.slotPositions, teamPassives: this.teamPassives,
      getCastleState: () => ({ hp: this.castleHp, maxHp: this.castleMaxHp }),
      setCastleState: (hp, maxHp) => { this.castleHp = hp; if (maxHp !== undefined) this.castleMaxHp = maxHp; },
      getExpMultiplier: () => this.getExpMultiplier(), getHeroById: (id) => findSquadHeroById(this.heroes, id),
      selectHero: (id) => this.selectHero(id), setSlot: (s, c, e) => this.setSlot(s, c, e),
      setPosition: (s, x, y) => this.setPosition(s, x, y), swapSlots: (f, t, x, y) => this.swapSlots(f, t, x, y),
      upgradeTeamPassive: (id) => this.upgradeTeamPassive(id),
      upgradePersonalPassive: (h, id) => this.upgradePersonalPassive(h, id),
      toggleHeroSkill: (h, k, e) => this.toggleHeroSkill(h, k, e),
      onCopperUpdated: (c) => { this.totalCopper = c; }, onNightCleared: () => { this.nightsCleared++; },
      markExpDirty: () => { this.tickState.expUiSyncDirty = true; },
      emitSquadUpdated: () => this.emitSquadUpdated(), emitCastleUpdated: () => this.emitCastleUpdated(),
    });
    this.emitSquadUpdated();
    this.emitCastleUpdated();
  }

  dispose(): void {
    for (const hero of this.heroes.values()) hero.dispose();
    this.heroes.clear();
    for (const unsub of this.unsubscribers) unsub();
    this.unsubscribers = [];
  }

  private getExpMultiplier(): number { return getTeamExpMultiplier(this.nightsCleared, this.teamPassives); }

  setSlot(slotId: HeroSlotId, heroClass: HeroClass | null, emitUpdate = true): void {
    const res = setSquadSlotHero({
      bus: this.bus, stageWidth: this.stageWidth, heroFactory: this.heroFactory,
      heroes: this.heroes, slotPositions: this.slotPositions, slotId, heroClass,
      nextHeroSeq: this.nextHeroSeq, activeHeroId: this.activeHeroId,
      expMultiplier: this.getExpMultiplier(), shieldRank: this.teamPassives.shield,
      getAliveHeroes: () => collectAliveHeroEntries(this.heroes),
      getHeroById: (id) => findSquadHeroById(this.heroes, id),
      getFirstHero: () => findFirstSquadHero(this.heroes),
      onEmitSquadUpdated: () => this.emitSquadUpdated(),
    });
    if (!res) return;
    this.nextHeroSeq = res.nextHeroSeq;
    this.activeHeroId = res.activeHeroId;
    if (emitUpdate) this.emitSquadUpdated();
  }

  setPosition(slotId: HeroSlotId, x: number, y: number): void {
    if (setSquadSlotPosition(this.heroes, this.slotPositions, slotId, x, y)) this.emitSquadUpdated();
  }
  moveHeroTo(heroId: string, x: number, y: number): void {
    const hero = findSquadHeroById(this.heroes, heroId);
    if (hero && isMeleeHeroClass(hero.heroClass) && 'moveTo' in hero) hero.moveTo(x, y);
  }
  getGroundBlockers(): GroundBlocker[] { return collectGroundBlockers(this.heroes); }
  getTowerBlocker(): { heroId: string; x: number; y: number } | null { return collectTowerBlocker(this.heroes); }
  swapSlots(fromSlotId: HeroSlotId, toSlotId: HeroSlotId, dropX?: number, dropY?: number): void {
    if (swapSquadSlotHeroes(this.heroes, this.slotPositions, fromSlotId, toSlotId, dropX, dropY)) this.emitSquadUpdated();
  }
  selectHero(heroId: string): void {
    if (selectSquadHero(this.heroes, heroId)) { this.activeHeroId = heroId; this.emitSquadUpdated(); }
  }
  getTeamUpgradeCost(passiveId: TeamPassiveId): number { return getTeamPassiveUpgradeCost(passiveId, this.teamPassives[passiveId] ?? 0); }
  getPersonalUpgradeCost(passiveId: PersonalPassiveId, currentRank: number): number { return getPersonalPassiveUpgradeCost(passiveId, currentRank); }
  upgradeTeamPassive(passiveId: TeamPassiveId): boolean {
    const ok = upgradeSquadTeamPassive(this.bus, this.heroes, this.teamPassives, passiveId, this.totalCopper, this.nightsCleared);
    if (ok) this.emitSquadUpdated();
    return ok;
  }
  upgradePersonalPassive(heroId: string, passiveId: PersonalPassiveId): boolean {
    const ok = upgradeSquadPersonalPassive(this.bus, findSquadHeroById(this.heroes, heroId), passiveId, this.totalCopper);
    if (ok) this.emitSquadUpdated();
    return ok;
  }
  toggleHeroSkill(heroId: string, skillKey: string, enabled: boolean): void {
    const hero = findSquadHeroById(this.heroes, heroId);
    if (!hero) return;
    hero.setSkillEnabled(skillKey, enabled);
    this.emitSquadUpdated();
  }
  resetCastle(): void {
    this.castleMaxHp = Math.max(1, Math.round(runtimeConfig.progression.castleMaxHp ?? 50));
    this.castleHp = this.castleMaxHp;
    this.emitCastleUpdated();
  }
  getCastleStatus(): { hp: number; maxHp: number } { return { hp: this.castleHp, maxHp: this.castleMaxHp }; }
  resetAll(): void {
    this.nightsCleared = 0; this.teamPassives = createInitialTeamPassives(); this.resetCastle();
    resetSquadHeroesProgress(this.heroes); this.emitSquadUpdated();
  }
  reviveAll(): void { for (const h of this.heroes.values()) h.revive(); this.emitSquadUpdated(); }
  update(dt: number): void { if (stepSquadHeroes(this.heroes, dt, this.tickState)) this.emitSquadUpdated(); }
  getGroundSnapshots(): PlayerSnapshot[] { return collectSlotSnapshots(this.heroes, LANE_SLOT_IDS); }
  getTowerSnapshot(): PlayerSnapshot | null { return this.heroes.get('tower')?.getSnapshot() ?? null; }
  getWallSnapshot(): PlayerSnapshot | null { return this.heroes.get('wall')?.getSnapshot() ?? null; }
  getAllSnapshots(): PlayerSnapshot[] { return collectSlotSnapshots(this.heroes, ALL_SLOT_IDS); }
  getSlotLayouts(): SlotLayoutEntry[] { return buildSlotLayouts(this.slotPositions, this.heroes); }
  getActiveHeroId(): string { return this.activeHeroId; }
  emitSquadUpdated(): void { emitSquadSnapshot(this.bus, this.heroes, this.activeHeroId, this.teamPassives, this.nightsCleared); }
  emitCastleUpdated(): void { this.bus.emit('level:castle_updated', { hp: this.castleHp, maxHp: this.castleMaxHp, defeated: this.castleHp <= 0 }); }
}
