import paladinAnimationsData from './paladin_animations.json';
import type { AnimationClipMeta } from '../../shared/types';

const paladinSpriteModules = import.meta.glob('./paladin_sprites/*.png', {
  eager: true,
  import: 'default',
}) as Record<string, string>;

export interface LoadedPaladinAtlas {
  urlsByFile: Record<string, string>;
  imagesByFile: Record<string, HTMLImageElement>;
  getClip: (clip: string) => AnimationClipMeta;
  getFrameImage: (file: string) => HTMLImageElement | null;
}

export function createPaladinAtlas(): LoadedPaladinAtlas {
  const urlsByFile: Record<string, string> = {};
  const imagesByFile: Record<string, HTMLImageElement> = {};

  for (const [modulePath, url] of Object.entries(paladinSpriteModules)) {
    const fileName = modulePath.split('/').pop();
    if (!fileName) continue;
    urlsByFile[fileName] = url;

    if (typeof Image !== 'undefined') {
      const img = new Image();
      img.src = url;
      imagesByFile[fileName] = img;
    }
  }

  const animations = paladinAnimationsData.animations as Record<string, AnimationClipMeta>;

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

export function getPaladinAnimationDefinitions(): Record<string, AnimationClipMeta> {
  return paladinAnimationsData.animations as Record<string, AnimationClipMeta>;
}

export function getPaladinEffectDefinitions(): Record<string, AnimationClipMeta> {
  return (paladinAnimationsData.effects ?? {}) as Record<string, AnimationClipMeta>;
}
