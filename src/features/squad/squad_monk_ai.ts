import type { HeroSlotId } from '../../shared/types';
import type { ArcherPlayer, PlayerSnapshot } from '../player/player';
import type { GunnerPlayer } from '../player/gunner';
import type { MagePlayer } from '../player/mage';
import type { MonkSkillId } from '../player/monk';
import type { PaladinPlayer } from '../player/paladin';
import type { SwordmanPlayer } from '../player/swordman';
import { executeMonkReviveSkill } from './squad_monk_revive';
import type { HeroController } from './squad_slots';

export interface AliveHeroEntry {
  slotId: HeroSlotId;
  hero: HeroController;
  snap: PlayerSnapshot;
}

function pickRandomEntry<T>(entries: readonly T[]): T {
  return entries[Math.floor(Math.random() * entries.length)];
}

export function shouldAutoCastMonkSkill(
  heroEntries: readonly AliveHeroEntry[],
  skill: MonkSkillId,
  hasEnemies: boolean
): boolean {
  const nonMonk = heroEntries.filter((entry) => entry.hero.heroClass !== 'monk');
  if (nonMonk.length === 0) return false;
  if (skill === 'monk_revive') return nonMonk.some((entry) => entry.snap.hp <= 0);

  const alive = nonMonk.filter((entry) => entry.snap.hp > 0);
  if (alive.length === 0) return false;

  if (skill === 'monk_heal_all') {
    if (alive.every((entry) => (entry.snap.healBuffRemaining ?? 0) > 0.5)) return false;
    const wounded = alive.filter((entry) => entry.snap.hp < entry.snap.maxHp);
    return wounded.length >= 2 || alive.some((entry) => entry.snap.hp / Math.max(1, entry.snap.maxHp) <= 0.55);
  }
  if (skill === 'monk_heal_single') return alive.some((entry) => entry.snap.hp < entry.snap.maxHp);
  if (skill === 'monk_shield_single') {
    if (!hasEnemies) return false;
    return alive
      .filter((entry) => entry.slotId !== 'tower')
      .some((entry) => (entry.snap.shieldBuffRemaining ?? 0) <= 0.5 && entry.snap.shield < entry.snap.maxShield * 0.5);
  }
  if (skill === 'monk_buff_damage') {
    return hasEnemies && alive.some((entry) => (entry.snap.damageBuffRemaining ?? 0) <= 0.5);
  }
  return false;
}

export function executeMonkSupportSkill(
  heroEntries: readonly AliveHeroEntry[],
  params: {
    casterId: string;
    skill: MonkSkillId;
    power: number;
    buffPercent: number;
    buffDuration: number;
    reviveHpPercent?: number;
  }
): Array<{ heroId: string; x: number; y: number; label: string; amount?: number }> {
  if (params.skill === 'monk_revive') {
    return executeMonkReviveSkill(heroEntries, params);
  }

  const nonMonk = heroEntries.filter((entry) => entry.hero.heroClass !== 'monk' && entry.snap.hp > 0);
  if (nonMonk.length === 0) return [];
  const targetsOut: Array<{ heroId: string; x: number; y: number; label: string; amount?: number }> = [];

  if (params.skill === 'monk_heal_all') {
    for (const entry of nonMonk) {
      entry.hero.applyHealOverTime(params.power, params.buffDuration);
      targetsOut.push({ heroId: entry.hero.id, x: entry.snap.x, y: entry.snap.y, label: `+${params.power}/s`, amount: Math.round(params.power * params.buffDuration) });
    }
    return targetsOut;
  }

  if (params.skill === 'monk_heal_single') {
    const sorted = [...nonMonk].sort((a, b) => {
      const injuredDiff = (a.snap.hp < a.snap.maxHp ? 0 : 1) - (b.snap.hp < b.snap.maxHp ? 0 : 1);
      if (injuredDiff !== 0) return injuredDiff;
      const ratioDiff = a.snap.hp / Math.max(1, a.snap.maxHp) - b.snap.hp / Math.max(1, b.snap.maxHp);
      if (Math.abs(ratioDiff) > 0.01) return ratioDiff;
      return a.snap.hp !== b.snap.hp ? a.snap.hp - b.snap.hp : a.snap.x - b.snap.x;
    });
    const chosen = sorted[0];
    const healed = chosen.hero.applyFlatHeal(params.power);
    const val = healed > 0 ? healed : params.power;
    targetsOut.push({ heroId: chosen.hero.id, x: chosen.snap.x, y: chosen.snap.y, label: `+${val} HP`, amount: val });
    return targetsOut;
  }

  if (params.skill === 'monk_shield_single') {
    const shieldCandidates = nonMonk.filter((entry) => entry.slotId !== 'tower');
    if (shieldCandidates.length === 0) return [];
    const unbuffed = shieldCandidates.filter((entry) => (entry.snap.shieldBuffRemaining ?? 0) <= 0.25);
    const chosen = pickRandomEntry(unbuffed.length > 0 ? unbuffed : shieldCandidates);
    const shielded = chosen.hero.applyTimedShield(params.power, params.buffDuration);
    const val = shielded > 0 ? shielded : params.power;
    targetsOut.push({ heroId: chosen.hero.id, x: chosen.snap.x, y: chosen.snap.y, label: `+${val} Shield`, amount: val });
    return targetsOut;
  }

  if (params.skill === 'monk_buff_damage') {
    const dpsPool = nonMonk.filter(
      (entry): entry is { slotId: HeroSlotId; hero: ArcherPlayer | GunnerPlayer | SwordmanPlayer | PaladinPlayer | MagePlayer; snap: PlayerSnapshot } =>
        entry.hero.heroClass !== 'monk'
    );
    if (dpsPool.length === 0) return [];
    const unbuffed = dpsPool.filter((entry) => (entry.snap.damageBuffRemaining ?? 0) <= 0.25);
    const chosen = pickRandomEntry(unbuffed.length > 0 ? unbuffed : dpsPool);
    chosen.hero.applyDamageBuff(params.buffPercent, params.buffDuration);
    targetsOut.push({ heroId: chosen.hero.id, x: chosen.snap.x, y: chosen.snap.y, label: `+${Math.round(params.buffPercent)}% DMG` });
    return targetsOut;
  }

  return [];
}
