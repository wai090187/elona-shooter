import { HeartPulse, Shield, Swords } from 'lucide-react';

interface HudBuffBadgesProps {
  damageBuffPercent: number;
  damageBuffRemaining: number;
  shieldBuffRemaining: number;
  healBuffRemaining: number;
  healBuffPerSec: number;
  damageReductionPercent: number;
  damageReductionRemaining: number;
  invulnerableRemaining: number;
}

export function HudBuffBadges({
  damageBuffPercent,
  damageBuffRemaining,
  shieldBuffRemaining,
  healBuffRemaining,
  healBuffPerSec,
  damageReductionPercent,
  damageReductionRemaining,
  invulnerableRemaining,
}: HudBuffBadgesProps) {
  const hasAny =
    shieldBuffRemaining > 0 ||
    damageBuffRemaining > 0 ||
    healBuffRemaining > 0 ||
    damageReductionRemaining > 0 ||
    invulnerableRemaining > 0;
  if (!hasAny) return null;

  return (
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
  );
}
