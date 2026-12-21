import { Hammer, HeartPulse, Shield, ShoppingBag, Sparkles, Store, TrendingUp, Users, Wrench } from 'lucide-react';
import {
  computeWallRepairCost,
  getCastleUpgradeCost,
  getCastleUpgradeMaxLevel,
} from '../../features/castle/castle_upgrades_math';
import type { CastleStateSnapshot, CastleUpgradeId } from '../../shared/castle_types';
import { runtimeConfig } from '../../shared/runtime_config';

const UPGRADE_META: readonly { id: CastleUpgradeId; Icon: typeof Shield; accent: string }[] = [
  { id: 'wall_hp', Icon: HeartPulse, accent: 'text-emerald-300' },
  { id: 'wall_dr', Icon: Shield, accent: 'text-sky-300' },
  { id: 'weapon_slots', Icon: ShoppingBag, accent: 'text-amber-300' },
  { id: 'wall_repair_phase', Icon: Wrench, accent: 'text-violet-300' },
  { id: 'merc_max_hired', Icon: Users, accent: 'text-amber-300' },
  { id: 'merc_stats', Icon: TrendingUp, accent: 'text-emerald-300' },
  { id: 'merc_shop_slots', Icon: Store, accent: 'text-sky-300' },
  { id: 'merc_min_roll', Icon: Sparkles, accent: 'text-rose-300' },
];

interface CastleUpgradesPanelProps {
  castleState: CastleStateSnapshot;
  castleHp: number;
  castleMaxHp: number;
  totalCopper: number;
  onUpgrade: (id: CastleUpgradeId) => void;
  onRepairWall: () => void;
}

export function CastleUpgradesPanel({
  castleState,
  castleHp,
  castleMaxHp,
  totalCopper,
  onUpgrade,
  onRepairWall,
}: CastleUpgradesPanelProps) {
  const missingHp = Math.max(0, Math.round(castleMaxHp - castleHp));
  const repairCost = computeWallRepairCost(castleHp, castleMaxHp);
  const canRepair = missingHp > 0 && totalCopper >= repairCost;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-500/30 bg-slate-950/70 p-4">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-300">
            <Hammer className="h-5 w-5" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-100">Hồi máu / Sửa chữa Wall</h3>
            <p className="text-xs text-slate-400">
              Không giới hạn cấp · Giá tăng theo lượng HP đã mất (
              <span className="font-mono tabular-nums text-amber-200">
                {runtimeConfig.castle.repairCostPerHp}Đ / 1 HP
              </span>
              )
            </p>
            <p className="mt-1 font-mono text-xs tabular-nums text-slate-300">
              Hiện tại: <span className="font-bold text-emerald-300">{Math.round(castleHp)}</span> /{' '}
              {Math.round(castleMaxHp)} HP{' '}
              {missingHp > 0 ? (
                <span className="text-rose-300">(Thiếu {missingHp} HP)</span>
              ) : (
                <span className="text-emerald-400">(Đầy máu)</span>
              )}
            </p>
          </div>
        </div>
        <button
          type="button"
          disabled={!canRepair}
          onClick={onRepairWall}
          className={`whitespace-nowrap rounded-lg px-4 py-2 text-xs font-bold transition-colors ${
            canRepair
              ? 'bg-emerald-500 text-slate-950 hover:bg-emerald-400 cursor-pointer'
              : 'bg-slate-800 text-slate-500 cursor-not-allowed'
          }`}
        >
          {missingHp === 0 ? 'Wall đã đầy máu' : `Sửa đầy (+${missingHp} HP) · ${repairCost}Đ`}
        </button>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        {UPGRADE_META.map(({ id, Icon, accent }) => {
          const cfg = runtimeConfig.castle.upgrades[id];
          const level = castleState.upgrades[id] ?? 0;
          const maxLevel = getCastleUpgradeMaxLevel(id);
          const isMax = level >= maxLevel;
          const cost = getCastleUpgradeCost(id, level);
          const canBuy = !isMax && totalCopper >= cost;
          const currentVal = level * cfg.stepValue;
          const nextVal = (level + 1) * cfg.stepValue;

          return (
            <div
              key={id}
              className="flex flex-col justify-between gap-3 rounded-xl border border-slate-800 bg-slate-950/70 p-4"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Icon className={`h-4 w-4 shrink-0 ${accent}`} />
                    <h4 className="text-sm font-bold text-slate-100">{cfg.label}</h4>
                  </div>
                  <span className="font-mono text-xs font-bold tabular-nums text-amber-300">
                    Lv.{level}/{maxLevel}
                  </span>
                </div>
                <p className="mt-1 text-xs text-slate-400">{cfg.description}</p>
                <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                  <div
                    className="h-full rounded-full bg-amber-400 transition-all"
                    style={{ width: `${Math.min(100, (level / maxLevel) * 100)}%` }}
                  />
                </div>
                <div className="mt-2 flex items-center justify-between text-[11px] font-mono tabular-nums">
                  <span className="text-slate-300">
                    Hiện tại: <strong className={accent}>+{currentVal}{cfg.unitLabel}</strong>
                  </span>
                  {!isMax && (
                    <span className="text-slate-400">
                      Cấp kế: +{nextVal}{cfg.unitLabel} (+{cfg.stepValue}{cfg.unitLabel})
                    </span>
                  )}
                </div>
              </div>

              <button
                type="button"
                disabled={!canBuy}
                onClick={() => onUpgrade(id)}
                className={`w-full whitespace-nowrap rounded-lg px-3 py-2 text-xs font-bold transition-colors ${
                  canBuy
                    ? 'bg-amber-500 text-slate-950 hover:bg-amber-400 cursor-pointer'
                    : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                }`}
              >
                {isMax ? 'Đã đạt cấp tối đa' : `Nâng cấp Lv.${level + 1} · ${cost}Đ`}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
