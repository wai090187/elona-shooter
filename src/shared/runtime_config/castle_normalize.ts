import type { CastleConfig, CastleUpgradeId } from '../castle_types';
import type { SkillAudioConfig } from './hero_config_types';

export const CASTLE_UPGRADE_IDS: readonly CastleUpgradeId[] = [
  'wall_hp',
  'wall_dr',
  'weapon_slots',
  'wall_repair_phase',
  'merc_max_hired',
  'merc_stats',
  'merc_shop_slots',
  'merc_min_roll',
];

export function createDefaultCastleConfig(): CastleConfig {
  return {
    upgrades: {
      wall_hp: {
        label: 'Máu tối đa Wall',
        description: 'Tăng % máu tối đa của tường thành theo cấp',
        unitLabel: '%',
        stepValue: 10,
        baseCostCopper: 100,
        costStepCopper: 80,
        maxLevel: 10,
      },
      wall_dr: {
        label: 'Giảm sát thương Wall',
        description: 'Giảm % sát thương quái đánh Wall (tối thiểu 1 dame)',
        unitLabel: '%',
        stepValue: 2,
        baseCostCopper: 120,
        costStepCopper: 100,
        maxLevel: 10,
      },
      weapon_slots: {
        label: 'Slot shop vũ khí',
        description: 'Mở thêm slot vũ khí ngẫu nhiên trong shop',
        unitLabel: ' slot',
        stepValue: 1,
        baseCostCopper: 150,
        costStepCopper: 150,
        maxLevel: 10,
      },
      wall_repair_phase: {
        label: 'Tự sửa Wall sau phase',
        description: 'Tự động hồi máu cho Wall mỗi khi qua 1 phase',
        unitLabel: ' HP',
        stepValue: 3,
        baseCostCopper: 90,
        costStepCopper: 70,
        maxLevel: 10,
      },
      merc_max_hired: { label: 'Giới hạn lính đánh thuê', description: 'Tăng số lính đánh thuê tối đa có thể thuê (mặc định 1, tối đa 5)', unitLabel: ' lính', stepValue: 1, baseCostCopper: 140, costStepCopper: 140, maxLevel: 4 },
      merc_stats: { label: 'Chỉ số lính đánh thuê', description: 'Tăng % máu và sát thương cho tất cả lính đánh thuê', unitLabel: '%', stepValue: 5, baseCostCopper: 110, costStepCopper: 90, maxLevel: 10 },
      merc_shop_slots: { label: 'Slot lính trong shop', description: 'Thêm slot lính đánh thuê ngẫu nhiên mỗi khi vào shop', unitLabel: ' slot', stepValue: 1, baseCostCopper: 130, costStepCopper: 120, maxLevel: 10 },
      merc_min_roll: { label: 'Giảm tỷ lệ lính cấp thấp', description: 'Tăng sàn random chỉ số lính trong shop (+2% mỗi cấp, VD: -50% → -48%)', unitLabel: '%', stepValue: 2, baseCostCopper: 120, costStepCopper: 100, maxLevel: 10 },
    },
    repairCostPerHp: 5,
    baseWeaponSlots: 2,
    armorShopSlots: 2,
    weaponPriceCopper: 120,
    armorPriceCopper: 120,
    weaponRollMinPercent: -30,
    weaponRollMaxPercent: 30,
    armorRollMinPercent: -30,
    armorRollMaxPercent: 30,
    armorDrMinPercent: 1,
    armorDrMaxPercent: 20,
    victoryAudio: { volumePercent: 100 },
  };
}

export function normalizeAudioConfig(raw: unknown): SkillAudioConfig {
  const obj = raw && typeof raw === 'object' && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {};
  const rawVol = typeof obj.volumePercent === 'number' && Number.isFinite(obj.volumePercent) ? obj.volumePercent : 100;
  const out: SkillAudioConfig = { volumePercent: Math.max(0, Math.min(200, Math.round(rawVol))) };
  if (typeof obj.customAudioId === 'string' && obj.customAudioId.trim()) out.customAudioId = obj.customAudioId.trim();
  if (typeof obj.customAudioName === 'string' && obj.customAudioName.trim()) out.customAudioName = obj.customAudioName.trim();
  if (typeof obj.durationSec === 'number' && Number.isFinite(obj.durationSec) && obj.durationSec > 0) {
    out.durationSec = Math.round(obj.durationSec * 1000) / 1000;
  }
  if (typeof obj.trimStartSec === 'number' && Number.isFinite(obj.trimStartSec) && obj.trimStartSec >= 0) {
    out.trimStartSec = Math.round(obj.trimStartSec * 1000) / 1000;
  }
  if (typeof obj.trimEndSec === 'number' && Number.isFinite(obj.trimEndSec) && obj.trimEndSec > 0) {
    out.trimEndSec = Math.round(obj.trimEndSec * 1000) / 1000;
  }
  if (typeof out.trimStartSec === 'number' && typeof out.trimEndSec === 'number' && out.trimEndSec <= out.trimStartSec) {
    delete out.trimStartSec;
    delete out.trimEndSec;
  }
  return out;
}

export function normalizeCastleConfig(castle: CastleConfig, srcCastle: unknown): void {
  const obj = srcCastle && typeof srcCastle === 'object' && !Array.isArray(srcCastle)
    ? (srcCastle as Record<string, unknown>)
    : undefined;
  for (const id of CASTLE_UPGRADE_IDS) {
    const u = castle.upgrades[id];
    u.stepValue = Math.max(0, Number.isFinite(u.stepValue) ? u.stepValue : 0);
    u.baseCostCopper = Math.max(0, Math.round(u.baseCostCopper ?? 0));
    u.costStepCopper = Math.max(0, Math.round(u.costStepCopper ?? 0));
    u.maxLevel = Math.max(1, Math.min(50, Math.round(u.maxLevel ?? 10)));
  }
  castle.repairCostPerHp = Math.max(0, Number.isFinite(castle.repairCostPerHp) ? castle.repairCostPerHp : 5);
  castle.baseWeaponSlots = Math.max(1, Math.min(12, Math.round(castle.baseWeaponSlots ?? 2)));
  castle.armorShopSlots = Math.max(1, Math.min(12, Math.round(castle.armorShopSlots ?? 2)));
  castle.weaponPriceCopper = Math.max(0, Math.round(castle.weaponPriceCopper ?? 120));
  castle.armorPriceCopper = Math.max(0, Math.round(castle.armorPriceCopper ?? 120));
  castle.weaponRollMinPercent = Math.max(-90, Math.min(0, Math.round(castle.weaponRollMinPercent ?? -30)));
  castle.weaponRollMaxPercent = Math.max(castle.weaponRollMinPercent, Math.min(200, Math.round(castle.weaponRollMaxPercent ?? 30)));
  castle.armorRollMinPercent = Math.max(-90, Math.min(0, Math.round(castle.armorRollMinPercent ?? -30)));
  castle.armorRollMaxPercent = Math.max(castle.armorRollMinPercent, Math.min(200, Math.round(castle.armorRollMaxPercent ?? 30)));
  castle.armorDrMinPercent = Math.max(0, Math.min(80, Math.round(castle.armorDrMinPercent ?? 1)));
  castle.armorDrMaxPercent = Math.max(castle.armorDrMinPercent, Math.min(90, Math.round(castle.armorDrMaxPercent ?? 20)));
  castle.victoryAudio = normalizeAudioConfig(obj?.victoryAudio ?? castle.victoryAudio);
}
