import type { CSSProperties } from 'react';
import type { SquadCelebrationEvent } from './squad_celebration_detector';

interface ParticleSpec {
  tx: number;
  ty: number;
  rot: number;
  size: number;
  delay: number;
  dur: number;
  color: string;
  shape: 'diamond' | 'circle' | 'spark';
}

const LEVEL_UP_COLORS = ['#4ade80', '#fde047', '#34d399', '#fef08a'] as const;
const TIER_UNLOCK_COLORS = ['#fbbf24', '#38bdf8', '#fde047', '#fb923c', '#a7f3d0'] as const;

function buildParticles(kind: SquadCelebrationEvent['kind']): ParticleSpec[] {
  const count = kind === 'tier_unlock' ? 16 : 12;
  const palette = kind === 'tier_unlock' ? TIER_UNLOCK_COLORS : LEVEL_UP_COLORS;
  const specs: ParticleSpec[] = [];
  for (let i = 0; i < count; i++) {
    const angle = (Math.PI * 2 * i) / count - Math.PI / 2;
    const radius = (kind === 'tier_unlock' ? 54 : 44) + (i % 3) * 16;
    specs.push({
      tx: Math.round(Math.cos(angle) * radius),
      ty: Math.round(Math.sin(angle) * radius - 10),
      rot: ((i % 2 === 0 ? 1 : -1) * (120 + i * 25)),
      size: i % 3 === 0 ? 8 : 6,
      delay: (i % 4) * 35,
      dur: 760 + (i % 3) * 110,
      color: palette[i % palette.length],
      shape: i % 3 === 0 ? 'diamond' : i % 3 === 1 ? 'spark' : 'circle',
    });
  }
  return specs;
}

const LEVEL_UP_PARTICLES = buildParticles('level_up');
const TIER_UNLOCK_PARTICLES = buildParticles('tier_unlock');

export function SquadCelebrationFx({
  celebration,
}: {
  celebration: SquadCelebrationEvent | undefined;
}) {
  if (!celebration) return null;
  const isTier = celebration.kind === 'tier_unlock';
  const particles = isTier ? TIER_UNLOCK_PARTICLES : LEVEL_UP_PARTICLES;

  return (
    <div
      key={celebration.burstKey}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-10 overflow-hidden rounded-md"
    >
      <div
        className={`squad-celebration-ring absolute left-1/2 top-1/2 h-24 w-24 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 ${
          isTier ? 'border-amber-300/80' : 'border-emerald-300/80'
        }`}
      />

      <div className="squad-celebration-banner absolute right-2 top-2 rounded bg-slate-950/90 px-2 py-0.5 text-[10px] font-bold tracking-wide shadow-md border border-slate-700/80">
        <span className={isTier ? 'text-amber-300' : 'text-emerald-300'}>
          {celebration.label}
        </span>
      </div>

      {particles.map((p, idx) => {
        const style = {
          left: '50%',
          top: '48%',
          width: `${p.size}px`,
          height: p.shape === 'spark' ? `${Math.max(3, Math.round(p.size * 0.45))}px` : `${p.size}px`,
          marginLeft: `${-p.size / 2}px`,
          marginTop: `${-p.size / 2}px`,
          backgroundColor: p.color,
          borderRadius: p.shape === 'circle' ? '9999px' : p.shape === 'diamond' ? '1px' : '9999px',
          '--tx': `${p.tx}px`,
          '--ty': `${p.ty}px`,
          '--rot': `${p.rot}deg`,
          '--delay': `${p.delay}ms`,
          '--dur': `${p.dur}ms`,
        } as CSSProperties;

        return <span key={idx} className="squad-particle absolute block" style={style} />;
      })}
    </div>
  );
}
