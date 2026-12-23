import type { TargetSnapshot } from '../../../shared/types';

export function isAirborneEnemy(target: TargetSnapshot): boolean {
  return target.hoverHeight >= 60 || target.kind === 'bird' || target.kind === 'bird_big';
}
