import { runtimeConfig } from '../../shared/runtime_config';

export interface CurrencyBreakdown {
  totalCopper: number;
  gold: number;
  silver: number;
  copper: number;
}

const HERO_CONFIG_KEYS = ['archer', 'gunner', 'swordman', 'monk', 'mage', 'paladin'] as const;

export function resolveHeroDropChance(killerId?: string): number {
  if (killerId) {
    for (const key of HERO_CONFIG_KEYS) {
      if (
        killerId === key ||
        killerId === `${key}_hero` ||
        killerId.startsWith(`main_${key}_`)
      ) {
        const pct = runtimeConfig[key].dropChancePercent ?? 10;
        return Math.max(0, Math.min(1, pct / 100));
      }
    }
  }
  return Math.max(0, Math.min(1, runtimeConfig.progression.dropChance));
}

export function computeExpReward(score: number): number {
  return Math.ceil(score / 10);
}

export function nextLevelExpRequirement(currentExpRequirement: number, growthPercent = 10): number {
  return Math.round(currentExpRequirement * (1 + growthPercent / 100));
}

export function computeDropCopper(score: number): number {
  return Math.ceil(score / 2);
}

export function breakdownCurrency(totalCopper: number): CurrencyBreakdown {
  const safeTotal = Math.max(0, Math.floor(totalCopper));
  const gold = Math.floor(safeTotal / 100);
  const silver = Math.floor((safeTotal % 100) / 10);
  const copper = safeTotal % 10;
  return { totalCopper: safeTotal, gold, silver, copper };
}

export function formatCurrencyDrop(copperAmount: number): string {
  const { gold, silver, copper } = breakdownCurrency(copperAmount);
  const parts: string[] = [];
  if (gold > 0) parts.push(`${gold}V`);
  if (silver > 0) parts.push(`${silver}B`);
  if (copper > 0 || parts.length === 0) parts.push(`${copper}Đ`);
  return `+${parts.join(' ')}`;
}
