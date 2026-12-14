import squadStats from '../squad/stats.json';
import type { EventBus } from '../../shared/event_bus';
import { runtimeConfig } from '../../shared/runtime_config';
import type { HeroClass, HeroSlotId, HeroSummary, ProjectileKind } from '../../shared/types';

export interface HeroDamageSourceBreakdown {
  sourceKey: string;
  projectileType: ProjectileKind;
  label: string;
  hotkey: string;
  isNormalAttack: boolean;
  damage: number;
  hits: number;
  crits: number;
}

export interface HeroDamageReport {
  heroId: string;
  heroClass: HeroClass;
  displayName: string;
  slotId: HeroSlotId;
  slotLabel: string;
  totalDamageDealt: number;
  totalHits: number;
  critHits: number;
  totalDamageTaken: number;
  shieldAbsorbed: number;
  hpTaken: number;
  hitsTaken: number;
  sources: HeroDamageSourceBreakdown[];
}

interface MutableHeroRecord {
  heroId: string;
  heroClass: HeroClass;
  slotId: HeroSlotId;
  active: boolean;
  totalDamageDealt: number;
  totalHits: number;
  critHits: number;
  totalDamageTaken: number;
  shieldAbsorbed: number;
  hpTaken: number;
  hitsTaken: number;
  sources: Map<ProjectileKind, HeroDamageSourceBreakdown>;
}

const SLOT_META = squadStats.slots as Record<string, { label?: string }>;

function getSlotLabel(slotId: HeroSlotId): string {
  return SLOT_META[slotId]?.label ?? slotId;
}

function getHeroDisplayName(heroClass: HeroClass): string {
  if (heroClass === 'gunner') return 'Gunner';
  if (heroClass === 'swordman') return 'Swordman';
  if (heroClass === 'monk') return 'Monk';
  if (heroClass === 'mage') return 'Mage';
  if (heroClass === 'paladin') return 'Paladin';
  return 'Archer';
}

function buildInitialSources(heroClass: HeroClass): Map<ProjectileKind, HeroDamageSourceBreakdown> {
  const map = new Map<ProjectileKind, HeroDamageSourceBreakdown>();
  if (heroClass === 'monk') return map;
  const skills = runtimeConfig[heroClass].skills;
  for (const [skillKey, cfg] of Object.entries(skills)) {
    const isNormal = skillKey === 'shoot';
    map.set(cfg.projectileType, {
      sourceKey: skillKey,
      projectileType: cfg.projectileType,
      label: isNormal ? `Đánh thường (${cfg.label})` : cfg.label,
      hotkey: cfg.hotkey,
      isNormalAttack: isNormal,
      damage: 0,
      hits: 0,
      crits: 0,
    });
  }
  return map;
}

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
      rec.sources = buildInitialSources(rec.heroClass);
    }
  }

  getReports(): HeroDamageReport[] {
    const list: HeroDamageReport[] = [];
    for (const rec of this.records.values()) {
      if (!rec.active && rec.totalDamageDealt <= 0 && rec.totalDamageTaken <= 0) continue;
      list.push({
        heroId: rec.heroId,
        heroClass: rec.heroClass,
        displayName: getHeroDisplayName(rec.heroClass),
        slotId: rec.slotId,
        slotLabel: getSlotLabel(rec.slotId),
        totalDamageDealt: Math.round(rec.totalDamageDealt),
        totalHits: rec.totalHits,
        critHits: rec.critHits,
        totalDamageTaken: Math.round(rec.totalDamageTaken),
        shieldAbsorbed: Math.round(rec.shieldAbsorbed),
        hpTaken: Math.round(rec.hpTaken),
        hitsTaken: rec.hitsTaken,
        sources: Array.from(rec.sources.values()).map((s) => ({
          ...s,
          damage: Math.round(s.damage),
        })),
      });
    }
    return list;
  }

  private syncSquad(heroes: readonly HeroSummary[]): void {
    const activeIds = new Set(heroes.map((h) => h.id));
    for (const rec of this.records.values()) {
      rec.active = activeIds.has(rec.heroId);
    }
    for (const hero of heroes) {
      const existing = this.records.get(hero.id);
      if (existing) {
        existing.heroClass = hero.heroClass;
        existing.slotId = hero.slotId;
        existing.active = true;
      } else {
        this.records.set(hero.id, {
          heroId: hero.id,
          heroClass: hero.heroClass,
          slotId: hero.slotId,
          active: true,
          totalDamageDealt: 0,
          totalHits: 0,
          critHits: 0,
          totalDamageTaken: 0,
          shieldAbsorbed: 0,
          hpTaken: 0,
          hitsTaken: 0,
          sources: buildInitialSources(hero.heroClass),
        });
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
      rec = {
        heroId,
        heroClass,
        slotId,
        active: false,
        totalDamageDealt: 0,
        totalHits: 0,
        critHits: 0,
        totalDamageTaken: 0,
        shieldAbsorbed: 0,
        hpTaken: 0,
        hitsTaken: 0,
        sources: buildInitialSources(heroClass),
      };
      this.records.set(heroId, rec);
    }
    rec.totalDamageTaken += mitigatedDamage;
    rec.shieldAbsorbed += shieldAbsorbed;
    rec.hpTaken += hpDamage;
    rec.hitsTaken += 1;
  }
}
