import squadStats from './stats.json';
import levelStats from '../levels/stats.json';
import type { EventBus } from '../../shared/event_bus';
import { runtimeConfig } from '../../shared/runtime_config';
import type {
  DamageType,
  HeroClass,
  HeroSlotId,
  HeroSummary,
  PersonalPassiveId,
  TeamPassiveId,
} from '../../shared/types';
import { ArcherPlayer, type PlayerSnapshot } from '../player/player';
import { GunnerPlayer } from '../player/gunner';
import { MagePlayer } from '../player/mage';
import { MonkPlayer, type MonkSkillId } from '../player/monk';
import { PaladinPlayer } from '../player/paladin';
import { SwordmanPlayer } from '../player/swordman';

export type HeroController =
  | ArcherPlayer
  | GunnerPlayer
  | SwordmanPlayer
  | PaladinPlayer
  | MonkPlayer
  | MagePlayer;

export const GROUND_SLOT_IDS: readonly HeroSlotId[] = [
  'ground_0',
  'ground_1',
  'ground_2',
  'ground_3',
];
export const MELEE_SLOT_IDS: readonly HeroSlotId[] = ['melee_0', 'melee_1'];
export const LANE_SLOT_IDS: readonly HeroSlotId[] = [...GROUND_SLOT_IDS, ...MELEE_SLOT_IDS];
export const ALL_SLOT_IDS: readonly HeroSlotId[] = [
  'tower',
  'wall',
  ...GROUND_SLOT_IDS,
  ...MELEE_SLOT_IDS,
];

export function isMeleeHeroClass(heroClass: HeroClass): boolean {
  return heroClass === 'swordman' || heroClass === 'paladin';
}

export function isMeleeOnlySlot(slotId: HeroSlotId): boolean {
  return slotId === 'melee_0' || slotId === 'melee_1';
}

export function isWallOnlySlot(slotId: HeroSlotId): boolean {
  return slotId === 'wall';
}

export function isHeroAllowedInSlot(slotId: HeroSlotId, heroClass: HeroClass | null): boolean {
  if (heroClass === null) return true;
  if (isWallOnlySlot(slotId)) return heroClass === 'monk';
  if (heroClass === 'monk') return false;
  if (slotId === 'tower') return !isMeleeHeroClass(heroClass);
  if (isMeleeOnlySlot(slotId)) return isMeleeHeroClass(heroClass);
  return true;
}

export interface SlotLayoutEntry {
  slotId: HeroSlotId;
  label: string;
  x: number;
  y: number;
  isTower: boolean;
  isWall: boolean;
  meleeOnly: boolean;
  monkOnly: boolean;
  heroClass: HeroClass | null;
}

export interface GroundBlocker {
  heroId: string;
  x: number;
  y: number;
  hitRangeY: number;
  isMelee: boolean;
}

export function getTeamPassiveUpgradeCost(passiveId: TeamPassiveId, rank: number): number {
  const meta = runtimeConfig.passives.team[passiveId];
  const baseRank = passiveId === 'shield' ? 0 : 1;
  return meta.baseCostCopper + Math.max(0, rank - baseRank) * (meta.costStepCopper ?? 10);
}

export class SquadManager {
  private readonly bus: EventBus;
  private readonly stageWidth: number;
  private heroes = new Map<HeroSlotId, HeroController>();
  private slotPositions = new Map<HeroSlotId, { x: number; y: number }>();
  private activeHeroId = '';
  private nextHeroSeq = 1;
  private castleMaxHp: number = Math.max(1, runtimeConfig.progression.castleMaxHp ?? 50);
  private castleHp: number = this.castleMaxHp;
  private reviveUiThrottle = 0;
  private expUiSyncDirty = false;

  private nightsCleared = 0;
  private totalCopper = squadStats.startingCopper;
  private teamPassives: Record<TeamPassiveId, number> = {
    cook: 1,
    insurance: 1,
    rich: 1,
    heal: 1,
    shield: 0,
  };

  private unsubscribers: Array<() => void> = [];

  constructor(bus: EventBus, stageWidth: number) {
    this.bus = bus;
    this.stageWidth = stageWidth;

    for (const slotId of ALL_SLOT_IDS) {
      const cfg = (squadStats.slots as Record<HeroSlotId, { x: number; y: number }>)[slotId];
      this.slotPositions.set(slotId, { x: cfg.x, y: cfg.y });
    }

    // Default squad: only 1 main hero (ground_0); all other slots start empty
    this.setSlot('ground_0', 'archer', false);

    const firstHero = this.heroes.get('ground_0');
    if (firstHero) {
      this.selectHero(firstHero.id);
    }

    this.bindEvents();
    this.emitSquadUpdated();
    this.emitCastleUpdated();
  }

  private bindEvents(): void {
    this.unsubscribers.push(
      this.bus.on('squad:select_hero', ({ heroId }) => this.selectHero(heroId)),
      this.bus.on('squad:set_slot', ({ slotId, heroClass }) => this.setSlot(slotId, heroClass, true)),
      this.bus.on('squad:set_position', ({ slotId, x, y }) => this.setPosition(slotId, x, y)),
      this.bus.on('squad:swap_slots', ({ fromSlotId, toSlotId, x, y }) =>
        this.swapSlots(fromSlotId, toSlotId, x, y)
      ),
      this.bus.on('squad:upgrade_team_passive', ({ passiveId }) => this.upgradeTeamPassive(passiveId)),
      this.bus.on('squad:upgrade_personal_passive', ({ heroId, passiveId }) =>
        this.upgradePersonalPassive(heroId, passiveId)
      ),
      this.bus.on('squad:toggle_hero_skill', ({ heroId, skillKey, enabled }) =>
        this.toggleHeroSkill(heroId, skillKey, enabled)
      ),
      this.bus.on('economy:currency_updated', ({ totalCopper }) => {
        this.totalCopper = totalCopper;
      }),
      this.bus.on('level:phase_started', () => {
        const shieldStep = (runtimeConfig.passives.team.shield.stepPercent ?? 5) / 100;
        const shieldFrac = shieldStep * this.teamPassives.shield;
        if (shieldFrac > 0) {
          for (const hero of this.heroes.values()) {
            hero.applyPhaseShield(shieldFrac);
          }
          this.emitSquadUpdated();
        }
      }),
      this.bus.on('level:phase_cleared', () => {
        const healStep = (runtimeConfig.passives.team.heal.stepPercent ?? 5) / 100;
        const healFrac = healStep * this.teamPassives.heal;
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
      this.bus.on('level:target_defeated', () => {
        this.expUiSyncDirty = true;
      }),
      this.bus.on('player:leveled_up', () => {
        this.expUiSyncDirty = true;
      }),
      this.bus.on('monk:heal_tick', () => {
        this.expUiSyncDirty = true;
      }),
      this.bus.on('level:target_attacked_player', (payload) => {
        this.routeEnemyAttack(payload);
      }),
      this.bus.on('settings:updated', () => {
        const nextCastleMax = Math.max(1, Math.round(runtimeConfig.progression.castleMaxHp ?? 50));
        if (this.castleMaxHp !== nextCastleMax) {
          const ratio = this.castleMaxHp > 0 ? this.castleHp / this.castleMaxHp : 1;
          this.castleMaxHp = nextCastleMax;
          this.castleHp =
            this.castleHp <= 0
              ? 0
              : Math.min(nextCastleMax, Math.max(1, Math.round(nextCastleMax * ratio)));
          this.emitCastleUpdated();
        }
        this.syncExpMultipliers();
        this.emitSquadUpdated();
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
    const step = (runtimeConfig.passives.team.cook.stepPercent ?? 5) / 100;
    return 1 + this.nightsCleared * step * this.teamPassives.cook;
  }

  private getCoinMultiplier(): number {
    const step = (runtimeConfig.passives.team.rich.stepPercent ?? 5) / 100;
    return 1 + this.nightsCleared * step * this.teamPassives.rich;
  }

  private syncExpMultipliers(): void {
    const mult = this.getExpMultiplier();
    for (const hero of this.heroes.values()) {
      hero.setExpMultiplier(mult);
    }
  }

  private nearestGroundRowIndex(y: number): number {
    const rowYs = GROUND_SLOT_IDS.map(
      (id) => (squadStats.slots as Record<HeroSlotId, { y: number }>)[id].y
    );
    let bestIdx = 0;
    let bestDist = Infinity;
    for (let i = 0; i < rowYs.length; i++) {
      const dist = Math.abs(y - rowYs[i]);
      if (dist < bestDist) {
        bestDist = dist;
        bestIdx = i;
      }
    }
    return bestIdx;
  }

  private findGroundLaneDefender(laneY: number): HeroController | null {
    const rowIndex = this.nearestGroundRowIndex(laneY);
    const canonicalSlot = GROUND_SLOT_IDS[rowIndex];
    const candidates: Array<{ hero: HeroController; x: number; dy: number; isCanonical: boolean }> =
      [];

    for (const slotId of LANE_SLOT_IDS) {
      const hero = this.heroes.get(slotId);
      if (!hero || !hero.isAlive()) continue;
      const snap = hero.getSnapshot();
      const maxRangeY = isMeleeHeroClass(hero.heroClass) ? 46 : 38;
      const dy = Math.abs(snap.groundY - laneY);
      if (dy <= maxRangeY || this.nearestGroundRowIndex(snap.groundY) === rowIndex) {
        candidates.push({
          hero,
          x: snap.x,
          dy,
          isCanonical: slotId === canonicalSlot,
        });
      }
    }

    if (candidates.length === 0) return null;
    candidates.sort((a, b) => {
      if (Math.abs(a.x - b.x) > 12) return a.x - b.x;
      if (Math.abs(a.dy - b.dy) > 4) return a.dy - b.dy;
      if (a.isCanonical !== b.isCanonical) return a.isCanonical ? -1 : 1;
      return 0;
    });
    return candidates[0].hero;
  }

  private applyHeroDamage(hero: HeroController, damage: number, damageType: DamageType): void {
    if (hero.heroClass === 'monk') return;
    const result = hero.takeDamage(damage, damageType);
    if (result.shieldAbsorbed > 0 || result.hpDamage > 0) {
      this.bus.emit('hero:damaged', {
        heroId: hero.id,
        heroClass: hero.heroClass,
        slotId: hero.slotId,
        damageType,
        rawDamage: damage,
        mitigatedDamage: result.mitigatedDamage,
        shieldAbsorbed: result.shieldAbsorbed,
        hpDamage: result.hpDamage,
      });
    }
    this.emitSquadUpdated();
  }

  private damageCastle(damage: number, x: number, y: number): void {
    if (damage <= 0 || this.castleHp <= 0) return;
    this.castleHp = Math.max(0, this.castleHp - damage);
    this.bus.emit('level:castle_damaged', {
      damage,
      hp: this.castleHp,
      maxHp: this.castleMaxHp,
      x,
      y,
    });
    if (this.teamPassives.insurance > 0) {
      const stepCopper = Math.max(0, runtimeConfig.passives.team.insurance.stepCopper ?? 1);
      const payout = Math.round(this.teamPassives.insurance * stepCopper);
      if (payout > 0) {
        this.bus.emit('economy:add_copper', {
          amount: payout,
          reason: 'Insurance',
          x,
          y: y - 34,
        });
      }
    }
    this.emitCastleUpdated();
    if (this.castleHp <= 0) {
      this.bus.emit('level:castle_defeated', {});
    }
  }

  private routeEnemyAttack(payload: {
    damage: number;
    damageType?: DamageType;
    isFlying?: boolean;
    attackerY?: number;
    attackerX?: number;
    targetHeroId?: string;
    hitsWall?: boolean;
  }): void {
    const { damage, damageType = 'slash', isFlying, attackerY, targetHeroId, hitsWall } = payload;
    if (this.castleHp <= 0 || damage <= 0) return;

    const wallX = levelStats.barricadeX - 8;
    if (hitsWall) {
      const wallY =
        typeof attackerY === 'number'
          ? attackerY - (isFlying ? 110 : 24)
          : levelStats.groundY - 24;
      this.damageCastle(damage, wallX, wallY);
      return;
    }

    if (targetHeroId) {
      const targetHero = this.getHeroById(targetHeroId);
      if (targetHero && targetHero.isAlive()) {
        this.applyHeroDamage(targetHero, damage, damageType);
        return;
      }
    }

    if (isFlying) {
      const towerHero = this.heroes.get('tower');
      if (towerHero && towerHero.isAlive()) {
        this.applyHeroDamage(towerHero, damage, damageType);
      } else {
        const towerPos = this.slotPositions.get('tower') ?? {
          x: squadStats.slots.tower.x,
          y: squadStats.slots.tower.y,
        };
        this.damageCastle(damage, wallX, towerPos.y - 16);
      }
      return;
    }

    const laneY = typeof attackerY === 'number' ? attackerY : squadStats.slots.ground_0.y;
    const defender = this.findGroundLaneDefender(laneY);
    if (defender) {
      this.applyHeroDamage(defender, damage, damageType);
    } else {
      const rowIndex = this.nearestGroundRowIndex(laneY);
      const rowY = (squadStats.slots as Record<HeroSlotId, { y: number }>)[
        GROUND_SLOT_IDS[rowIndex]
      ].y;
      this.damageCastle(damage, wallX, rowY - 24);
    }
  }

  setSlot(slotId: HeroSlotId, heroClass: HeroClass | null, emitUpdate = true): void {
    if (!isHeroAllowedInSlot(slotId, heroClass)) {
      return;
    }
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
          : heroClass === 'gunner'
          ? new GunnerPlayer(this.bus, this.stageWidth, pos.y, pos.x, id, slotId)
          : heroClass === 'swordman'
          ? new SwordmanPlayer(this.bus, this.stageWidth, pos.y, pos.x, id, slotId)
          : heroClass === 'paladin'
          ? new PaladinPlayer(this.bus, this.stageWidth, pos.y, pos.x, id, slotId)
          : heroClass === 'mage'
          ? new MagePlayer(this.bus, this.stageWidth, pos.y, pos.x, id, slotId)
          : new MonkPlayer(
              this.bus,
              pos.y,
              pos.x,
              {
                shouldAutoCast: (skill, hasEnemies) => this.shouldAutoCastMonkSkill(skill, hasEnemies),
                executeSupportSkill: (params) => this.executeMonkSupportSkill(params),
              },
              id,
              slotId
            );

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

    if (emitUpdate) {
      this.emitSquadUpdated();
    }
  }

  private getAliveHeroes(): Array<{ slotId: HeroSlotId; hero: HeroController; snap: PlayerSnapshot }> {
    const list: Array<{ slotId: HeroSlotId; hero: HeroController; snap: PlayerSnapshot }> = [];
    for (const slotId of ALL_SLOT_IDS) {
      const hero = this.heroes.get(slotId);
      if (!hero || !hero.isAlive()) continue;
      list.push({ slotId, hero, snap: hero.getSnapshot() });
    }
    return list;
  }

  private pickRandomEntry<T>(entries: readonly T[]): T {
    return entries[Math.floor(Math.random() * entries.length)];
  }

  private shouldAutoCastMonkSkill(skill: MonkSkillId, hasEnemies: boolean): boolean {
    const nonMonk = this.getAliveHeroes().filter((entry) => entry.hero.heroClass !== 'monk');
    if (nonMonk.length === 0) return false;

    if (skill === 'monk_heal_all') {
      const allActiveHot = nonMonk.every((entry) => (entry.snap.healBuffRemaining ?? 0) > 0.5);
      if (allActiveHot) return false;
      const wounded = nonMonk.filter((entry) => entry.snap.hp < entry.snap.maxHp);
      return (
        wounded.length >= 2 ||
        nonMonk.some((entry) => entry.snap.hp / Math.max(1, entry.snap.maxHp) <= 0.55)
      );
    }
    if (skill === 'monk_heal_single') {
      return nonMonk.some((entry) => entry.snap.hp < entry.snap.maxHp);
    }
    if (skill === 'monk_shield_single') {
      if (!hasEnemies) return false;
      const shieldCandidates = nonMonk.filter((entry) => entry.slotId !== 'tower');
      return shieldCandidates.some(
        (entry) =>
          (entry.snap.shieldBuffRemaining ?? 0) <= 0.5 &&
          entry.snap.shield < entry.snap.maxShield * 0.5
      );
    }
    if (skill === 'monk_buff_damage') {
      if (!hasEnemies) return false;
      return nonMonk.some((entry) => (entry.snap.damageBuffRemaining ?? 0) <= 0.5);
    }
    return false;
  }

  private executeMonkSupportSkill(params: {
    casterId: string;
    skill: MonkSkillId;
    power: number;
    buffPercent: number;
    buffDuration: number;
  }): Array<{ heroId: string; x: number; y: number; label: string }> {
    const nonMonk = this.getAliveHeroes().filter((entry) => entry.hero.heroClass !== 'monk');
    if (nonMonk.length === 0) return [];

    const targetsOut: Array<{ heroId: string; x: number; y: number; label: string }> = [];

    if (params.skill === 'monk_heal_all') {
      for (const entry of nonMonk) {
        entry.hero.applyHealOverTime(params.power, params.buffDuration);
        targetsOut.push({
          heroId: entry.hero.id,
          x: entry.snap.x,
          y: entry.snap.y,
          label: `+${params.power}/s`,
        });
      }
      this.emitSquadUpdated();
      return targetsOut;
    }

    if (params.skill === 'monk_heal_single') {
      const sorted = [...nonMonk].sort((a, b) => {
        const injuredA = a.snap.hp < a.snap.maxHp ? 0 : 1;
        const injuredB = b.snap.hp < b.snap.maxHp ? 0 : 1;
        if (injuredA !== injuredB) return injuredA - injuredB;
        const ratioA = a.snap.hp / Math.max(1, a.snap.maxHp);
        const ratioB = b.snap.hp / Math.max(1, b.snap.maxHp);
        if (Math.abs(ratioA - ratioB) > 0.01) return ratioA - ratioB;
        if (a.snap.hp !== b.snap.hp) return a.snap.hp - b.snap.hp;
        return a.snap.x - b.snap.x;
      });
      const chosen = sorted[0];
      const healed = chosen.hero.applyFlatHeal(params.power);
      targetsOut.push({
        heroId: chosen.hero.id,
        x: chosen.snap.x,
        y: chosen.snap.y,
        label: `+${healed > 0 ? healed : params.power} HP`,
      });
      this.emitSquadUpdated();
      return targetsOut;
    }

    if (params.skill === 'monk_shield_single') {
      const shieldCandidates = nonMonk.filter((entry) => entry.slotId !== 'tower');
      if (shieldCandidates.length === 0) return [];
      const unbuffed = shieldCandidates.filter((entry) => (entry.snap.shieldBuffRemaining ?? 0) <= 0.25);
      const pool = unbuffed.length > 0 ? unbuffed : shieldCandidates;
      const chosen = this.pickRandomEntry(pool);
      const shielded = chosen.hero.applyTimedShield(params.power, params.buffDuration);
      targetsOut.push({
        heroId: chosen.hero.id,
        x: chosen.snap.x,
        y: chosen.snap.y,
        label: `+${shielded > 0 ? shielded : params.power} Shield`,
      });
      this.emitSquadUpdated();
      return targetsOut;
    }

    if (params.skill === 'monk_buff_damage') {
      const dpsPool = nonMonk.filter(
        (
          entry
        ): entry is {
          slotId: HeroSlotId;
          hero: ArcherPlayer | GunnerPlayer | SwordmanPlayer | PaladinPlayer | MagePlayer;
          snap: PlayerSnapshot;
        } => entry.hero.heroClass !== 'monk'
      );
      if (dpsPool.length === 0) return [];
      const unbuffed = dpsPool.filter((entry) => (entry.snap.damageBuffRemaining ?? 0) <= 0.25);
      const pool = unbuffed.length > 0 ? unbuffed : dpsPool;
      const chosen = this.pickRandomEntry(pool);
      chosen.hero.applyDamageBuff(params.buffPercent, params.buffDuration);
      targetsOut.push({
        heroId: chosen.hero.id,
        x: chosen.snap.x,
        y: chosen.snap.y,
        label: `+${Math.round(params.buffPercent)}% DMG`,
      });
      this.emitSquadUpdated();
      return targetsOut;
    }

    return [];
  }

  setPosition(slotId: HeroSlotId, x: number, y: number): void {
    if (slotId === 'tower' || slotId === 'wall') return;
    const hero = this.heroes.get(slotId);
    const bounds = isMeleeOnlySlot(slotId)
      ? squadStats.meleeBounds
      : hero && isMeleeHeroClass(hero.heroClass)
      ? squadStats.swordmanBounds
      : squadStats.groundBounds;
    const clampedX = Math.round(Math.max(bounds.minX, Math.min(bounds.maxX, x)));
    const clampedY = Math.round(Math.max(bounds.minY, Math.min(bounds.maxY, y)));
    this.slotPositions.set(slotId, { x: clampedX, y: clampedY });

    if (hero) {
      hero.setPosition(slotId, clampedX, clampedY);
    }
    this.emitSquadUpdated();
  }

  moveHeroTo(heroId: string, x: number, y: number): void {
    const hero = this.getHeroById(heroId);
    if (!hero || !(hero instanceof SwordmanPlayer || hero instanceof PaladinPlayer)) return;
    hero.moveTo(x, y);
  }

  getGroundBlockers(): GroundBlocker[] {
    const blockers: GroundBlocker[] = [];
    for (const slotId of LANE_SLOT_IDS) {
      const hero = this.heroes.get(slotId);
      if (!hero || !hero.isAlive()) continue;
      const snap = hero.getSnapshot();
      const melee = isMeleeHeroClass(hero.heroClass);
      blockers.push({
        heroId: hero.id,
        x: snap.x,
        y: snap.groundY,
        hitRangeY: melee ? 46 : 38,
        isMelee: melee,
      });
    }
    return blockers;
  }

  getTowerBlocker(): { heroId: string; x: number; y: number } | null {
    const towerHero = this.heroes.get('tower');
    if (!towerHero || !towerHero.isAlive()) return null;
    const snap = towerHero.getSnapshot();
    return {
      heroId: towerHero.id,
      x: snap.x,
      y: snap.y,
    };
  }

  swapSlots(fromSlotId: HeroSlotId, toSlotId: HeroSlotId, dropX?: number, dropY?: number): void {
    if (fromSlotId === toSlotId) return;
    const fromHero = this.heroes.get(fromSlotId);
    if (!fromHero) return;
    if (!isHeroAllowedInSlot(toSlotId, fromHero.heroClass)) return;
    const toHero = this.heroes.get(toSlotId);
    if (toHero && !isHeroAllowedInSlot(fromSlotId, toHero.heroClass)) return;

    if (toSlotId !== 'tower' && toSlotId !== 'wall' && typeof dropX === 'number' && typeof dropY === 'number') {
      const bounds = isMeleeOnlySlot(toSlotId)
        ? squadStats.meleeBounds
        : isMeleeHeroClass(fromHero.heroClass)
        ? squadStats.swordmanBounds
        : squadStats.groundBounds;
      this.slotPositions.set(toSlotId, {
        x: Math.round(Math.max(bounds.minX, Math.min(bounds.maxX, dropX))),
        y: Math.round(Math.max(bounds.minY, Math.min(bounds.maxY, dropY))),
      });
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
    const meta = runtimeConfig.passives.personal[passiveId];
    return meta.baseCostCopper + currentRank * (meta.costStepCopper ?? 10);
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
    const meta = runtimeConfig.passives.personal[passiveId];
    if (meta.ammoOnly && !summary.usesAmmo) {
      return false;
    }
    const cost = this.getPersonalUpgradeCost(passiveId, summary.personalPassives[passiveId]);
    if (this.totalCopper < cost) return false;

    const upgraded = hero.upgradePersonalPassive(passiveId);
    if (!upgraded) return false;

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
    this.teamPassives = {
      cook: 1,
      insurance: 1,
      rich: 1,
      heal: 1,
      shield: 0,
    };
    this.resetCastle();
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
    const list: PlayerSnapshot[] = [];
    for (const slotId of LANE_SLOT_IDS) {
      const hero = this.heroes.get(slotId);
      if (hero) list.push(hero.getSnapshot());
    }
    return list;
  }

  getTowerSnapshot(): PlayerSnapshot | null {
    return this.heroes.get('tower')?.getSnapshot() ?? null;
  }

  getWallSnapshot(): PlayerSnapshot | null {
    return this.heroes.get('wall')?.getSnapshot() ?? null;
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
      const cfg = (
        squadStats.slots as Record<
          HeroSlotId,
          { label: string; isTower: boolean; isWall?: boolean; meleeOnly?: boolean; monkOnly?: boolean }
        >
      )[slotId];
      const pos = this.slotPositions.get(slotId)!;
      const hero = this.heroes.get(slotId);
      return {
        slotId,
        label: cfg.label,
        x: pos.x,
        y: pos.y,
        isTower: cfg.isTower,
        isWall: Boolean(cfg.isWall),
        meleeOnly: Boolean(cfg.meleeOnly),
        monkOnly: Boolean(cfg.monkOnly),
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

  emitCastleUpdated(): void {
    this.bus.emit('level:castle_updated', {
      hp: this.castleHp,
      maxHp: this.castleMaxHp,
      defeated: this.castleHp <= 0,
    });
  }
}
