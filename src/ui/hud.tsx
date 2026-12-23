import { Coins, Sparkles } from 'lucide-react';
import type { GameSpeedMultiplier, HeroClass } from '../shared/types';
import { HudHeroVitals } from './hud_hero_vitals';
import { HudPlaybackControls } from './hud_playback_controls';

export interface StageProgressUi {
  mapNumber: number;
  totalMaps: number;
  phaseIndex: number;
  totalPhases: number;
  phaseRemaining: number;
  phaseTotal: number;
  mapRemaining: number;
  mapTotal: number;
  breakRemaining: number;
  hasBossInPhase: boolean;
  completedAllMaps: boolean;
}

export interface CurrencyUi {
  totalCopper: number;
  gold: number;
  silver: number;
  copper: number;
}

interface HudProps {
  heroClass: HeroClass;
  hp: number;
  maxHp: number;
  shield: number;
  level: number;
  exp: number;
  expToNextLevel: number;
  ammo: number;
  maxAmmo: number;
  reloadRemaining: number;
  damageBuffPercent?: number;
  damageBuffRemaining?: number;
  shieldBuffRemaining?: number;
  healBuffRemaining?: number;
  healBuffPerSec?: number;
  damageReductionPercent?: number;
  damageReductionRemaining?: number;
  invulnerableRemaining?: number;
  castleHp: number;
  castleMaxHp: number;
  stageProgress: StageProgressUi;
  currency: CurrencyUi;
  autoFire: boolean;
  noCooldown: boolean;
  paused: boolean;
  muted: boolean;
  speedMultiplier: GameSpeedMultiplier;
  onSelectMap: (mapNumber: number) => void;
  onToggleAutoFire: () => void;
  onToggleNoCooldown: () => void;
  onTogglePause: () => void;
  onSelectSpeed: (speed: GameSpeedMultiplier) => void;
  onToggleMute: () => void;
  onReviveOrReset: () => void;
  levelUpOfferCount?: number;
  onOpenLevelUpOffer?: () => void;
}

export function GameHud(props: HudProps) {
  const { heroClass, hp, maxHp, shield, level, exp, expToNextLevel, ammo, maxAmmo, reloadRemaining, castleHp, castleMaxHp, stageProgress, currency } = props;
  const expPercent = Math.max(0, Math.min(100, (exp / Math.max(1, expToNextLevel)) * 100));

  return (
    <div className="flex flex-col gap-2 border-b border-slate-800 bg-slate-900/90 px-5 py-3">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-4">
          <HudHeroVitals
            heroClass={heroClass} hp={hp} maxHp={maxHp} shield={shield} castleHp={castleHp} castleMaxHp={castleMaxHp}
            damageBuffPercent={props.damageBuffPercent ?? 0} damageBuffRemaining={props.damageBuffRemaining ?? 0}
            shieldBuffRemaining={props.shieldBuffRemaining ?? 0} healBuffRemaining={props.healBuffRemaining ?? 0}
            healBuffPerSec={props.healBuffPerSec ?? 0} damageReductionPercent={props.damageReductionPercent ?? 0}
            damageReductionRemaining={props.damageReductionRemaining ?? 0} invulnerableRemaining={props.invulnerableRemaining ?? 0}
            levelUpOfferCount={props.levelUpOfferCount} onOpenLevelUpOffer={props.onOpenLevelUpOffer}
          />

          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1 font-mono text-xs font-semibold text-emerald-300">
              <Sparkles className="h-3.5 w-3.5" />Lv.{level}
            </span>
            <div className="h-2 w-20 overflow-hidden rounded-sm bg-slate-800">
              <div className="h-full bg-sky-400 transition-transform duration-150 origin-left" style={{ transform: `scaleX(${expPercent / 100})` }} />
            </div>
            <span className="font-mono text-xs tabular-nums text-slate-300">{exp}/{expToNextLevel} EXP</span>
          </div>

          {heroClass === 'gunner' && (
            <span className="font-mono text-xs tabular-nums text-amber-300">
              {reloadRemaining > 0 ? `Thay đạn ${reloadRemaining.toFixed(1)}s` : `Đạn ${ammo}/${maxAmmo}`}
            </span>
          )}

          <div className="flex items-center gap-2 font-mono text-xs tabular-nums">
            <Coins className="h-3.5 w-3.5 text-amber-400" />
            <span className="text-amber-300">{currency.gold}V</span>
            <span className="text-slate-300">{currency.silver}B</span>
            <span className="text-orange-300">{currency.copper}Đ</span>
          </div>
        </div>

        <HudPlaybackControls
          mapNumber={stageProgress.mapNumber} totalMaps={stageProgress.totalMaps}
          autoFire={props.autoFire} noCooldown={props.noCooldown} paused={props.paused} muted={props.muted}
          speedMultiplier={props.speedMultiplier} hp={hp}
          onSelectMap={props.onSelectMap} onToggleAutoFire={props.onToggleAutoFire}
          onToggleNoCooldown={props.onToggleNoCooldown} onTogglePause={props.onTogglePause}
          onSelectSpeed={props.onSelectSpeed} onToggleMute={props.onToggleMute} onReviveOrReset={props.onReviveOrReset}
        />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-800/70 pt-2 text-xs text-slate-400">
        <div className="flex flex-wrap items-center gap-2 font-mono tabular-nums">
          <span className="font-semibold text-amber-300">Map {stageProgress.mapNumber}/{stageProgress.totalMaps}</span>
          <span aria-hidden="true">·</span>
          <span className="text-slate-200">Phase {stageProgress.phaseIndex}/{stageProgress.totalPhases}</span>
          {stageProgress.hasBossInPhase && (
            <>
              <span aria-hidden="true">·</span>
              <span className="font-semibold text-rose-400">BOSS PHASE</span>
            </>
          )}
          <span aria-hidden="true">·</span>
          {stageProgress.breakRemaining > 0 ? (
            <span className="font-semibold text-sky-300">Nghỉ {stageProgress.breakRemaining.toFixed(1)}s</span>
          ) : stageProgress.completedAllMaps ? (
            <span className="font-semibold text-emerald-400">ALL MAPS CLEARED</span>
          ) : (
            <span>
              Phase Left {stageProgress.phaseRemaining}/{stageProgress.phaseTotal} · Map Left {stageProgress.mapRemaining}/{stageProgress.mapTotal}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
