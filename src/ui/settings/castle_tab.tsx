import { CASTLE_UPGRADE_IDS } from '../../shared/runtime_config/castle_normalize';
import type { CastleConfig, CastleUpgradeConfig, CastleUpgradeId } from '../../shared/castle_types';
import type { MercenaryBaseStats, MercenaryConfig, MercenaryKind } from '../../shared/mercenary_types';
import type { SkillAudioConfig } from '../../shared/runtime_config';
import { MercenariesSettingsSection } from './mercenaries_section';
import { VictoryAudioSection } from './sections/victory_audio_section';
import { NumberInput } from './settings_inputs';

interface CastleTabProps {
  castle: CastleConfig;
  mercenaries: MercenaryConfig;
  onUpdateCastle: (patch: Partial<CastleConfig>) => void;
  onUpdateUpgrade: (id: CastleUpgradeId, patch: Partial<CastleUpgradeConfig>) => void;
  onUpdateVictoryAudio: (next: SkillAudioConfig) => void;
  onUpdateMercGlobal: (patch: Partial<MercenaryConfig>) => void;
  onUpdateMercUnit: (kind: MercenaryKind, patch: Partial<MercenaryBaseStats>) => void;
}

export function CastleTab({
  castle,
  mercenaries,
  onUpdateCastle,
  onUpdateUpgrade,
  onUpdateVictoryAudio,
  onUpdateMercGlobal,
  onUpdateMercUnit,
}: CastleTabProps) {
  return (
    <div className="flex flex-col gap-4">
      <VictoryAudioSection audioCfg={castle.victoryAudio} onUpdateAudio={onUpdateVictoryAudio} />

      <div className="rounded-lg border border-slate-800 bg-slate-950/60 p-4">
        <h3 className="border-b border-slate-800 pb-2 text-xs font-bold uppercase tracking-wider text-slate-200">
          Cấu hình Nâng cấp Castle (tối đa cấp &amp; chi phí)
        </h3>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          {CASTLE_UPGRADE_IDS.map((id) => {
            const u = castle.upgrades[id];
            return (
              <div key={id} className="rounded-lg border border-slate-800 bg-slate-900/60 p-3">
                <div className="mb-2 text-xs font-bold text-amber-300">{u.label}</div>
                <div className="grid grid-cols-2 gap-2">
                  <NumberInput label={`Giá trị/cấp (${u.unitLabel.trim()})`} value={u.stepValue} min={0} step={1} onChange={(v) => onUpdateUpgrade(id, { stepValue: v })} />
                  <NumberInput label="Cấp tối đa" value={u.maxLevel} min={1} step={1} onChange={(v) => onUpdateUpgrade(id, { maxLevel: v })} />
                  <NumberInput label="Giá gốc (Đ)" value={u.baseCostCopper} min={0} step={10} onChange={(v) => onUpdateUpgrade(id, { baseCostCopper: v })} />
                  <NumberInput label="Tăng giá/cấp (Đ)" value={u.costStepCopper} min={0} step={10} onChange={(v) => onUpdateUpgrade(id, { costStepCopper: v })} />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div className="rounded-lg border border-slate-800 bg-slate-950/60 p-4">
        <h3 className="border-b border-slate-800 pb-2 text-xs font-bold uppercase tracking-wider text-slate-200">
          Sửa chữa Wall &amp; Shop Vũ khí / Áo
        </h3>
        <div className="mt-3 grid gap-3 sm:grid-cols-3">
          <NumberInput label="Giá sửa / 1 HP mất (Đ)" value={castle.repairCostPerHp} min={0} step={1} onChange={(v) => onUpdateCastle({ repairCostPerHp: v })} />
          <NumberInput label="Slot vũ khí mặc định" value={castle.baseWeaponSlots} min={1} step={1} onChange={(v) => onUpdateCastle({ baseWeaponSlots: v })} />
          <NumberInput label="Slot shop áo" value={castle.armorShopSlots} min={1} step={1} onChange={(v) => onUpdateCastle({ armorShopSlots: v })} />
          <NumberInput label="Giá vũ khí (Đ)" value={castle.weaponPriceCopper} min={0} step={10} onChange={(v) => onUpdateCastle({ weaponPriceCopper: v })} />
          <NumberInput label="Vũ khí random Min (%)" value={castle.weaponRollMinPercent} min={-90} step={5} onChange={(v) => onUpdateCastle({ weaponRollMinPercent: v })} />
          <NumberInput label="Vũ khí random Max (%)" value={castle.weaponRollMaxPercent} min={0} step={5} onChange={(v) => onUpdateCastle({ weaponRollMaxPercent: v })} />
          <NumberInput label="Giá áo (Đ)" value={castle.armorPriceCopper} min={0} step={10} onChange={(v) => onUpdateCastle({ armorPriceCopper: v })} />
          <NumberInput label="Áo random Min (%)" value={castle.armorRollMinPercent} min={-90} step={5} onChange={(v) => onUpdateCastle({ armorRollMinPercent: v })} />
          <NumberInput label="Áo random Max (%)" value={castle.armorRollMaxPercent} min={0} step={5} onChange={(v) => onUpdateCastle({ armorRollMaxPercent: v })} />
          <NumberInput label="Áo giảm ST Min (%)" value={castle.armorDrMinPercent} min={0} step={1} onChange={(v) => onUpdateCastle({ armorDrMinPercent: v })} />
          <NumberInput label="Áo giảm ST Max (%)" value={castle.armorDrMaxPercent} min={0} step={1} onChange={(v) => onUpdateCastle({ armorDrMaxPercent: v })} />
        </div>
      </div>

      <MercenariesSettingsSection
        mercenaries={mercenaries}
        onUpdateGlobal={onUpdateMercGlobal}
        onUpdateUnit={onUpdateMercUnit}
      />
    </div>
  );
}
