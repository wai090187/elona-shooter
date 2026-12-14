import { HeartPulse, Shield, Swords } from 'lucide-react';
import { formatCurrencyDrop } from '../features/levels/map_progression';
import { runtimeConfig } from '../shared/runtime_config';
import type {
  HeroClass,
  HeroSlotId,
  HeroSummary,
  PersonalPassiveId,
  TeamPassiveId,
} from '../shared/types';
import { getTeamPassiveUpgradeCost, type SlotLayoutEntry } from '../features/squad/squad_manager';

interface SquadPanelProps {
  heroes: readonly HeroSummary[];
  slots: readonly SlotLayoutEntry[];
  activeHeroId: string;
  positioningSlotId: HeroSlotId | null;
  teamPassives: Record<TeamPassiveId, number>;
  nightsCleared: number;
  expMultiplier: number;
  coinMultiplier: number;
  totalCopper: number;
  onSelectHero: (heroId: string) => void;
  onSetSlot: (slotId: HeroSlotId, heroClass: HeroClass | null) => void;
  onStartPositioning: (slotId: HeroSlotId | null) => void;
  onNudgePosition: (slotId: HeroSlotId, dx: number, dy: number) => void;
  onUpgradeTeamPassive: (passiveId: TeamPassiveId) => void;
  onUpgradePersonalPassive: (heroId: string, passiveId: PersonalPassiveId) => void;
  onToggleHeroSkill: (heroId: string, skillKey: string, enabled: boolean) => void;
}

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

export function SquadPanel({
  heroes,
  slots,
  activeHeroId,
  positioningSlotId,
  teamPassives,
  nightsCleared,
  expMultiplier,
  coinMultiplier,
  totalCopper,
  onSelectHero,
  onSetSlot,
  onStartPositioning,
  onNudgePosition,
  onUpgradeTeamPassive,
  onUpgradePersonalPassive,
  onToggleHeroSkill,
}: SquadPanelProps) {
  const activeHero = heroes.find((h) => h.id === activeHeroId) ?? heroes[0] ?? null;
  const backlineSlots = slots.filter((s) => !s.meleeOnly);
  const meleeSlots = slots.filter((s) => s.meleeOnly);
  const groundActiveCount = slots.filter(
    (s) => !s.isTower && !s.isWall && !s.meleeOnly && s.heroClass !== null
  ).length;
  const meleeActiveCount = meleeSlots.filter((s) => s.heroClass !== null).length;
  const towerSlot = slots.find((s) => s.isTower);
  const wallSlot = slots.find((s) => s.isWall);
  const activeHeroSlotLabel = activeHero
    ? slots.find((s) => s.slotId === activeHero.slotId)?.label ?? activeHero.slotId
    : '';

  const renderSlotCard = (slot: SlotLayoutEntry) => {
    const hero = heroes.find((h) => h.slotId === slot.slotId);
    const isSelected = hero ? hero.id === activeHeroId : false;
    const isPositioning = positioningSlotId === slot.slotId;
    const isFixedPost = slot.isTower || slot.isWall;

    return (
      <div
        key={slot.slotId}
        className={`flex flex-col justify-between gap-2.5 rounded-md border p-3 transition-colors ${
          isSelected
            ? 'border-amber-400/70 bg-slate-800/80'
            : slot.isWall
            ? 'border-emerald-500/35 bg-emerald-950/15'
            : slot.meleeOnly
            ? 'border-amber-500/30 bg-amber-950/15'
            : 'border-slate-800 bg-slate-950/60'
        }`}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 min-w-0">
            <span className="text-xs font-semibold text-slate-100 truncate">{slot.label}</span>
            {slot.meleeOnly && (
              <span className="rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-amber-300 whitespace-nowrap">
                Cận chiến
              </span>
            )}
            {slot.monkOnly && (
              <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-300 whitespace-nowrap">
                Hỗ trợ
              </span>
            )}
          </div>
          <span className="font-mono text-[11px] tabular-nums text-slate-400 shrink-0">
            {slot.isTower ? 'Tháp' : slot.isWall ? 'Thành' : `${slot.x},${slot.y}`}
          </span>
        </div>

        <select
          value={slot.heroClass ?? 'empty'}
          onChange={(e) => {
            const val = e.target.value;
            onSetSlot(slot.slotId, val === 'empty' ? null : (val as HeroClass));
          }}
          aria-label={`Chọn đồng đội cho ${slot.label}`}
          className="min-h-[34px] w-full rounded border border-slate-700 bg-slate-800 px-2 py-1 text-xs font-medium text-slate-100 focus:border-amber-400 focus:outline-none cursor-pointer"
        >
          <option value="empty">Trống</option>
          {slot.monkOnly ? (
            <option value="monk">Monk (Hỗ trợ tường thành)</option>
          ) : (
            <>
              {!slot.meleeOnly && <option value="archer">Archer (Cung)</option>}
              {!slot.meleeOnly && <option value="gunner">Gunner (Súng)</option>}
              {!slot.meleeOnly && <option value="mage">Mage (Pháp sư)</option>}
              {!slot.isTower && <option value="swordman">Swordman (Kiếm sĩ)</option>}
              {!slot.isTower && <option value="paladin">Paladin (Hộ vệ)</option>}
            </>
          )}
        </select>

        {hero ? (
          <div className="flex flex-col gap-1.5 text-[11px] font-mono tabular-nums text-slate-300">
            <div className="flex flex-wrap items-center gap-1.5">
              <span>
                Lv.{hero.level} · HP {hero.hp}/{hero.maxHp}
                {hero.shield > 0 ? ` · +${hero.shield}S` : ''}
              </span>
              {(hero.shieldBuffRemaining ?? 0) > 0 && (
                <span
                  title={`Khiên Monk (${hero.shieldBuffRemaining?.toFixed(1)}s)`}
                  className="inline-flex h-4 w-4 items-center justify-center rounded border border-sky-400/60 bg-sky-500/15 text-sky-300"
                >
                  <Shield className="h-2.5 w-2.5" />
                </span>
              )}
              {(hero.damageBuffRemaining ?? 0) > 0 && (
                <span
                  title={`+${Math.round(hero.damageBuffPercent ?? 0)}% Dame (${hero.damageBuffRemaining?.toFixed(1)}s)`}
                  className="inline-flex h-4 w-4 items-center justify-center rounded border border-orange-400/60 bg-orange-500/15 text-orange-300"
                >
                  <Swords className="h-2.5 w-2.5" />
                </span>
              )}
              {(hero.healBuffRemaining ?? 0) > 0 && (
                <span
                  title={`+${hero.healBuffPerSec ?? 0} HP/s (${hero.healBuffRemaining?.toFixed(1)}s)`}
                  className="inline-flex h-4 w-4 items-center justify-center rounded border border-emerald-400/60 bg-emerald-500/15 text-emerald-300"
                >
                  <HeartPulse className="h-2.5 w-2.5" />
                </span>
              )}
            </div>
            <div className="text-[10px] text-sky-300/90">
              EXP {hero.exp}/{hero.expToNextLevel}
            </div>
            {hero.hp <= 0 && hero.reviveRemaining > 0 && (
              <div className="font-semibold text-rose-300">
                Hồi sinh sau {hero.reviveRemaining.toFixed(1)}s
              </div>
            )}
            {hero.usesAmmo && (
              <div className="text-amber-300">
                {hero.reloadRemaining > 0
                  ? `Nạp đạn ${hero.reloadRemaining.toFixed(1)}s`
                  : `Đạn ${hero.ammo}/${hero.maxAmmo}`}
              </div>
            )}
            <div className="mt-1 flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => onSelectHero(hero.id)}
                className={`rounded px-2.5 py-1 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  isSelected
                    ? 'bg-amber-500 text-slate-950'
                    : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
                }`}
              >
                {isSelected ? 'Đang chọn' : 'Chọn'}
              </button>
              {!isFixedPost && (
                <button
                  type="button"
                  onClick={() => onStartPositioning(isPositioning ? null : slot.slotId)}
                  className={`rounded px-2.5 py-1 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    isPositioning
                      ? 'bg-sky-500 text-slate-950'
                      : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                  }`}
                >
                  {isPositioning ? 'Click sân' : 'Đặt vị trí'}
                </button>
              )}
            </div>
            {!isFixedPost && (
              <div className="flex items-center gap-1 pt-0.5">
                <button
                  type="button"
                  onClick={() => onNudgePosition(slot.slotId, -16, 0)}
                  className="rounded bg-slate-800 px-2 py-0.5 text-[11px] text-slate-300 hover:bg-slate-700 cursor-pointer"
                >
                  ←
                </button>
                <button
                  type="button"
                  onClick={() => onNudgePosition(slot.slotId, 16, 0)}
                  className="rounded bg-slate-800 px-2 py-0.5 text-[11px] text-slate-300 hover:bg-slate-700 cursor-pointer"
                >
                  →
                </button>
                <button
                  type="button"
                  onClick={() => onNudgePosition(slot.slotId, 0, -18)}
                  className="rounded bg-slate-800 px-2 py-0.5 text-[11px] text-slate-300 hover:bg-slate-700 cursor-pointer"
                >
                  ↑
                </button>
                <button
                  type="button"
                  onClick={() => onNudgePosition(slot.slotId, 0, 18)}
                  className="rounded bg-slate-800 px-2 py-0.5 text-[11px] text-slate-300 hover:bg-slate-700 cursor-pointer"
                >
                  ↓
                </button>
              </div>
            )}
            <div className="flex flex-wrap items-center gap-1 border-t border-slate-800/70 pt-1.5">
              <span className="text-[10px] text-slate-400">Skill:</span>
              {Object.entries(runtimeConfig[hero.heroClass].skills)
                .filter(([skillKey]) => skillKey !== 'shoot')
                .map(([skillKey, skillCfg]) => {
                  const globalOff = skillCfg.enabled === false;
                  const instanceOff = hero.disabledSkills?.includes(skillKey) ?? false;
                  const enabled = !globalOff && !instanceOff;
                  return (
                    <button
                      key={skillKey}
                      type="button"
                      disabled={globalOff}
                      title={`${skillCfg.label}: ${
                        globalOff ? 'Đang tắt trong Settings' : enabled ? 'Đang bật (nhấn để tắt)' : 'Đang tắt (nhấn để bật)'
                      }`}
                      onClick={() => onToggleHeroSkill(hero.id, skillKey, instanceOff)}
                      className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-semibold transition-colors cursor-pointer ${
                        globalOff
                          ? 'bg-slate-900 text-slate-600 line-through cursor-not-allowed'
                          : enabled
                          ? 'bg-emerald-500/20 text-emerald-300 hover:bg-emerald-500/30'
                          : 'bg-slate-800 text-slate-500 line-through hover:bg-slate-700'
                      }`}
                    >
                      {skillCfg.hotkey}
                    </button>
                  );
                })}
            </div>
          </div>
        ) : (
          <div className="text-[11px] text-slate-500">
            {slot.monkOnly
              ? 'Chỉ thêm Monk (bất tử trên tường thành)'
              : slot.meleeOnly
              ? 'Chỉ thêm được Hero cận chiến'
              : 'Chưa có đồng đội'}
          </div>
        )}
      </div>
    );
  };

  return (
    <section className="rounded-lg border border-slate-800 bg-slate-900 p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-3 border-b border-slate-800 pb-3">
        <div>
          <h2 className="font-display text-base font-semibold text-slate-100">
            Đội hình phòng thủ & Kỹ năng bị động
          </h2>
          <p className="mt-0.5 text-xs text-slate-400">
            1 ô Tháp canh · 1 ô Tường thành (Monk) · 4 ô dưới tháp · 2 ô tiền tuyến (Cận chiến) · Đêm đã qua: {nightsCleared}
          </p>
        </div>
        <div className="font-mono text-xs tabular-nums text-slate-300">
          Tiền tuyến {meleeActiveCount}/2 · Dưới tháp {groundActiveCount}/4 · Tháp {towerSlot?.heroClass ? '1/1' : '0/1'} · Thành {wallSlot?.heroClass ? '1/1' : '0/1'} · EXP x{expMultiplier.toFixed(2)} · Coin x{coinMultiplier.toFixed(2)}
        </div>
      </div>

      {/* 1. Backline Squad Slots (Tower + Wall + Ground in front of Castle Wall) */}
      <div className="mt-4 grid gap-3 md:grid-cols-3 lg:grid-cols-6">
        {backlineSlots.map(renderSlotCard)}
      </div>

      {/* 1b. Frontline Melee-Only Slots */}
      {meleeSlots.length > 0 && (
        <div className="mt-4 border-t border-slate-800/80 pt-4">
          <div className="mb-2.5 flex items-center justify-between gap-2">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-amber-300">
              Tuyến tiền phong ({meleeActiveCount}/{meleeSlots.length} · Chỉ Hero cận chiến)
            </h3>
            <span className="text-[11px] text-slate-400">
              Đứng tuyến đầu chặn và giao chiến trực tiếp với quái trước tường thành
            </span>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            {meleeSlots.map(renderSlotCard)}
          </div>
        </div>
      )}

      {/* 2. Team Passives & Personal Passives */}
      <div className="mt-6 grid gap-6 border-t border-slate-800 pt-5 lg:grid-cols-2">
        {/* Team Passives */}
        <div>
          <h3 className="text-sm font-semibold text-slate-100">
            Bị động Team (Tất cả Hero nhận được)
          </h3>
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            {TEAM_PASSIVE_ORDER.map((id) => {
              const meta = runtimeConfig.passives.team[id];
              const rank = teamPassives[id] ?? (id === 'shield' ? 0 : 1);
              const cost = getTeamPassiveUpgradeCost(id, rank);
              const canAfford = totalCopper >= cost;
              return (
                <div
                  key={id}
                  className="flex items-center justify-between gap-3 rounded-md border border-slate-800 bg-slate-950/60 px-3 py-2.5"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 text-xs font-semibold text-slate-100">
                      <span>{meta.label}</span>
                      <span className="font-mono text-[11px] text-emerald-300">Lv.{rank}</span>
                    </div>
                    <p className="mt-0.5 text-[11px] text-slate-400">{meta.description}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onUpgradeTeamPassive(id)}
                    disabled={!canAfford}
                    className={`rounded px-2.5 py-1.5 font-mono text-[11px] font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                      canAfford
                        ? 'bg-amber-500 text-slate-950 hover:bg-amber-400'
                        : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                    }`}
                  >
                    {formatCurrencyDrop(cost).replace('+', '')}
                  </button>
                </div>
              );
            })}
          </div>
        </div>

        {/* Personal Passives */}
        <div>
          <h3 className="text-sm font-semibold text-slate-100">
            Bị động Cá nhân (
            {activeHero
              ? `${formatHeroClassLabel(activeHero.heroClass)} · ${activeHeroSlotLabel}`
              : 'Chưa chọn hero'}
            )
          </h3>
          {activeHero ? (
            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              {PERSONAL_PASSIVE_ORDER.map((id) => {
                const meta = runtimeConfig.passives.personal[id];
                const rank = activeHero.personalPassives[id] ?? 0;
                const cost = meta.baseCostCopper + rank * (meta.costStepCopper ?? 10);
                const lockedByClass = meta.ammoOnly && !activeHero.usesAmmo;
                const canAfford = !lockedByClass && totalCopper >= cost;
                return (
                  <div
                    key={id}
                    className="flex items-center justify-between gap-3 rounded-md border border-slate-800 bg-slate-950/60 px-3 py-2.5"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 text-xs font-semibold text-slate-100">
                        <span>{meta.label}</span>
                        <span className="font-mono text-[11px] text-sky-300">
                          {lockedByClass ? 'N/A' : `Lv.${rank}`}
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
                        canAfford
                          ? 'bg-sky-500 text-slate-950 hover:bg-sky-400'
                          : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                      }`}
                    >
                      {lockedByClass ? 'Gunner' : formatCurrencyDrop(cost).replace('+', '')}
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
    </section>
  );
}
