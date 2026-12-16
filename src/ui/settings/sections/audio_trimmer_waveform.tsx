interface AudioTrimmerWaveformProps {
  peaks: number[];
  startPct: number;
  endPct: number;
}

export function AudioTrimmerWaveform({ peaks, startPct, endPct }: AudioTrimmerWaveformProps) {
  return (
    <div className="pointer-events-none flex h-full w-full items-center gap-[1px] px-0.5">
      {peaks.map((amp, idx) => {
        const barPct = ((idx + 0.5) / Math.max(1, peaks.length)) * 100;
        const active = barPct >= startPct && barPct <= endPct;
        return (
          <div
            key={idx}
            className={`flex-1 rounded-full transition-colors ${active ? 'bg-amber-400' : 'bg-slate-600/50'}`}
            style={{ height: `${Math.round(amp * 84)}%` }}
          />
        );
      })}
    </div>
  );
}
