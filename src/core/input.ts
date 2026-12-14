import type { EventBus } from '../shared/event_bus';
import type { HeroClass, PlayerActionState } from '../shared/types';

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

    const archerActions: Record<string, PlayerActionState> = {
      KeyJ: 'shoot',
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

    const swordmanActions: Record<string, PlayerActionState> = {
      KeyJ: 'shoot',
      Digit1: 'sword_fire',
      Digit2: 'sword_tornado',
      Digit3: 'sword_lightning',
      Digit4: 'sword_wave',
      Digit5: 'sword_pillar',
      KeyH: 'hurt',
      KeyK: 'death',
    };

    const monkActions: Record<string, PlayerActionState> = {
      KeyJ: 'monk_heal_single',
      Digit1: 'monk_heal_single',
      Digit2: 'monk_shield_single',
      Digit3: 'monk_buff_damage',
      Digit4: 'monk_heal_all',
      KeyH: 'hurt',
      KeyK: 'death',
    };

    const mageActions: Record<string, PlayerActionState> = {
      KeyJ: 'shoot',
      Digit1: 'mage_beam',
      Digit2: 'mage_lightning_chain',
      Digit3: 'mage_frozen',
      Digit4: 'mage_flame',
      Digit5: 'mage_lightning_strike',
      KeyH: 'hurt',
      KeyK: 'death',
    };

    const paladinActions: Record<string, PlayerActionState> = {
      KeyJ: 'shoot',
      Digit1: 'pala_earth_wave',
      Digit2: 'pala_shield',
      Digit3: 'pala_shield_bash',
      Digit4: 'pala_holy_jump',
      Digit5: 'pala_immortal',
      KeyH: 'hurt',
      KeyK: 'death',
    };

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

    const actionMap =
      this.activeHeroClass === 'gunner'
        ? gunnerActions
        : this.activeHeroClass === 'swordman'
        ? swordmanActions
        : this.activeHeroClass === 'paladin'
        ? paladinActions
        : this.activeHeroClass === 'monk'
        ? monkActions
        : this.activeHeroClass === 'mage'
        ? mageActions
        : archerActions;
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
