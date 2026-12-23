import type { EnemyAnimClip, EnemyAnimState, RegularEnemyKind, SpriteFrameMeta } from '../../shared/types';
import assassinAnimations from './assassin/animations.json';
import birdAnimations from './bird/animations.json';
import birdBigAnimations from './bird_big/animations.json';
import catShotAnimations from './cat_shot/animations.json';
import cavalierAnimations from './cavalier/animations.json';
import crossbowAnimations from './crossbow/animations.json';
import dragonBabyAnimations from './dragon_baby/animations.json';
import goblinAnimations from './goblin/animations.json';
import healerAnimations from './healer/animations.json';
import horsemanAnimations from './horseman/animations.json';
import maceAnimations from './mace/animations.json';
import mageEnemyAnimations from './mage_enemy/animations.json';
import miniSwordmanAnimations from './mini_swordman/animations.json';
import monkeyBombAnimations from './monkey_bomb/animations.json';
import monkeyAnimations from './monkey_thrower/animations.json';
import mousePikeAnimations from './mouse_pike/animations.json';
import slimeAnimations from './slime/animations.json';
import spearLightAnimations from './spear_light/animations.json';
import strongSpearAnimations from './strong_spear/animations.json';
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
  getFrame: (kind: RegularEnemyKind, state: EnemyAnimState, frameIndex: number) => LoadedEnemyFrame | null;
  getProjectileImage: (kind: RegularEnemyKind, fileName: string) => HTMLImageElement | null;
}

const ANIMATIONS_BY_KIND: Record<RegularEnemyKind, Partial<Record<EnemyAnimState, EnemyAnimClip>>> = {
  goblin: goblinAnimations as Partial<Record<EnemyAnimState, EnemyAnimClip>>,
  slime: slimeAnimations as Partial<Record<EnemyAnimState, EnemyAnimClip>>,
  bird: birdAnimations as Partial<Record<EnemyAnimState, EnemyAnimClip>>,
  bird_big: birdBigAnimations as Partial<Record<EnemyAnimState, EnemyAnimClip>>,
  monkey_thrower: monkeyAnimations as Partial<Record<EnemyAnimState, EnemyAnimClip>>,
  monkey_bomb: monkeyBombAnimations as Partial<Record<EnemyAnimState, EnemyAnimClip>>,
  cat_shot: catShotAnimations as Partial<Record<EnemyAnimState, EnemyAnimClip>>,
  dragon_baby: dragonBabyAnimations as Partial<Record<EnemyAnimState, EnemyAnimClip>>,
  white_bear: whiteBearAnimations as Partial<Record<EnemyAnimState, EnemyAnimClip>>,
  mouse_pike: mousePikeAnimations as Partial<Record<EnemyAnimState, EnemyAnimClip>>,
  healer: healerAnimations as Partial<Record<EnemyAnimState, EnemyAnimClip>>,
  spear_light: spearLightAnimations as Partial<Record<EnemyAnimState, EnemyAnimClip>>,
  mini_swordman: miniSwordmanAnimations as Partial<Record<EnemyAnimState, EnemyAnimClip>>,
  crossbow: crossbowAnimations as Partial<Record<EnemyAnimState, EnemyAnimClip>>,
  mace: maceAnimations as Partial<Record<EnemyAnimState, EnemyAnimClip>>,
  assassin: assassinAnimations as Partial<Record<EnemyAnimState, EnemyAnimClip>>,
  mage_enemy: mageEnemyAnimations as Partial<Record<EnemyAnimState, EnemyAnimClip>>,
  strong_spear: strongSpearAnimations as Partial<Record<EnemyAnimState, EnemyAnimClip>>,
  horseman: horsemanAnimations as Partial<Record<EnemyAnimState, EnemyAnimClip>>,
  cavalier: cavalierAnimations as Partial<Record<EnemyAnimState, EnemyAnimClip>>,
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
    getFrame(kind: RegularEnemyKind, state: EnemyAnimState, frameIndex: number) {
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
    getProjectileImage(kind: RegularEnemyKind, fileName: string) {
      const img = imagesByKey[`${kind}/${fileName}`];
      if (!img || !img.complete || img.naturalWidth === 0) return null;
      return img;
    },
  };
}
