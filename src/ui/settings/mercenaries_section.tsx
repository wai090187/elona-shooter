import type { MercenaryBaseStats, MercenaryConfig, MercenaryKind } from '../../shared/mercenary_types';
import { MERCENARY_ORDER } from '../../shared/runtime_config/mercenary_normalize';
import { NumberInput } from './settings_inputs';

interface MercenariesSettingsSectionProps {
  mercenaries: MercenaryConfig;
  onUpdateGlobal: (patch: Partial<MercenaryConfig>) => void;
  onUpdateUnit: (kind: MercenaryKind, patch: Partial<MercenaryBaseStats>) => void;
}

export function MercenariesSettingsSection({
  mercenaries,
  onUpdateGlobal,
  onUpdateUnit,
}: MercenariesSettingsSectionProps) {
  return (
    <div className="rounded-lg border border-slate-800 bg-slate-950/60 p-4">
      <h3 className="border-b border-slate-800 pb-2 text-xs font-bold uppercase tracking-wider text-slate-200">
        Cấu hình Lính đánh thuê, Lên cấp &amp; Lương hàng ngày
      </h3>

      <div className="mt-3 grid gap-3 sm:grid-cols-4">
        <NumberInput label="Số lính mặc định" value={mercenaries.baseMaxHired} min={0} step={1} onChange={(v) => onUpdateGlobal({ baseMaxHired: v })} />
        <NumberInput label="Slot shop mặc định" value={mercenaries.baseShopSlots} min={1} step={1} onChange={(v) => onUpdateGlobal({ baseShopSlots: v })} />
        <NumberInput label="Số lần hồi sinh" value={mercenaries.maxRevives} min={0} step={1} onChange={(v) => onUpdateGlobal({ maxRevives: v })} />
        <NumberInput label="Thời gian hồi sinh (s)" value={mercenaries.reviveSeconds} min={0.5} step={0.5} onChange={(v) => onUpdateGlobal({ reviveSeconds: v })} />
        <NumberInput label="Random Min gốc (%)" value={mercenaries.baseRollMinPercent} min={-90} step={2} onChange={(v) => onUpdateGlobal({ baseRollMinPercent: v })} />
        <NumberInput label="Random Max gốc (%)" value={mercenaries.baseRollMaxPercent} min={0} step={5} onChange={(v) => onUpdateGlobal({ baseRollMaxPercent: v })} />
        <NumberInput label="Chênh lệch cấp shop (+/-)" value={mercenaries.shopLevelSpread} min={0} step={1} onChange={(v) => onUpdateGlobal({ shopLevelSpread: v })} />
      </div>

      <div className="mt-4 space-y-3">
        {MERCENARY_ORDER.map((kind) => {
          const u = mercenaries.units[kind];
          return (
            <div key={kind} className="rounded-lg border border-slate-800 bg-slate-900/60 p-3">
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold text-amber-300">{u.displayName}</span>
                <span className="text-[11px] text-slate-400">{u.passiveLabel}</span>
              </div>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-5">
                <NumberInput label="Giá mua (Đ)" value={u.hireCostCopper} min={0} step={10} onChange={(v) => onUpdateUnit(kind, { hireCostCopper: v })} />
                <NumberInput label="Lương/ngày (Đ)" value={u.dailySalaryCopper} min={0} step={2} onChange={(v) => onUpdateUnit(kind, { dailySalaryCopper: v })} />
                <NumberInput label="Máu (HP)" value={u.maxHp} min={1} step={10} onChange={(v) => onUpdateUnit(kind, { maxHp: v })} />
                <NumberInput label="Sát thương" value={u.damage} min={kind === 'dark_mage' ? 0 : 1} step={1} onChange={(v) => onUpdateUnit(kind, { damage: v })} />
                <NumberInput label="Hồi đánh (s)" value={u.attackCooldown} min={0.15} step={0.05} onChange={(v) => onUpdateUnit(kind, { attackCooldown: v })} />
                <NumberInput label="Tầm đánh (px)" value={u.range} min={40} step={10} onChange={(v) => onUpdateUnit(kind, { range: v })} />
                <NumberInput label="Chí mạng (%)" value={u.critChancePercent} min={0} step={1} onChange={(v) => onUpdateUnit(kind, { critChancePercent: v })} />
                <NumberInput label="ST chí mạng (%)" value={u.critDamagePercent} min={100} step={10} onChange={(v) => onUpdateUnit(kind, { critDamagePercent: v })} />
                <NumberInput label="Né tránh (%)" value={u.dodgeChancePercent} min={0} step={1} onChange={(v) => onUpdateUnit(kind, { dodgeChancePercent: v })} />
                <NumberInput label="Scale sprite" value={u.spriteScale} min={0.08} step={0.02} onChange={(v) => onUpdateUnit(kind, { spriteScale: v })} />
                <NumberInput label="EXP lên cấp" value={u.expBase} min={10} step={10} onChange={(v) => onUpdateUnit(kind, { expBase: v })} />
                <NumberInput label="Tăng EXP/lv (%)" value={u.expGrowthPercent} min={0} step={5} onChange={(v) => onUpdateUnit(kind, { expGrowthPercent: v })} />
                <NumberInput label="Số chỉ số random/lv" value={u.levelUpStatCount} min={1} step={1} onChange={(v) => onUpdateUnit(kind, { levelUpStatCount: v })} />
                <NumberInput label="Tăng chỉ số Min (%)" value={u.levelUpMinPercent} min={0} step={1} onChange={(v) => onUpdateUnit(kind, { levelUpMinPercent: v })} />
                <NumberInput label="Tăng chỉ số Max (%)" value={u.levelUpMaxPercent} min={0} step={1} onChange={(v) => onUpdateUnit(kind, { levelUpMaxPercent: v })} />
                <NumberInput label="Tăng giá mua lại/lv (%)" value={u.rebuyCostPerLevelPercent} min={0} step={5} onChange={(v) => onUpdateUnit(kind, { rebuyCostPerLevelPercent: v })} />
                {u.projectileCount !== undefined && (
                  <NumberInput label="Số mũi tên" value={u.projectileCount} min={1} step={1} onChange={(v) => onUpdateUnit(kind, { projectileCount: v })} />
                )}
                {u.pierceCount !== undefined && (
                  <NumberInput label="Số mục tiêu xuyên" value={u.pierceCount} min={1} step={1} onChange={(v) => onUpdateUnit(kind, { pierceCount: v })} />
                )}
                {u.splashRadius !== undefined && (
                  <NumberInput label={kind === 'dark_mage' ? 'Bán kính vũng bùn (px)' : 'Bán kính nổ (px)'} value={u.splashRadius} min={16} step={4} onChange={(v) => onUpdateUnit(kind, { splashRadius: v })} />
                )}
                {u.stunDuration !== undefined && (
                  <NumberInput label="Choáng (s)" value={u.stunDuration} min={0} step={0.1} onChange={(v) => onUpdateUnit(kind, { stunDuration: v })} />
                )}
                {u.slowPercent !== undefined && (
                  <NumberInput label="Làm chậm (%)" value={u.slowPercent} min={0} step={5} onChange={(v) => onUpdateUnit(kind, { slowPercent: v })} />
                )}
                {u.slowDuration !== undefined && (
                  <NumberInput label="Thời gian chậm (s)" value={u.slowDuration} min={0} step={0.5} onChange={(v) => onUpdateUnit(kind, { slowDuration: v })} />
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
