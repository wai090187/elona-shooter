import type { PersonalPassiveConfig, RuntimeGameConfig } from '../../../shared/runtime_config';
import type { PersonalPassiveId } from '../../../shared/types';
import { matchesSearchQuery } from '../settings_filter_bar';
import { NumberInput, TextInput } from '../settings_inputs';

const PERSONAL_PASSIVE_ORDER: readonly PersonalPassiveId[] = [
  'damage',
  'speed',
  'reloading',
  'ammo',
];

interface PersonalPassivesSectionProps {
  personalPassives: RuntimeGameConfig['passives']['personal'];
  searchQuery?: string;
  onUpdatePersonalPassive: (
    id: PersonalPassiveId,
    patch: Partial<PersonalPassiveConfig>
  ) => void;
}

export function PersonalPassivesSection({
  personalPassives,
  searchQuery = '',
  onUpdatePersonalPassive,
}: PersonalPassivesSectionProps) {
  const sectionMatches = matchesSearchQuery(
    searchQuery,
    'Bị động Cá nhân',
    'Personal Passives'
  );
  const visibleIds = PERSONAL_PASSIVE_ORDER.filter((id) => {
    if (sectionMatches) return true;
    const item = personalPassives[id];
    return matchesSearchQuery(searchQuery, item.label, item.description, id);
  });

  if (visibleIds.length === 0) return null;

  return (
    <div className="rounded-lg border border-slate-800 bg-slate-900/70 p-4">
      <div className="mb-3 flex items-center justify-between border-b border-slate-800 pb-2">
        <h3 className="font-display text-sm font-semibold text-sky-400">
          Bị động Cá nhân (Personal Passives)
        </h3>
        <span className="text-[11px] text-slate-400">Nâng cấp riêng cho từng Hero</span>
      </div>
      <div className="grid gap-3 md:grid-cols-2">
        {visibleIds.map((id) => {
          const item = personalPassives[id];
          return (
            <div
              key={id}
              className="rounded-md border border-slate-800 bg-slate-950/60 p-3"
            >
              <div className="mb-2 flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-100">{item.label}</span>
                <span className="font-mono text-[11px] text-slate-400">{id}</span>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <TextInput
                  label="Tên hiển thị"
                  value={item.label}
                  onChange={(val) => onUpdatePersonalPassive(id, { label: val })}
                />
                <NumberInput
                  label="Tăng mỗi cấp (%)"
                  value={item.stepPercent}
                  step={1}
                  min={0}
                  onChange={(val) => onUpdatePersonalPassive(id, { stepPercent: val })}
                />
                <NumberInput
                  label="Giá gốc (Đồng)"
                  value={item.baseCostCopper}
                  min={1}
                  onChange={(val) =>
                    onUpdatePersonalPassive(id, { baseCostCopper: Math.round(val) })
                  }
                />
                <NumberInput
                  label="Tăng giá / cấp (Đồng)"
                  value={item.costStepCopper ?? 10}
                  min={0}
                  onChange={(val) =>
                    onUpdatePersonalPassive(id, { costStepCopper: Math.round(val) })
                  }
                />
                <div className="col-span-2">
                  <TextInput
                    label="Mô tả"
                    value={item.description}
                    onChange={(val) => onUpdatePersonalPassive(id, { description: val })}
                  />
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
