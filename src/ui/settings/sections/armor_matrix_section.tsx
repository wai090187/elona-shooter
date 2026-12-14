import { useEffect, useState } from 'react';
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

interface MatrixPercentInputProps {
  ariaLabel: string;
  pct: number;
  mult: number;
  onCommit: (nextMult: number) => void;
}

function MatrixPercentInput({ ariaLabel, pct, mult, onCommit }: MatrixPercentInputProps) {
  const [focused, setFocused] = useState(false);
  const [draftText, setDraftText] = useState(() => String(pct));

  useEffect(() => {
    if (!focused) {
      setDraftText(String(pct));
    }
  }, [pct, focused]);

  return (
    <input
      type="number"
      min={0}
      step={5}
      aria-label={ariaLabel}
      value={focused ? draftText : String(pct)}
      onFocus={() => {
        setFocused(true);
        setDraftText(String(pct));
      }}
      onChange={(e) => {
        const raw = e.target.value;
        setDraftText(raw);
        if (raw.trim() === '') return;
        const parsed = Number(raw);
        if (!Number.isFinite(parsed) || parsed < 0) return;
        onCommit(parsed / 100);
      }}
      onBlur={() => {
        setFocused(false);
        const trimmed = draftText.trim();
        if (trimmed === '') {
          setDraftText(String(pct));
          return;
        }
        const parsed = Number(trimmed);
        if (!Number.isFinite(parsed)) {
          setDraftText(String(pct));
          return;
        }
        const clamped = Math.max(0, parsed);
        setDraftText(String(clamped));
        if (clamped !== pct) {
          onCommit(clamped / 100);
        }
      }}
      className={`w-14 bg-transparent text-center font-mono text-xs tabular-nums focus:outline-none ${multiplierColorClass(mult)}`}
    />
  );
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
                        <MatrixPercentInput
                          ariaLabel={`${DAMAGE_LABELS[dmg]} vs ${ARMOR_LABELS[armor]} (%)`}
                          pct={pct}
                          mult={mult}
                          onCommit={(nextMult) => onUpdateCell(dmg, armor, nextMult)}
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
