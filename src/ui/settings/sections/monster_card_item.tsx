import {
  ARMOR_LABELS,
  ARMOR_TYPES,
  DAMAGE_LABELS,
  DAMAGE_TYPES,
} from '../../../shared/damage_matrix';
import {
  cloneDefaults,
  computeMonsterHpForTier,
  getMonsterTier,
  type RuntimeGameConfig,
} from '../../../shared/runtime_config';
import type { RegularEnemyKind } from '../../../shared/types';
import { NumberInput, SelectInput, TextInput } from '../settings_inputs';
import { MonsterSkillFields } from './monster_skill_fields';

const ARMOR_OPTIONS = ARMOR_TYPES.map((value) => ({ value, label: ARMOR_LABELS[value] }));
const DAMAGE_OPTIONS = DAMAGE_TYPES.map((value) => ({ value, label: DAMAGE_LABELS[value] }));
const DEFAULT_MONSTERS = cloneDefaults().monsters;

interface MonsterCardItemProps {
  kind: RegularEnemyKind;
  monster: RuntimeGameConfig['monsters'][RegularEnemyKind];
  scaling: RuntimeGameConfig['scaling'];
  onUpdateMonster: (
    kind: RegularEnemyKind,
    patch: Partial<RuntimeGameConfig['monsters'][RegularEnemyKind]>
  ) => void;
  onChangeTier: (kind: RegularEnemyKind, tier: number) => void;
  onResetHpToTier: (kind: RegularEnemyKind) => void;
}

export function MonsterCardItem({
  kind,
  monster,
  scaling,
  onUpdateMonster,
  onChangeTier,
  onResetHpToTier,
}: MonsterCardItemProps) {
  const maxTiers = Math.max(1, Math.round(scaling.maxMonsterTiers ?? 20));
  const tier = getMonsterTier(monster, kind, maxTiers);
  const tierHp = computeMonsterHpForTier(tier, scaling.monsterBaseHp, scaling.monsterTierGrowthPercent);
  const baseScale = DEFAULT_MONSTERS[kind].spriteScale || 1;
  const sizePercent = Math.round((monster.spriteScale / baseScale) * 100);
  const score = monster.maxHp + monster.damage * 10;
  const tierOptions = Array.from({ length: maxTiers }, (_, idx) => {
    const t = idx + 1;
    return { value: String(t), label: `Tier ${t} (Map ${t}+)` };
  });

  return (
    <div className="rounded-lg border border-slate-800 bg-slate-900/70 p-4">
      <div className="mb-3 flex items-center justify-between border-b border-slate-800 pb-2">
        <div className="flex items-center gap-2">
          <span className="rounded border border-amber-500/40 bg-amber-500/15 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-amber-300">
            T{tier}
          </span>
          <div>
            <h3 className="font-display text-sm font-semibold text-slate-100">{monster.displayName}</h3>
            <span className="font-mono text-[11px] text-slate-400">{kind}</span>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {monster.manualMaxHp && (
            <button
              type="button"
              onClick={() => onResetHpToTier(kind)}
              title="Máu đang sửa tay (không tự đổi theo Base). Nhấn để đặt lại theo Tier."
              className="rounded border border-sky-500/40 bg-sky-500/10 px-2 py-0.5 text-[10px] font-semibold text-sky-300 transition hover:bg-sky-500/20"
            >
              Sửa tay · Theo T{tier} ({tierHp})
            </button>
          )}
          <span className="font-mono text-xs font-semibold text-amber-400 tabular-nums">
            Score: {score}
          </span>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <TextInput label="Tên quái" value={monster.displayName} onChange={(val) => onUpdateMonster(kind, { displayName: val })} />
        <SelectInput label="Tier xuất hiện" value={String(tier)} options={tierOptions} onChange={(val) => onChangeTier(kind, Number(val))} />
        <SelectInput label="Loại giáp (Armor)" value={monster.armorType} options={ARMOR_OPTIONS} onChange={(val) => onUpdateMonster(kind, { armorType: val })} />
        <SelectInput label="Loại sát thương" value={monster.damageType} options={DAMAGE_OPTIONS} onChange={(val) => onUpdateMonster(kind, { damageType: val })} />
        <NumberInput label={monster.manualMaxHp ? 'Máu (HP · Sửa tay)' : 'Máu (HP · Theo Tier)'} value={monster.maxHp} min={1} onChange={(val) => onUpdateMonster(kind, { maxHp: Math.max(1, Math.round(val)), manualMaxHp: true })} />
        <NumberInput label="Sát thương" value={monster.damage} min={0} onChange={(val) => onUpdateMonster(kind, { damage: val })} />
        <NumberInput label="Tỷ lệ né tránh (%)" value={monster.dodgeChancePercent ?? 0} step={1} min={0} onChange={(val) => onUpdateMonster(kind, { dodgeChancePercent: Math.max(0, Math.min(100, val)) })} />
        <NumberInput label="Tốc độ chạy" value={monster.speed} min={1} onChange={(val) => onUpdateMonster(kind, { speed: val })} />
        <NumberInput label="Chu kỳ đánh (s)" value={monster.attackInterval} step={0.1} min={0.2} onChange={(val) => onUpdateMonster(kind, { attackInterval: val })} />
        <NumberInput label="Bán kính Hitbox" value={monster.radius} min={2} onChange={(val) => onUpdateMonster(kind, { radius: val })} />
        <NumberInput
          label="Kích cỡ (%)"
          value={sizePercent}
          step={5}
          min={25}
          onChange={(val) =>
            onUpdateMonster(kind, {
              spriteScale: Math.round(baseScale * (Math.max(25, val) / 100) * 10000) / 10000,
            })
          }
        />
        <NumberInput label="Độ cao bay" value={monster.hoverHeight ?? 0} min={0} onChange={(val) => onUpdateMonster(kind, { hoverHeight: val })} />
        {(typeof monster.attackRangeX === 'number' ||
          kind === 'monkey_thrower' ||
          kind === 'cat_shot' ||
          kind === 'dragon_baby' ||
          kind === 'crossbow' ||
          kind === 'mage_enemy' ||
          kind === 'healer') && (
          <>
            <NumberInput label="Tầm bắn / ném" value={monster.attackRangeX ?? 460} min={40} onChange={(val) => onUpdateMonster(kind, { attackRangeX: val })} />
            <NumberInput label="Tốc độ đạn" value={monster.stoneSpeed ?? 430} min={60} onChange={(val) => onUpdateMonster(kind, { stoneSpeed: val })} />
          </>
        )}
        {monster.suicideBomb && (
          <NumberInput
            label="Tầm nhảy ôm bom (px)"
            value={monster.leapDistance ?? 95}
            step={5}
            min={24}
            onChange={(val) => onUpdateMonster(kind, { leapDistance: Math.max(24, Math.round(val)) })}
          />
        )}
        {(kind === 'goblin' || typeof monster.stealthDuration === 'number') && (
          <>
            <NumberInput label="Tàng hình (s)" value={monster.stealthDuration ?? 2.2} step={0.1} min={0} onChange={(val) => onUpdateMonster(kind, { stealthDuration: val })} />
            <NumberInput label="Hồi tàng hình (s)" value={monster.stealthCooldown ?? 4.2} step={0.1} min={0.5} onChange={(val) => onUpdateMonster(kind, { stealthCooldown: val })} />
          </>
        )}
      </div>
      <MonsterSkillFields kind={kind} monster={monster} onUpdateMonster={onUpdateMonster} />
    </div>
  );
}
