import type { SavedHeroState } from '../../../shared/save_types';
import type { PlayerActionState } from '../../../shared/types';
import type { HeroActorState } from './player_snapshot';
import { clearCooldownMap } from './hero_base_ops';

export function restoreHeroActorSaveState(
  s: HeroActorState,
  data: SavedHeroState,
  enterState: (next: PlayerActionState, force?: boolean) => void,
  emitState: () => void
): void {
  s.level = Math.max(1, Math.round(data.level));
  s.exp = Math.max(0, Math.round(data.exp));
  s.expToNextLevel = Math.max(10, Math.round(data.expToNextLevel));
  s.maxHp = Math.max(1, Math.round(data.maxHp));
  s.maxShield = Math.max(1, Math.round(data.maxShield));
  s.hp = Math.max(0, Math.min(s.maxHp, Math.round(data.hp)));
  s.shield = Math.max(0, Math.min(s.maxShield, Math.round(data.shield)));
  if (s.usesAmmo) {
    s.maxAmmo = Math.max(1, Math.round(data.maxAmmo));
    s.ammo = Math.max(0, Math.min(s.maxAmmo, Math.round(data.ammo)));
    s.reloadRemaining = 0;
  }
  s.reviveTotal = Math.max(0, data.reviveTotal);
  s.reviveRemaining = s.hp <= 0 ? Math.max(0, data.reviveRemaining) : 0;
  s.personalPassives = { ...data.personalPassives };
  s.skillLevels = { ...data.skillLevels };
  s.disabledSkills = new Set(data.disabledSkills);
  s.allSkillsUnlocked = Boolean(data.allSkillsUnlocked);
  s.buffs.reset();
  clearCooldownMap(s.cooldowns);
  s.lockedFrame = null;
  s.vy = 0;
  s.y = s.groundY;
  enterState(s.hp <= 0 ? 'death' : 'idle', true);
  emitState();
}
