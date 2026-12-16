import { HeartPulse, Shield, Swords } from 'lucide-react';
import type { SlotLayoutEntry } from '../features/squad/squad_manager';
import type { HeroClass, HeroSlotId, HeroSummary } from '../shared/types';
import { SquadSlotActions } from './squad_slot_actions';

interface SquadSlotCardProps {
  slot: SlotLayoutEntry;
  hero: HeroSummary | undefined;
  isSelected: boolean;
  isPositioning: boolean;
  onSelectHero: (heroId: string) => void;
  onSetSlot: (slotId: HeroSlotId, heroClass: HeroClass | null) => void;
  onStartPositioning: (slotId: HeroSlotId | null) => void;
  onNudgePosition: (slotId: HeroSlotId, dx: number, dy: number) => void;
  onToggleHeroSkill: (heroId: string, skillKey: string, enabled: boolean) => void;
}

export function SquadSlotCard({
  slot,
  hero,
  isSelected,
  isPositioning,
  onSelectHero,
  onSetSlot,
  onStartPositioning,
  onNudgePosition,
  onToggleHeroSkill,
}: SquadSlotCardProps) {
  const isFixedPost = slot.isTower || slot.isWall;

  return (
    <div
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
        onChange={(e) => onSetSlot(slot.slotId, e.target.value === 'empty' ? null : (e.target.value as HeroClass))}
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
              <span title={`Khiên Monk (${hero.shieldBuffRemaining?.toFixed(1)}s)`} className="inline-flex h-4 w-4 items-center justify-center rounded border border-sky-400/60 bg-sky-500/15 text-sky-300">
                <Shield className="h-2.5 w-2.5" />
              </span>
            )}
            {(hero.damageBuffRemaining ?? 0) > 0 && (
              <span title={`+${Math.round(hero.damageBuffPercent ?? 0)}% Dame (${hero.damageBuffRemaining?.toFixed(1)}s)`} className="inline-flex h-4 w-4 items-center justify-center rounded border border-orange-400/60 bg-orange-500/15 text-orange-300">
                <Swords className="h-2.5 w-2.5" />
              </span>
            )}
            {(hero.healBuffRemaining ?? 0) > 0 && (
              <span title={`+${hero.healBuffPerSec ?? 0} HP/s (${hero.healBuffRemaining?.toFixed(1)}s)`} className="inline-flex h-4 w-4 items-center justify-center rounded border border-emerald-400/60 bg-emerald-500/15 text-emerald-300">
                <HeartPulse className="h-2.5 w-2.5" />
              </span>
            )}
          </div>
          <div className="text-[10px] text-sky-300/90">EXP {hero.exp}/{hero.expToNextLevel}</div>
          {hero.hp <= 0 && hero.reviveRemaining > 0 && (
            <div className="font-semibold text-rose-300">Hồi sinh sau {hero.reviveRemaining.toFixed(1)}s</div>
          )}
          {hero.usesAmmo && (
            <div className="text-amber-300">
              {hero.reloadRemaining > 0 ? `Nạp đạn ${hero.reloadRemaining.toFixed(1)}s` : `Đạn ${hero.ammo}/${hero.maxAmmo}`}
            </div>
          )}
          <div className="mt-1 flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => onSelectHero(hero.id)}
              className={`rounded px-2.5 py-1 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                isSelected ? 'bg-amber-500 text-slate-950' : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
              }`}
            >
              {isSelected ? 'Đang chọn' : 'Chọn'}
            </button>
            {!isFixedPost && (
              <button
                type="button"
                onClick={() => onStartPositioning(isPositioning ? null : slot.slotId)}
                className={`rounded px-2.5 py-1 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  isPositioning ? 'bg-sky-500 text-slate-950' : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                }`}
              >
                {isPositioning ? 'Click sân' : 'Đặt vị trí'}
              </button>
            )}
          </div>
          <SquadSlotActions hero={hero} slotId={slot.slotId} isFixedPost={isFixedPost} onNudgePosition={onNudgePosition} onToggleHeroSkill={onToggleHeroSkill} />
        </div>
      ) : (
        <div className="text-[11px] text-slate-500">
          {slot.monkOnly ? 'Chỉ thêm Monk (bất tử trên tường thành)' : slot.meleeOnly ? 'Chỉ thêm được Hero cận chiến' : 'Chưa có đồng đội'}
        </div>
      )}
    </div>
  );
}
