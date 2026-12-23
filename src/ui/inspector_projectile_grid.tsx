import type { SpriteFrameMeta } from '../shared/types';

interface InspectorProjectileGridProps {
  projectiles: Record<string, { frames: SpriteFrameMeta[]; impactFrames?: SpriteFrameMeta[] }>;
  urlsByFile: Record<string, string>;
}

export function InspectorProjectileGrid({ projectiles, urlsByFile }: InspectorProjectileGridProps) {
  if (Object.keys(projectiles).length === 0) return null;

  return (
    <div className="mt-6 border-t border-slate-800 pt-5">
      <div className="text-xs font-medium text-slate-400">
        Extracted Projectiles &amp; Impact Effects
      </div>
      <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4 md:grid-cols-6">
        {Object.entries(projectiles).flatMap(([projKey, projDef]) =>
          [...projDef.frames, ...(projDef.impactFrames ?? [])].map((frame, i) => {
            const src = urlsByFile[frame.file];
            return (
              <div
                key={`${projKey}-${i}`}
                className="flex flex-col items-center justify-between rounded-md border border-slate-800/80 bg-slate-950/50 p-2.5"
              >
                <div className="flex h-16 w-full items-center justify-center overflow-hidden">
                  {src && (
                    <img
                      src={src}
                      alt={frame.file}
                      referrerPolicy="no-referrer"
                      className="max-h-14 w-auto object-contain"
                      style={{ imageRendering: 'pixelated', transform: 'scaleX(-1)' }}
                    />
                  )}
                </div>
                <div className="mt-1.5 w-full truncate text-center font-mono text-[10px] text-slate-400">
                  {frame.file}
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
