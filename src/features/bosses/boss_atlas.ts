import type { BossKind, EnemyAnimClip, EnemyAnimState, SpriteFrameMeta } from '../../shared/types';
import kingBossAnimations from './king_boss/animations.json';
import ghostBladeAnimations from './ghost_blade/animations.json';
import slimeBossAnimations from './slime_boss/animations.json';

const bossSpriteModules = import.meta.glob('./*/sprites/*.png', {
  eager: true,
  import: 'default',
}) as Record<string, string>;

export interface LoadedBossFrame {
  img: HTMLImageElement;
  meta: SpriteFrameMeta | null;
}

export interface LoadedBossAtlas {
  getFrame: (kind: BossKind, state: EnemyAnimState, frameIndex: number) => LoadedBossFrame | null;
}

const ANIMATIONS_BY_BOSS: Record<BossKind, Partial<Record<EnemyAnimState, EnemyAnimClip>>> = {
  slime_boss: slimeBossAnimations as Partial<Record<EnemyAnimState, EnemyAnimClip>>,
  ghost_blade: ghostBladeAnimations as Partial<Record<EnemyAnimState, EnemyAnimClip>>,
  king_boss: kingBossAnimations as Partial<Record<EnemyAnimState, EnemyAnimClip>>,
};

export function createBossAtlas(): LoadedBossAtlas {
  const imagesByKey: Record<string, HTMLImageElement> = {};

  for (const [modulePath, url] of Object.entries(bossSpriteModules)) {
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
    getFrame(kind: BossKind, state: EnemyAnimState, frameIndex: number) {
      const clips = ANIMATIONS_BY_BOSS[kind];
      const clip = clips[state] ?? clips.move;
      if (!clip || clip.frames.length === 0) return null;
      const entry = clip.frames[Math.min(frameIndex, clip.frames.length - 1)];
      const file = typeof entry === 'string' ? entry : entry.file;
      const meta = typeof entry === 'string' ? null : entry;
      const img = imagesByKey[`${kind}/${file}`];
      if (!img || !img.complete || img.naturalWidth === 0) return null;
      return { img, meta };
    },
  };
}
