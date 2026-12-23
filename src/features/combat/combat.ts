import type { EventBus } from '../../shared/event_bus';
import type { TargetSnapshot } from '../../shared/types';
import type { InstantSkillContext } from './combat_instant_skills';
import { createMeleeEffect } from './combat_melee_fx';
import { spawnHeroProjectile } from './combat_projectile_factory';
import { stepHeroProjectiles } from './combat_projectile_updater';
import {
  createEnemyProjectile,
  stepEnemyProjectiles,
} from './combat_enemy_projectile_updater';
import type {
  ActiveEffect,
  ActiveProjectile,
  EnemyProjectile,
} from './combat_types';

export type { ActiveEffect, ActiveProjectile, EnemyProjectile };

export class CombatSystem {
  private readonly bus: EventBus;
  private readonly stageWidth: number;
  private projectiles: ActiveProjectile[] = [];
  private enemyProjectiles: EnemyProjectile[] = [];
  private effects: ActiveEffect[] = [];
  private enemyTargets: TargetSnapshot[] = [];
  private bossTargets: TargetSnapshot[] = [];
  private targets: TargetSnapshot[] = [];
  private nextId = 1;
  private totalFired = 0;
  private paused = false;
  private unsubscribers: Array<() => void> = [];

  constructor(bus: EventBus, stageWidth: number) {
    this.bus = bus;
    this.stageWidth = stageWidth;

    this.unsubscribers.push(
      this.bus.on('player:projectile_spawned', (payload) => {
        spawnHeroProjectile({
          payload,
          stageWidth: this.stageWidth,
          ctx: this.buildSkillContext(),
          pushProjectile: (proj) => this.projectiles.push(proj),
          onProjectileFired: () => {
            this.totalFired++;
            this.bus.emit('combat:projectile_fired_count', { totalFired: this.totalFired });
          },
        });
      }),
      this.bus.on('player:melee_attack', ({ kind, x, y, direction, radius, comboStep }) => {
        const fx = createMeleeEffect(this.nextId++, kind, x, y, direction, radius, comboStep);
        if (fx) this.effects.push(fx);
      }),
      this.bus.on('enemy:projectile_spawned', (payload) => {
        this.enemyProjectiles.push(createEnemyProjectile(this.nextId++, payload));
      }),
      this.bus.on('enemy:boss_attacked', ({ kind, x, y }) => {
        this.effects.push({
          id: this.nextId++,
          type: kind === 'slime_boss' ? 'boss_slime_slam' : 'boss_ghost_slash',
          x: x + (kind === 'slime_boss' ? 32 : 36),
          y: kind === 'slime_boss' ? y - 4 : y - 34,
          direction: 1,
          age: 0,
          lifetime: kind === 'slime_boss' ? 0.65 : 0.6,
        });
      }),
      this.bus.on('level:reset_enemies', () => {
        this.projectiles = [];
        this.enemyProjectiles = [];
        this.effects = [];
      }),
      this.bus.on('level:targets_updated', ({ targets }) => {
        this.enemyTargets = targets;
        this.targets = [...this.enemyTargets, ...this.bossTargets];
      }),
      this.bus.on('level:bosses_updated', ({ targets }) => {
        this.bossTargets = targets;
        this.targets = [...this.enemyTargets, ...this.bossTargets];
      }),
      this.bus.on('input:toggle_pause', ({ paused }) => {
        this.paused = paused;
      })
    );
  }

  private buildSkillContext(): InstantSkillContext {
    return {
      bus: this.bus,
      targets: this.targets,
      allocId: () => this.nextId++,
      pushEffect: (effect) => this.effects.push(effect),
    };
  }

  dispose(): void {
    for (const unsub of this.unsubscribers) unsub();
    this.unsubscribers = [];
  }

  getProjectiles(): readonly ActiveProjectile[] {
    return this.projectiles;
  }

  getEnemyProjectiles(): readonly EnemyProjectile[] {
    return this.enemyProjectiles;
  }

  getEffects(): readonly ActiveEffect[] {
    return this.effects;
  }

  update(dt: number): void {
    if (this.paused) return;

    this.projectiles = stepHeroProjectiles(
      this.buildSkillContext(),
      this.projectiles,
      this.stageWidth,
      dt
    );
    this.enemyProjectiles = stepEnemyProjectiles({
      bus: this.bus,
      enemyProjectiles: this.enemyProjectiles,
      dt,
      allocId: () => this.nextId++,
      pushEffect: (effect) => this.effects.push(effect),
    });
    this.effects = this.effects
      .map((ef) => ({ ...ef, age: ef.age + dt }))
      .filter((ef) => ef.age < ef.lifetime);
  }
}
