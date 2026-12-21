import { TEAM_PASSIVE_IDS } from '../../../shared/progression';
import type { RuntimeGameConfig, TeamPassiveConfig } from '../../../shared/runtime_config';
import type { TeamPassiveId } from '../../../shared/types';
import { matchesSearchQuery } from '../settings_filter_bar';
import { NumberInput, TextInput } from '../settings_inputs';

interface TeamPassivesSectionProps {
  teamPassives: RuntimeGameConfig['passives']['team'];
  searchQuery?: string;
  onUpdateTeamPassive: (id: TeamPassiveId, patch: Partial<TeamPassiveConfig>) => void;
}

export function TeamPassivesSection({
  teamPassives,
  searchQuery = '',
  onUpdateTeamPassive,
}: TeamPassivesSectionProps) {
  const sectionMatches = matchesSearchQuery(searchQuery, 'Bị động Team', 'Team Passives');
  const visibleIds = TEAM_PASSIVE_IDS.filter((id) => {
    if (sectionMatches) return true;
    const item = teamPassives[id];
    return matchesSearchQuery(searchQuery, item.label, item.description, id);
  });

  if (visibleIds.length === 0) return null;

  return (
    <div className="rounded-lg border border-slate-800 bg-slate-900/70 p-4">
      <div className="mb-3 flex items-center justify-between border-b border-slate-800 pb-2">
        <h3 className="font-display text-sm font-semibold text-emerald-400">
          Bị động Team (Team Passives)
        </h3>
        <span className="text-[11px] text-slate-400">Áp dụng cho toàn đội hình</span>
      </div>
      <div className="grid gap-3 md:grid-cols-2">
        {visibleIds.map((id) => {
          const item = teamPassives[id];
          const isInsurance = id === 'insurance';
          const isReflect = id === 'reflect';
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
                  onChange={(val) => onUpdateTeamPassive(id, { label: val })}
                />
                {isInsurance ? (
                  <NumberInput
                    label="Đồng mỗi hit Tường"
                    value={item.stepCopper ?? 1}
                    min={0}
                    onChange={(val) =>
                      onUpdateTeamPassive(id, { stepCopper: Math.round(val) })
                    }
                  />
                ) : isReflect ? (
                  <NumberInput
                    label="Sát thương phản / cấp"
                    value={item.stepDamage ?? 1}
                    step={1}
                    min={0}
                    onChange={(val) =>
                      onUpdateTeamPassive(id, { stepDamage: Math.round(val) })
                    }
                  />
                ) : (
                  <NumberInput
                    label="Chỉ số mỗi cấp (%)"
                    value={item.stepPercent ?? 5}
                    step={1}
                    min={0}
                    onChange={(val) => onUpdateTeamPassive(id, { stepPercent: val })}
                  />
                )}
                <NumberInput
                  label="Giá gốc (Đồng)"
                  value={item.baseCostCopper}
                  min={1}
                  onChange={(val) =>
                    onUpdateTeamPassive(id, { baseCostCopper: Math.round(val) })
                  }
                />
                <NumberInput
                  label="Tăng giá / cấp (Đồng)"
                  value={item.costStepCopper ?? 10}
                  min={0}
                  onChange={(val) =>
                    onUpdateTeamPassive(id, { costStepCopper: Math.round(val) })
                  }
                />
                <div className="col-span-2">
                  <TextInput
                    label="Mô tả"
                    value={item.description}
                    onChange={(val) => onUpdateTeamPassive(id, { description: val })}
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
