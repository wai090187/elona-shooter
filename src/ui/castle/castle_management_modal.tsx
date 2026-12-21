import { useState } from 'react';
import { ArrowRight, Castle, Coins, Shield, Sword, Users } from 'lucide-react';
import type { LoadedMercenaryAtlas } from '../../features/mercenaries/mercenary_atlas';
import type { CastleStateSnapshot, CastleUpgradeId } from '../../shared/castle_types';
import type { MercenaryKind, MercenaryStateSnapshot } from '../../shared/mercenary_types';
import { ArmorShopGrid } from './castle_armor_shop';
import { CastleMercenaryShop } from './castle_mercenary_shop';
import { CastleUpgradesPanel } from './castle_upgrades_panel';
import { WeaponShopGrid } from './castle_weapon_shop';

type CastleTab = 'upgrades' | 'weapons' | 'armor' | 'mercenaries';

interface CastleManagementModalProps {
  isOpen: boolean;
  nextMapNumber: number;
  completedAllMaps: boolean;
  castleState: CastleStateSnapshot;
  mercState: MercenaryStateSnapshot;
  mercenaryAtlas?: LoadedMercenaryAtlas;
  castleHp: number;
  castleMaxHp: number;
  totalCopper: number;
  onUpgrade: (id: CastleUpgradeId) => void;
  onRepairWall: () => void;
  onBuyWeapon: (offerId: string) => void;
  onBuyArmor: (offerId: string) => void;
  onHireMerc: (offerId: string) => void;
  onRebuyMerc: (mercId: string) => void;
  onDismissMerc: (mercId: string) => void;
  onCheatAddMerc?: (kind: MercenaryKind) => void;
  onCheatMaxMercSlots?: () => void;
  onContinueNextMap: () => void;
}

export function CastleManagementModal({
  isOpen, nextMapNumber, completedAllMaps, castleState, mercState, mercenaryAtlas, castleHp, castleMaxHp,
  totalCopper, onUpgrade, onRepairWall, onBuyWeapon, onBuyArmor, onHireMerc, onRebuyMerc, onDismissMerc, onCheatAddMerc, onCheatMaxMercSlots, onContinueNextMap,
}: CastleManagementModalProps) {
  const [tab, setTab] = useState<CastleTab>('upgrades');
  if (!isOpen) return null;

  const hpPct = castleMaxHp > 0 ? Math.max(0, Math.min(100, (castleHp / castleMaxHp) * 100)) : 0;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Quản lý Castle"
    >
      <div className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-slate-800 bg-slate-900 shadow-2xl">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 px-5 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-500/15 text-amber-300">
              <Castle className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-display text-lg font-bold text-slate-100">Quản lý Castle</h2>
              <div className="flex flex-wrap items-center gap-3 text-xs font-mono tabular-nums text-slate-300">
                <span>
                  Wall HP: <strong className="text-emerald-300">{Math.round(castleHp)}/{Math.round(castleMaxHp)}</strong>
                </span>
                <span>
                  Giảm dame Wall: <strong className="text-sky-300">-{castleState.wallDamageReductionPercent}%</strong>
                </span>
                {castleState.wallAutoRepairPerPhase > 0 && (
                  <span>
                    Tự sửa: <strong className="text-violet-300">+{castleState.wallAutoRepairPerPhase} HP/phase</strong>
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="inline-flex items-center gap-1.5 rounded-lg bg-slate-950/80 px-3 py-1.5 font-mono text-sm font-bold tabular-nums text-amber-300 ring-1 ring-amber-500/30">
            <Coins className="h-4 w-4" />
            {totalCopper.toLocaleString('en-US')}Đ
          </div>
        </div>

        <div className="h-1 w-full bg-slate-800">
          <div className="h-full bg-emerald-400 transition-all" style={{ width: `${hpPct}%` }} />
        </div>

        <div className="flex flex-wrap items-center gap-2 border-b border-slate-800 bg-slate-950/60 px-5 py-2.5">
          {[
            { id: 'upgrades' as const, label: 'Nâng cấp Castle', Icon: Castle },
            { id: 'weapons' as const, label: `Shop Vũ khí (${castleState.weaponSlotCount})`, Icon: Sword },
            { id: 'armor' as const, label: `Shop Áo (${castleState.armorSlotCount})`, Icon: Shield },
            { id: 'mercenaries' as const, label: `Lính đánh thuê (${mercState.hired.length}/${mercState.maxHired})`, Icon: Users },
          ].map(({ id, label, Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                tab === id
                  ? 'bg-amber-500 text-slate-950'
                  : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {label}
            </button>
          ))}
        </div>

        <div className="flex-1 overflow-y-auto p-5">
          {tab === 'upgrades' && <CastleUpgradesPanel castleState={castleState} castleHp={castleHp} castleMaxHp={castleMaxHp} totalCopper={totalCopper} onUpgrade={onUpgrade} onRepairWall={onRepairWall} />}
          {tab === 'weapons' && <WeaponShopGrid offers={castleState.weaponOffers} totalCopper={totalCopper} onBuyWeapon={onBuyWeapon} />}
          {tab === 'armor' && <ArmorShopGrid offers={castleState.armorOffers} totalCopper={totalCopper} onBuyArmor={onBuyArmor} />}
          {tab === 'mercenaries' && <CastleMercenaryShop mercState={mercState} atlas={mercenaryAtlas} totalCopper={totalCopper} onHire={onHireMerc} onRebuy={onRebuyMerc} onDismiss={onDismissMerc} onCheatAddMerc={onCheatAddMerc} onCheatMaxMercSlots={onCheatMaxMercSlots} />}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-800 bg-slate-950/70 px-5 py-3.5">
          <p className="text-xs text-slate-400">
            Trang bị mua mới sẽ thay thế trang bị cũ của tướng tương ứng.
          </p>
          <button
            type="button"
            onClick={onContinueNextMap}
            className="inline-flex items-center gap-2 whitespace-nowrap rounded-lg bg-amber-500 px-5 py-2 text-xs font-bold text-slate-950 transition-colors hover:bg-amber-400 cursor-pointer"
          >
            {completedAllMaps ? 'Đóng' : `Sang Map ${nextMapNumber}`}
            {!completedAllMaps && <ArrowRight className="h-4 w-4" />}
          </button>
        </div>
      </div>
    </div>
  );
}
