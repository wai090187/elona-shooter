import {
  Coins,
  HeartPulse,
  Pause,
  Play,
  RotateCcw,
  Shield,
  Sparkles,
  Swords,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { HeroClass } from '../shared/types';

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
  onSelectMap: (mapNumber: number) => void;
  onToggleAutoFire: () => void;
  onToggleNoCooldown: () => void;
  onTogglePause: () => void;
  onToggleMute: () => void;
  onReviveOrReset: () => void;
}

export function GameHud({
  heroClass,
  hp,
  maxHp,
  shield,
  level,
  exp,
  expToNextLevel,
  ammo,
  maxAmmo,
  reloadRemaining,
  damageBuffPercent = 0,
  damageBuffRemaining = 0,
  shieldBuffRemaining = 0,
  healBuffRemaining = 0,
  healBuffPerSec = 0,
  damageReductionPercent = 0,
  damageReductionRemaining = 0,
  invulnerableRemaining = 0,
  castleHp,
  castleMaxHp,
  stageProgress,
  currency,
  autoFire,
  noCooldown,
  paused,
  muted,
  onSelectMap,
  onToggleAutoFire,
  onToggleNoCooldown,
  onTogglePause,
  onToggleMute,
  onReviveOrReset,
}: HudProps) {
  const hpPercent = Math.max(0, Math.min(100, (hp / Math.max(1, maxHp)) * 100));
  const shieldPercent = Math.max(0, Math.min(100, (shield / Math.max(1, maxHp)) * 100));
  const expPercent = Math.max(0, Math.min(100, (exp / Math.max(1, expToNextLevel)) * 100));
  const statusText = hp <= 0 ? 'FALLEN' : hpPercent < 35 ? 'CRITICAL' : 'READY';

  return (
    <div className="flex flex-col gap-2 border-b border-slate-800 bg-slate-900/90 px-5 py-3">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-4">
          {/* Castle HP */}
          <div className="flex items-center gap-2">
            <span className="text-xs font-medium text-rose-300">Castle</span>
            <div className="h-2.5 w-20 overflow-hidden rounded-sm bg-slate-800">
              <div
                className="h-full origin-left bg-rose-500 transition-transform duration-150"
                style={{
                  transform: `scaleX(${Math.max(0, Math.min(1, castleHp / Math.max(1, castleMaxHp)))})`,
                }}
              />
            </div>
            <span className="font-mono text-xs font-medium tabular-nums text-rose-200">
              {castleHp}/{castleMaxHp}
            </span>
          </div>

          {/* Health & Shield */}
          <div className="flex items-center gap-2.5">
            <span className="text-xs font-medium text-slate-400">
              {heroClass === 'gunner'
                ? 'Gunner'
                : heroClass === 'swordman'
                ? 'Swordman'
                : heroClass === 'paladin'
                ? 'Paladin'
                : heroClass === 'monk'
                ? 'Monk'
                : heroClass === 'mage'
                ? 'Mage'
                : 'Archer'}{' '}
              HP
            </span>
            <div className="relative h-2.5 w-24 overflow-hidden rounded-sm bg-slate-800">
              <div
                className={`h-full transition-transform duration-150 origin-left ${
                  hp <= 0 ? 'bg-slate-600' : hpPercent < 35 ? 'bg-rose-500' : 'bg-emerald-500'
                }`}
                style={{ transform: `scaleX(${hpPercent / 100})` }}
              />
              {shield > 0 && (
                <div
                  className="pointer-events-none absolute inset-0 origin-left bg-gradient-to-r from-slate-300/95 via-slate-100/95 to-slate-300/90 shadow-[inset_0_1px_0_rgba(255,255,255,0.85)] transition-transform duration-150"
                  style={{ transform: `scaleX(${shieldPercent / 100})` }}
                />
              )}
            </div>
            <span className="font-mono text-xs font-medium tabular-nums text-slate-200">
              {hp}/{maxHp}
            </span>
            {shield > 0 && (
              <span className="inline-flex items-center gap-1 font-mono text-xs tabular-nums text-slate-200">
                <Shield className="h-3 w-3 text-slate-300" />+{shield}
              </span>
            )}
            {(shieldBuffRemaining > 0 ||
              damageBuffRemaining > 0 ||
              healBuffRemaining > 0 ||
              damageReductionRemaining > 0 ||
              invulnerableRemaining > 0) && (
              <span className="inline-flex items-center gap-1">
                {invulnerableRemaining > 0 && (
                  <span
                    title={`Bất tử hộ thân (${invulnerableRemaining.toFixed(1)}s)`}
                    className="inline-flex h-5 items-center gap-1 rounded border border-yellow-400/70 bg-yellow-500/20 px-1.5 font-mono text-[10px] font-semibold text-yellow-200"
                  >
                    <Shield className="h-3 w-3" />
                    {invulnerableRemaining.toFixed(1)}s
                  </span>
                )}
                {damageReductionRemaining > 0 && (
                  <span
                    title={`Giảm ${Math.round(damageReductionPercent)}% sát thương (${damageReductionRemaining.toFixed(1)}s)`}
                    className="inline-flex h-5 items-center gap-1 rounded border border-amber-400/60 bg-amber-500/15 px-1.5 font-mono text-[10px] font-semibold text-amber-200"
                  >
                    -{Math.round(damageReductionPercent)}%
                  </span>
                )}
                {shieldBuffRemaining > 0 && (
                  <span
                    title={`Khiên (${shieldBuffRemaining.toFixed(1)}s)`}
                    className="inline-flex h-5 w-5 items-center justify-center rounded border border-sky-400/60 bg-sky-500/15 text-sky-300"
                  >
                    <Shield className="h-3 w-3" />
                  </span>
                )}
                {damageBuffRemaining > 0 && (
                  <span
                    title={`+${Math.round(damageBuffPercent)}% Sát thương (${damageBuffRemaining.toFixed(1)}s)`}
                    className="inline-flex h-5 w-5 items-center justify-center rounded border border-orange-400/60 bg-orange-500/15 text-orange-300"
                  >
                    <Swords className="h-3 w-3" />
                  </span>
                )}
                {healBuffRemaining > 0 && (
                  <span
                    title={`+${healBuffPerSec} HP/s (${healBuffRemaining.toFixed(1)}s)`}
                    className="inline-flex h-5 w-5 items-center justify-center rounded border border-emerald-400/60 bg-emerald-500/15 text-emerald-300"
                  >
                    <HeartPulse className="h-3 w-3" />
                  </span>
                )}
              </span>
            )}
            <span className="font-mono text-[11px] text-slate-400">· {statusText}</span>
          </div>

          {/* Level & EXP bar */}
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1 font-mono text-xs font-semibold text-emerald-300">
              <Sparkles className="h-3.5 w-3.5" />
              Lv.{level}
            </span>
            <div className="h-2 w-20 overflow-hidden rounded-sm bg-slate-800">
              <div
                className="h-full bg-sky-400 transition-transform duration-150 origin-left"
                style={{ transform: `scaleX(${expPercent / 100})` }}
              />
            </div>
            <span className="font-mono text-xs tabular-nums text-slate-300">
              {exp}/{expToNextLevel} EXP
            </span>
          </div>

          {heroClass === 'gunner' && (
            <span className="font-mono text-xs tabular-nums text-amber-300">
              {reloadRemaining > 0
                ? `Thay đạn ${reloadRemaining.toFixed(1)}s`
                : `Đạn ${ammo}/${maxAmmo}`}
            </span>
          )}

          {/* Currency (1 Vàng = 10 Bạc, 1 Bạc = 10 Đồng) */}
          <div className="flex items-center gap-2 font-mono text-xs tabular-nums">
            <Coins className="h-3.5 w-3.5 text-amber-400" />
            <span className="text-amber-300">{currency.gold}V</span>
            <span className="text-slate-300">{currency.silver}B</span>
            <span className="text-orange-300">{currency.copper}Đ</span>
          </div>
        </div>

        {/* Playback & defense controls */}
        <div className="flex flex-wrap items-center gap-2">
          <label className="flex items-center gap-1.5 text-xs text-slate-400">
            <span>Map</span>
            <select
              value={stageProgress.mapNumber}
              onChange={(e) => onSelectMap(Number(e.target.value))}
              className="min-h-[36px] rounded-md border border-slate-700 bg-slate-800 px-2 py-1 font-mono text-xs text-slate-100 focus:border-amber-400 focus:outline-none cursor-pointer"
            >
              {Array.from({ length: stageProgress.totalMaps }, (_, idx) => {
                const mapNum = idx + 1;
                const bossLabel = mapNum === 10 ? ' (Slime Boss)' : mapNum === 20 ? ' (Ghost Blade)' : '';
                return (
                  <option key={mapNum} value={mapNum}>
                    Map {mapNum}
                    {bossLabel}
                  </option>
                );
              })}
            </select>
          </label>

          <button
            type="button"
            onClick={onToggleAutoFire}
            className={`min-h-[36px] rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              autoFire
                ? 'bg-amber-500/20 text-amber-300 ring-1 ring-amber-500/40'
                : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
            }`}
          >
            Auto-Fire: {autoFire ? 'On' : 'Off'}
          </button>

          <button
            type="button"
            onClick={onToggleNoCooldown}
            title="Chế độ không hồi chiêu (No Countdown) cho Main Hero"
            className={`min-h-[36px] rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              noCooldown
                ? 'bg-emerald-500/20 text-emerald-300 ring-1 ring-emerald-500/40'
                : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
            }`}
          >
            No CD: {noCooldown ? 'On' : 'Off'}
          </button>

          <button
            type="button"
            onClick={onTogglePause}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-md bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-200 transition-colors hover:bg-slate-700 whitespace-nowrap shrink-0 cursor-pointer"
          >
            {paused ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
            <span>{paused ? 'Resume' : 'Pause'}</span>
          </button>

          <button
            type="button"
            onClick={onToggleMute}
            aria-label={muted ? 'Unmute audio' : 'Mute audio'}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-md bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-200 transition-colors hover:bg-slate-700 whitespace-nowrap shrink-0 cursor-pointer"
          >
            {muted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
            <span>{muted ? 'Muted' : 'Audio'}</span>
          </button>

          <button
            type="button"
            onClick={onReviveOrReset}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-md bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-200 transition-colors hover:bg-slate-700 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>{hp <= 0 ? 'Revive' : 'Reset'}</span>
          </button>
        </div>
      </div>

      {/* Stage phase & action progress row */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-800/70 pt-2 text-xs text-slate-400">
        <div className="flex flex-wrap items-center gap-2 font-mono tabular-nums">
          <span className="font-semibold text-amber-300">
            Map {stageProgress.mapNumber}/{stageProgress.totalMaps}
          </span>
          <span aria-hidden="true">·</span>
          <span className="text-slate-200">
            Phase {stageProgress.phaseIndex}/{stageProgress.totalPhases}
          </span>
          {stageProgress.hasBossInPhase && (
            <>
              <span aria-hidden="true">·</span>
              <span className="font-semibold text-rose-400">BOSS PHASE</span>
            </>
          )}
          <span aria-hidden="true">·</span>
          {stageProgress.breakRemaining > 0 ? (
            <span className="font-semibold text-sky-300">
              Nghỉ {stageProgress.breakRemaining.toFixed(1)}s
            </span>
          ) : stageProgress.completedAllMaps ? (
            <span className="font-semibold text-emerald-400">ALL MAPS CLEARED</span>
          ) : (
            <span>
              Phase Left {stageProgress.phaseRemaining}/{stageProgress.phaseTotal} · Map Left{' '}
              {stageProgress.mapRemaining}/{stageProgress.mapTotal}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
