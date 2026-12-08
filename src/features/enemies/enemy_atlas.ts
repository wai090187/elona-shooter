import type { EnemyAnimClip, EnemyAnimState, EnemyKind, SpriteFrameMeta } from '../../shared/types';
import birdAnimations from './bird/animations.json';
import ghostBladeAnimations from './ghost_blade/animations.json';
import goblinAnimations from './goblin/animations.json';
import monkeyAnimations from './monkey_thrower/animations.json';
import mousePikeAnimations from './mouse_pike/animations.json';
import slimeAnimations from './slime/animations.json';
import slimeBossAnimations from './slime_boss/animations.json';
import whiteBearAnimations from './white_bear/animations.json';

const enemySpriteModules = import.meta.glob('./*/sprites/*.png', {
  eager: true,
  import: 'default',
}) as Record<string, string>;

export interface LoadedEnemyFrame {
  img: HTMLImageElement;
  meta: SpriteFrameMeta | null;
}

export interface LoadedEnemyAtlas {
  getFrame: (kind: EnemyKind, state: EnemyAnimState, frameIndex: number) => LoadedEnemyFrame | null;
  getProjectileImage: (kind: EnemyKind, fileName: string) => HTMLImageElement | null;
}

const ANIMATIONS_BY_KIND: Record<EnemyKind, Partial<Record<EnemyAnimState, EnemyAnimClip>>> = {
  goblin: goblinAnimations as Partial<Record<EnemyAnimState, EnemyAnimClip>>,
  slime: slimeAnimations as Partial<Record<EnemyAnimState, EnemyAnimClip>>,
  bird: birdAnimations as Partial<Record<EnemyAnimState, EnemyAnimClip>>,
  monkey_thrower: monkeyAnimations as Partial<Record<EnemyAnimState, EnemyAnimClip>>,
  white_bear: whiteBearAnimations as Partial<Record<EnemyAnimState, EnemyAnimClip>>,
  slime_boss: slimeBossAnimations as Partial<Record<EnemyAnimState, EnemyAnimClip>>,
  mouse_pike: mousePikeAnimations as Partial<Record<EnemyAnimState, EnemyAnimClip>>,
  ghost_blade: ghostBladeAnimations as Partial<Record<EnemyAnimState, EnemyAnimClip>>,
};

export function createEnemyAtlas(): LoadedEnemyAtlas {
  const imagesByKey: Record<string, HTMLImageElement> = {};

  for (const [modulePath, url] of Object.entries(enemySpriteModules)) {
    const parts = modulePath.split('/');
    const kind = parts[1];
    const fileName = parts[3];
    if (!kind || !fileName) continue;
    const key = `${kind}/${fileName}`;
    if (typeof Image !== 'undefined') {
      const img = new Image();
      img.src = url;
      imagesByKey[key] = img;
    }
  }

  return {
    getFrame(kind: EnemyKind, state: EnemyAnimState, frameIndex: number) {
      const clips = ANIMATIONS_BY_KIND[kind];
      const clip = clips[state] ?? clips.move;
      if (!clip || clip.frames.length === 0) return null;
      const entry = clip.frames[Math.min(frameIndex, clip.frames.length - 1)];
      const file = typeof entry === 'string' ? entry : entry.file;
      const meta = typeof entry === 'string' ? null : entry;
      const img = imagesByKey[`${kind}/${file}`];
      if (!img || !img.complete || img.naturalWidth === 0) return null;
      return { img, meta };
    },
    getProjectileImage(kind: EnemyKind, fileName: string) {
      const img = imagesByKey[`${kind}/${fileName}`];
      if (!img || !img.complete || img.naturalWidth === 0) return null;
      return img;
    },
  };
}
