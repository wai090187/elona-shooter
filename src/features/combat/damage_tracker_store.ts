import type { HeroClass, HeroSlotId, HeroSummary, ProjectileKind } from '../../shared/types';
import { buildInitialDamageSources, createEmptyHeroDamageRecord, formatHeroDamageReport, type HeroDamageReport, type MutableHeroRecord } from './damage_tracker_summary';

export interface MapDamageSummary {
  mapNumber: number;
  totalDamageDealt: number;
  totalDamageTaken: number;
}

export function syncHeroRecordsMap(records: Map<string, MutableHeroRecord>, heroes: readonly HeroSummary[]): void {
  const activeIds = new Set(heroes.map((h) => h.id));
  for (const rec of records.values()) rec.active = activeIds.has(rec.heroId);
  for (const hero of heroes) {
    const existing = records.get(hero.id);
    if (existing) {
      existing.heroClass = hero.heroClass;
      existing.slotId = hero.slotId;
      existing.active = true;
    } else {
      records.set(hero.id, createEmptyHeroDamageRecord(hero.id, hero.heroClass, hero.slotId, true));
    }
  }
}

export function applyDealtDamageToRecords(
  records: Map<string, MutableHeroRecord>, attackerId: string, projectileType: ProjectileKind, damage: number, isCrit: boolean
): void {
  const rec = records.get(attackerId);
  if (!rec) return;
  rec.totalDamageDealt += damage;
  rec.totalHits += 1;
  if (isCrit) rec.critHits += 1;
  let source = rec.sources.get(projectileType);
  if (!source) {
    source = { sourceKey: projectileType, projectileType, label: projectileType, hotkey: '-', isNormalAttack: false, damage: 0, hits: 0, crits: 0 };
    rec.sources.set(projectileType, source);
  }
  source.damage += damage;
  source.hits += 1;
  if (isCrit) source.crits += 1;
}

export function applyTakenDamageToRecords(
  records: Map<string, MutableHeroRecord>, heroId: string, heroClass: HeroClass, slotId: HeroSlotId,
  mitigatedDamage: number, shieldAbsorbed: number, hpDamage: number
): void {
  let rec = records.get(heroId);
  if (!rec) { rec = createEmptyHeroDamageRecord(heroId, heroClass, slotId, false); records.set(heroId, rec); }
  rec.totalDamageTaken += mitigatedDamage;
  rec.shieldAbsorbed += shieldAbsorbed;
  rec.hpTaken += hpDamage;
  rec.hitsTaken += 1;
}

export function applySupportToRecords(
  records: Map<string, MutableHeroRecord>, casterId: string, skill: string, targets: ReadonlyArray<{ amount?: number }>
): void {
  const rec = records.get(casterId);
  if (!rec || targets.length === 0) return;
  const totalAmt = targets.reduce((sum, t) => sum + Math.max(0, t.amount ?? 0), 0);
  if (skill === 'monk_shield_single') rec.totalShielding += totalAmt;
  else if (skill === 'monk_heal_single' || skill === 'monk_heal_all') rec.totalHealing += totalAmt;
  rec.totalHits += targets.length;
  const key = skill as ProjectileKind;
  let source = rec.sources.get(key);
  if (!source) {
    source = { sourceKey: skill, projectileType: key, label: skill, hotkey: '-', isNormalAttack: false, damage: 0, hits: 0, crits: 0 };
    rec.sources.set(key, source);
  }
  source.damage += totalAmt;
  source.hits += targets.length;
}

export function resetRecordsMap(records: Map<string, MutableHeroRecord>): void {
  for (const [id, rec] of records.entries()) {
    if (!rec.active) { records.delete(id); continue; }
    rec.totalDamageDealt = 0; rec.totalHealing = 0; rec.totalShielding = 0;
    rec.totalHits = 0; rec.critHits = 0; rec.totalDamageTaken = 0;
    rec.shieldAbsorbed = 0; rec.hpTaken = 0; rec.hitsTaken = 0;
    rec.sources = buildInitialDamageSources(rec.heroClass);
  }
}

export function formatRecordsReport(records: ReadonlyMap<string, MutableHeroRecord>): HeroDamageReport[] {
  const list: HeroDamageReport[] = [];
  for (const rec of records.values()) {
    if (!rec.active && rec.totalDamageDealt <= 0 && rec.totalHealing <= 0 && rec.totalShielding <= 0 && rec.totalDamageTaken <= 0) continue;
    list.push(formatHeroDamageReport(rec));
  }
  return list;
}

export function summarizeRecordsByMap(mapRecords: ReadonlyMap<number, ReadonlyMap<string, MutableHeroRecord>>): MapDamageSummary[] {
  return Array.from(mapRecords.entries())
    .sort(([a], [b]) => a - b)
    .map(([mapNumber, records]) => {
      let totalDamageDealt = 0;
      let totalDamageTaken = 0;
      for (const rec of records.values()) { totalDamageDealt += rec.totalDamageDealt; totalDamageTaken += rec.totalDamageTaken; }
      return { mapNumber, totalDamageDealt: Math.round(totalDamageDealt), totalDamageTaken: Math.round(totalDamageTaken) };
    });
}
