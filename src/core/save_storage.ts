import { MAX_SAVE_SLOTS, type SaveSlotEntry } from '../shared/save_types';

export const SAVE_SLOTS_STORAGE_KEY = 'silver_horn_save_slots_v1';
export const LAST_SAVE_SLOT_STORAGE_KEY = 'silver_horn_last_save_slot_v1';

export function isValidSlotId(slotId: number): boolean {
  return Number.isInteger(slotId) && slotId >= 1 && slotId <= MAX_SAVE_SLOTS;
}

function getStorage(): Storage | null {
  try {
    return typeof localStorage !== 'undefined' ? localStorage : null;
  } catch {
    return null;
  }
}

function readSlotMap(): Record<string, SaveSlotEntry> {
  const storage = getStorage();
  if (!storage) return {};
  try {
    const raw = storage.getItem(SAVE_SLOTS_STORAGE_KEY);
    if (!raw) return {};
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    const cleaned: Record<string, SaveSlotEntry> = {};
    for (const [key, value] of Object.entries(parsed as Record<string, unknown>)) {
      const slotId = Number(key);
      if (!isValidSlotId(slotId) || !value || typeof value !== 'object') continue;
      const entry = value as Partial<SaveSlotEntry>;
      if (!entry.data || typeof entry.savedAt !== 'number' || !entry.summary) continue;
      cleaned[String(slotId)] = { ...(entry as SaveSlotEntry), slotId };
    }
    return cleaned;
  } catch {
    return {};
  }
}

function writeSlotMap(map: Record<string, SaveSlotEntry>): boolean {
  const storage = getStorage();
  if (!storage) return false;
  try {
    storage.setItem(SAVE_SLOTS_STORAGE_KEY, JSON.stringify(map));
    return true;
  } catch {
    return false;
  }
}

export function listSaveSlots(): Array<SaveSlotEntry | null> {
  const map = readSlotMap();
  const result: Array<SaveSlotEntry | null> = [];
  for (let slotId = 1; slotId <= MAX_SAVE_SLOTS; slotId++) {
    result.push(map[String(slotId)] ?? null);
  }
  return result;
}

export function readSaveSlot(slotId: number): SaveSlotEntry | null {
  if (!isValidSlotId(slotId)) return null;
  return readSlotMap()[String(slotId)] ?? null;
}

export function writeSaveSlot(entry: SaveSlotEntry): boolean {
  if (!isValidSlotId(entry.slotId)) return false;
  const map = readSlotMap();
  map[String(entry.slotId)] = entry;
  const ok = writeSlotMap(map);
  if (ok) setLastUsedSlotId(entry.slotId);
  return ok;
}

export function deleteSaveSlot(slotId: number): boolean {
  if (!isValidSlotId(slotId)) return false;
  const map = readSlotMap();
  if (!(String(slotId) in map)) return false;
  delete map[String(slotId)];
  return writeSlotMap(map);
}

export function getLastUsedSlotId(): number {
  const storage = getStorage();
  if (!storage) return 1;
  try {
    const raw = Number(storage.getItem(LAST_SAVE_SLOT_STORAGE_KEY));
    return isValidSlotId(raw) ? raw : 1;
  } catch {
    return 1;
  }
}

export function setLastUsedSlotId(slotId: number): void {
  if (!isValidSlotId(slotId)) return;
  const storage = getStorage();
  if (!storage) return;
  try {
    storage.setItem(LAST_SAVE_SLOT_STORAGE_KEY, String(slotId));
  } catch {
    // ignore storage quota errors
  }
}
