import type { GearStatRoll, WeaponOffer } from '../shared/castle_types';
import type { MercenaryOffer } from '../shared/mercenary_types';
import type { PendingSkillOffer, SkillOfferOption } from '../shared/progression';

const SKILL_CATEGORY_RANK: Record<SkillOfferOption['category'], number> = {
  hero_skill: 3,
  personal_passive: 2,
  team_passive: 1,
};

function signedBenefitPercent(roll: Pick<GearStatRoll, 'deltaPercent' | 'lowerIsBetter'>): number {
  return roll.lowerIsBetter ? -roll.deltaPercent : roll.deltaPercent;
}

export function computeWeaponStatScore(offer: Pick<WeaponOffer, 'stats'>): number {
  if (offer.stats.length === 0) return 0;
  let weightedSum = 0;
  let totalWeight = 0;
  for (const stat of offer.stats) {
    const weight = stat.key === 'baseDamage' || stat.key === 'attackCooldown' ? 2 : 1;
    weightedSum += signedBenefitPercent(stat) * weight;
    totalWeight += weight;
  }
  return totalWeight > 0 ? weightedSum / totalWeight : 0;
}

export function isStrictlyBetterWeaponOffer(
  offer: WeaponOffer,
  equipped: WeaponOffer | null | undefined
): boolean {
  if (offer.purchased) return false;
  const offerScore = computeWeaponStatScore(offer);
  if (offerScore <= 0) return false;
  if (!equipped) return true;
  return offerScore > computeWeaponStatScore(equipped);
}

export function computeMercOfferScore(offer: Pick<MercenaryOffer, 'stats'>): number {
  if (offer.stats.length === 0) return 0;
  let sum = 0;
  for (const stat of offer.stats) sum += signedBenefitPercent(stat);
  return sum / offer.stats.length;
}

export function chooseBestSkillOfferOption(
  offer: PendingSkillOffer,
  totalCopper: number
): SkillOfferOption | null {
  const affordable = offer.options.filter((opt) => opt.costCopper <= totalCopper);
  if (affordable.length === 0) return null;
  const sorted = [...affordable].sort((a, b) => {
    const catDiff = SKILL_CATEGORY_RANK[b.category] - SKILL_CATEGORY_RANK[a.category];
    if (catDiff !== 0) return catDiff;
    if (a.currentLevel !== b.currentLevel) return a.currentLevel - b.currentLevel;
    return a.costCopper - b.costCopper;
  });
  return sorted[0];
}
