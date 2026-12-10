import { Coins, Pause, Play, RotateCcw, Shield, Sparkles, Volume2, VolumeX } from 'lucide-react';
import type { HeroClass, PlayerActionState } from '../shared/types';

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
  state: PlayerActionState;
  frameIndex: number;
  totalFrames: number;
  totalDefeated: number;
  totalFired: number;
  stageProgress: StageProgressUi;
  currency: CurrencyUi;
  autoFire: boolean;
  paused: boolean;
  muted: boolean;
  onSelectMap: (mapNumber: number) => void;
  onToggleAutoFire: () => void;
  onTogglePause: () => void;
  onToggleMute: () => void;
  onReviveOrReset: () => void;
}

const STATE_LABELS: Record<PlayerActionState, string> = {
  idle: 'Idle',
  move: 'Patrol',
  jump: 'Jump',
  quick_shot: 'Quick Shot',
  shoot: 'Primary Attack',
  hurt: 'Hurt',
  death: 'Defeated',
  skill_ice_pierce: 'Frost Lance',
  skill_ice_rain: 'Glacial Volley',
  skill_fire_phoenix: 'Phoenix Arrow',
  skill_wind_volley: 'Gale Tri-Shot',
  skill_light_beam: 'Solar Judgment',
  gun_pierce_recoil: 'Recoil Piercer',
  gun_bazooka: 'Long Bazooka',
  gun_shotgun: 'Knockback Shotgun',
  gun_flamethrower: 'Flamethrower DOT',
  gun_grenade_trio: '3x Timed Grenades',
  reload: 'Reloading',
};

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
  state,
  frameIndex,
  totalFrames,
  totalDefeated,
  totalFired,
  stageProgress,
  currency,
  autoFire,
  paused,
  muted,
  onSelectMap,
  onToggleAutoFire,
  onTogglePause,
  onToggleMute,
  onReviveOrReset,
}: HudProps) {
  const hpPercent = Math.max(0, Math.min(100, (hp / maxHp) * 100));
  const expPercent = Math.max(0, Math.min(100, (exp / Math.max(1, expToNextLevel)) * 100));
  const statusText = hp <= 0 ? 'FALLEN' : hpPercent < 35 ? 'CRITICAL' : 'READY';

  return (
    <div className="flex flex-col gap-2 border-b border-slate-800 bg-slate-900/90 px-5 py-3">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-4">
          {/* Health & Shield */}
          <div className="flex items-center gap-2.5">
            <span className="text-xs font-medium text-slate-400">
              {heroClass === 'gunner' ? 'Gunner' : 'Archer'} HP
            </span>
            <div className="h-2.5 w-24 overflow-hidden rounded-sm bg-slate-800">
              <div
                className={`h-full transition-transform duration-150 origin-left ${
                  hp <= 0 ? 'bg-slate-600' : hpPercent < 35 ? 'bg-rose-500' : 'bg-emerald-500'
                }`}
                style={{ transform: `scaleX(${hpPercent / 100})` }}
              />
            </div>
            <span className="font-mono text-xs font-medium tabular-nums text-slate-200">
              {hp}/{maxHp}
            </span>
            {shield > 0 && (
              <span className="inline-flex items-center gap-1 font-mono text-xs tabular-nums text-sky-300">
                <Shield className="h-3 w-3" />+{shield}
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

        <div className="flex items-center gap-2">
          <span className="font-medium text-slate-200">{STATE_LABELS[state]}</span>
          <span aria-hidden="true">·</span>
          <span className="font-mono tabular-nums text-sky-300">
            Frame {String(frameIndex + 1).padStart(2, '0')}/{String(totalFrames).padStart(2, '0')}
          </span>
          <span aria-hidden="true">·</span>
          <span className="font-mono tabular-nums">Shots {totalFired}</span>
          <span aria-hidden="true">·</span>
          <span className="font-mono tabular-nums">Defeated {totalDefeated}</span>
        </div>
      </div>
    </div>
  );
}
