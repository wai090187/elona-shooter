import type { EnemyActor } from '../../shared/actor_factory';
import type { RegularEnemyKind } from '../../shared/types';
import { createAssassin } from './assassin/assassin';
import { createBird } from './bird/bird';
import { createBirdBig } from './bird_big/bird_big';
import { createCatShot } from './cat_shot/cat_shot';
import { createCavalier } from './cavalier/cavalier';
import { createCrossbow } from './crossbow/crossbow';
import { createDragonBaby } from './dragon_baby/dragon_baby';
import { createGoblin } from './goblin/goblin';
import { createHealer } from './healer/healer';
import { createHorseman } from './horseman/horseman';
import { createMace } from './mace/mace';
import { createMageEnemy } from './mage_enemy/mage_enemy';
import { createMiniSwordman } from './mini_swordman/mini_swordman';
import { createMonkeyBomb } from './monkey_bomb/monkey_bomb';
import { createMonkeyThrower } from './monkey_thrower/monkey_thrower';
import { createMousePike } from './mouse_pike/mouse_pike';
import { createSlime } from './slime/slime';
import { createSpearLight } from './spear_light/spear_light';
import { createStrongSpear } from './strong_spear/strong_spear';
import { createWhiteBear } from './white_bear/white_bear';

export function createRegularEnemyActor(
  id: number,
  kind: RegularEnemyKind,
  x: number,
  y: number
): EnemyActor {
  if (kind === 'goblin') return createGoblin(id, x, y);
  if (kind === 'slime') return createSlime(id, x, y);
  if (kind === 'bird') {
    const actor = createBird(id, x, y);
    actor.hoverHeight = actor.baseHoverHeight + (((id * 23) % 50) - 20);
    return actor;
  }
  if (kind === 'bird_big') {
    const actor = createBirdBig(id, x, y);
    actor.hoverHeight = actor.baseHoverHeight + (((id * 23) % 40) - 18);
    return actor;
  }
  if (kind === 'monkey_thrower') return createMonkeyThrower(id, x, y);
  if (kind === 'monkey_bomb') return createMonkeyBomb(id, x, y);
  if (kind === 'cat_shot') return createCatShot(id, x, y);
  if (kind === 'dragon_baby') return createDragonBaby(id, x, y);
  if (kind === 'white_bear') return createWhiteBear(id, x, y);
  if (kind === 'healer') return createHealer(id, x, y);
  if (kind === 'spear_light') return createSpearLight(id, x, y);
  if (kind === 'mini_swordman') return createMiniSwordman(id, x, y);
  if (kind === 'crossbow') return createCrossbow(id, x, y);
  if (kind === 'mace') return createMace(id, x, y);
  if (kind === 'assassin') return createAssassin(id, x, y);
  if (kind === 'mage_enemy') return createMageEnemy(id, x, y);
  if (kind === 'strong_spear') return createStrongSpear(id, x, y);
  if (kind === 'horseman') return createHorseman(id, x, y);
  if (kind === 'cavalier') return createCavalier(id, x, y);
  return createMousePike(id, x, y);
}
