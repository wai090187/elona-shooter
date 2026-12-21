import type { MercenaryAnimClip, MercenaryAnimState, MercenaryKind } from '../../shared/mercenary_types';
import type { SpriteFrameMeta } from '../../shared/types/hero_types';
import archerAnim from './archer/animations.json';
import darkMageAnim from './dark_mage/animations.json';
import lancerAnim from './lancer/animations.json';
import militiaAnim from './militia/animations.json';
import shieldAnim from './shield/animations.json';

const mercSpriteModules = import.meta.glob('./*/sprites/*.png', {
  eager: true,
  import: 'default',
}) as Record<string, string>;

export interface LoadedMercFrame {
  img: HTMLImageElement;
  meta: SpriteFrameMeta;
}

export interface LoadedMercenaryAtlas {
  getClip: (kind: MercenaryKind, state: MercenaryAnimState) => MercenaryAnimClip | null;
  getFrame: (kind: MercenaryKind, state: MercenaryAnimState, frameIndex: number) => LoadedMercFrame | null;
  getPortraitUrl: (kind: MercenaryKind) => string | null;
}

const CLIPS_BY_KIND: Record<MercenaryKind, Record<MercenaryAnimState, MercenaryAnimClip>> = {
  militia: militiaAnim as Record<MercenaryAnimState, MercenaryAnimClip>,
  lancer: lancerAnim as Record<MercenaryAnimState, MercenaryAnimClip>,
  shield: shieldAnim as Record<MercenaryAnimState, MercenaryAnimClip>,
  archer: archerAnim as Record<MercenaryAnimState, MercenaryAnimClip>,
  dark_mage: darkMageAnim as Record<MercenaryAnimState, MercenaryAnimClip>,
};

export function createMercenaryAtlas(): LoadedMercenaryAtlas {
  const urlsByKey: Record<string, string> = {};
  const imagesByKey: Record<string, HTMLImageElement> = {};

  for (const [modulePath, url] of Object.entries(mercSpriteModules)) {
    const parts = modulePath.split('/');
    const kind = parts[1];
    const fileName = parts[3];
    if (!kind || !fileName) continue;
    const key = `${kind}/${fileName}`;
    urlsByKey[key] = url;
    if (typeof Image !== 'undefined') {
      const img = new Image();
      img.src = url;
      imagesByKey[key] = img;
    }
  }

  return {
    getClip(kind, state) {
      return CLIPS_BY_KIND[kind]?.[state] ?? CLIPS_BY_KIND[kind]?.idle ?? null;
    },
    getFrame(kind, state, frameIndex) {
      const clip = CLIPS_BY_KIND[kind]?.[state] ?? CLIPS_BY_KIND[kind]?.idle;
      if (!clip || clip.frames.length === 0) return null;
      const meta = clip.frames[Math.min(Math.max(0, frameIndex), clip.frames.length - 1)];
      const img = imagesByKey[`${kind}/${meta.file}`];
      if (!img || !img.complete || img.naturalWidth === 0) return null;
      return { img, meta };
    },
    getPortraitUrl(kind) {
      const firstFile = CLIPS_BY_KIND[kind]?.idle?.frames[0]?.file ?? 'idle_00.png';
      return urlsByKey[`${kind}/${firstFile}`] ?? null;
    },
  };
}
