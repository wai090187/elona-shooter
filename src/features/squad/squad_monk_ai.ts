import type { HeroSlotId } from '../../shared/types';
import type { ArcherPlayer, PlayerSnapshot } from '../player/player';
import type { GunnerPlayer } from '../player/gunner';
import type { MagePlayer } from '../player/mage';
import type { MonkSkillId } from '../player/monk';
import type { PaladinPlayer } from '../player/paladin';
import type { SwordmanPlayer } from '../player/swordman';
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
  aliveHeroes: readonly AliveHeroEntry[],
  skill: MonkSkillId,
  hasEnemies: boolean
): boolean {
  const nonMonk = aliveHeroes.filter((entry) => entry.hero.heroClass !== 'monk');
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

export function executeMonkSupportSkill(
  aliveHeroes: readonly AliveHeroEntry[],
  params: {
    casterId: string;
    skill: MonkSkillId;
    power: number;
    buffPercent: number;
    buffDuration: number;
  }
): Array<{ heroId: string; x: number; y: number; label: string }> {
  const nonMonk = aliveHeroes.filter((entry) => entry.hero.heroClass !== 'monk');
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
    return targetsOut;
  }

  if (params.skill === 'monk_shield_single') {
    const shieldCandidates = nonMonk.filter((entry) => entry.slotId !== 'tower');
    if (shieldCandidates.length === 0) return [];
    const unbuffed = shieldCandidates.filter((entry) => (entry.snap.shieldBuffRemaining ?? 0) <= 0.25);
    const pool = unbuffed.length > 0 ? unbuffed : shieldCandidates;
    const chosen = pickRandomEntry(pool);
    const shielded = chosen.hero.applyTimedShield(params.power, params.buffDuration);
    targetsOut.push({
      heroId: chosen.hero.id,
      x: chosen.snap.x,
      y: chosen.snap.y,
      label: `+${shielded > 0 ? shielded : params.power} Shield`,
    });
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
    const chosen = pickRandomEntry(pool);
    chosen.hero.applyDamageBuff(params.buffPercent, params.buffDuration);
    targetsOut.push({
      heroId: chosen.hero.id,
      x: chosen.snap.x,
      y: chosen.snap.y,
      label: `+${Math.round(params.buffPercent)}% DMG`,
    });
    return targetsOut;
  }

  return [];
}
