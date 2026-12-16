import { formatCurrencyDrop } from '../features/levels/map_progression';
import { getTeamPassiveUpgradeCost } from '../features/squad/squad_manager';
import { MAX_SKILL_LEVEL } from '../shared/progression';
import { runtimeConfig } from '../shared/runtime_config';
import type { HeroClass, HeroSummary, PersonalPassiveId, TeamPassiveId } from '../shared/types';

const TEAM_PASSIVE_ORDER: TeamPassiveId[] = ['cook', 'insurance', 'rich', 'heal', 'shield'];
const PERSONAL_PASSIVE_ORDER: PersonalPassiveId[] = ['damage', 'speed', 'reloading', 'ammo'];

function formatHeroClassLabel(heroClass: HeroClass): string {
  if (heroClass === 'gunner') return 'Gunner';
  if (heroClass === 'swordman') return 'Swordman';
  if (heroClass === 'paladin') return 'Paladin';
  if (heroClass === 'monk') return 'Monk';
  if (heroClass === 'mage') return 'Mage';
  return 'Archer';
}

interface SquadPassivesSectionProps {
  activeHero: HeroSummary | null;
  activeHeroSlotLabel: string;
  teamPassives: Record<TeamPassiveId, number>;
  totalCopper: number;
  onUpgradeTeamPassive: (passiveId: TeamPassiveId) => void;
  onUpgradePersonalPassive: (heroId: string, passiveId: PersonalPassiveId) => void;
}

export function SquadPassivesSection({
  activeHero,
  activeHeroSlotLabel,
  teamPassives,
  totalCopper,
  onUpgradeTeamPassive,
  onUpgradePersonalPassive,
}: SquadPassivesSectionProps) {
  return (
    <div className="mt-6 grid gap-6 border-t border-slate-800 pt-5 lg:grid-cols-2">
      <div>
        <h3 className="text-sm font-semibold text-slate-100">
          Bị động Team (Tất cả Hero nhận được)
        </h3>
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          {TEAM_PASSIVE_ORDER.map((id) => {
            const meta = runtimeConfig.passives.team[id];
            const rank = teamPassives[id] ?? (id === 'shield' ? 0 : 1);
            const isMax = rank >= MAX_SKILL_LEVEL;
            const cost = getTeamPassiveUpgradeCost(id, rank);
            const canAfford = !isMax && totalCopper >= cost;
            return (
              <div key={id} className="flex items-center justify-between gap-3 rounded-md border border-slate-800 bg-slate-950/60 px-3 py-2.5">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 text-xs font-semibold text-slate-100">
                    <span>{meta.label}</span>
                    <span className="font-mono text-[11px] text-emerald-300">Lv.{rank}/{MAX_SKILL_LEVEL}</span>
                  </div>
                  <p className="mt-0.5 text-[11px] text-slate-400">{meta.description}</p>
                </div>
                <button
                  type="button"
                  onClick={() => onUpgradeTeamPassive(id)}
                  disabled={!canAfford}
                  className={`rounded px-2.5 py-1.5 font-mono text-[11px] font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    canAfford ? 'bg-amber-500 text-slate-950 hover:bg-amber-400' : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                  }`}
                >
                  {isMax ? 'MAX' : formatCurrencyDrop(cost).replace('+', '')}
                </button>
              </div>
            );
          })}
        </div>
      </div>

      <div>
        <h3 className="text-sm font-semibold text-slate-100">
          Bị động Cá nhân ({activeHero ? `${formatHeroClassLabel(activeHero.heroClass)} · ${activeHeroSlotLabel}` : 'Chưa chọn hero'})
        </h3>
        {activeHero ? (
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            {PERSONAL_PASSIVE_ORDER.map((id) => {
              const meta = runtimeConfig.passives.personal[id];
              const rank = activeHero.personalPassives[id] ?? 0;
              const isMax = rank >= MAX_SKILL_LEVEL;
              const cost = meta.baseCostCopper + rank * (meta.costStepCopper ?? 10);
              const lockedByClass = meta.ammoOnly && !activeHero.usesAmmo;
              const canAfford = !lockedByClass && !isMax && totalCopper >= cost;
              return (
                <div key={id} className="flex items-center justify-between gap-3 rounded-md border border-slate-800 bg-slate-950/60 px-3 py-2.5">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 text-xs font-semibold text-slate-100">
                      <span>{meta.label}</span>
                      <span className="font-mono text-[11px] text-sky-300">
                        {lockedByClass ? 'N/A' : `Lv.${rank}/${MAX_SKILL_LEVEL}`}
                      </span>
                    </div>
                    <p className="mt-0.5 text-[11px] text-slate-400">
                      {lockedByClass ? 'Chỉ áp dụng cho hero dùng đạn' : meta.description}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onUpgradePersonalPassive(activeHero.id, id)}
                    disabled={!canAfford}
                    className={`rounded px-2.5 py-1.5 font-mono text-[11px] font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                      canAfford ? 'bg-sky-500 text-slate-950 hover:bg-sky-400' : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                    }`}
                  >
                    {lockedByClass ? 'Gunner' : isMax ? 'MAX' : formatCurrencyDrop(cost).replace('+', '')}
                  </button>
                </div>
              );
            })}
          </div>
        ) : (
          <p className="mt-3 text-xs text-slate-500">Chọn một hero trong đội hình để nâng cấp chỉ số cá nhân.</p>
        )}
      </div>
    </div>
  );
}
