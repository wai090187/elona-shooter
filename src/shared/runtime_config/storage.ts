import { setActiveArmorMatrix } from '../damage_matrix';
import type { EnemyKind, EnemyStats } from '../types';
import {
  CUSTOM_DEFAULT_KEY,
  STORAGE_KEY,
  cloneDefaults,
  normalizeRuntimeConfig,
} from './defaults';
import type { RuntimeGameConfig } from './types';

function readStoredConfig(key: string): RuntimeGameConfig | null {
  if (typeof window === 'undefined' || !window.localStorage) return null;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return null;
    return normalizeRuntimeConfig(JSON.parse(raw));
  } catch {
    return null;
  }
}

function loadInitialConfig(): RuntimeGameConfig {
  return readStoredConfig(STORAGE_KEY) ?? readStoredConfig(CUSTOM_DEFAULT_KEY) ?? cloneDefaults();
}

export const runtimeConfig: RuntimeGameConfig = loadInitialConfig();
setActiveArmorMatrix(runtimeConfig.armorMatrix);

export function getRuntimeConfigSnapshot(): RuntimeGameConfig {
  return JSON.parse(JSON.stringify(runtimeConfig)) as RuntimeGameConfig;
}

export function hasCustomDefaultConfig(): boolean {
  if (typeof window === 'undefined' || !window.localStorage) return false;
  try {
    return window.localStorage.getItem(CUSTOM_DEFAULT_KEY) !== null;
  } catch {
    return false;
  }
}

export function getRuntimeDefaultConfig(): RuntimeGameConfig {
  return readStoredConfig(CUSTOM_DEFAULT_KEY) ?? cloneDefaults();
}

export function getRuntimeUnitStats(kind: EnemyKind): EnemyStats {
  if (kind === 'slime_boss' || kind === 'ghost_blade') {
    return runtimeConfig.bosses[kind];
  }
  return runtimeConfig.monsters[kind];
}

export function applyRuntimeConfig(next: RuntimeGameConfig): void {
  const fresh = normalizeRuntimeConfig(JSON.parse(JSON.stringify(next)));
  runtimeConfig.archer = fresh.archer;
  runtimeConfig.gunner = fresh.gunner;
  runtimeConfig.swordman = fresh.swordman;
  runtimeConfig.monk = fresh.monk;
  runtimeConfig.mage = fresh.mage;
  runtimeConfig.paladin = fresh.paladin;
  runtimeConfig.passives = fresh.passives;
  runtimeConfig.projectiles = fresh.projectiles;
  runtimeConfig.monsters = fresh.monsters;
  runtimeConfig.bosses = fresh.bosses;
  runtimeConfig.progression = fresh.progression;
  runtimeConfig.scaling = fresh.scaling;
  runtimeConfig.armorMatrix = fresh.armorMatrix;
  setActiveArmorMatrix(fresh.armorMatrix);

  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(runtimeConfig));
    } catch {
      // Ignore storage quota errors
    }
  }
}

export function saveAsDefaultRuntimeConfig(next: RuntimeGameConfig): RuntimeGameConfig {
  const normalized = normalizeRuntimeConfig(JSON.parse(JSON.stringify(next)));
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      window.localStorage.setItem(CUSTOM_DEFAULT_KEY, JSON.stringify(normalized));
    } catch {
      // Ignore storage quota errors
    }
  }
  applyRuntimeConfig(normalized);
  return getRuntimeConfigSnapshot();
}

export function resetRuntimeConfigToDefaults(): RuntimeGameConfig {
  const defaults = getRuntimeDefaultConfig();
  applyRuntimeConfig(defaults);
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
  }
  return getRuntimeConfigSnapshot();
}

export function resetRuntimeConfigToFactoryDefaults(): RuntimeGameConfig {
  const factoryDefaults = cloneDefaults();
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      window.localStorage.removeItem(CUSTOM_DEFAULT_KEY);
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
  }
  applyRuntimeConfig(factoryDefaults);
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
  }
  return getRuntimeConfigSnapshot();
}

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
