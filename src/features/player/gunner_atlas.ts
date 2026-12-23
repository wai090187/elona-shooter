import gunnerAnimationsData from './gunner_animations.json';
import type { AnimationClipMeta, SpriteFrameMeta } from '../../shared/types';

const gunnerSpriteModules = import.meta.glob('./gunner_sprites/*.png', {
  eager: true,
  import: 'default',
}) as Record<string, string>;

export interface LoadedGunnerAtlas {
  urlsByFile: Record<string, string>;
  imagesByFile: Record<string, HTMLImageElement>;
  getClip: (clip: string) => AnimationClipMeta;
  getFrameImage: (file: string) => HTMLImageElement | null;
}

export function createGunnerAtlas(): LoadedGunnerAtlas {
  const urlsByFile: Record<string, string> = {};
  const imagesByFile: Record<string, HTMLImageElement> = {};

  for (const [modulePath, url] of Object.entries(gunnerSpriteModules)) {
    const fileName = modulePath.split('/').pop();
    if (!fileName) continue;
    urlsByFile[fileName] = url;

    if (typeof Image !== 'undefined') {
      const img = new Image();
      img.src = url;
      imagesByFile[fileName] = img;
    }
  }

  const animations = gunnerAnimationsData.animations as Record<string, AnimationClipMeta>;

  return {
    urlsByFile,
    imagesByFile,
    getClip: (clip: string) =>
      clip === 'gun_gravity_cannon' ? animations.gun_bazooka ?? animations.idle : animations[clip] ?? animations.idle,
    getFrameImage: (file: string) => {
      const img = imagesByFile[file];
      if (!img || !img.complete || img.naturalWidth === 0) return null;
      return img;
    },
  };
}

export function getGunnerAnimationDefinitions(): Record<string, AnimationClipMeta> {
  return gunnerAnimationsData.animations as Record<string, AnimationClipMeta>;
}

export function getGunnerProjectileDefinitions(): Record<
  string,
  {
    fps: number;
    frames: SpriteFrameMeta[];
    impactFrames?: SpriteFrameMeta[];
  }
> {
  return gunnerAnimationsData.projectiles as Record<
    string,
    {
      fps: number;
      frames: SpriteFrameMeta[];
      impactFrames?: SpriteFrameMeta[];
    }
  >;
}
