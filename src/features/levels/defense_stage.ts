import levelStats from './stats.json';
import type { EventBus } from '../../shared/event_bus';
import type { EnemyKind, ProjectileKind, TargetSnapshot } from '../../shared/types';

export interface DamagePopup {
  id: number;
  x: number;
  y: number;
  text: string;
  color: string;
  age: number;
  lifetime: number;
}

const WAVE_ROTATION: EnemyKind[] = [
  'mouse_pike',
  'goblin',
  'bird',
  'slime',
  'white_bear',
  'monkey_thrower',
  'slime_boss',
  'mouse_pike',
  'bird',
  'ghost_blade',
];

export class DefenseStage {
  private readonly bus: EventBus;
  private popups: DamagePopup[] = [];
  private activeEnemyCount = 0;
  private nextPopupId = 1;
  private spawnTimer = 0.8;
  private spawnCounter = 0;
  private paused = false;
  private unsubscribers: Array<() => void> = [];

  constructor(bus: EventBus) {
    this.bus = bus;

    this.unsubscribers.push(
      this.bus.on('level:targets_updated', ({ targets }) => {
        this.activeEnemyCount = targets.filter((t) => t.alive).length;
      }),
      this.bus.on('combat:projectile_hit', ({ damage, projectileType, x, y }) => {
        this.spawnDamagePopup(damage, projectileType, x, y);
      }),
      this.bus.on('input:toggle_pause', ({ paused }) => {
        this.paused = paused;
      })
    );
  }

  seedInitialWave(): void {
    const initial: Array<{ kind: EnemyKind; x: number; y: number }> = [
      // Flying enemy strictly in upper screen area above the walking corridor
      { kind: 'bird', x: 170, y: this.skyLaneY() },
      // Ground enemies strictly inside the lower 2.5D walking corridor
      { kind: 'mouse_pike', x: 265, y: levelStats.laneTopY + 46 },
      { kind: 'goblin', x: 215, y: levelStats.laneTopY + 86 },
      { kind: 'slime', x: 145, y: levelStats.groundY - 4 },
      { kind: 'slime_boss', x: 56, y: levelStats.laneTopY + 72 },
      { kind: 'ghost_blade', x: 16, y: levelStats.laneBottomY - 42 },
    ];
    for (const e of initial) {
      this.bus.emit('level:spawn_enemy', e);
    }
  }

  dispose(): void {
    for (const unsub of this.unsubscribers) unsub();
    this.unsubscribers = [];
  }

  getPopups(): readonly DamagePopup[] {
    return this.popups;
  }

  resetLane(): void {
    this.popups = [];
    this.spawnCounter = 0;
    this.bus.emit('level:reset_enemies', {});
    this.seedInitialWave();
  }

  private skyLaneY(): number {
    // Upper stone gallery ledge above the walking corridor (completely separated from ground enemies)
    return levelStats.laneTopY - 12;
  }

  private groundLaneY(kind: EnemyKind): number {
    const isBoss = kind === 'slime_boss' || kind === 'ghost_blade';
    const topPad = isBoss ? 62 : 42;
    const bottomPad = isBoss ? 26 : 22;
    const minY = levelStats.laneTopY + topPad;
    const maxY = levelStats.laneBottomY - bottomPad;
    return Math.round(minY + Math.random() * (maxY - minY));
  }

  private spawnDamagePopup(
    damage: number,
    projectileType: ProjectileKind,
    x: number,
    y: number
  ): void {
    const colorMap: Record<ProjectileKind, string> = {
      arrow: '#f8fafc',
      ice_pierce: '#38bdf8',
      ice_rain: '#7dd3fc',
      fire_phoenix: '#fb923c',
      wind_volley: '#4ade80',
      light_beam: '#facc15',
    };

    this.popups.push({
      id: this.nextPopupId++,
      x: x + (Math.random() * 18 - 9),
      y: y - 28,
      text: `-${damage}`,
      color: colorMap[projectileType],
      age: 0,
      lifetime: 0.75,
    });
  }

  update(dt: number, _targets?: readonly TargetSnapshot[]): void {
    if (this.paused) return;

    this.spawnTimer -= dt;
    if (this.spawnTimer <= 0 && this.activeEnemyCount < levelStats.targetDummy.maxActive) {
      const kind = WAVE_ROTATION[this.spawnCounter % WAVE_ROTATION.length];
      this.spawnCounter++;
      const spawnY = kind === 'bird' ? this.skyLaneY() : this.groundLaneY(kind);
      this.bus.emit('level:spawn_enemy', {
        kind,
        x: levelStats.spawnX,
        y: spawnY,
      });
      this.spawnTimer = levelStats.targetDummy.spawnInterval;
    }

    this.popups = this.popups
      .map((p) => ({ ...p, y: p.y - 38 * dt, age: p.age + dt }))
      .filter((p) => p.age < p.lifetime);
  }
}
