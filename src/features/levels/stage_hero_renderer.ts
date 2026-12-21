import type { ArenaAtlases, GameEngineInstance } from '../../core/engine_types';
import type { HeroSlotId } from '../../shared/types';
import { renderGunnerPlayer } from '../player/gunner_renderer';
import { renderMagePlayer } from '../player/mage_renderer';
import { renderMonkPlayer, type MonkSupportEffect } from '../player/monk_renderer';
import { renderPaladinPlayer } from '../player/paladin_renderer';
import type { PlayerSnapshot } from '../player/player';
import { renderArcherPlayer } from '../player/player_renderer';
import { renderSwordmanPlayer } from '../player/swordman_renderer';

export interface ArenaFrameInput {
  ctx: CanvasRenderingContext2D;
  width: number;
  height: number;
  engine: Pick<GameEngineInstance, 'squad' | 'mercenaries' | 'enemies' | 'bosses' | 'combat' | 'stage'>;
  atlases: ArenaAtlases;
  monkEffects: MonkSupportEffect[];
  positioningSlotId: HeroSlotId | null;
  bossShakeTimer: number;
  bossFlashColor: string;
}

export function renderDeployedHero(
  ctx: CanvasRenderingContext2D,
  atlases: ArenaAtlases,
  snap: PlayerSnapshot,
  isActive: boolean
): void {
  if (snap.heroClass === 'gunner') renderGunnerPlayer(ctx, atlases.gunner, snap, isActive);
  else if (snap.heroClass === 'swordman') renderSwordmanPlayer(ctx, atlases.swordman, snap, isActive);
  else if (snap.heroClass === 'paladin') renderPaladinPlayer(ctx, atlases.paladin, snap, isActive);
  else if (snap.heroClass === 'mage') renderMagePlayer(ctx, atlases.mage, snap, isActive);
  else if (snap.heroClass === 'monk') renderMonkPlayer(ctx, atlases.monk, snap, isActive);
  else renderArcherPlayer(ctx, atlases.archer, snap, isActive);
}
