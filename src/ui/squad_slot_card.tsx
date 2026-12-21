import { HeartPulse, Shield, Swords } from 'lucide-react';
import type { SlotLayoutEntry } from '../features/squad/squad_manager';
import type { HeroClass, HeroSlotId, HeroSummary } from '../shared/types';
import { LevelUpOfferButton } from './level_up_offer_button';
import type { SquadCelebrationEvent } from './squad_celebration_detector';
import { SquadCelebrationFx } from './squad_celebration_fx';
import { SquadSlotActions } from './squad_slot_actions';
import { SquadSlotSelect } from './squad_slot_select';

interface SquadSlotCardProps {
  slot: SlotLayoutEntry;
  hero: HeroSummary | undefined;
  unlockedHeroes: readonly HeroClass[];
  isSelected: boolean;
  isPositioning: boolean;
  celebration?: SquadCelebrationEvent;
  levelUpOfferCount?: number;
  onOpenLevelUpOffer?: (heroId: string) => void;
  onSelectHero: (heroId: string) => void;
  onSetSlot: (slotId: HeroSlotId, heroClass: HeroClass | null) => void;
  onStartPositioning: (slotId: HeroSlotId | null) => void;
  onNudgePosition: (slotId: HeroSlotId, dx: number, dy: number) => void;
  onToggleHeroSkill: (heroId: string, skillKey: string, enabled: boolean) => void;
  onUnlockHeroSkills?: (heroId?: string) => void;
}

export function SquadSlotCard({
  slot,
  hero,
  unlockedHeroes,
  isSelected,
  isPositioning,
  celebration,
  levelUpOfferCount = 0,
  onOpenLevelUpOffer,
  onSelectHero,
  onSetSlot,
  onStartPositioning,
  onNudgePosition,
  onToggleHeroSkill,
  onUnlockHeroSkills,
}: SquadSlotCardProps) {
  const isFixedPost = slot.isTower || slot.isWall;
  const celebrationRing = celebration?.kind === 'tier_unlock' ? 'ring-2 ring-amber-400/80' : celebration?.kind === 'level_up' ? 'ring-2 ring-emerald-400/80' : '';

  return (
    <div
      className={`relative flex flex-col justify-between gap-2.5 rounded-md border p-3 transition-colors ${celebrationRing} ${
        isSelected
          ? 'border-amber-400/70 bg-slate-800/80'
          : slot.isWall
          ? 'border-emerald-500/35 bg-emerald-950/15'
          : slot.meleeOnly
          ? 'border-amber-500/30 bg-amber-950/15'
          : 'border-slate-800 bg-slate-950/60'
      }`}
    >
      <SquadCelebrationFx celebration={celebration} />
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

      <SquadSlotSelect slot={slot} unlockedHeroes={unlockedHeroes} onSetSlot={onSetSlot} />

      {hero ? (
        <div className="flex flex-col gap-1.5 text-[11px] font-mono tabular-nums text-slate-300">
          <div className="flex flex-wrap items-center gap-1.5">
            <span>Lv.{hero.level} ·</span>
            <LevelUpOfferButton count={levelUpOfferCount} onClick={() => onOpenLevelUpOffer?.(hero.id)} />
            <span>
              HP {hero.hp}/{hero.maxHp}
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
          <SquadSlotActions hero={hero} slotId={slot.slotId} isFixedPost={isFixedPost} onNudgePosition={onNudgePosition} onToggleHeroSkill={onToggleHeroSkill} onUnlockHeroSkills={onUnlockHeroSkills} />
        </div>
      ) : (
        <div className="text-[11px] text-slate-500">
          {slot.monkOnly ? 'Chỉ thêm Monk (bất tử trên tường thành)' : slot.meleeOnly ? 'Chỉ thêm được Hero cận chiến' : 'Chưa có đồng đội'}
        </div>
      )}
    </div>
  );
}
