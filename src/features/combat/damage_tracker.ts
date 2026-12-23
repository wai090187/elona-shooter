import type { EventBus } from '../../shared/event_bus';
import type { HeroClass, HeroSlotId, HeroSummary, ProjectileKind } from '../../shared/types';
import {
  applyDealtDamageToRecords,
  applySupportToRecords,
  applyTakenDamageToRecords,
  formatRecordsReport,
  resetRecordsMap,
  summarizeRecordsByMap,
  syncHeroRecordsMap,
  type MapDamageSummary,
} from './damage_tracker_store';
import type {
  HeroDamageReport,
  HeroDamageSourceBreakdown,
  MutableHeroRecord,
} from './damage_tracker_summary';

export type { HeroDamageReport, HeroDamageSourceBreakdown, MapDamageSummary };

export class CombatDamageTracker {
  private readonly bus: EventBus;
  private allRecords = new Map<string, MutableHeroRecord>();
  private mapRecords = new Map<number, Map<string, MutableHeroRecord>>();
  private lastHeroes: readonly HeroSummary[] = [];
  private currentMapNumber = 1;
  private unsubscribers: Array<() => void> = [];

  constructor(bus: EventBus) {
    this.bus = bus;
    this.getOrCreateMapRecords(this.currentMapNumber);
    this.unsubscribers.push(
      this.bus.on('level:phase_started', ({ mapNumber }) => this.setCurrentMap(mapNumber)),
      this.bus.on('level:set_map', ({ mapNumber }) => this.setCurrentMap(mapNumber)),
      this.bus.on('squad:updated', ({ heroes }) => this.syncSquad(heroes)),
      this.bus.on('combat:projectile_hit', ({ attackerId, projectileType, damage, isCrit }) =>
        this.recordDealt(attackerId, projectileType, damage, Boolean(isCrit))
      ),
      this.bus.on('combat:dot_tick', ({ attackerId, projectileType, damage }) =>
        this.recordDealt(attackerId, projectileType, damage, false)
      ),
      this.bus.on('monk:support_cast', ({ casterId, skill, targets }) =>
        this.recordSupport(casterId, skill, targets)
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
    resetRecordsMap(this.allRecords);
    this.mapRecords.clear();
    const mapRecs = this.getOrCreateMapRecords(this.currentMapNumber);
    if (this.lastHeroes.length > 0) syncHeroRecordsMap(mapRecs, this.lastHeroes);
  }

  getCurrentMapNumber(): number {
    return this.currentMapNumber;
  }

  getMapSummaries(): MapDamageSummary[] {
    return summarizeRecordsByMap(this.mapRecords);
  }

  getReports(mapFilter: number | 'all' = 'all'): HeroDamageReport[] {
    if (mapFilter === 'all') return formatRecordsReport(this.allRecords);
    const recs = this.mapRecords.get(mapFilter);
    return recs ? formatRecordsReport(recs) : [];
  }

  private setCurrentMap(mapNumber: number): void {
    const normalized = Math.max(1, Math.round(mapNumber));
    this.currentMapNumber = normalized;
    const mapRecs = this.getOrCreateMapRecords(normalized);
    if (this.lastHeroes.length > 0) syncHeroRecordsMap(mapRecs, this.lastHeroes);
  }

  private getOrCreateMapRecords(mapNumber: number): Map<string, MutableHeroRecord> {
    let mapRecs = this.mapRecords.get(mapNumber);
    if (!mapRecs) {
      mapRecs = new Map<string, MutableHeroRecord>();
      this.mapRecords.set(mapNumber, mapRecs);
    }
    return mapRecs;
  }

  private syncSquad(heroes: readonly HeroSummary[]): void {
    this.lastHeroes = heroes;
    syncHeroRecordsMap(this.allRecords, heroes);
    syncHeroRecordsMap(this.getOrCreateMapRecords(this.currentMapNumber), heroes);
  }

  private recordSupport(casterId: string, skill: string, targets: ReadonlyArray<{ amount?: number }>): void {
    applySupportToRecords(this.allRecords, casterId, skill, targets);
    applySupportToRecords(this.getOrCreateMapRecords(this.currentMapNumber), casterId, skill, targets);
  }

  private recordDealt(
    attackerId: string | undefined,
    projectileType: ProjectileKind | undefined,
    damage: number,
    isCrit: boolean
  ): void {
    if (!attackerId || !projectileType || damage <= 0) return;
    applyDealtDamageToRecords(this.allRecords, attackerId, projectileType, damage, isCrit);
    applyDealtDamageToRecords(
      this.getOrCreateMapRecords(this.currentMapNumber),
      attackerId,
      projectileType,
      damage,
      isCrit
    );
  }

  private recordTaken(
    heroId: string,
    heroClass: HeroClass,
    slotId: HeroSlotId,
    mitigatedDamage: number,
    shieldAbsorbed: number,
    hpDamage: number
  ): void {
    applyTakenDamageToRecords(
      this.allRecords,
      heroId,
      heroClass,
      slotId,
      mitigatedDamage,
      shieldAbsorbed,
      hpDamage
    );
    applyTakenDamageToRecords(
      this.getOrCreateMapRecords(this.currentMapNumber),
      heroId,
      heroClass,
      slotId,
      mitigatedDamage,
      shieldAbsorbed,
      hpDamage
    );
  }
}
