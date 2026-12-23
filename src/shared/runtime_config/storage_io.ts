import { normalizeRuntimeConfig } from './normalize';
import type { RuntimeGameConfig } from './types';

export function parseImportedRuntimeConfig(jsonText: string): RuntimeGameConfig {
  const parsed: unknown = JSON.parse(jsonText);
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('File JSON không hợp lệ.');
  }
  const obj = parsed as Record<string, unknown>;
  const knownKeys = [
    'archer',
    'gunner',
    'swordman',
    'monk',
    'mage',
    'paladin',
    'passives',
    'projectiles',
    'monsters',
    'bosses',
    'progression',
    'armorMatrix',
  ];
  const hasKnownSection = knownKeys.some(
    (k) => obj[k] && typeof obj[k] === 'object' && !Array.isArray(obj[k])
  );
  if (!hasKnownSection) {
    throw new Error('File JSON không đúng định dạng cấu hình game.');
  }
  return normalizeRuntimeConfig(parsed);
}
