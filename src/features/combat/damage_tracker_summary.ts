import squadStats from '../squad/stats.json';
import { runtimeConfig } from '../../shared/runtime_config';
import type { HeroClass, HeroSlotId, ProjectileKind } from '../../shared/types';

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
  totalHealing: number;
  totalShielding: number;
  totalHits: number;
  critHits: number;
  totalDamageTaken: number;
  shieldAbsorbed: number;
  hpTaken: number;
  hitsTaken: number;
  sources: HeroDamageSourceBreakdown[];
}

export interface MutableHeroRecord {
  heroId: string;
  heroClass: HeroClass;
  slotId: HeroSlotId;
  active: boolean;
  totalDamageDealt: number;
  totalHealing: number;
  totalShielding: number;
  totalHits: number;
  critHits: number;
  totalDamageTaken: number;
  shieldAbsorbed: number;
  hpTaken: number;
  hitsTaken: number;
  sources: Map<ProjectileKind, HeroDamageSourceBreakdown>;
}

const SLOT_META = squadStats.slots as Record<string, { label?: string }>;

export function getHeroDisplayName(heroClass: HeroClass): string {
  if (heroClass === 'gunner') return 'Gunner';
  if (heroClass === 'swordman') return 'Swordman';
  if (heroClass === 'monk') return 'Monk';
  if (heroClass === 'mage') return 'Mage';
  if (heroClass === 'paladin') return 'Paladin';
  return 'Archer';
}

export function buildInitialDamageSources(heroClass: HeroClass): Map<ProjectileKind, HeroDamageSourceBreakdown> {
  const map = new Map<ProjectileKind, HeroDamageSourceBreakdown>();
  const skills = runtimeConfig[heroClass].skills;
  for (const [skillKey, cfg] of Object.entries(skills)) {
    const isNormal = skillKey === 'shoot';
    const key = (heroClass === 'monk' ? skillKey : cfg.projectileType) as ProjectileKind;
    map.set(key, {
      sourceKey: skillKey,
      projectileType: key,
      label: heroClass === 'monk' ? cfg.label : isNormal ? `Đánh thường (${cfg.label})` : cfg.label,
      hotkey: cfg.hotkey,
      isNormalAttack: isNormal,
      damage: 0,
      hits: 0,
      crits: 0,
    });
  }
  return map;
}

export function createEmptyHeroDamageRecord(heroId: string, heroClass: HeroClass, slotId: HeroSlotId, active: boolean): MutableHeroRecord {
  return {
    heroId,
    heroClass,
    slotId,
    active,
    totalDamageDealt: 0,
    totalHealing: 0,
    totalShielding: 0,
    totalHits: 0,
    critHits: 0,
    totalDamageTaken: 0,
    shieldAbsorbed: 0,
    hpTaken: 0,
    hitsTaken: 0,
    sources: buildInitialDamageSources(heroClass),
  };
}

export function formatHeroDamageReport(rec: MutableHeroRecord): HeroDamageReport {
  return {
    heroId: rec.heroId,
    heroClass: rec.heroClass,
    displayName: getHeroDisplayName(rec.heroClass),
    slotId: rec.slotId,
    slotLabel: SLOT_META[rec.slotId]?.label ?? rec.slotId,
    totalDamageDealt: Math.round(rec.totalDamageDealt),
    totalHealing: Math.round(rec.totalHealing),
    totalShielding: Math.round(rec.totalShielding),
    totalHits: rec.totalHits,
    critHits: rec.critHits,
    totalDamageTaken: Math.round(rec.totalDamageTaken),
    shieldAbsorbed: Math.round(rec.shieldAbsorbed),
    hpTaken: Math.round(rec.hpTaken),
    hitsTaken: rec.hitsTaken,
    sources: Array.from(rec.sources.values()).map((s) => ({ ...s, damage: Math.round(s.damage) })),
  };
}
