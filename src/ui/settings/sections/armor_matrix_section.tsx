import {
  ARMOR_LABELS,
  ARMOR_TYPES,
  DAMAGE_LABELS,
  DAMAGE_TYPES,
  type ArmorDamageMatrix,
} from '../../../shared/damage_matrix';
import type { ArmorType, DamageType } from '../../../shared/types';

function multiplierColorClass(mult: number): string {
  if (mult >= 1.5) return 'text-fuchsia-300 font-bold';
  if (mult > 1) return 'text-emerald-400 font-semibold';
  if (mult < 1) return 'text-rose-400';
  return 'text-slate-200';
}

interface ArmorMatrixSectionProps {
  armorMatrix: ArmorDamageMatrix;
  onUpdateCell: (damageType: DamageType, armorType: ArmorType, multiplier: number) => void;
  onResetMatrix: () => void;
}

export function ArmorMatrixSection({
  armorMatrix,
  onUpdateCell,
  onResetMatrix,
}: ArmorMatrixSectionProps) {
  return (
    <div className="rounded-lg border border-amber-500/30 bg-slate-900/75 p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2">
        <div>
          <h3 className="font-display text-sm font-semibold text-amber-400">
            Bảng % Sát thương &amp; Giáp
          </h3>
          <p className="text-[11px] text-slate-400">
            Chỉnh trực tiếp % sát thương gây ra lên từng loại giáp (áp dụng cho Hero, Monster và Boss).
          </p>
        </div>
        <button
          type="button"
          onClick={onResetMatrix}
          className="rounded border border-slate-700 bg-slate-800 px-2.5 py-1 text-[11px] font-medium text-slate-300 transition-colors hover:bg-slate-700 cursor-pointer"
        >
          Mặc định bảng %
        </button>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left text-xs">
          <thead>
            <tr className="border-b border-slate-800 text-[11px] uppercase tracking-wide text-slate-400">
              <th className="py-2 pr-3 font-semibold">Loại sát thương</th>
              {ARMOR_TYPES.map((armor) => (
                <th key={armor} className="px-2 py-2 text-center font-semibold">
                  {ARMOR_LABELS[armor]}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/70">
            {DAMAGE_TYPES.map((dmg) => (
              <tr key={dmg}>
                <td className="py-2 pr-3 font-medium text-slate-200">
                  {DAMAGE_LABELS[dmg]}
                </td>
                {ARMOR_TYPES.map((armor) => {
                  const mult = armorMatrix[dmg]?.[armor] ?? 1;
                  const pct = Math.round(mult * 100);
                  return (
                    <td key={armor} className="px-2 py-1.5 text-center">
                      <div className="inline-flex items-center justify-center gap-1 rounded border border-slate-700 bg-slate-950 px-2 py-1 focus-within:border-amber-500">
                        <input
                          type="number"
                          min={0}
                          step={5}
                          aria-label={`${DAMAGE_LABELS[dmg]} vs ${ARMOR_LABELS[armor]} (%)`}
                          value={pct}
                          onChange={(e) => {
                            const parsed = Number(e.target.value);
                            if (!Number.isFinite(parsed)) return;
                            onUpdateCell(dmg, armor, Math.max(0, parsed) / 100);
                          }}
                          className={`w-14 bg-transparent text-center font-mono text-xs tabular-nums focus:outline-none ${multiplierColorClass(mult)}`}
                        />
                        <span className="text-[11px] text-slate-400">%</span>
                      </div>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
