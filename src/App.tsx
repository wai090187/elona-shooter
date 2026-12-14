import { useCallback, useEffect, useRef, useState } from 'react';
import { useEngineActions } from './core/use_engine_actions';
import { useGameEngine } from './core/use_game_engine';
import type { HeroDamageReport } from './features/combat/damage_tracker';
import type { HeroSlotId } from './shared/types';
import { AppHeader } from './ui/app_header';
import { DamageSummaryModal } from './ui/damage_summary_modal';
import { DefenseArenaSection } from './ui/defense_arena_section';
import { SettingsModal } from './ui/settings_modal';
import { SpriteInspector } from './ui/sprite_inspector';
import { SquadPanel } from './ui/squad_panel';
import { useCanvasInteraction } from './ui/use_canvas_interaction';

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const positioningSlotRef = useRef<HeroSlotId | null>(null);
  const defeatHandlerRef = useRef<() => void>(() => {});
  const onAutoPauseDefeat = useCallback(() => defeatHandlerRef.current(), []);

  const { atlases, engineRef, playerUi, squadUi, stageProgress, currency, castleUi } =
    useGameEngine(canvasRef, positioningSlotRef, onAutoPauseDefeat);

  const actions = useEngineActions(engineRef, playerUi, stageProgress.mapNumber);
  defeatHandlerRef.current = actions.markDefeated;

  const canvasInteraction = useCanvasInteraction(
    canvasRef,
    engineRef,
    playerUi,
    actions.handleTriggerAction
  );

  useEffect(() => {
    positioningSlotRef.current = canvasInteraction.positioningSlotId;
  }, [canvasInteraction.positioningSlotId]);

  const [settingsOpen, setSettingsOpen] = useState(false);
  const [damageSummaryOpen, setDamageSummaryOpen] = useState(false);
  const [damageReports, setDamageReports] = useState<HeroDamageReport[]>([]);

  useEffect(() => {
    if (!damageSummaryOpen) return;
    const sync = () => setDamageReports(engineRef.current?.damageTracker.getReports() ?? []);
    sync();
    const timer = window.setInterval(sync, 250);
    return () => window.clearInterval(timer);
  }, [damageSummaryOpen, engineRef]);

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <AppHeader
        onOpenDamageSummary={() => setDamageSummaryOpen(true)}
        onOpenSettings={() => setSettingsOpen(true)}
        onFireWeapon={() => actions.handleTriggerAction('shoot')}
      />

      <main className="mx-auto flex max-w-6xl flex-col gap-8 px-6 py-8">
        <DefenseArenaSection
          canvasRef={canvasRef}
          playerUi={playerUi}
          castleUi={castleUi}
          stageProgress={stageProgress}
          currency={currency}
          autoFire={actions.autoFire}
          noCooldown={actions.noCooldown}
          paused={actions.paused}
          muted={actions.muted}
          isDefeated={actions.isDefeated}
          isDraggingHero={canvasInteraction.isDraggingHero}
          isHoveringHero={canvasInteraction.isHoveringHero}
          onSelectMap={actions.handleSelectMap}
          onToggleAutoFire={actions.handleToggleAutoFire}
          onToggleNoCooldown={actions.handleToggleNoCooldown}
          onTogglePause={actions.handleTogglePause}
          onToggleMute={actions.handleToggleMute}
          onReviveOrReset={actions.handleReviveOrReset}
          onTriggerAction={actions.handleTriggerAction}
          onPointerDown={canvasInteraction.handlePointerDown}
          onPointerMove={canvasInteraction.handlePointerMove}
          onPointerUp={canvasInteraction.finishDrag}
          onPointerCancel={canvasInteraction.finishDrag}
          onClick={canvasInteraction.handleClick}
        />

        <div id="squad-passives">
          <SquadPanel
            heroes={squadUi.heroes}
            slots={squadUi.slots}
            activeHeroId={squadUi.activeHeroId}
            positioningSlotId={canvasInteraction.positioningSlotId}
            teamPassives={squadUi.teamPassives}
            nightsCleared={squadUi.nightsCleared}
            expMultiplier={squadUi.expMultiplier}
            coinMultiplier={squadUi.coinMultiplier}
            totalCopper={currency.totalCopper}
            onSelectHero={(heroId) => engineRef.current?.bus.emit('squad:select_hero', { heroId })}
            onSetSlot={(slotId, heroClass) =>
              engineRef.current?.bus.emit('squad:set_slot', { slotId, heroClass })
            }
            onStartPositioning={(slotId) => canvasInteraction.setPositioningSlotId(slotId)}
            onNudgePosition={(slotId, dx, dy) => {
              const slot = squadUi.slots.find((s) => s.slotId === slotId);
              if (!slot) return;
              engineRef.current?.bus.emit('squad:set_position', {
                slotId,
                x: slot.x + dx,
                y: slot.y + dy,
              });
            }}
            onUpgradeTeamPassive={(passiveId) =>
              engineRef.current?.bus.emit('squad:upgrade_team_passive', { passiveId })
            }
            onUpgradePersonalPassive={(heroId, passiveId) =>
              engineRef.current?.bus.emit('squad:upgrade_personal_passive', { heroId, passiveId })
            }
            onToggleHeroSkill={(heroId, skillKey, enabled) =>
              engineRef.current?.bus.emit('squad:toggle_hero_skill', { heroId, skillKey, enabled })
            }
          />
        </div>

        <SpriteInspector
          heroClass={playerUi.heroClass}
          atlas={atlases.archer}
          gunnerAtlas={atlases.gunner}
          swordmanAtlas={atlases.swordman}
          paladinAtlas={atlases.paladin}
          monkAtlas={atlases.monk}
          mageAtlas={atlases.mage}
          selectedClip={actions.selectedInspectorClip}
          currentFrameIndex={
            playerUi.state === actions.selectedInspectorClip ? playerUi.frameIndex : -1
          }
          onSelectClip={actions.handleSelectInspectorClip}
          onSelectFrame={actions.handleSelectInspectorFrame}
        />

        <section
          id="controls-guide"
          className="grid gap-6 border-t border-slate-800/80 pt-6 md:grid-cols-2"
        >
          <div>
            <h3 className="font-display text-base font-semibold text-slate-100">
              Watchtower &amp; Squad Controls
            </h3>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-400">
              Click any deployed Archer, Gunner, Mage, Swordman, Paladin, or Wall Monk on the canvas (or in Squad &amp; Passives) to focus their skills. Swordman and Paladin can roam freely outside the wall and change rows with WASD/Arrows or canvas clicks.
            </p>
          </div>
          <div>
            <h3 className="font-display text-base font-semibold text-slate-100">
              Hero Arsenals
            </h3>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-400">
              Archer unleashes elemental bow skills, Gunner fires 30-round bursts with heavy explosives, Mage casts arcane beams, lightning chains, frozen novas, and flame carpets, Swordman holds the frontline with 5 blade arts, Paladin protects with Earth Wave, Holy Aegis, Shield Bash, Holy Jump, and Immortal Guardian, and Monk stands atop the wall to heal, shield, and buff allies.
            </p>
          </div>
        </section>
      </main>

      <SettingsModal
        isOpen={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        onApply={actions.handleApplySettings}
        onSetAsDefault={actions.handleSetAsDefaultSettings}
        onReset={actions.handleResetSettings}
        onResetFactory={actions.handleResetFactorySettings}
      />

      <DamageSummaryModal
        isOpen={damageSummaryOpen}
        onClose={() => setDamageSummaryOpen(false)}
        reports={damageReports}
        onResetStats={() => {
          engineRef.current?.damageTracker.reset();
          setDamageReports(engineRef.current?.damageTracker.getReports() ?? []);
        }}
      />
    </div>
  );
}
