import type { EventBus } from '../../shared/event_bus';
import type { HeroClass, HeroSlotId, HeroSummary, ProjectileKind } from '../../shared/types';
import {
  buildInitialDamageSources,
  createEmptyHeroDamageRecord,
  formatHeroDamageReport,
  type HeroDamageReport,
  type HeroDamageSourceBreakdown,
  type MutableHeroRecord,
} from './damage_tracker_summary';

export type { HeroDamageReport, HeroDamageSourceBreakdown };

export class CombatDamageTracker {
  private readonly bus: EventBus;
  private records = new Map<string, MutableHeroRecord>();
  private unsubscribers: Array<() => void> = [];

  constructor(bus: EventBus) {
    this.bus = bus;
    this.unsubscribers.push(
      this.bus.on('squad:updated', ({ heroes }) => this.syncSquad(heroes)),
      this.bus.on('combat:projectile_hit', ({ attackerId, projectileType, damage, isCrit }) =>
        this.recordDealt(attackerId, projectileType, damage, Boolean(isCrit))
      ),
      this.bus.on('combat:dot_tick', ({ attackerId, projectileType, damage }) =>
        this.recordDealt(attackerId, projectileType, damage, false)
      ),
      this.bus.on('hero:damaged', ({ heroId, heroClass, slotId, mitigatedDamage, shieldAbsorbed, hpDamage }) =>
        this.recordTaken(heroId, heroClass, slotId, mitigatedDamage, shieldAbsorbed, hpDamage)
      )
    );
  }

  dispose(): void {
    for (const unsub of this.unsubscribers) unsub();
    this.unsubscribers = [];
  }

  reset(): void {
    for (const [id, rec] of this.records.entries()) {
      if (!rec.active) {
        this.records.delete(id);
        continue;
      }
      rec.totalDamageDealt = 0;
      rec.totalHits = 0;
      rec.critHits = 0;
      rec.totalDamageTaken = 0;
      rec.shieldAbsorbed = 0;
      rec.hpTaken = 0;
      rec.hitsTaken = 0;
      rec.sources = buildInitialDamageSources(rec.heroClass);
    }
  }

  getReports(): HeroDamageReport[] {
    const list: HeroDamageReport[] = [];
    for (const rec of this.records.values()) {
      if (!rec.active && rec.totalDamageDealt <= 0 && rec.totalDamageTaken <= 0) continue;
      list.push(formatHeroDamageReport(rec));
    }
    return list;
  }

  private syncSquad(heroes: readonly HeroSummary[]): void {
    const activeIds = new Set(heroes.map((h) => h.id));
    for (const rec of this.records.values()) rec.active = activeIds.has(rec.heroId);
    for (const hero of heroes) {
      const existing = this.records.get(hero.id);
      if (existing) {
        existing.heroClass = hero.heroClass;
        existing.slotId = hero.slotId;
        existing.active = true;
      } else {
        this.records.set(hero.id, createEmptyHeroDamageRecord(hero.id, hero.heroClass, hero.slotId, true));
      }
    }
  }

  private recordDealt(
    attackerId: string | undefined,
    projectileType: ProjectileKind | undefined,
    damage: number,
    isCrit: boolean
  ): void {
    if (!attackerId || !projectileType || damage <= 0) return;
    const rec = this.records.get(attackerId);
    if (!rec) return;

    rec.totalDamageDealt += damage;
    rec.totalHits += 1;
    if (isCrit) rec.critHits += 1;

    let source = rec.sources.get(projectileType);
    if (!source) {
      source = {
        sourceKey: projectileType,
        projectileType,
        label: projectileType,
        hotkey: '-',
        isNormalAttack: false,
        damage: 0,
        hits: 0,
        crits: 0,
      };
      rec.sources.set(projectileType, source);
    }
    source.damage += damage;
    source.hits += 1;
    if (isCrit) source.crits += 1;
  }

  private recordTaken(
    heroId: string,
    heroClass: HeroClass,
    slotId: HeroSlotId,
    mitigatedDamage: number,
    shieldAbsorbed: number,
    hpDamage: number
  ): void {
    let rec = this.records.get(heroId);
    if (!rec) {
      rec = createEmptyHeroDamageRecord(heroId, heroClass, slotId, false);
      this.records.set(heroId, rec);
    }
    rec.totalDamageTaken += mitigatedDamage;
    rec.shieldAbsorbed += shieldAbsorbed;
    rec.hpTaken += hpDamage;
    rec.hitsTaken += 1;
  }
}
