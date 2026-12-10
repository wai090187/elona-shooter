import squadStats from './stats.json';
import levelStats from '../levels/stats.json';
import type { EventBus } from '../../shared/event_bus';
import type {
  HeroClass,
  HeroSlotId,
  HeroSummary,
  PersonalPassiveId,
  TeamPassiveId,
} from '../../shared/types';
import { ArcherPlayer, type PlayerSnapshot } from '../player/player';
import { GunnerPlayer } from '../player/gunner';

export type HeroController = ArcherPlayer | GunnerPlayer;

export const GROUND_SLOT_IDS: readonly HeroSlotId[] = [
  'ground_0',
  'ground_1',
  'ground_2',
  'ground_3',
];
export const ALL_SLOT_IDS: readonly HeroSlotId[] = [
  'tower',
  'ground_0',
  'ground_1',
  'ground_2',
  'ground_3',
];

export interface SlotLayoutEntry {
  slotId: HeroSlotId;
  label: string;
  x: number;
  y: number;
  isTower: boolean;
  heroClass: HeroClass | null;
}

export class SquadManager {
  private readonly bus: EventBus;
  private readonly stageWidth: number;
  private heroes = new Map<HeroSlotId, HeroController>();
  private slotPositions = new Map<HeroSlotId, { x: number; y: number }>();
  private activeHeroId = '';
  private nextHeroSeq = 1;
  private damageRoundRobin = 0;

  private nightsCleared = 0;
  private totalCopper = squadStats.startingCopper;
  private teamPassives: Record<TeamPassiveId, number> = {
    cook: 1,
    insurance: 1,
    rich: 1,
    heal: 1,
    shield: 1,
  };

  private unsubscribers: Array<() => void> = [];

  constructor(bus: EventBus, stageWidth: number) {
    this.bus = bus;
    this.stageWidth = stageWidth;

    for (const slotId of ALL_SLOT_IDS) {
      const cfg = (squadStats.slots as Record<HeroSlotId, { x: number; y: number }>)[slotId];
      this.slotPositions.set(slotId, { x: cfg.x, y: cfg.y });
    }

    // Default squad: Archer on top Watchtower (anti-air) + Archer & Gunner below Watchtower
    this.setSlot('tower', 'archer', false);
    this.setSlot('ground_0', 'archer', false);
    this.setSlot('ground_1', 'gunner', false);

    const firstHero = this.heroes.get('ground_0') ?? this.heroes.get('tower');
    if (firstHero) {
      this.selectHero(firstHero.id);
    }

    this.bindEvents();
    this.emitSquadUpdated();
  }

  private bindEvents(): void {
    this.unsubscribers.push(
      this.bus.on('squad:select_hero', ({ heroId }) => this.selectHero(heroId)),
      this.bus.on('squad:set_slot', ({ slotId, heroClass }) => this.setSlot(slotId, heroClass, true)),
      this.bus.on('squad:set_position', ({ slotId, x, y }) => this.setPosition(slotId, x, y)),
      this.bus.on('squad:upgrade_team_passive', ({ passiveId }) => this.upgradeTeamPassive(passiveId)),
      this.bus.on('squad:upgrade_personal_passive', ({ heroId, passiveId }) =>
        this.upgradePersonalPassive(heroId, passiveId)
      ),
      this.bus.on('economy:currency_updated', ({ totalCopper }) => {
        this.totalCopper = totalCopper;
      }),
      this.bus.on('level:phase_started', () => {
        const shieldFrac = 0.05 * this.teamPassives.shield;
        if (shieldFrac > 0) {
          for (const hero of this.heroes.values()) {
            hero.applyPhaseShield(shieldFrac);
          }
          this.emitSquadUpdated();
        }
      }),
      this.bus.on('level:phase_cleared', () => {
        const healFrac = 0.05 * this.teamPassives.heal;
        if (healFrac > 0) {
          for (const hero of this.heroes.values()) {
            hero.applyPhaseHeal(healFrac);
          }
          this.emitSquadUpdated();
        }
      }),
      this.bus.on('level:map_cleared', () => {
        this.nightsCleared++;
        this.syncExpMultipliers();
        this.emitSquadUpdated();
      }),
      this.bus.on('level:target_attacked_player', ({ damage }) => {
        this.routeEnemyAttack(damage);
      })
    );
  }

  dispose(): void {
    for (const hero of this.heroes.values()) {
      hero.dispose();
    }
    this.heroes.clear();
    for (const unsub of this.unsubscribers) unsub();
    this.unsubscribers = [];
  }

  private getExpMultiplier(): number {
    return 1 + this.nightsCleared * 0.05 * this.teamPassives.cook;
  }

  private getCoinMultiplier(): number {
    return 1 + this.nightsCleared * 0.05 * this.teamPassives.rich;
  }

  private syncExpMultipliers(): void {
    const mult = this.getExpMultiplier();
    for (const hero of this.heroes.values()) {
      hero.setExpMultiplier(mult);
    }
  }

  private routeEnemyAttack(damage: number): void {
    const aliveGround = GROUND_SLOT_IDS.map((id) => this.heroes.get(id)).filter(
      (h): h is HeroController => Boolean(h && h.isAlive())
    );
    const towerHero = this.heroes.get('tower');
    const pool =
      aliveGround.length > 0
        ? aliveGround
        : towerHero && towerHero.isAlive()
        ? [towerHero]
        : [];
    if (pool.length === 0) return;

    const targetHero = pool[this.damageRoundRobin % pool.length];
    this.damageRoundRobin++;
    targetHero.takeDamage(damage);

    if (this.teamPassives.insurance > 0) {
      this.bus.emit('economy:add_copper', {
        amount: this.teamPassives.insurance,
        reason: 'Insurance',
        x: targetHero.getSnapshot().x,
        y: targetHero.getSnapshot().y - 68,
      });
    }
    this.emitSquadUpdated();
  }

  setSlot(slotId: HeroSlotId, heroClass: HeroClass | null, emitUpdate = true): void {
    const existing = this.heroes.get(slotId);
    if (existing) {
      existing.dispose();
      this.heroes.delete(slotId);
    }

    if (heroClass !== null) {
      const pos = this.slotPositions.get(slotId) ?? { x: levelStats.playerSpawnX, y: levelStats.playerSpawnY };
      const id = `main_${heroClass}_${this.nextHeroSeq++}`;
      const hero: HeroController =
        heroClass === 'archer'
          ? new ArcherPlayer(this.bus, this.stageWidth, pos.y, pos.x, id, slotId, true)
          : new GunnerPlayer(this.bus, this.stageWidth, pos.y, pos.x, id, slotId);

      hero.setExpMultiplier(this.getExpMultiplier());
      if (this.teamPassives.shield > 0) {
        hero.applyPhaseShield(0.05 * this.teamPassives.shield);
      }
      this.heroes.set(slotId, hero);

      if (!this.activeHeroId || !this.getHeroById(this.activeHeroId)) {
        this.activeHeroId = hero.id;
        hero.setFocused(true);
      }
    } else if (!this.getHeroById(this.activeHeroId)) {
      const fallback = this.getFirstHero();
      this.activeHeroId = fallback?.id ?? '';
      fallback?.setFocused(true);
    }

    if (emitUpdate) {
      this.emitSquadUpdated();
    }
  }

  setPosition(slotId: HeroSlotId, x: number, y: number): void {
    if (slotId === 'tower') return;
    const { minX, maxX, minY, maxY } = squadStats.groundBounds;
    const clampedX = Math.round(Math.max(minX, Math.min(maxX, x)));
    const clampedY = Math.round(Math.max(minY, Math.min(maxY, y)));
    this.slotPositions.set(slotId, { x: clampedX, y: clampedY });

    const hero = this.heroes.get(slotId);
    if (hero) {
      hero.setPosition(slotId, clampedX, clampedY);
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
    const base = squadStats.teamPassives[passiveId].baseCostCopper;
    return base + (this.teamPassives[passiveId] - 1) * 10;
  }

  getPersonalUpgradeCost(currentRank: number): number {
    return 10 + currentRank * 10;
  }

  upgradeTeamPassive(passiveId: TeamPassiveId): boolean {
    const cost = this.getTeamUpgradeCost(passiveId);
    if (this.totalCopper < cost) return false;
    this.bus.emit('economy:add_copper', { amount: -cost });
    this.teamPassives[passiveId]++;
    this.syncExpMultipliers();
    this.emitSquadUpdated();
    return true;
  }

  upgradePersonalPassive(heroId: string, passiveId: PersonalPassiveId): boolean {
    const hero = this.getHeroById(heroId);
    if (!hero) return false;
    const summary = hero.getSummary();
    if ((passiveId === 'reloading' || passiveId === 'ammo') && !summary.usesAmmo) {
      return false;
    }
    const cost = this.getPersonalUpgradeCost(summary.personalPassives[passiveId]);
    if (this.totalCopper < cost) return false;

    const upgraded = hero.upgradePersonalPassive(passiveId);
    if (!upgraded) return false;

    this.bus.emit('economy:add_copper', { amount: -cost });
    this.emitSquadUpdated();
    return true;
  }

  resetAll(): void {
    this.nightsCleared = 0;
    this.teamPassives = {
      cook: 1,
      insurance: 1,
      rich: 1,
      heal: 1,
      shield: 1,
    };
    for (const hero of this.heroes.values()) {
      hero.resetProgress();
      hero.setExpMultiplier(1);
    }
    this.emitSquadUpdated();
  }

  reviveAll(): void {
    for (const hero of this.heroes.values()) {
      hero.revive();
    }
    this.emitSquadUpdated();
  }

  update(dt: number): void {
    for (const hero of this.heroes.values()) {
      hero.update(dt);
    }
  }

  getGroundSnapshots(): PlayerSnapshot[] {
    const list: PlayerSnapshot[] = [];
    for (const slotId of GROUND_SLOT_IDS) {
      const hero = this.heroes.get(slotId);
      if (hero) list.push(hero.getSnapshot());
    }
    return list;
  }

  getTowerSnapshot(): PlayerSnapshot | null {
    return this.heroes.get('tower')?.getSnapshot() ?? null;
  }

  getAllSnapshots(): PlayerSnapshot[] {
    const list: PlayerSnapshot[] = [];
    for (const slotId of ALL_SLOT_IDS) {
      const hero = this.heroes.get(slotId);
      if (hero) list.push(hero.getSnapshot());
    }
    return list;
  }

  getSlotLayouts(): SlotLayoutEntry[] {
    return ALL_SLOT_IDS.map((slotId) => {
      const cfg = (squadStats.slots as Record<HeroSlotId, { label: string; isTower: boolean }>)[
        slotId
      ];
      const pos = this.slotPositions.get(slotId)!;
      const hero = this.heroes.get(slotId);
      return {
        slotId,
        label: cfg.label,
        x: pos.x,
        y: pos.y,
        isTower: cfg.isTower,
        heroClass: hero?.heroClass ?? null,
      };
    });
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
      coinMultiplier: this.getCoinMultiplier(),
    });
  }
}
