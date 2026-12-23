import { createBossAtlas } from '../features/bosses/boss_atlas';
import { createEnemyAtlas } from '../features/enemies/enemy_atlas';
import { createMercenaryAtlas } from '../features/mercenaries/mercenary_atlas';
import { createGunnerAtlas } from '../features/player/gunner_atlas';
import { createMageAtlas } from '../features/player/mage_atlas';
import { createMonkAtlas } from '../features/player/monk_atlas';
import { createPaladinAtlas } from '../features/player/paladin_atlas';
import { createSpriteAtlas } from '../features/player/sprite_atlas';
import { createSwordmanAtlas } from '../features/player/swordman_atlas';
import type { ArenaAtlases } from './engine_types';

export function createArenaAtlases(): ArenaAtlases {
  return {
    archer: createSpriteAtlas(),
    gunner: createGunnerAtlas(),
    swordman: createSwordmanAtlas(),
    monk: createMonkAtlas(),
    mage: createMageAtlas(),
    paladin: createPaladinAtlas(),
    enemy: createEnemyAtlas(),
    boss: createBossAtlas(),
    mercenary: createMercenaryAtlas(),
  };
}
