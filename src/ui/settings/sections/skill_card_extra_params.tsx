import type { HeroSkillConfig } from '../../../shared/runtime_config';
import { NumberInput } from '../settings_inputs';

type HeroKey = 'archer' | 'gunner' | 'swordman' | 'paladin' | 'monk' | 'mage';

interface SkillCardExtraParamsProps {
  heroKey: HeroKey;
  skillKey: string;
  skill: HeroSkillConfig;
  onUpdateSkill: (heroKey: HeroKey, skillKey: string, patch: Partial<HeroSkillConfig>) => void;
}

export function SkillCardExtraParams({
  heroKey,
  skillKey,
  skill,
  onUpdateSkill,
}: SkillCardExtraParamsProps) {
  return (
    <>
      {typeof skill.maxTargets === 'number' && (
        <NumberInput label="Số quái tối đa/lần" value={skill.maxTargets} min={1} onChange={(val) => onUpdateSkill(heroKey, skillKey, { maxTargets: Math.max(1, Math.round(val)) })} />
      )}
      {typeof skill.comboHits === 'number' && (
        <NumberInput label="Số nhát chém" value={skill.comboHits} min={1} onChange={(val) => onUpdateSkill(heroKey, skillKey, { comboHits: Math.max(1, Math.round(val)) })} />
      )}
      {typeof skill.ammoCost === 'number' && (
        <NumberInput label="Tiêu hao đạn" value={skill.ammoCost} min={0} onChange={(val) => onUpdateSkill(heroKey, skillKey, { ammoCost: Math.round(val) })} />
      )}
      {typeof skill.pelletCount === 'number' && (
        <NumberInput label={heroKey === 'archer' ? 'Số mũi tên' : 'Số viên đạn'} value={skill.pelletCount} min={1} onChange={(val) => onUpdateSkill(heroKey, skillKey, { pelletCount: Math.round(val) })} />
      )}
      {typeof skill.dashDistance === 'number' && (
        <NumberInput label="Chiều dài Dash (px)" value={skill.dashDistance} step={8} min={0} onChange={(val) => onUpdateSkill(heroKey, skillKey, { dashDistance: Math.max(0, Math.round(val)) })} />
      )}
      {typeof skill.knockbackX === 'number' && (
        <NumberInput label="Đẩy lùi (px)" value={skill.knockbackX} min={0} onChange={(val) => onUpdateSkill(heroKey, skillKey, { knockbackX: val })} />
      )}
      {typeof skill.dotDps === 'number' && (
        <NumberInput label="DOT / giây" value={skill.dotDps} min={0} onChange={(val) => onUpdateSkill(heroKey, skillKey, { dotDps: val })} />
      )}
      {typeof skill.dotDuration === 'number' && (
        <NumberInput label="Thời gian DOT (s)" value={skill.dotDuration} step={0.5} min={0.5} onChange={(val) => onUpdateSkill(heroKey, skillKey, { dotDuration: val })} />
      )}
      {typeof skill.grenadeCount === 'number' && (
        <NumberInput label="Số lựu đạn" value={skill.grenadeCount} min={1} onChange={(val) => onUpdateSkill(heroKey, skillKey, { grenadeCount: Math.round(val) })} />
      )}
      {typeof skill.fuseSeconds === 'number' && (
        <NumberInput label="Thời gian nổ (s)" value={skill.fuseSeconds} step={0.1} min={0.1} onChange={(val) => onUpdateSkill(heroKey, skillKey, { fuseSeconds: val })} />
      )}
      {typeof skill.buffPercent === 'number' && (
        <NumberInput label="% Buff Dame" value={skill.buffPercent} step={5} min={1} onChange={(val) => onUpdateSkill(heroKey, skillKey, { buffPercent: val })} />
      )}
      {typeof skill.buffDuration === 'number' && (
        <NumberInput label="Thời gian Buff (s)" value={skill.buffDuration} step={0.5} min={1} onChange={(val) => onUpdateSkill(heroKey, skillKey, { buffDuration: val })} />
      )}
      {typeof skill.slowPercent === 'number' && (
        <NumberInput label="% Làm chậm" value={skill.slowPercent} step={5} min={0} onChange={(val) => onUpdateSkill(heroKey, skillKey, { slowPercent: Math.max(0, Math.min(90, Math.round(val))) })} />
      )}
      {typeof skill.slowDuration === 'number' && (
        <NumberInput label="Thời gian chậm (s)" value={skill.slowDuration} step={0.5} min={0.5} onChange={(val) => onUpdateSkill(heroKey, skillKey, { slowDuration: val })} />
      )}
      {typeof skill.castTime === 'number' && (
        <NumberInput label="Thời gian cast (s)" value={skill.castTime} step={0.1} min={0} onChange={(val) => onUpdateSkill(heroKey, skillKey, { castTime: Math.max(0, val) })} />
      )}
      {typeof skill.chainCount === 'number' && (
        <NumberInput label="Số quái giật lan" value={skill.chainCount} min={1} onChange={(val) => onUpdateSkill(heroKey, skillKey, { chainCount: Math.max(1, Math.round(val)) })} />
      )}
      {typeof skill.freezeDuration === 'number' && (
        <NumberInput label="Thời gian đóng băng (s)" value={skill.freezeDuration} step={0.1} min={0.1} onChange={(val) => onUpdateSkill(heroKey, skillKey, { freezeDuration: Math.max(0.1, val) })} />
      )}
      {typeof skill.stunDuration === 'number' && (
        <NumberInput
          label={heroKey === 'paladin' && skillKey === 'shoot' ? 'Choáng Heavy Armor (s)' : 'Thời gian choáng (s)'}
          value={skill.stunDuration}
          step={0.1}
          min={0.1}
          onChange={(val) => onUpdateSkill(heroKey, skillKey, { stunDuration: Math.max(0.1, val) })}
        />
      )}
    </>
  );
}
