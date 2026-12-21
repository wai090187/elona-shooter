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
import { createDefaultCastleConfig } from './castle_normalize';
import { createDefaultMercenaryConfig } from './mercenary_normalize';
import type { RuntimeGameConfig } from './types';

export { mergeRecords, normalizeRuntimeConfig } from './normalize';

export const MONSTER_TIER_ORDER: readonly RegularEnemyKind[] = [
  'mouse_pike',
  'slime',
  'cat_shot',
  'goblin',
  'monkey_thrower',
  'monkey_bomb',
  'bird',
  'dragon_baby',
  'white_bear',
  'bird_big',
];

export const DEFAULT_MONSTER_TIERS: Record<RegularEnemyKind, number> = {
  mouse_pike: 1,
  slime: 2,
  cat_shot: 2,
  goblin: 3,
  monkey_thrower: 3,
  monkey_bomb: 4,
  bird: 4,
  dragon_baby: 5,
  white_bear: 6,
  bird_big: 7,
};

export const BOSS_TIER_ORDER: readonly BossKind[] = ['slime_boss', 'ghost_blade'];

export const STORAGE_KEY = 'silver_horn_runtime_settings_v3';
export const CUSTOM_DEFAULT_KEY = 'silver_horn_custom_default_settings_v1';

export function cloneDefaults(): RuntimeGameConfig {
  return JSON.parse(
    JSON.stringify({
      configRevision: 6,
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
        slime: slimeStats,
        cat_shot: catShotStats,
        goblin: goblinStats,
        monkey_thrower: monkeyStats,
        monkey_bomb: monkeyBombStats,
        bird: birdStats,
        dragon_baby: dragonBabyStats,
        white_bear: whiteBearStats,
        bird_big: birdBigStats,
      },
      bosses: {
        slime_boss: slimeBossStats,
        ghost_blade: ghostBladeStats,
      },
      progression: levelStats.progression,
      scaling: {
        maxMonsterTiers: 20,
        monsterBaseHp: mousePikeStats.maxHp,
        monsterTierGrowthPercent: 20,
        bossBaseHp: slimeBossStats.maxHp,
        bossTierGrowthPercent: 50,
        bossTierFlatBonus: 30,
        mapScalingInterval: 5,
        mapMonsterHpPercent: 20,
        mapMonsterDamagePercent: 50,
        mapMonsterSpeedPercent: 10,
      },
      castle: createDefaultCastleConfig(),
      mercenaries: createDefaultMercenaryConfig(),
      armorMatrix: cloneArmorDamageMatrix(),
    })
  ) as RuntimeGameConfig;
}
