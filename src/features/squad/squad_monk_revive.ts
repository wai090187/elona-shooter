import type { AliveHeroEntry } from './squad_monk_ai';

export function executeMonkReviveSkill(
  deadEntries: readonly AliveHeroEntry[],
  params: {
    power: number;
    buffDuration: number;
    reviveHpPercent?: number;
  }
): Array<{ heroId: string; x: number; y: number; label: string }> {
  const candidates = deadEntries.filter(
    (entry) => entry.hero.heroClass !== 'monk' && entry.snap.hp <= 0
  );
  if (candidates.length === 0) return [];

  const sorted = [...candidates].sort((a, b) => {
    const meleeA = a.slotId === 'melee_0' || a.slotId === 'melee_1' ? 0 : 1;
    const meleeB = b.slotId === 'melee_0' || b.slotId === 'melee_1' ? 0 : 1;
    if (meleeA !== meleeB) return meleeA - meleeB;
    const waitDiff = (b.snap.reviveRemaining ?? 0) - (a.snap.reviveRemaining ?? 0);
    if (Math.abs(waitDiff) > 0.2) return waitDiff;
    return b.snap.x - a.snap.x;
  });

  const chosen = sorted[0];
  const reviveHpPercent = Math.min(100, Math.max(25, Math.round(params.reviveHpPercent ?? 50)));
  chosen.hero.revive(reviveHpPercent);
  chosen.hero.applyTimedShield(params.power, params.buffDuration);
  const revivedSnap = chosen.hero.getSnapshot();

  return [
    {
      heroId: chosen.hero.id,
      x: revivedSnap.x,
      y: revivedSnap.y,
      label: `HỒI SINH (${reviveHpPercent}% HP)`,
    },
  ];
}
