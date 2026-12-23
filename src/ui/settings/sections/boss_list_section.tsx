import {
  ARMOR_LABELS,
  ARMOR_TYPES,
  DAMAGE_LABELS,
  DAMAGE_TYPES,
} from '../../../shared/damage_matrix';
import {
  BOSS_TIER_ORDER,
  cloneDefaults,
  type RuntimeGameConfig,
} from '../../../shared/runtime_config';
import type { BossKind } from '../../../shared/types';
import { NumberInput, SelectInput, TextInput } from '../settings_inputs';

const ARMOR_OPTIONS = ARMOR_TYPES.map((value) => ({ value, label: ARMOR_LABELS[value] }));
const DAMAGE_OPTIONS = DAMAGE_TYPES.map((value) => ({ value, label: DAMAGE_LABELS[value] }));
const DEFAULT_BOSSES = cloneDefaults().bosses;

interface BossListSectionProps {
  draft: RuntimeGameConfig;
  kinds?: readonly BossKind[];
  onUpdateBoss: (
    kind: BossKind,
    patch: Partial<RuntimeGameConfig['bosses'][BossKind]>
  ) => void;
}

export function BossListSection({
  draft,
  kinds = BOSS_TIER_ORDER,
  onUpdateBoss,
}: BossListSectionProps) {
  if (kinds.length === 0) return null;

  return (
    <div className="grid gap-4 md:grid-cols-2">
      {kinds.map((kind) => {
        const boss = draft.bosses[kind];
        const baseScale = DEFAULT_BOSSES[kind].spriteScale || 1;
        const sizePercent = Math.round((boss.spriteScale / baseScale) * 100);
        const score = boss.maxHp + boss.damage * 10;
        return (
          <div key={kind} className="rounded-lg border border-slate-800 bg-slate-900/70 p-4">
            <div className="mb-3 flex items-center justify-between border-b border-slate-800 pb-2">
              <div>
                <h3 className="font-display text-sm font-semibold text-rose-400">
                  {boss.displayName}
                </h3>
                <span className="font-mono text-[11px] text-slate-400">{kind}</span>
              </div>
              <span className="font-mono text-xs font-semibold text-amber-400 tabular-nums">
                Score: {score}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              <TextInput
                label="Tên Boss"
                value={boss.displayName}
                onChange={(val) => onUpdateBoss(kind, { displayName: val })}
              />
              <SelectInput
                label="Loại giáp (Armor)"
                value={boss.armorType}
                options={ARMOR_OPTIONS}
                onChange={(val) => onUpdateBoss(kind, { armorType: val })}
              />
              <SelectInput
                label="Loại sát thương"
                value={boss.damageType}
                options={DAMAGE_OPTIONS}
                onChange={(val) => onUpdateBoss(kind, { damageType: val })}
              />
              <NumberInput
                label="Máu (HP)"
                value={boss.maxHp}
                min={1}
                onChange={(val) => onUpdateBoss(kind, { maxHp: Math.round(val) })}
              />
              <NumberInput
                label="Sát thương"
                value={boss.damage}
                min={0}
                onChange={(val) => onUpdateBoss(kind, { damage: val })}
              />
              <NumberInput
                label="Tỷ lệ né tránh (%)"
                value={boss.dodgeChancePercent ?? 0}
                step={1}
                min={0}
                onChange={(val) => onUpdateBoss(kind, { dodgeChancePercent: Math.max(0, Math.min(100, val)) })}
              />
              <NumberInput
                label="Tốc độ di chuyển"
                value={boss.speed}
                min={1}
                onChange={(val) => onUpdateBoss(kind, { speed: val })}
              />
              <NumberInput
                label="Chu kỳ đánh (s)"
                value={boss.attackInterval}
                step={0.1}
                min={0.2}
                onChange={(val) => onUpdateBoss(kind, { attackInterval: val })}
              />
              <NumberInput
                label="Bán kính Hitbox"
                value={boss.radius}
                min={4}
                onChange={(val) => onUpdateBoss(kind, { radius: val })}
              />
              <NumberInput
                label="Chiều cao Hitbox"
                value={boss.hitboxHeight ?? 40}
                min={8}
                onChange={(val) => onUpdateBoss(kind, { hitboxHeight: val })}
              />
              <NumberInput
                label="Kích cỡ (%)"
                value={sizePercent}
                step={5}
                min={25}
                onChange={(val) =>
                  onUpdateBoss(kind, {
                    spriteScale: Math.round(baseScale * (Math.max(25, val) / 100) * 10000) / 10000,
                  })
                }
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}
