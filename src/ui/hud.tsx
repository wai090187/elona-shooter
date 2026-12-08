import { Pause, Play, RotateCcw, Volume2, VolumeX } from 'lucide-react';
import type { PlayerActionState } from '../shared/types';

interface HudProps {
  hp: number;
  maxHp: number;
  state: PlayerActionState;
  frameIndex: number;
  totalFrames: number;
  totalDefeated: number;
  totalFired: number;
  autoFire: boolean;
  paused: boolean;
  muted: boolean;
  onToggleAutoFire: () => void;
  onTogglePause: () => void;
  onToggleMute: () => void;
  onReviveOrReset: () => void;
}

const STATE_LABELS: Record<PlayerActionState, string> = {
  idle: 'Idle Stance',
  move: 'Patrol Run',
  jump: 'Jump',
  quick_shot: 'Quick Shot',
  shoot: 'Aimed Shot',
  hurt: 'Hurt Flinch',
  death: 'Defeated',
  skill_ice_pierce: 'Frost Lance',
  skill_ice_rain: 'Glacial Volley',
  skill_fire_phoenix: 'Phoenix Arrow',
  skill_wind_volley: 'Gale Tri-Shot',
  skill_light_beam: 'Solar Judgment',
};

export function GameHud({
  hp,
  maxHp,
  state,
  frameIndex,
  totalFrames,
  totalDefeated,
  totalFired,
  autoFire,
  paused,
  muted,
  onToggleAutoFire,
  onTogglePause,
  onToggleMute,
  onReviveOrReset,
}: HudProps) {
  const hpPercent = Math.max(0, Math.min(100, (hp / maxHp) * 100));
  const statusText = hp <= 0 ? 'FALLEN' : hpPercent < 35 ? 'CRITICAL' : 'READY';

  return (
    <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 bg-slate-900/90 px-5 py-3">
      <div className="flex flex-wrap items-center gap-6">
        {/* Health bar + explicit text state */}
        <div className="flex items-center gap-3">
          <span className="text-xs font-medium text-slate-400">Archer HP</span>
          <div className="h-2.5 w-36 overflow-hidden rounded-sm bg-slate-800">
            <div
              className={`h-full transition-transform duration-150 origin-left ${
                hp <= 0 ? 'bg-slate-600' : hpPercent < 35 ? 'bg-rose-500' : 'bg-emerald-500'
              }`}
              style={{ transform: `scaleX(${hpPercent / 100})` }}
            />
          </div>
          <span className="font-mono text-xs font-medium tabular-nums text-slate-200">
            {hp}/{maxHp} · {statusText}
          </span>
        </div>

        {/* Clean unboxed telemetry metadata */}
        <div className="flex items-center gap-2 text-xs text-slate-400">
          <span className="font-medium text-slate-200">{STATE_LABELS[state]}</span>
          <span aria-hidden="true">·</span>
          <span className="font-mono tabular-nums text-sky-300">
            Frame {String(frameIndex + 1).padStart(2, '0')}/{String(totalFrames).padStart(2, '0')}
          </span>
          <span aria-hidden="true">·</span>
          <span className="font-mono tabular-nums">Shots {totalFired}</span>
          <span aria-hidden="true">·</span>
          <span className="font-mono tabular-nums">Targets {totalDefeated}</span>
        </div>
      </div>

      {/* Functional playback & defense controls */}
      <div className="flex items-center gap-2">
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
  );
}
