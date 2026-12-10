import squadStats from '../features/squad/stats.json';
import { formatCurrencyDrop } from '../features/levels/map_progression';
import type {
  HeroClass,
  HeroSlotId,
  HeroSummary,
  PersonalPassiveId,
  TeamPassiveId,
} from '../shared/types';
import type { SlotLayoutEntry } from '../features/squad/squad_manager';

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
}

const TEAM_PASSIVE_ORDER: TeamPassiveId[] = ['cook', 'insurance', 'rich', 'heal', 'shield'];
const PERSONAL_PASSIVE_ORDER: PersonalPassiveId[] = ['damage', 'speed', 'reloading', 'ammo'];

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
}: SquadPanelProps) {
  const activeHero = heroes.find((h) => h.id === activeHeroId) ?? heroes[0] ?? null;
  const groundActiveCount = slots.filter((s) => !s.isTower && s.heroClass !== null).length;
  const towerSlot = slots.find((s) => s.isTower);

  return (
    <section className="rounded-lg border border-slate-800 bg-slate-900 p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-3 border-b border-slate-800 pb-3">
        <div>
          <h2 className="font-display text-base font-semibold text-slate-100">
            Đội hình phòng thủ & Kỹ năng bị động
          </h2>
          <p className="mt-0.5 text-xs text-slate-400">
            Tối đa 1 đồng đội trên Tháp canh (bắn chéo ưu tiên quái bay) và 4 đồng đội dưới Tháp canh · Đêm đã qua: {nightsCleared}
          </p>
        </div>
        <div className="font-mono text-xs tabular-nums text-slate-300">
          Dưới tháp {groundActiveCount}/4 · Trên tháp {towerSlot?.heroClass ? '1/1' : '0/1'} · EXP x{expMultiplier.toFixed(2)} · Coin x{coinMultiplier.toFixed(2)}
        </div>
      </div>

      {/* 1. Squad Slots & Positioning */}
      <div className="mt-4 grid gap-3 md:grid-cols-5">
        {slots.map((slot) => {
          const hero = heroes.find((h) => h.slotId === slot.slotId);
          const isSelected = hero ? hero.id === activeHeroId : false;
          const isPositioning = positioningSlotId === slot.slotId;

          return (
            <div
              key={slot.slotId}
              className={`flex flex-col justify-between gap-2.5 rounded-md border p-3 transition-colors ${
                isSelected
                  ? 'border-amber-400/70 bg-slate-800/80'
                  : 'border-slate-800 bg-slate-950/60'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-100">{slot.label}</span>
                <span className="font-mono text-[11px] tabular-nums text-slate-400">
                  {slot.isTower ? 'Tháp' : `${slot.x},${slot.y}`}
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
                <option value="archer">Archer (Cung)</option>
                <option value="gunner">Gunner (Súng)</option>
              </select>

              {hero ? (
                <div className="flex flex-col gap-1.5 text-[11px] font-mono tabular-nums text-slate-300">
                  <div>
                    Lv.{hero.level} · HP {hero.hp}/{hero.maxHp}
                    {hero.shield > 0 ? ` · +${hero.shield}S` : ''}
                  </div>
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
                    {!slot.isTower && (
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
                  {!slot.isTower && (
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
                </div>
              ) : (
                <div className="text-[11px] text-slate-500">Chưa có đồng đội</div>
              )}
            </div>
          );
        })}
      </div>

      {/* 2. Team Passives & Personal Passives */}
      <div className="mt-6 grid gap-6 border-t border-slate-800 pt-5 lg:grid-cols-2">
        {/* Team Passives */}
        <div>
          <h3 className="text-sm font-semibold text-slate-100">
            Bị động Team (Tất cả Hero nhận được)
          </h3>
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            {TEAM_PASSIVE_ORDER.map((id) => {
              const meta = squadStats.teamPassives[id];
              const rank = teamPassives[id] ?? 1;
              const cost = meta.baseCostCopper + (rank - 1) * 10;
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
            Bị động Cá nhân ({activeHero ? `${activeHero.heroClass === 'gunner' ? 'Gunner' : 'Archer'} · ${activeHero.slotId === 'tower' ? 'Tháp canh' : activeHero.slotId}` : 'Chưa chọn hero'})
          </h3>
          {activeHero ? (
            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              {PERSONAL_PASSIVE_ORDER.map((id) => {
                const meta = squadStats.personalPassives[id];
                const rank = activeHero.personalPassives[id] ?? 0;
                const cost = meta.baseCostCopper + rank * 10;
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
