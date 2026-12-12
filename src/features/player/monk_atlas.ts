import monkAnimationsData from './monk_animations.json';
import type { AnimationClipMeta } from '../../shared/types';

const monkSpriteModules = import.meta.glob('./monk_sprites/*.png', {
  eager: true,
  import: 'default',
}) as Record<string, string>;

export interface LoadedMonkAtlas {
  urlsByFile: Record<string, string>;
  imagesByFile: Record<string, HTMLImageElement>;
  getClip: (clip: string) => AnimationClipMeta;
  getEffectClip: (skill: string) => AnimationClipMeta | null;
  getFrameImage: (file: string) => HTMLImageElement | null;
}

export function createMonkAtlas(): LoadedMonkAtlas {
  const urlsByFile: Record<string, string> = {};
  const imagesByFile: Record<string, HTMLImageElement> = {};

  for (const [modulePath, url] of Object.entries(monkSpriteModules)) {
    const fileName = modulePath.split('/').pop();
    if (!fileName) continue;
    urlsByFile[fileName] = url;

    if (typeof Image !== 'undefined') {
      const img = new Image();
      img.src = url;
      imagesByFile[fileName] = img;
    }
  }

  const animations = monkAnimationsData.animations as Record<string, AnimationClipMeta>;
  const effects = ((monkAnimationsData as { effects?: Record<string, AnimationClipMeta> }).effects ??
    {}) as Record<string, AnimationClipMeta>;

  return {
    urlsByFile,
    imagesByFile,
    getClip: (clip: string) => animations[clip] ?? animations.idle,
    getEffectClip: (skill: string) => effects[skill] ?? null,
    getFrameImage: (file: string) => {
      const img = imagesByFile[file];
      if (!img || !img.complete || img.naturalWidth === 0) return null;
      return img;
    },
  };
}

export function getMonkAnimationDefinitions(): Record<string, AnimationClipMeta> {
  return monkAnimationsData.animations as Record<string, AnimationClipMeta>;
}

export function getMonkEffectDefinitions(): Record<string, AnimationClipMeta> {
  return ((monkAnimationsData as { effects?: Record<string, AnimationClipMeta> }).effects ??
    {}) as Record<string, AnimationClipMeta>;
}
