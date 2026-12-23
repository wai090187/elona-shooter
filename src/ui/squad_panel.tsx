import type { SlotLayoutEntry } from '../features/squad/squad_manager';
import type { PendingSkillOffer } from '../shared/progression';
import type { HeroClass, HeroSlotId, HeroSummary, PersonalPassiveId, TeamPassiveId } from '../shared/types';
import { MercCheatBar } from './castle/merc_cheat_bar';
import type { MercenaryKind } from '../shared/mercenary_types';
import { SquadPassivesSection } from './squad_passives_section';
import { SquadSlotCard } from './squad_slot_card';
import { useSquadCelebrations } from './use_squad_celebrations';

interface SquadPanelProps {
  heroes: readonly HeroSummary[];
  slots: readonly SlotLayoutEntry[];
  activeHeroId: string;
  positioningSlotId: HeroSlotId | null;
  unlockedHeroes: readonly HeroClass[];
  teamPassives: Record<TeamPassiveId, number>;
  nightsCleared: number;
  expMultiplier: number;
  coinMultiplier: number;
  totalCopper: number;
  pendingSkillOffers: readonly PendingSkillOffer[];
  onTierUpgradeSound?: () => void;
  onOpenLevelUpOffer: (heroId: string) => void;
  onSelectHero: (heroId: string) => void;
  onSetSlot: (slotId: HeroSlotId, heroClass: HeroClass | null) => void;
  onStartPositioning: (slotId: HeroSlotId | null) => void;
  onNudgePosition: (slotId: HeroSlotId, dx: number, dy: number) => void;
  onUpgradeTeamPassive: (passiveId: TeamPassiveId) => void;
  onUpgradePersonalPassive: (heroId: string, passiveId: PersonalPassiveId) => void;
  onToggleHeroSkill: (heroId: string, skillKey: string, enabled: boolean) => void;
  onUnlockHeroSkills?: (heroId?: string) => void;
  mercCount?: number; mercMaxHired?: number;
  onCheatAddMerc?: (kind: MercenaryKind) => void; onCheatMaxMercSlots?: () => void;
}

export function SquadPanel(props: SquadPanelProps) {
  const { heroes, slots, activeHeroId, positioningSlotId } = props;
  const celebrationsBySlot = useSquadCelebrations(heroes, props.unlockedHeroes, props.onTierUpgradeSound);
  const activeHero = heroes.find((h) => h.id === activeHeroId) ?? heroes[0] ?? null;
  const backlineSlots = slots.filter((s) => !s.meleeOnly);
  const meleeSlots = slots.filter((s) => s.meleeOnly);
  const groundActiveCount = slots.filter((s) => !s.isTower && !s.isWall && !s.meleeOnly && s.heroClass !== null).length;
  const meleeActiveCount = meleeSlots.filter((s) => s.heroClass !== null).length;
  const towerSlot = slots.find((s) => s.isTower);
  const wallSlot = slots.find((s) => s.isWall);
  const activeHeroSlotLabel = activeHero
    ? slots.find((s) => s.slotId === activeHero.slotId)?.label ?? activeHero.slotId
    : '';

  const renderSlot = (slot: SlotLayoutEntry) => {
    const hero = heroes.find((h) => h.slotId === slot.slotId);
    const offerCount = hero ? props.pendingSkillOffers.filter((o) => o.heroId === hero.id).length : 0;
    return (
      <SquadSlotCard
        key={slot.slotId}
        slot={slot}
        hero={hero}
        unlockedHeroes={props.unlockedHeroes}
        isSelected={hero ? hero.id === activeHeroId : false}
        isPositioning={positioningSlotId === slot.slotId}
        celebration={celebrationsBySlot.get(slot.slotId)}
        levelUpOfferCount={offerCount}
        onOpenLevelUpOffer={props.onOpenLevelUpOffer}
        onSelectHero={props.onSelectHero}
        onSetSlot={props.onSetSlot}
        onStartPositioning={props.onStartPositioning}
        onNudgePosition={props.onNudgePosition}
        onToggleHeroSkill={props.onToggleHeroSkill}
        onUnlockHeroSkills={props.onUnlockHeroSkills}
      />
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
            1 ô Tháp canh · 1 ô Tường thành (Monk) · 4 ô dưới tháp · 2 ô tiền tuyến (Cận chiến) · Đêm đã qua: {props.nightsCleared}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 font-mono text-xs tabular-nums text-slate-300">
          <span>
            Tiền tuyến {meleeActiveCount}/2 · Dưới tháp {groundActiveCount}/4 · Tháp {towerSlot?.heroClass ? '1/1' : '0/1'} · Thành {wallSlot?.heroClass ? '1/1' : '0/1'} · EXP x{props.expMultiplier.toFixed(2)} · Coin x{props.coinMultiplier.toFixed(2)}
          </span>
          {props.onUnlockHeroSkills && (
            <button
              type="button"
              onClick={() => props.onUnlockHeroSkills?.()}
              className="rounded bg-amber-500/20 px-2.5 py-1 text-[11px] font-semibold text-amber-300 ring-1 ring-amber-500/35 hover:bg-amber-500/30 cursor-pointer whitespace-nowrap"
            >
              Cheat: Mở Skill All
            </button>
          )}
        </div>
      </div>

      <div className="mt-4 grid gap-3 md:grid-cols-3 lg:grid-cols-6">
        {backlineSlots.map(renderSlot)}
      </div>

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
            {meleeSlots.map(renderSlot)}
          </div>
        </div>
      )}

      <SquadPassivesSection
        activeHero={activeHero}
        activeHeroSlotLabel={activeHeroSlotLabel}
        teamPassives={props.teamPassives}
        totalCopper={props.totalCopper}
        onUpgradeTeamPassive={props.onUpgradeTeamPassive}
        onUpgradePersonalPassive={props.onUpgradePersonalPassive}
      />

      {props.onCheatAddMerc && props.onCheatMaxMercSlots && (
        <div className="mt-4 border-t border-slate-800/80 pt-3">
          <MercCheatBar
            compact
            hiredCount={props.mercCount ?? 0}
            maxHired={props.mercMaxHired ?? 1}
            onCheatAddMerc={props.onCheatAddMerc}
            onCheatMaxMercSlots={props.onCheatMaxMercSlots}
          />
        </div>
      )}
    </section>
  );
}
