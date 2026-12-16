import squadStats from './stats.json';
import levelStats from '../levels/stats.json';
import type { EventBus } from '../../shared/event_bus';
import { runtimeConfig } from '../../shared/runtime_config';
import type {
  HeroClass,
  HeroSlotId,
  HeroSummary,
  PersonalPassiveId,
  TeamPassiveId,
} from '../../shared/types';
import type { PlayerSnapshot } from '../player/player';
import { PaladinPlayer } from '../player/paladin';
import { SwordmanPlayer } from '../player/swordman';
import { bindSquadEvents } from './squad_events';
import {
  ALL_SLOT_IDS,
  GROUND_SLOT_IDS,
  LANE_SLOT_IDS,
  MELEE_SLOT_IDS,
  buildSlotLayouts,
  clampSlotCoordinates,
  collectGroundBlockers,
  createHeroForSlot,
  createInitialSlotPositions,
  isHeroAllowedInSlot,
  isMeleeHeroClass,
  isMeleeOnlySlot,
  isWallOnlySlot,
  type GroundBlocker,
  type HeroController,
  type SlotLayoutEntry,
} from './squad_slots';
import {
  executeMonkSupportSkill,
  shouldAutoCastMonkSkill,
  type AliveHeroEntry,
} from './squad_monk_ai';
import { routeEnemyAttack } from './squad_defense_routing';
import {
  applyPhaseClearHeal,
  applyPhaseStartShield,
  createInitialTeamPassives,
  getPersonalPassiveUpgradeCost,
  getTeamCoinMultiplier,
  getTeamExpMultiplier,
  getTeamPassiveUpgradeCost,
  syncHeroExpMultipliers,
} from './squad_passives';

export {
  ALL_SLOT_IDS,
  GROUND_SLOT_IDS,
  LANE_SLOT_IDS,
  MELEE_SLOT_IDS,
  getTeamPassiveUpgradeCost,
  isHeroAllowedInSlot,
  isMeleeHeroClass,
  isMeleeOnlySlot,
  isWallOnlySlot,
  type GroundBlocker,
  type HeroController,
  type SlotLayoutEntry,
};

export class SquadManager {
  private readonly bus: EventBus;
  private readonly stageWidth: number;
  private heroes = new Map<HeroSlotId, HeroController>();
  private slotPositions: Map<HeroSlotId, { x: number; y: number }>;
  private activeHeroId = '';
  private nextHeroSeq = 1;
  private castleMaxHp: number = Math.max(1, runtimeConfig.progression.castleMaxHp ?? 50);
  private castleHp: number = this.castleMaxHp;
  private reviveUiThrottle = 0;
  private expUiSyncDirty = false;
  private nightsCleared = 0;
  private totalCopper = squadStats.startingCopper;
  private teamPassives: Record<TeamPassiveId, number> = createInitialTeamPassives();
  private unsubscribers: Array<() => void> = [];

  constructor(bus: EventBus, stageWidth: number) {
    this.bus = bus;
    this.stageWidth = stageWidth;
    this.slotPositions = createInitialSlotPositions();

    this.setSlot('ground_0', 'archer', false);
    const firstHero = this.heroes.get('ground_0');
    if (firstHero) this.selectHero(firstHero.id);

    this.unsubscribers = bindSquadEvents(this.bus, {
      selectHero: (heroId) => this.selectHero(heroId),
      setSlot: (slotId, heroClass, emit) => this.setSlot(slotId, heroClass, emit),
      setPosition: (slotId, x, y) => this.setPosition(slotId, x, y),
      swapSlots: (from, to, x, y) => this.swapSlots(from, to, x, y),
      upgradeTeamPassive: (passiveId) => this.upgradeTeamPassive(passiveId),
      upgradePersonalPassive: (heroId, passiveId) =>
        this.upgradePersonalPassive(heroId, passiveId),
      toggleHeroSkill: (heroId, skillKey, enabled) =>
        this.toggleHeroSkill(heroId, skillKey, enabled),
      onCurrencyUpdated: (totalCopper) => {
        this.totalCopper = totalCopper;
      },
      onPhaseStarted: () => {
        if (applyPhaseStartShield(this.heroes, this.teamPassives.shield)) {
          this.emitSquadUpdated();
        }
      },
      onPhaseCleared: () => {
        if (applyPhaseClearHeal(this.heroes, this.teamPassives.heal)) {
          this.emitSquadUpdated();
        }
      },
      onMapCleared: () => {
        this.nightsCleared++;
        syncHeroExpMultipliers(this.heroes, this.getExpMultiplier());
        this.emitSquadUpdated();
      },
      markExpDirty: () => {
        this.expUiSyncDirty = true;
      },
      onEnemyAttack: (payload) =>
        routeEnemyAttack({
          bus: this.bus,
          heroes: this.heroes,
          slotPositions: this.slotPositions,
          getHeroById: (heroId) => this.getHeroById(heroId),
          castleHp: this.castleHp,
          castleMaxHp: this.castleMaxHp,
          insuranceRank: this.teamPassives.insurance,
          payload,
          onHeroDamaged: () => this.emitSquadUpdated(),
          onCastleDamaged: (nextHp) => {
            this.castleHp = nextHp;
            this.emitCastleUpdated();
            if (this.castleHp <= 0) this.bus.emit('level:castle_defeated', {});
          },
        }),
      onSettingsUpdated: (nextCastleMax) => {
        if (this.castleMaxHp !== nextCastleMax) {
          const ratio = this.castleMaxHp > 0 ? this.castleHp / this.castleMaxHp : 1;
          this.castleMaxHp = nextCastleMax;
          this.castleHp =
            this.castleHp <= 0
              ? 0
              : Math.min(nextCastleMax, Math.max(1, Math.round(nextCastleMax * ratio)));
          this.emitCastleUpdated();
        }
        syncHeroExpMultipliers(this.heroes, this.getExpMultiplier());
        this.emitSquadUpdated();
      },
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

  private getExpMultiplier(): number {
    return getTeamExpMultiplier(this.nightsCleared, this.teamPassives);
  }

  private getAliveHeroes(): AliveHeroEntry[] {
    const list: AliveHeroEntry[] = [];
    for (const slotId of ALL_SLOT_IDS) {
      const hero = this.heroes.get(slotId);
      if (hero && hero.isAlive()) list.push({ slotId, hero, snap: hero.getSnapshot() });
    }
    return list;
  }

  setSlot(slotId: HeroSlotId, heroClass: HeroClass | null, emitUpdate = true): void {
    if (!isHeroAllowedInSlot(slotId, heroClass)) return;
    const existing = this.heroes.get(slotId);
    if (existing) {
      existing.dispose();
      this.heroes.delete(slotId);
    }

    if (heroClass !== null) {
      const pos = this.slotPositions.get(slotId) ?? {
        x: levelStats.playerSpawnX,
        y: levelStats.playerSpawnY,
      };
      const hero = createHeroForSlot({
        bus: this.bus,
        stageWidth: this.stageWidth,
        slotId,
        heroClass,
        pos,
        id: `main_${heroClass}_${this.nextHeroSeq++}`,
        monkBridge: {
          shouldAutoCast: (skill, hasEnemies) =>
            shouldAutoCastMonkSkill(this.getAliveHeroes(), skill, hasEnemies),
          executeSupportSkill: (params) => {
            const targets = executeMonkSupportSkill(this.getAliveHeroes(), params);
            if (targets.length > 0) this.emitSquadUpdated();
            return targets;
          },
        },
      });
      hero.setExpMultiplier(this.getExpMultiplier());
      if (this.teamPassives.shield > 0) {
        const shieldStep = (runtimeConfig.passives.team.shield.stepPercent ?? 5) / 100;
        hero.applyPhaseShield(shieldStep * this.teamPassives.shield);
      }
      this.heroes.set(slotId, hero);

      if (!this.activeHeroId || !this.getHeroById(this.activeHeroId)) {
        this.activeHeroId = hero.id;
        hero.setFocused(true);
      } else {
        hero.setFocused(false);
      }
    } else if (!this.getHeroById(this.activeHeroId)) {
      const fallback = this.getFirstHero();
      this.activeHeroId = fallback?.id ?? '';
      fallback?.setFocused(true);
    }

    if (emitUpdate) this.emitSquadUpdated();
  }

  setPosition(slotId: HeroSlotId, x: number, y: number): void {
    if (slotId === 'tower' || slotId === 'wall') return;
    const hero = this.heroes.get(slotId);
    const clamped = clampSlotCoordinates(slotId, hero?.heroClass ?? null, x, y);
    this.slotPositions.set(slotId, clamped);
    if (hero) hero.setPosition(slotId, clamped.x, clamped.y);
    this.emitSquadUpdated();
  }

  moveHeroTo(heroId: string, x: number, y: number): void {
    const hero = this.getHeroById(heroId);
    if (!hero || !(hero instanceof SwordmanPlayer || hero instanceof PaladinPlayer)) return;
    hero.moveTo(x, y);
  }

  getGroundBlockers(): GroundBlocker[] {
    return collectGroundBlockers(this.heroes);
  }

  getTowerBlocker(): { heroId: string; x: number; y: number } | null {
    const towerHero = this.heroes.get('tower');
    if (!towerHero || !towerHero.isAlive()) return null;
    const snap = towerHero.getSnapshot();
    return { heroId: towerHero.id, x: snap.x, y: snap.y };
  }

  swapSlots(fromSlotId: HeroSlotId, toSlotId: HeroSlotId, dropX?: number, dropY?: number): void {
    if (fromSlotId === toSlotId) return;
    const fromHero = this.heroes.get(fromSlotId);
    if (!fromHero || !isHeroAllowedInSlot(toSlotId, fromHero.heroClass)) return;
    const toHero = this.heroes.get(toSlotId);
    if (toHero && !isHeroAllowedInSlot(fromSlotId, toHero.heroClass)) return;

    if (
      toSlotId !== 'tower' &&
      toSlotId !== 'wall' &&
      typeof dropX === 'number' &&
      typeof dropY === 'number'
    ) {
      this.slotPositions.set(
        toSlotId,
        clampSlotCoordinates(toSlotId, fromHero.heroClass, dropX, dropY)
      );
    }

    const toPos = this.slotPositions.get(toSlotId)!;
    const fromPos = this.slotPositions.get(fromSlotId)!;
    this.heroes.delete(fromSlotId);
    this.heroes.delete(toSlotId);
    fromHero.setPosition(toSlotId, toPos.x, toPos.y);
    this.heroes.set(toSlotId, fromHero);
    if (toHero) {
      toHero.setPosition(fromSlotId, fromPos.x, fromPos.y);
      this.heroes.set(fromSlotId, toHero);
    }
    this.emitSquadUpdated();
  }

  selectHero(heroId: string): void {
    let found = false;
    for (const hero of this.heroes.values()) {
      const match = hero.id === heroId;
      hero.setFocused(match);
      if (match) found = true;
    }
    if (found) {
      this.activeHeroId = heroId;
      this.emitSquadUpdated();
    }
  }

  getTeamUpgradeCost(passiveId: TeamPassiveId): number {
    return getTeamPassiveUpgradeCost(passiveId, this.teamPassives[passiveId] ?? 0);
  }

  getPersonalUpgradeCost(passiveId: PersonalPassiveId, currentRank: number): number {
    return getPersonalPassiveUpgradeCost(passiveId, currentRank);
  }

  upgradeTeamPassive(passiveId: TeamPassiveId): boolean {
    const cost = this.getTeamUpgradeCost(passiveId);
    if (this.totalCopper < cost) return false;
    this.bus.emit('economy:add_copper', { amount: -cost });
    this.teamPassives[passiveId]++;
    syncHeroExpMultipliers(this.heroes, this.getExpMultiplier());
    this.emitSquadUpdated();
    return true;
  }

  upgradePersonalPassive(heroId: string, passiveId: PersonalPassiveId): boolean {
    const hero = this.getHeroById(heroId);
    if (!hero) return false;
    const summary = hero.getSummary();
    if (runtimeConfig.passives.personal[passiveId].ammoOnly && !summary.usesAmmo) return false;
    const cost = this.getPersonalUpgradeCost(passiveId, summary.personalPassives[passiveId]);
    if (this.totalCopper < cost || !hero.upgradePersonalPassive(passiveId)) return false;
    this.bus.emit('economy:add_copper', { amount: -cost });
    this.emitSquadUpdated();
    return true;
  }

  toggleHeroSkill(heroId: string, skillKey: string, enabled: boolean): void {
    const hero = this.getHeroById(heroId);
    if (!hero) return;
    hero.setSkillEnabled(skillKey, enabled);
    this.emitSquadUpdated();
  }

  resetCastle(): void {
    this.castleMaxHp = Math.max(1, Math.round(runtimeConfig.progression.castleMaxHp ?? 50));
    this.castleHp = this.castleMaxHp;
    this.emitCastleUpdated();
  }

  getCastleStatus(): { hp: number; maxHp: number } {
    return { hp: this.castleHp, maxHp: this.castleMaxHp };
  }

  resetAll(): void {
    this.nightsCleared = 0;
    this.teamPassives = createInitialTeamPassives();
    this.resetCastle();
    for (const hero of this.heroes.values()) {
      hero.resetProgress();
      hero.setExpMultiplier(1);
    }
    this.emitSquadUpdated();
  }

  reviveAll(): void {
    for (const hero of this.heroes.values()) hero.revive();
    this.emitSquadUpdated();
  }

  update(dt: number): void {
    let anyReviving = false;
    let anyTransitioned = false;
    for (const hero of this.heroes.values()) {
      const wasAlive = hero.isAlive();
      hero.update(dt);
      const nowAlive = hero.isAlive();
      if (!nowAlive) anyReviving = true;
      if (wasAlive !== nowAlive) anyTransitioned = true;
    }

    if (anyTransitioned || this.expUiSyncDirty) {
      this.reviveUiThrottle = 0;
      this.expUiSyncDirty = false;
      this.emitSquadUpdated();
    } else if (anyReviving) {
      this.reviveUiThrottle += dt;
      if (this.reviveUiThrottle >= 0.2) {
        this.reviveUiThrottle = 0;
        this.emitSquadUpdated();
      }
    } else {
      this.reviveUiThrottle = 0;
    }
  }

  getGroundSnapshots(): PlayerSnapshot[] {
    return LANE_SLOT_IDS.flatMap((id) => {
      const h = this.heroes.get(id);
      return h ? [h.getSnapshot()] : [];
    });
  }

  getTowerSnapshot(): PlayerSnapshot | null {
    return this.heroes.get('tower')?.getSnapshot() ?? null;
  }

  getWallSnapshot(): PlayerSnapshot | null {
    return this.heroes.get('wall')?.getSnapshot() ?? null;
  }

  getAllSnapshots(): PlayerSnapshot[] {
    return ALL_SLOT_IDS.flatMap((id) => {
      const h = this.heroes.get(id);
      return h ? [h.getSnapshot()] : [];
    });
  }

  getSlotLayouts(): SlotLayoutEntry[] {
    return buildSlotLayouts(this.slotPositions, this.heroes);
  }

  getActiveHeroId(): string {
    return this.activeHeroId;
  }

  private getHeroById(heroId: string): HeroController | undefined {
    for (const hero of this.heroes.values()) {
      if (hero.id === heroId) return hero;
    }
    return undefined;
  }

  private getFirstHero(): HeroController | undefined {
    for (const slotId of ALL_SLOT_IDS) {
      const h = this.heroes.get(slotId);
      if (h) return h;
    }
    return undefined;
  }

  emitSquadUpdated(): void {
    const heroes: HeroSummary[] = [];
    for (const slotId of ALL_SLOT_IDS) {
      const hero = this.heroes.get(slotId);
      if (hero) heroes.push(hero.getSummary());
    }
    this.bus.emit('squad:updated', {
      heroes,
      activeHeroId: this.activeHeroId,
      teamPassives: { ...this.teamPassives },
      nightsCleared: this.nightsCleared,
      expMultiplier: this.getExpMultiplier(),
      coinMultiplier: getTeamCoinMultiplier(this.nightsCleared, this.teamPassives),
    });
  }

  emitCastleUpdated(): void {
    this.bus.emit('level:castle_updated', {
      hp: this.castleHp,
      maxHp: this.castleMaxHp,
      defeated: this.castleHp <= 0,
    });
  }
}
