import assert from 'node:assert/strict';
import test from 'node:test';
import { executePaladinSkillRelease } from '../../src/features/player/paladin_skills';
import { HeroBuffTracker } from '../../src/features/player/shared/hero_buffs';
import { damageCastle } from '../../src/features/squad/squad_defense_routing';
import {
  executeMonkSupportSkill,
  shouldAutoCastMonkSkill,
  type AliveHeroEntry,
} from '../../src/features/squad/squad_monk_ai';
import type { HeroController } from '../../src/features/squad/squad_slots';
import { EventBus } from '../../src/shared/event_bus';
import type { ArmorType, TargetSnapshot } from '../../src/shared/types';

function makeEnemy(id: number, x: number, y: number, armorType: ArmorType): TargetSnapshot {
  return {
    id,
    kind: armorType === 'heavy' ? 'white_bear' : 'goblin',
    armorType,
    x,
    y,
    hoverHeight: 0,
    hitboxOffsetY: 0,
    hitboxHeight: 54,
    weakSpotType: 'front',
    weakSpotOffsetX: 0,
    weakSpotOffsetY: 0,
    weakSpotRadius: 12,
    radius: 18,
    score: 1,
    hp: 100,
    maxHp: 100,
    alive: true,
    dying: false,
    burning: false,
    animState: 'move',
    frameIndex: 0,
    spriteScale: 0.2,
    hitFlashTimer: 0,
  };
}

function makeStubHero(
  id: string,
  slotId: AliveHeroEntry['slotId'],
  heroClass: HeroController['heroClass'],
  hp: number,
  maxHp: number
): { entry: AliveHeroEntry; calls: string[] } {
  const calls: string[] = [];
  const hero = {
    id,
    slotId,
    heroClass,
    applyFlatHeal: (amt: number) => {
      calls.push(`flatHeal:${amt}`);
      return amt;
    },
    applyHealOverTime: (amt: number) => calls.push(`hot:${amt}`),
    applyTimedShield: (amt: number) => {
      calls.push(`shield:${amt}`);
      return amt;
    },
    applyDamageBuff: (pct: number) => calls.push(`dmgBuff:${pct}`),
  } as unknown as HeroController;

  const snap = {
    id,
    slotId,
    heroClass,
    x: 820,
    y: 420,
    groundY: 420,
    hp,
    maxHp,
    shield: 0,
    maxShield: 100,
    healBuffRemaining: 0,
    shieldBuffRemaining: 0,
    damageBuffRemaining: 0,
  } as AliveHeroEntry['snap'];

  return { entry: { slotId, hero, snap }, calls };
}

test('Paladin basic attack stuns heavy armor for 0.5s only and immortal grants invulnerability', () => {
  const bus = new EventBus();
  const hits: Array<{ targetId: number; stunDuration?: number }> = [];
  bus.on('combat:projectile_hit', (p) => {
    hits.push({ targetId: p.targetId, stunDuration: p.stunDuration });
  });

  const buffs = new HeroBuffTracker();
  const ctx = {
    id: 'pala-1',
    x: 780,
    groundY: 420,
    facing: -1 as const,
    personalDamageRank: 0,
    buffs,
    activeTargets: [
      makeEnemy(1, 740, 420, 'heavy'),
      makeEnemy(2, 745, 420, 'light'),
    ],
    bus,
    clampX: (v: number) => v,
    setX: () => {},
    applySelfShield: () => {},
  };

  executePaladinSkillRelease(ctx, 'shoot');
  assert.equal(hits.find((h) => h.targetId === 1)?.stunDuration, 0.5);
  assert.equal(hits.find((h) => h.targetId === 2)?.stunDuration, undefined);

  executePaladinSkillRelease(ctx, 'pala_immortal');
  assert.ok(buffs.getFields().invulnerableRemaining > 0);
});

test('damageCastle triggers Insurance copper payout and Monk AI prioritizes wounded non-Monk allies', () => {
  const bus = new EventBus();
  const copperEvents: number[] = [];
  bus.on('economy:add_copper', (p) => copperEvents.push(p.amount));

  const nextHp = damageCastle({
    bus,
    castleHp: 50,
    castleMaxHp: 50,
    insuranceRank: 2,
    damage: 10,
    x: 980,
    y: 420,
  });
  assert.equal(nextHp, 40);
  assert.equal(copperEvents.length, 1);
  assert.ok(copperEvents[0] > 0);

  const monk = makeStubHero('m1', 'wall', 'monk', 100, 100);
  const archer = makeStubHero('a1', 'tower', 'archer', 100, 100);
  const paladin = makeStubHero('p1', 'melee_0', 'paladin', 60, 240);
  const entries = [monk.entry, archer.entry, paladin.entry];

  assert.equal(shouldAutoCastMonkSkill(entries, 'monk_heal_single', true), true);
  assert.equal(shouldAutoCastMonkSkill([monk.entry], 'monk_heal_single', true), false);

  const healTargets = executeMonkSupportSkill(entries, {
    casterId: 'm1',
    skill: 'monk_heal_single',
    power: 35,
    buffPercent: 0,
    buffDuration: 5,
  });
  assert.deepEqual(
    healTargets.map((t) => t.heroId),
    ['p1']
  );
  assert.deepEqual(paladin.calls, ['flatHeal:35']);
  assert.deepEqual(monk.calls, []);
});
