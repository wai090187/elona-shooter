import levelStats from './stats.json';
import type { EventBus } from '../../shared/event_bus';
import type { ProjectileKind } from '../../shared/types';
import { breakdownCurrency, computeDropCopper, formatCurrencyDrop, resolveHeroDropChance } from './stage_rewards';

export function bindDefenseStageEvents(
  bus: EventBus,
  hooks: {
    setEnemyCount: (n: number) => void;
    setBossCount: (n: number) => void;
    startMap: (mapNumber: number) => void;
    setCoinMultiplier: (n: number) => void;
    getCoinMultiplier: () => number;
    addCopper: (delta: number) => number;
    onEnemyDefeated: () => void;
    setPaused: (paused: boolean) => void;
    spawnTextPopup: (x: number, y: number, text: string, color: string, isCrit?: boolean, lifetime?: number) => void;
    spawnDamagePopup: (damage: number, projectileType: ProjectileKind, x: number, y: number, isWeakSpot?: boolean) => void;
    emitStageProgress: () => void;
  }
): Array<() => void> {
  return [
    bus.on('level:targets_updated', ({ targets }) => hooks.setEnemyCount(targets.filter((t) => t.alive).length)),
    bus.on('level:bosses_updated', ({ targets }) => hooks.setBossCount(targets.filter((t) => t.alive).length)),
    bus.on('level:set_map', ({ mapNumber }) => hooks.startMap(mapNumber)),
    bus.on('squad:updated', ({ coinMultiplier }) => hooks.setCoinMultiplier(Math.max(1, coinMultiplier))),
    bus.on('economy:add_copper', ({ amount, reason, x, y }) => {
      const next = hooks.addCopper(amount);
      bus.emit('economy:currency_updated', breakdownCurrency(next));
      if (amount > 0 && reason && typeof x === 'number' && typeof y === 'number') {
        hooks.spawnTextPopup(x, y, `${reason} +${amount}Đ`, '#38bdf8', false, 0.85);
      }
    }),
    bus.on('level:target_defeated', ({ score, killerId, x, y }) => {
      hooks.onEnemyDefeated();
      if (score > 0 && Math.random() < resolveHeroDropChance(killerId)) {
        const dropCopper = Math.max(1, Math.ceil(computeDropCopper(score) * hooks.getCoinMultiplier()));
        const next = hooks.addCopper(dropCopper);
        bus.emit('economy:currency_updated', breakdownCurrency(next));
        hooks.spawnTextPopup(x, y - 46, formatCurrencyDrop(dropCopper), '#fbbf24', true, 1.15);
      }
      hooks.emitStageProgress();
    }),
    bus.on('player:leveled_up', ({ level, x, y }) => {
      hooks.spawnTextPopup(
        x ?? levelStats.playerSpawnX,
        (y ?? levelStats.playerSpawnY) - 96,
        `LEVEL UP! Lv.${level}`,
        '#4ade80',
        true,
        1.35
      );
    }),
    bus.on('combat:projectile_hit', ({ damage, projectileType, x, y, isCrit, isWeakSpot }) => {
      if (damage > 0) hooks.spawnDamagePopup(damage, projectileType, x, y, Boolean(isCrit || isWeakSpot));
    }),
    bus.on('monk:support_cast', ({ skill, targets }) => {
      const color =
        skill === 'monk_revive'
          ? '#fde047'
          : skill === 'monk_shield_single'
          ? '#38bdf8'
          : skill === 'monk_buff_damage'
          ? '#f97316'
          : '#4ade80';
      for (const t of targets) {
        hooks.spawnTextPopup(
          t.x,
          t.y - 72,
          t.label,
          color,
          skill === 'monk_buff_damage' || skill === 'monk_revive',
          skill === 'monk_revive' ? 1.35 : 1.0
        );
      }
    }),
    bus.on('monk:heal_tick', ({ x, y, amount }) => hooks.spawnTextPopup(x, y - 68, `+${amount} HP`, '#4ade80', false, 0.78)),
    bus.on('combat:dot_tick', ({ x, y, damage }) => hooks.spawnTextPopup(x, y, `-${damage}`, '#fb923c', false, 0.65)),
    bus.on('level:castle_damaged', ({ damage, x, y }) => hooks.spawnTextPopup(x, y, `-${damage} Castle`, '#f43f5e', true, 0.95)),
    bus.on('level:castle_blocked', ({ x, y }) => hooks.spawnTextPopup(x, y, 'BLOCK!', '#38bdf8', true, 0.85)),
    bus.on('combat:dodged', ({ x, y, isHero }) => hooks.spawnTextPopup(x, y, 'NÉ!', isHero ? '#38bdf8' : '#cbd5e1', isHero, 0.78)),
    bus.on('combat:wall_reflected', ({ x, y, damage }) => hooks.spawnTextPopup(x, y, `-${damage} Phản`, '#c084fc', false, 0.75)),
    bus.on('enemy:healed', ({ x, y, amount }) => hooks.spawnTextPopup(x, y, `+${amount} HP`, '#4ade80', false, 0.8)),
    bus.on('squad:auto_skill_picked', ({ x, y, label, nextLevel }) =>
      hooks.spawnTextPopup(x, y - 74, `+${label} Lv.${nextLevel}`, '#34d399', true, 1.35)
    ),
    bus.on('squad:hero_unlocked', ({ displayName, slotLabel }) => {
      hooks.spawnTextPopup(
        levelStats.width * 0.45,
        levelStats.laneTopY - 76,
        `MỞ KHÓA: ${displayName} -> ${slotLabel}`,
        '#fde047',
        true,
        2.2
      );
    }),
    bus.on('castle:continue_next_map', ({ nextMapNumber }) => hooks.startMap(nextMapNumber)),
    bus.on('castle:repaired', ({ amount, cost }) => {
      if (amount > 0) {
        hooks.spawnTextPopup(levelStats.barricadeX - 8, levelStats.groundY - 92, `+${amount} HP Wall${cost > 0 ? '' : ' (Auto)'}`, '#34d399', cost > 0, 1.05);
      }
    }),
    bus.on('mercenary:notice', ({ text, color, x, y }) => {
      hooks.spawnTextPopup(x ?? levelStats.width * 0.45, y ?? levelStats.laneTopY - 62, text, color, true, 1.4);
    }),
    bus.on('input:toggle_pause', ({ paused }) => hooks.setPaused(paused)),
  ];
}
