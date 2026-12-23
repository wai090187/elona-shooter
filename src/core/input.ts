import type { EventBus } from '../shared/event_bus';
import type { HeroClass, PlayerActionState } from '../shared/types';
import { HERO_KEY_BINDINGS } from './input_bindings';

export class InputController {
  private readonly bus: EventBus;
  private readonly heldKeys = new Set<string>();
  private lastMoveAxis: -1 | 0 | 1 = 0;
  private lastMoveAxisY: -1 | 0 | 1 = 0;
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

    const isMeleeMovable =
      this.activeHeroClass === 'swordman' || this.activeHeroClass === 'paladin';

    if (
      code === 'Space' ||
      (!isMeleeMovable &&
        this.activeHeroClass !== 'monk' &&
        (code === 'KeyW' || code === 'ArrowUp'))
    ) {
      event.preventDefault();
      this.bus.emit('input:jump', {});
      return;
    }

    if (
      isMeleeMovable &&
      (code === 'KeyW' || code === 'KeyS' || code === 'ArrowUp' || code === 'ArrowDown')
    ) {
      event.preventDefault();
      return;
    }

    if (code === 'KeyR') {
      this.bus.emit('input:revive', {});
      return;
    }

    const mapped = HERO_KEY_BINDINGS[this.activeHeroClass][code];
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
    const up = this.heldKeys.has('KeyW') || this.heldKeys.has('ArrowUp');
    const down = this.heldKeys.has('KeyS') || this.heldKeys.has('ArrowDown');
    const axis: -1 | 0 | 1 = left && !right ? -1 : right && !left ? 1 : 0;
    const axisY: -1 | 0 | 1 = up && !down ? -1 : down && !up ? 1 : 0;
    if (axis !== this.lastMoveAxis || axisY !== this.lastMoveAxisY) {
      this.lastMoveAxis = axis;
      this.lastMoveAxisY = axisY;
      this.bus.emit('input:move', { axis, axisY });
    }
  }
}
