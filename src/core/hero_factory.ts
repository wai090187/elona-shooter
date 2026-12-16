import { GunnerPlayer } from '../features/player/gunner';
import { MagePlayer } from '../features/player/mage';
import { MonkPlayer } from '../features/player/monk';
import { PaladinPlayer } from '../features/player/paladin';
import { ArcherPlayer } from '../features/player/player';
import { SwordmanPlayer } from '../features/player/swordman';
import type { CreateHeroParams, HeroController } from '../features/squad/squad_slots';

export function createSquadHero(params: CreateHeroParams): HeroController {
  const { bus, stageWidth, slotId, heroClass, pos, id, monkBridge } = params;
  if (heroClass === 'archer') {
    return new ArcherPlayer(bus, stageWidth, pos.y, pos.x, id, slotId, true);
  }
  if (heroClass === 'gunner') {
    return new GunnerPlayer(bus, stageWidth, pos.y, pos.x, id, slotId);
  }
  if (heroClass === 'swordman') {
    return new SwordmanPlayer(bus, stageWidth, pos.y, pos.x, id, slotId);
  }
  if (heroClass === 'paladin') {
    return new PaladinPlayer(bus, stageWidth, pos.y, pos.x, id, slotId);
  }
  if (heroClass === 'mage') {
    return new MagePlayer(bus, stageWidth, pos.y, pos.x, id, slotId);
  }
  return new MonkPlayer(bus, pos.y, pos.x, monkBridge, id, slotId);
}
