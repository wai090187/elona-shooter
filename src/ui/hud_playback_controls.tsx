import { Pause, Play, RotateCcw, Volume2, VolumeX } from 'lucide-react';
import { GAME_SPEED_OPTIONS, type GameSpeedMultiplier } from '../core/game_loop';

interface HudPlaybackControlsProps {
  mapNumber: number;
  totalMaps: number;
  autoFire: boolean;
  noCooldown: boolean;
  paused: boolean;
  muted: boolean;
  speedMultiplier: GameSpeedMultiplier;
  hp: number;
  onSelectMap: (mapNumber: number) => void;
  onToggleAutoFire: () => void;
  onToggleNoCooldown: () => void;
  onTogglePause: () => void;
  onSelectSpeed: (speed: GameSpeedMultiplier) => void;
  onToggleMute: () => void;
  onReviveOrReset: () => void;
}

export function HudPlaybackControls({
  mapNumber,
  totalMaps,
  autoFire,
  noCooldown,
  paused,
  muted,
  speedMultiplier,
  hp,
  onSelectMap,
  onToggleAutoFire,
  onToggleNoCooldown,
  onTogglePause,
  onSelectSpeed,
  onToggleMute,
  onReviveOrReset,
}: HudPlaybackControlsProps) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <label className="flex items-center gap-1.5 text-xs text-slate-400">
        <span>Map</span>
        <select
          value={mapNumber}
          onChange={(e) => onSelectMap(Number(e.target.value))}
          className="min-h-[36px] rounded-md border border-slate-700 bg-slate-800 px-2 py-1 font-mono text-xs text-slate-100 focus:border-amber-400 focus:outline-none cursor-pointer"
        >
          {Array.from({ length: totalMaps }, (_, idx) => {
            const mapNum = idx + 1;
            const bossLabel = mapNum === 10 ? ' (Slime Boss)' : mapNum === 20 ? ' (Ghost Blade)' : '';
            return (
              <option key={mapNum} value={mapNum}>
                Map {mapNum}{bossLabel}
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

      <div className="inline-flex items-center rounded-md border border-slate-700 bg-slate-800/80 p-0.5" role="group" aria-label="Tốc độ trận đấu">
        {GAME_SPEED_OPTIONS.map((speed) => {
          const active = speedMultiplier === speed;
          const label = speed === 1 ? '1x' : speed === 1.5 ? '1.5x' : `x${speed}`;
          return (
            <button
              key={speed}
              type="button"
              onClick={() => onSelectSpeed(speed)}
              className={`min-h-[32px] rounded px-2 py-1 font-mono text-xs font-semibold transition-colors cursor-pointer ${
                active ? 'bg-amber-400 text-slate-950' : 'text-slate-300 hover:bg-slate-700'
              }`}
            >
              {label}
            </button>
          );
        })}
      </div>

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
  );
}
