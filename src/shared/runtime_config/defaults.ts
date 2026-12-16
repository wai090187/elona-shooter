import ghostBladeStats from '../../features/bosses/ghost_blade/stats.json';
import slimeBossStats from '../../features/bosses/slime_boss/stats.json';
import combatStats from '../../features/combat/stats.json';
import birdStats from '../../features/enemies/bird/stats.json';
import birdBigStats from '../../features/enemies/bird_big/stats.json';
import catShotStats from '../../features/enemies/cat_shot/stats.json';
import dragonBabyStats from '../../features/enemies/dragon_baby/stats.json';
import goblinStats from '../../features/enemies/goblin/stats.json';
import monkeyBombStats from '../../features/enemies/monkey_bomb/stats.json';
import monkeyStats from '../../features/enemies/monkey_thrower/stats.json';
import mousePikeStats from '../../features/enemies/mouse_pike/stats.json';
import slimeStats from '../../features/enemies/slime/stats.json';
import whiteBearStats from '../../features/enemies/white_bear/stats.json';
import levelStats from '../../features/levels/stats.json';
import gunnerStats from '../../features/player/gunner_stats.json';
import monkStats from '../../features/player/monk_stats.json';
import archerStats from '../../features/player/stats.json';
import mageStats from '../../features/player/mage_stats.json';
import paladinStats from '../../features/player/paladin_stats.json';
import swordmanStats from '../../features/player/swordman_stats.json';
import squadStats from '../../features/squad/stats.json';
import { cloneArmorDamageMatrix } from '../damage_matrix';
import type { BossKind, RegularEnemyKind } from '../types';
import type { RuntimeGameConfig } from './types';

export { mergeRecords, normalizeRuntimeConfig } from './normalize';

export const MONSTER_TIER_ORDER: readonly RegularEnemyKind[] = [
  'mouse_pike',
  'goblin',
  'cat_shot',
  'bird',
  'monkey_thrower',
  'slime',
  'white_bear',
  'monkey_bomb',
  'dragon_baby',
  'bird_big',
];

export const BOSS_TIER_ORDER: readonly BossKind[] = ['slime_boss', 'ghost_blade'];

export const STORAGE_KEY = 'silver_horn_runtime_settings_v3';
export const CUSTOM_DEFAULT_KEY = 'silver_horn_custom_default_settings_v1';

export function cloneDefaults(): RuntimeGameConfig {
  return JSON.parse(
    JSON.stringify({
      configRevision: 4,
      archer: archerStats,
      gunner: gunnerStats,
      swordman: swordmanStats,
      monk: monkStats,
      mage: mageStats,
      paladin: paladinStats,
      passives: {
        team: squadStats.teamPassives,
        personal: squadStats.personalPassives,
      },
      projectiles: combatStats.projectiles,
      monsters: {
        mouse_pike: mousePikeStats,
        goblin: goblinStats,
        cat_shot: catShotStats,
        bird: birdStats,
        monkey_thrower: monkeyStats,
        slime: slimeStats,
        white_bear: whiteBearStats,
        monkey_bomb: monkeyBombStats,
        dragon_baby: dragonBabyStats,
        bird_big: birdBigStats,
      },
      bosses: {
        slime_boss: slimeBossStats,
        ghost_blade: ghostBladeStats,
      },
      progression: levelStats.progression,
      scaling: {
        monsterBaseHp: mousePikeStats.maxHp,
        monsterTierGrowthPercent: 20,
        bossBaseHp: slimeBossStats.maxHp,
        bossTierGrowthPercent: 50,
        bossTierFlatBonus: 30,
      },
      armorMatrix: cloneArmorDamageMatrix(),
    })
  ) as RuntimeGameConfig;
}
