import {
  getGunnerAnimationDefinitions,
  getGunnerProjectileDefinitions,
  type LoadedGunnerAtlas,
} from '../features/player/gunner_atlas';
import {
  getAnimationDefinitions,
  getProjectileDefinitions,
  type LoadedSpriteAtlas,
} from '../features/player/sprite_atlas';
import {
  getMonkAnimationDefinitions,
  getMonkEffectDefinitions,
  type LoadedMonkAtlas,
} from '../features/player/monk_atlas';
import {
  getSwordmanAnimationDefinitions,
  type LoadedSwordmanAtlas,
} from '../features/player/swordman_atlas';
import type { HeroClass, PlayerActionState } from '../shared/types';

interface SpriteInspectorProps {
  heroClass: HeroClass;
  atlas: LoadedSpriteAtlas;
  gunnerAtlas: LoadedGunnerAtlas;
  swordmanAtlas: LoadedSwordmanAtlas;
  monkAtlas: LoadedMonkAtlas;
  selectedClip: PlayerActionState;
  currentFrameIndex: number;
  onSelectClip: (clip: PlayerActionState) => void;
  onSelectFrame: (clip: PlayerActionState, frameIndex: number) => void;
}

const ARCHER_CLIP_ORDER: Array<{ key: PlayerActionState; label: string }> = [
  { key: 'idle', label: 'Idle' },
  { key: 'shoot', label: 'Aimed Shot' },
  { key: 'quick_shot', label: 'Quick Shot' },
  { key: 'move', label: 'Move' },
  { key: 'jump', label: 'Jump' },
  { key: 'hurt', label: 'Hurt' },
  { key: 'death', label: 'Death' },
  { key: 'skill_ice_pierce', label: 'Frost Lance' },
  { key: 'skill_ice_rain', label: 'Glacial Volley' },
  { key: 'skill_fire_phoenix', label: 'Phoenix Arrow' },
  { key: 'skill_wind_volley', label: 'Gale Tri-Shot' },
  { key: 'skill_light_beam', label: 'Solar Judgment' },
];

const GUNNER_CLIP_ORDER: Array<{ key: PlayerActionState; label: string }> = [
  { key: 'idle', label: 'Idle' },
  { key: 'shoot', label: 'Rapid Burst' },
  { key: 'reload', label: 'Reload' },
  { key: 'move', label: 'Move' },
  { key: 'hurt', label: 'Hurt' },
  { key: 'death', label: 'Death' },
  { key: 'gun_pierce_recoil', label: 'Recoil Piercer' },
  { key: 'gun_bazooka', label: 'Long Bazooka' },
  { key: 'gun_shotgun', label: 'Knockback Shotgun' },
  { key: 'gun_flamethrower', label: 'Flamethrower' },
  { key: 'gun_grenade_trio', label: '3x Grenades' },
];

const SWORDMAN_CLIP_ORDER: Array<{ key: PlayerActionState; label: string }> = [
  { key: 'idle', label: 'Idle' },
  { key: 'move', label: 'Run' },
  { key: 'jump', label: 'Jump Slash' },
  { key: 'shoot', label: 'Sword Cleave' },
  { key: 'hurt', label: 'Hurt' },
  { key: 'death', label: 'Death' },
  { key: 'sword_fire', label: 'Flame Cleave' },
  { key: 'sword_tornado', label: 'Tornado Spin' },
  { key: 'sword_lightning', label: 'Thunder Dash' },
  { key: 'sword_wave', label: 'Gale Crescent' },
  { key: 'sword_pillar', label: 'Sacred Pillar' },
];

const MONK_CLIP_ORDER: Array<{ key: PlayerActionState; label: string }> = [
  { key: 'idle', label: 'Idle' },
  { key: 'move', label: 'Walk' },
  { key: 'shoot', label: 'Prayer Cast' },
  { key: 'hurt', label: 'Hurt' },
  { key: 'death', label: 'Death' },
  { key: 'monk_heal_single', label: 'Heal 1 Hero' },
  { key: 'monk_shield_single', label: 'Buff Shield' },
  { key: 'monk_buff_damage', label: 'Buff Damage' },
  { key: 'monk_heal_all', label: 'Heal All' },
];

export function SpriteInspector({
  heroClass,
  atlas,
  gunnerAtlas,
  swordmanAtlas,
  monkAtlas,
  selectedClip,
  currentFrameIndex,
  onSelectClip,
  onSelectFrame,
}: SpriteInspectorProps) {
  const isGunner = heroClass === 'gunner';
  const isSwordman = heroClass === 'swordman';
  const isMonk = heroClass === 'monk';
  const animations = isGunner
    ? getGunnerAnimationDefinitions()
    : isSwordman
    ? getSwordmanAnimationDefinitions()
    : isMonk
    ? getMonkAnimationDefinitions()
    : getAnimationDefinitions();
  const projectiles = isGunner
    ? getGunnerProjectileDefinitions()
    : isSwordman
    ? {}
    : isMonk
    ? getMonkEffectDefinitions()
    : getProjectileDefinitions();
  const clipOrder = isGunner
    ? GUNNER_CLIP_ORDER
    : isSwordman
    ? SWORDMAN_CLIP_ORDER
    : isMonk
    ? MONK_CLIP_ORDER
    : ARCHER_CLIP_ORDER;
  const activeClipKey = animations[selectedClip] ? selectedClip : isMonk ? 'monk_heal_single' : 'shoot';
  const clipMeta = animations[activeClipKey] ?? animations.idle;
  const urlsByFile = isGunner
    ? gunnerAtlas.urlsByFile
    : isSwordman
    ? swordmanAtlas.urlsByFile
    : isMonk
    ? monkAtlas.urlsByFile
    : atlas.urlsByFile;

  return (
    <section
      id="sprite-inspector"
      className="rounded-lg border border-slate-800 bg-slate-900/60 p-6"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-4 border-b border-slate-800 pb-4">
        <div>
          <h2 className="font-display text-xl font-semibold text-slate-100">
            Extracted Sprite Animation Frames (
            {isGunner ? 'Gunner' : isSwordman ? 'Swordman' : isMonk ? 'Monk' : 'Archer'})
          </h2>
          <p className="mt-1 text-sm text-slate-400">
            Lossless pixel crops from the original sheet. Select a sequence or click any frame to lock and inspect it on the stage.
          </p>
        </div>

        <div className="flex items-center gap-2 text-xs text-slate-400">
          <span className="font-mono tabular-nums text-slate-200">{clipMeta.fps} FPS</span>
          <span aria-hidden="true">·</span>
          <span className="font-mono tabular-nums">{clipMeta.frames.length} frames</span>
          <span aria-hidden="true">·</span>
          <span>{clipMeta.loop ? 'Looping' : 'One-shot'}</span>
          {typeof clipMeta.releaseFrame === 'number' && (
            <>
              <span aria-hidden="true">·</span>
              <span className="font-mono text-amber-300">
                Release at frame {String(clipMeta.releaseFrame).padStart(2, '0')}
              </span>
            </>
          )}
        </div>
      </div>

      {/* Animation clip segmented selector */}
      <div className="mt-4 flex flex-wrap gap-1.5">
        {clipOrder.map((item) => {
          const isSelected = activeClipKey === item.key;
          const count = animations[item.key]?.frames.length ?? 0;
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => onSelectClip(item.key)}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                isSelected
                  ? 'bg-slate-100 text-slate-950'
                  : 'bg-slate-800/80 text-slate-300 hover:bg-slate-800 hover:text-slate-100'
              }`}
            >
              <span>{item.label}</span>
              <span className={`font-mono text-[11px] tabular-nums ${isSelected ? 'text-slate-600' : 'text-slate-500'}`}>
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Frame-by-frame strip */}
      <div className="mt-5 grid grid-cols-3 gap-3 sm:grid-cols-5 md:grid-cols-6 lg:grid-cols-9">
        {clipMeta.frames.map((frame, index) => {
          const src = urlsByFile[frame.file];
          const isCurrent = index === currentFrameIndex;
          const isRelease = clipMeta.releaseFrame === index;
          return (
            <button
              key={frame.file}
              type="button"
              onClick={() => onSelectFrame(activeClipKey, index)}
              className={`group flex flex-col items-center justify-between rounded-md border p-2.5 text-left transition-colors cursor-pointer ${
                isCurrent
                  ? 'border-amber-400 bg-slate-800'
                  : 'border-slate-800 bg-slate-950/60 hover:border-slate-700 hover:bg-slate-900'
              }`}
            >
              <div className="flex h-24 w-full items-center justify-center overflow-hidden">
                {src ? (
                  <img
                    src={src}
                    alt={frame.file}
                    referrerPolicy="no-referrer"
                    className="max-h-20 w-auto object-contain [image-rendering:pixelated] -scale-x-100"
                  />
                ) : (
                  <span className="text-xs text-slate-500">Missing</span>
                )}
              </div>
              <div className="mt-2 w-full border-t border-slate-800/80 pt-1.5">
                <div className="truncate font-mono text-[11px] text-slate-200">{frame.file}</div>
                <div className="mt-0.5 flex items-center justify-between font-mono text-[10px] tabular-nums text-slate-500">
                  <span>
                    {frame.width}×{frame.height}
                  </span>
                  {isRelease && <span className="text-amber-400">Release</span>}
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Extracted projectile & impact sprites */}
      {Object.keys(projectiles).length > 0 && (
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
      )}
    </section>
  );
}
