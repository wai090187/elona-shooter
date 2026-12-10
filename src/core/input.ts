import type { EventBus } from '../shared/event_bus';
import type { HeroClass, PlayerActionState } from '../shared/types';

export class InputController {
  private readonly bus: EventBus;
  private readonly heldKeys = new Set<string>();
  private lastMoveAxis: -1 | 0 | 1 = 0;
  private activeHeroClass: HeroClass = 'archer';
  private unsubSquad: (() => void) | null = null;
  private attached = false;

  constructor(bus: EventBus) {
    this.bus = bus;
  }

  attach(): void {
    if (this.attached) return;
    this.attached = true;
    this.unsubSquad = this.bus.on('squad:updated', ({ heroes, activeHeroId }) => {
      const focused = heroes.find((h) => h.id === activeHeroId);
      if (focused) {
        this.activeHeroClass = focused.heroClass;
      }
    });
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
  }

  detach(): void {
    if (!this.attached) return;
    this.attached = false;
    this.unsubSquad?.();
    this.unsubSquad = null;
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    this.heldKeys.clear();
  }

  triggerAction(action: PlayerActionState): void {
    this.bus.emit('input:action', { action });
  }

  private handleKeyDown = (event: KeyboardEvent): void => {
    const tag = (event.target as HTMLElement | null)?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

    const code = event.code;
    this.heldKeys.add(code);
    this.syncMoveAxis();

    if (event.repeat) return;

    const archerActions: Record<string, PlayerActionState> = {
      KeyJ: 'shoot',
      KeyQ: 'quick_shot',
      Digit1: 'skill_ice_pierce',
      Digit2: 'skill_ice_rain',
      Digit3: 'skill_fire_phoenix',
      Digit4: 'skill_wind_volley',
      Digit5: 'skill_light_beam',
      KeyH: 'hurt',
      KeyK: 'death',
    };

    const gunnerActions: Record<string, PlayerActionState> = {
      KeyJ: 'shoot',
      Digit1: 'gun_pierce_recoil',
      Digit2: 'gun_bazooka',
      Digit3: 'gun_shotgun',
      Digit4: 'gun_flamethrower',
      Digit5: 'gun_grenade_trio',
      KeyH: 'hurt',
      KeyK: 'death',
    };

    if (code === 'Space' || code === 'KeyW' || code === 'ArrowUp') {
      event.preventDefault();
      this.bus.emit('input:jump', {});
      return;
    }

    if (code === 'KeyR') {
      this.bus.emit('input:revive', {});
      return;
    }

    const actionMap = this.activeHeroClass === 'gunner' ? gunnerActions : archerActions;
    const mapped = actionMap[code];
    if (mapped) {
      event.preventDefault();
      this.bus.emit('input:action', { action: mapped });
    }
  };

  private handleKeyUp = (event: KeyboardEvent): void => {
    this.heldKeys.delete(event.code);
    this.syncMoveAxis();
  };

  private syncMoveAxis(): void {
    const left = this.heldKeys.has('KeyA') || this.heldKeys.has('ArrowLeft');
    const right = this.heldKeys.has('KeyD') || this.heldKeys.has('ArrowRight');
    const axis: -1 | 0 | 1 = left && !right ? -1 : right && !left ? 1 : 0;
    if (axis !== this.lastMoveAxis) {
      this.lastMoveAxis = axis;
      this.bus.emit('input:move', { axis });
    }
  }
}
