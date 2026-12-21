import { Plus, Users } from 'lucide-react';
import type { MercenaryKind } from '../../shared/mercenary_types';
import { MERCENARY_ORDER } from '../../shared/runtime_config/mercenary_normalize';

const MERC_SHORT_LABELS: Record<MercenaryKind, string> = {
  militia: 'Militia',
  lancer: 'Lancer',
  shield: 'Shield',
  archer: 'Archer',
  dark_mage: 'Dark Mage',
};

interface MercCheatBarProps {
  hiredCount: number;
  maxHired: number;
  onCheatAddMerc: (kind: MercenaryKind) => void;
  onCheatMaxMercSlots: () => void;
  compact?: boolean;
}

export function MercCheatBar({
  hiredCount,
  maxHired,
  onCheatAddMerc,
  onCheatMaxMercSlots,
  compact = false,
}: MercCheatBarProps) {
  return (
    <div className={`flex flex-wrap items-center gap-1.5 rounded-lg border border-sky-500/30 bg-sky-950/25 ${compact ? 'px-2.5 py-1.5' : 'px-3 py-2'} text-[11px]`}>
      <span className="inline-flex items-center gap-1 font-semibold text-sky-300 mr-1 whitespace-nowrap">
        <Users className="h-3.5 w-3.5" />
        Cheat Lính ({hiredCount}/{maxHired}):
      </span>
      {MERCENARY_ORDER.map((kind) => (
        <button
          key={kind}
          type="button"
          onClick={() => onCheatAddMerc(kind)}
          className="inline-flex items-center gap-0.5 rounded bg-slate-800 px-2 py-0.5 font-medium text-slate-100 hover:bg-sky-500/25 hover:text-sky-200 cursor-pointer whitespace-nowrap"
        >
          <Plus className="h-3 w-3" />
          {MERC_SHORT_LABELS[kind]}
        </button>
      ))}
      <button
        type="button"
        onClick={onCheatMaxMercSlots}
        className="ml-auto rounded bg-amber-500/20 px-2 py-0.5 font-semibold text-amber-300 ring-1 ring-amber-500/35 hover:bg-amber-500/30 cursor-pointer whitespace-nowrap"
      >
        Max Slot (5)
      </button>
    </div>
  );
}
