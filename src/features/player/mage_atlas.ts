import mageAnimationsData from './mage_animations.json';
import type { AnimationClipMeta, SpriteFrameMeta } from '../../shared/types';

const mageSpriteModules = import.meta.glob('./mage_sprites/*.png', {
  eager: true,
  import: 'default',
}) as Record<string, string>;

export interface LoadedMageAtlas {
  urlsByFile: Record<string, string>;
  imagesByFile: Record<string, HTMLImageElement>;
  getClip: (clip: string) => AnimationClipMeta;
  getFrameImage: (file: string) => HTMLImageElement | null;
}

export function createMageAtlas(): LoadedMageAtlas {
  const urlsByFile: Record<string, string> = {};
  const imagesByFile: Record<string, HTMLImageElement> = {};

  for (const [modulePath, url] of Object.entries(mageSpriteModules)) {
    const fileName = modulePath.split('/').pop();
    if (!fileName) continue;
    urlsByFile[fileName] = url;

    if (typeof Image !== 'undefined') {
      const img = new Image();
      img.src = url;
      imagesByFile[fileName] = img;
    }
  }

  const animations = mageAnimationsData.animations as Record<string, AnimationClipMeta>;

  return {
    urlsByFile,
    imagesByFile,
    getClip: (clip: string) => animations[clip] ?? animations.idle,
    getFrameImage: (file: string) => {
      const img = imagesByFile[file];
      if (!img || !img.complete || img.naturalWidth === 0) return null;
      return img;
    },
  };
}

export function getMageAnimationDefinitions(): Record<string, AnimationClipMeta> {
  return mageAnimationsData.animations as Record<string, AnimationClipMeta>;
}

export function getMageEffectDefinitions(): Record<
  string,
  {
    fps: number;
    loop: boolean;
    frames: SpriteFrameMeta[];
  }
> {
  return mageAnimationsData.effects as Record<
    string,
    {
      fps: number;
      loop: boolean;
      frames: SpriteFrameMeta[];
    }
  >;
}
