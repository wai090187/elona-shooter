import {
  ARMOR_LABELS,
  ARMOR_TYPES,
  DAMAGE_LABELS,
  DAMAGE_TYPES,
} from '../../../shared/damage_matrix';
import { MONSTER_TIER_ORDER, type RuntimeGameConfig } from '../../../shared/runtime_config';
import type { RegularEnemyKind } from '../../../shared/types';
import { NumberInput, SelectInput, TextInput } from '../settings_inputs';

const ARMOR_OPTIONS = ARMOR_TYPES.map((value) => ({ value, label: ARMOR_LABELS[value] }));
const DAMAGE_OPTIONS = DAMAGE_TYPES.map((value) => ({ value, label: DAMAGE_LABELS[value] }));

interface MonsterListSectionProps {
  draft: RuntimeGameConfig;
  kinds?: readonly RegularEnemyKind[];
  onUpdateMonster: (
    kind: RegularEnemyKind,
    patch: Partial<RuntimeGameConfig['monsters'][RegularEnemyKind]>
  ) => void;
}

export function MonsterListSection({
  draft,
  kinds = MONSTER_TIER_ORDER,
  onUpdateMonster,
}: MonsterListSectionProps) {
  if (kinds.length === 0) return null;

  return (
    <div className="grid gap-4 md:grid-cols-2">
      {kinds.map((kind) => {
        const monster = draft.monsters[kind];
        const score = monster.maxHp + monster.damage * 10;
        return (
          <div key={kind} className="rounded-lg border border-slate-800 bg-slate-900/70 p-4">
            <div className="mb-3 flex items-center justify-between border-b border-slate-800 pb-2">
              <div>
                <h3 className="font-display text-sm font-semibold text-slate-100">
                  {monster.displayName}
                </h3>
                <span className="font-mono text-[11px] text-slate-400">{kind}</span>
              </div>
              <span className="font-mono text-xs font-semibold text-amber-400 tabular-nums">
                Score: {score}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              <TextInput
                label="Tên quái"
                value={monster.displayName}
                onChange={(val) => onUpdateMonster(kind, { displayName: val })}
              />
              <SelectInput
                label="Loại giáp (Armor)"
                value={monster.armorType}
                options={ARMOR_OPTIONS}
                onChange={(val) => onUpdateMonster(kind, { armorType: val })}
              />
              <SelectInput
                label="Loại sát thương"
                value={monster.damageType}
                options={DAMAGE_OPTIONS}
                onChange={(val) => onUpdateMonster(kind, { damageType: val })}
              />
              <NumberInput
                label="Máu (HP)"
                value={monster.maxHp}
                min={1}
                onChange={(val) => onUpdateMonster(kind, { maxHp: Math.round(val) })}
              />
              <NumberInput
                label="Sát thương"
                value={monster.damage}
                min={0}
                onChange={(val) => onUpdateMonster(kind, { damage: val })}
              />
              <NumberInput
                label="Tốc độ chạy"
                value={monster.speed}
                min={1}
                onChange={(val) => onUpdateMonster(kind, { speed: val })}
              />
              <NumberInput
                label="Chu kỳ đánh (s)"
                value={monster.attackInterval}
                step={0.1}
                min={0.2}
                onChange={(val) => onUpdateMonster(kind, { attackInterval: val })}
              />
              <NumberInput
                label="Bán kính Hitbox"
                value={monster.radius}
                min={2}
                onChange={(val) => onUpdateMonster(kind, { radius: val })}
              />
              <NumberInput
                label="Độ cao bay"
                value={monster.hoverHeight ?? 0}
                min={0}
                onChange={(val) => onUpdateMonster(kind, { hoverHeight: val })}
              />
              {kind === 'monkey_thrower' && (
                <>
                  <NumberInput
                    label="Tầm ném đá"
                    value={monster.attackRangeX ?? 460}
                    min={40}
                    onChange={(val) => onUpdateMonster(kind, { attackRangeX: val })}
                  />
                  <NumberInput
                    label="Tốc độ đá ném"
                    value={monster.stoneSpeed ?? 430}
                    min={60}
                    onChange={(val) => onUpdateMonster(kind, { stoneSpeed: val })}
                  />
                </>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
