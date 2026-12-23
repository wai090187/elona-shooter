import type { EventBus } from '../../../shared/event_bus';
import type { DamageType, PlayerActionState, TargetSnapshot } from '../../../shared/types';

export interface StandardHeroEventHandlers {
  heroId: string;
  getIsFocused: () => boolean;
  onAim: (x: number, y: number) => void;
  onAction: (action: PlayerActionState) => void;
  onToggleAutoFire: (enabled: boolean) => void;
  onToggleNoCooldown: (enabled: boolean) => void;
  onTogglePause: (paused: boolean) => void;
  onPreviewClip: (clip: PlayerActionState, frameIndex?: number) => void;
  onTargetsUpdated: (targets: TargetSnapshot[]) => void;
  onBossesUpdated: (targets: TargetSnapshot[]) => void;
  onSettingsUpdated: () => void;
  onJump?: () => void;
  onRevive?: () => void;
  onMoveAxis?: (axisX: -1 | 0 | 1, axisY: -1 | 0 | 1) => void;
  onKillReward?: (score: number) => void;
  onDirectDamage?: (damage: number, damageType: DamageType) => void;
  onTeamFocusUpdated?: (rank: number) => void;
}

export function bindStandardHeroEvents(
  bus: EventBus,
  h: StandardHeroEventHandlers
): Array<() => void> {
  const unsubs: Array<() => void> = [
    bus.on('input:aim', ({ x, y }) => h.onAim(x, y)),
    bus.on('input:action', ({ action, heroId }) => {
      if (heroId && heroId !== h.heroId) return;
      if (!heroId && !h.getIsFocused()) return;
      h.onAction(action);
    }),
    bus.on('input:toggle_auto_fire', ({ enabled }) => h.onToggleAutoFire(enabled)),
    bus.on('input:toggle_no_cooldown', ({ enabled }) => h.onToggleNoCooldown(enabled)),
    bus.on('input:toggle_pause', ({ paused }) => h.onTogglePause(paused)),
    bus.on('input:select_preview_clip', ({ clip, frameIndex }) => {
      if (h.getIsFocused()) h.onPreviewClip(clip, frameIndex);
    }),
    bus.on('level:targets_updated', ({ targets }) => h.onTargetsUpdated(targets)),
    bus.on('level:bosses_updated', ({ targets }) => h.onBossesUpdated(targets)),
    bus.on('settings:updated', () => h.onSettingsUpdated()),
    bus.on('castle:updated', () => h.onSettingsUpdated()),
  ];

  if (h.onRevive) {
    const reviveCb = h.onRevive;
    unsubs.push(bus.on('input:revive', () => reviveCb()));
  }
  if (h.onJump) {
    const jumpCb = h.onJump;
    unsubs.push(bus.on('input:jump', () => {
      if (h.getIsFocused()) jumpCb();
    }));
  }
  if (h.onMoveAxis) {
    const moveCb = h.onMoveAxis;
    unsubs.push(bus.on('input:move', ({ axis, axisY }) => {
      if (h.getIsFocused()) moveCb(axis, axisY ?? 0);
    }));
  }
  if (h.onKillReward) {
    const killCb = h.onKillReward;
    unsubs.push(bus.on('level:target_defeated', ({ score, killerId }) => {
      if (killerId !== h.heroId) return;
      killCb(score);
    }));
  }
  if (h.onDirectDamage) {
    const dmgCb = h.onDirectDamage;
    unsubs.push(bus.on('level:target_attacked_player', ({ damage, damageType }) => {
      dmgCb(damage, damageType ?? 'slash');
    }));
  }
  if (h.onTeamFocusUpdated) {
    const focusCb = h.onTeamFocusUpdated;
    unsubs.push(bus.on('squad:updated', ({ teamPassives }) => focusCb(teamPassives.focus ?? 0)));
  }
  return unsubs;
}
