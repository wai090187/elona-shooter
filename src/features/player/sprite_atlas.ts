import animationsData from './animations.json';
import type { AnimationClipMeta, PlayerActionState, SpriteFrameMeta } from '../../shared/types';

const spriteUrlModules = import.meta.glob('./sprites/*.png', {
  eager: true,
  import: 'default',
}) as Record<string, string>;

export interface LoadedSpriteAtlas {
  urlsByFile: Record<string, string>;
  imagesByFile: Record<string, HTMLImageElement>;
  getClip: (clip: PlayerActionState) => AnimationClipMeta;
  getFrameImage: (file: string) => HTMLImageElement | null;
}

export function createSpriteAtlas(): LoadedSpriteAtlas {
  const urlsByFile: Record<string, string> = {};
  const imagesByFile: Record<string, HTMLImageElement> = {};

  for (const [modulePath, url] of Object.entries(spriteUrlModules)) {
    const fileName = modulePath.split('/').pop();
    if (!fileName) continue;
    urlsByFile[fileName] = url;

    if (typeof Image !== 'undefined') {
      const img = new Image();
      img.src = url;
      imagesByFile[fileName] = img;
    }
  }

  const animations = animationsData.animations as Record<PlayerActionState, AnimationClipMeta>;

  return {
    urlsByFile,
    imagesByFile,
    getClip: (clip: PlayerActionState) => animations[clip],
    getFrameImage: (file: string) => {
      const img = imagesByFile[file];
      if (!img || !img.complete || img.naturalWidth === 0) return null;
      return img;
    },
  };
}

export function getAnimationDefinitions(): Record<PlayerActionState, AnimationClipMeta> {
  return animationsData.animations as Record<PlayerActionState, AnimationClipMeta>;
}

export function getProjectileDefinitions(): Record<
  string,
  {
    fps: number;
    frames: SpriteFrameMeta[];
    muzzleFlash?: SpriteFrameMeta;
    impactFrames?: SpriteFrameMeta[];
    rainFrames?: SpriteFrameMeta[];
  }
> {
  return animationsData.projectiles as Record<
    string,
    {
      fps: number;
      frames: SpriteFrameMeta[];
      muzzleFlash?: SpriteFrameMeta;
      impactFrames?: SpriteFrameMeta[];
      rainFrames?: SpriteFrameMeta[];
    }
  >;
}
