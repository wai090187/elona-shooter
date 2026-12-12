import swordmanAnimationsData from './swordman_animations.json';
import type { AnimationClipMeta } from '../../shared/types';

const swordmanSpriteModules = import.meta.glob('./swordman_sprites/*.png', {
  eager: true,
  import: 'default',
}) as Record<string, string>;

export interface LoadedSwordmanAtlas {
  urlsByFile: Record<string, string>;
  imagesByFile: Record<string, HTMLImageElement>;
  getClip: (clip: string) => AnimationClipMeta;
  getFrameImage: (file: string) => HTMLImageElement | null;
}

export function createSwordmanAtlas(): LoadedSwordmanAtlas {
  const urlsByFile: Record<string, string> = {};
  const imagesByFile: Record<string, HTMLImageElement> = {};

  for (const [modulePath, url] of Object.entries(swordmanSpriteModules)) {
    const fileName = modulePath.split('/').pop();
    if (!fileName) continue;
    urlsByFile[fileName] = url;

    if (typeof Image !== 'undefined') {
      const img = new Image();
      img.src = url;
      imagesByFile[fileName] = img;
    }
  }

  const animations = swordmanAnimationsData.animations as Record<string, AnimationClipMeta>;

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

export function getSwordmanAnimationDefinitions(): Record<string, AnimationClipMeta> {
  return swordmanAnimationsData.animations as Record<string, AnimationClipMeta>;
}
