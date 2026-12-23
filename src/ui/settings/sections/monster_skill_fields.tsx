import type { RuntimeGameConfig } from '../../../shared/runtime_config';
import type { RegularEnemyKind } from '../../../shared/types';
import { NumberInput } from '../settings_inputs';
import { ToggleInput } from '../settings_select_inputs';

interface MonsterSkillFieldsProps {
  kind: RegularEnemyKind;
  monster: RuntimeGameConfig['monsters'][RegularEnemyKind];
  onUpdateMonster: (
    kind: RegularEnemyKind,
    patch: Partial<RuntimeGameConfig['monsters'][RegularEnemyKind]>
  ) => void;
}

export function MonsterSkillFields({ kind, monster, onUpdateMonster }: MonsterSkillFieldsProps) {
  const hasAny =
    kind === 'healer' || kind === 'spear_light' || kind === 'mini_swordman' ||
    kind === 'crossbow' || kind === 'mace' || kind === 'assassin' ||
    kind === 'mage_enemy' || kind === 'strong_spear' || kind === 'horseman' ||
    kind === 'cavalier' || typeof monster.skillEveryAttacks === 'number';
  if (!hasAny) return null;

  return (
    <div className="mt-3 border-t border-slate-800/80 pt-3">
      <div className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-amber-300/90">
        Thông số Skill Quái
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {(kind === 'healer' || typeof monster.healInterval === 'number') && (
          <>
            <NumberInput label="Chu kỳ hồi máu (s)" value={monster.healInterval ?? 3} step={0.1} min={0.5} onChange={(v) => onUpdateMonster(kind, { healInterval: v })} />
            <NumberInput label="Lượng máu hồi" value={monster.healAmount ?? 18} min={1} onChange={(v) => onUpdateMonster(kind, { healAmount: Math.round(v) })} />
          </>
        )}
        {(kind === 'spear_light' || typeof monster.pierceHeroes === 'number') && (
          <NumberInput label="Số hero xuyên" value={monster.pierceHeroes ?? 2} min={1} onChange={(v) => onUpdateMonster(kind, { pierceHeroes: Math.max(1, Math.round(v)) })} />
        )}
        {(kind === 'mini_swordman' || typeof monster.meleeReflectPercent === 'number') && (
          <NumberInput label="Phản dame cận chiến (%)" value={monster.meleeReflectPercent ?? 30} step={5} min={0} onChange={(v) => onUpdateMonster(kind, { meleeReflectPercent: Math.max(0, Math.min(200, v)) })} />
        )}
        {kind === 'crossbow' && (
          <div className="flex items-end">
            <ToggleInput label="Xuyên giáp nặng" checked={Boolean(monster.ignoresHeavyArmor ?? true)} onChange={(v) => onUpdateMonster(kind, { ignoresHeavyArmor: v })} />
          </div>
        )}
        {(kind === 'crossbow' || kind === 'mace' || kind === 'mage_enemy' || kind === 'cavalier' || typeof monster.skillEveryAttacks === 'number') && (
          <NumberInput label="Ra skill mỗi (đòn)" value={monster.skillEveryAttacks ?? 3} min={1} onChange={(v) => onUpdateMonster(kind, { skillEveryAttacks: Math.max(1, Math.round(v)) })} />
        )}
        {(kind === 'mace' || kind === 'mage_enemy' || typeof monster.splashRadius === 'number') && (
          <NumberInput label="Bán kính lan (px)" value={monster.splashRadius ?? 72} step={4} min={16} onChange={(v) => onUpdateMonster(kind, { splashRadius: Math.max(16, Math.round(v)) })} />
        )}
        {(kind === 'mace' || kind === 'cavalier' || typeof monster.stunDuration === 'number') && (
          <NumberInput label="Thời gian choáng (s)" value={monster.stunDuration ?? (kind === 'cavalier' ? 2 : 1)} step={0.1} min={0.1} onChange={(v) => onUpdateMonster(kind, { stunDuration: v })} />
        )}
        {(kind === 'assassin' || typeof monster.cloneCount === 'number') && (
          <>
            <NumberInput label="Số lượng phân thân" value={monster.cloneCount ?? 2} min={0} onChange={(v) => onUpdateMonster(kind, { cloneCount: Math.max(0, Math.round(v)) })} />
            <NumberInput label="Chờ phân thân (s)" value={monster.cloneDelaySeconds ?? 1} step={0.1} min={0.1} onChange={(v) => onUpdateMonster(kind, { cloneDelaySeconds: v })} />
          </>
        )}
        {(kind === 'mage_enemy' || typeof monster.fireDotDps === 'number') && (
          <>
            <NumberInput label="Sát thương cháy/giây" value={monster.fireDotDps ?? 4} min={0} onChange={(v) => onUpdateMonster(kind, { fireDotDps: Math.max(0, v) })} />
            <NumberInput label="Thời gian cháy DOT (s)" value={monster.fireDotDuration ?? 5} step={0.5} min={0.5} onChange={(v) => onUpdateMonster(kind, { fireDotDuration: v })} />
          </>
        )}
        {(kind === 'strong_spear' || typeof monster.blockChancePercent === 'number') && (
          <NumberInput label="Tỉ lệ block thường (%)" value={monster.blockChancePercent ?? 30} step={5} min={0} onChange={(v) => onUpdateMonster(kind, { blockChancePercent: Math.max(0, Math.min(100, v)) })} />
        )}
        {(kind === 'horseman' || typeof monster.speedBuffPercent === 'number') && (
          <>
            <NumberInput label="Buff tốc chạy (%)" value={monster.speedBuffPercent ?? 35} step={5} min={0} onChange={(v) => onUpdateMonster(kind, { speedBuffPercent: Math.max(0, v) })} />
            <NumberInput label="Bán kính buff (px)" value={monster.speedBuffRadius ?? 170} step={10} min={40} onChange={(v) => onUpdateMonster(kind, { speedBuffRadius: Math.max(40, Math.round(v)) })} />
            <NumberInput label="Thời gian buff (s)" value={monster.speedBuffDuration ?? 4} step={0.5} min={0.5} onChange={(v) => onUpdateMonster(kind, { speedBuffDuration: v })} />
            <NumberInput label="Chu kỳ buff (s)" value={monster.speedBuffInterval ?? 5} step={0.5} min={1} onChange={(v) => onUpdateMonster(kind, { speedBuffInterval: v })} />
          </>
        )}
      </div>
    </div>
  );
}
