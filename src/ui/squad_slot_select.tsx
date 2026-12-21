import type { SlotLayoutEntry } from '../features/squad/squad_manager';
import { getHeroUnlockMap, isHeroClassUnlocked } from '../shared/progression';
import type { HeroClass, HeroSlotId } from '../shared/types';

interface SquadSlotSelectProps {
  slot: SlotLayoutEntry;
  unlockedHeroes: readonly HeroClass[];
  onSetSlot: (slotId: HeroSlotId, heroClass: HeroClass | null) => void;
}

export function SquadSlotSelect({ slot, unlockedHeroes, onSetSlot }: SquadSlotSelectProps) {
  const optionLabel = (heroClass: HeroClass, baseLabel: string) =>
    isHeroClassUnlocked(unlockedHeroes, heroClass)
      ? baseLabel
      : `${baseLabel} (Mở ở Map ${getHeroUnlockMap(heroClass)})`;

  return (
    <select
      value={slot.heroClass ?? 'empty'}
      onChange={(e) => onSetSlot(slot.slotId, e.target.value === 'empty' ? null : (e.target.value as HeroClass))}
      aria-label={`Chọn đồng đội cho ${slot.label}`}
      className="min-h-[34px] w-full rounded border border-slate-700 bg-slate-800 px-2 py-1 text-xs font-medium text-slate-100 focus:border-amber-400 focus:outline-none cursor-pointer"
    >
      <option value="empty">Trống</option>
      {slot.monkOnly ? (
        <option value="monk" disabled={!isHeroClassUnlocked(unlockedHeroes, 'monk')}>
          {optionLabel('monk', 'Monk (Hỗ trợ tường thành)')}
        </option>
      ) : (
        <>
          {!slot.meleeOnly && (
            <option value="archer" disabled={!isHeroClassUnlocked(unlockedHeroes, 'archer')}>
              {optionLabel('archer', 'Archer (Cung)')}
            </option>
          )}
          {!slot.meleeOnly && (
            <option value="gunner" disabled={!isHeroClassUnlocked(unlockedHeroes, 'gunner')}>
              {optionLabel('gunner', 'Gunner (Súng)')}
            </option>
          )}
          {!slot.meleeOnly && (
            <option value="mage" disabled={!isHeroClassUnlocked(unlockedHeroes, 'mage')}>
              {optionLabel('mage', 'Mage (Pháp sư)')}
            </option>
          )}
          {!slot.isTower && (
            <option value="swordman" disabled={!isHeroClassUnlocked(unlockedHeroes, 'swordman')}>
              {optionLabel('swordman', 'Swordman (Kiếm sĩ)')}
            </option>
          )}
          {!slot.isTower && (
            <option value="paladin" disabled={!isHeroClassUnlocked(unlockedHeroes, 'paladin')}>
              {optionLabel('paladin', 'Paladin (Hộ vệ)')}
            </option>
          )}
        </>
      )}
    </select>
  );
}
