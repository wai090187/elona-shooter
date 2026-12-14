import { useEffect, useState } from 'react';

interface NumberInputProps {
  label: string;
  value: number;
  step?: number;
  min?: number;
  disabled?: boolean;
  onChange: (val: number) => void;
}

export function NumberInput({
  label,
  value,
  step = 1,
  min = 0,
  disabled = false,
  onChange,
}: NumberInputProps) {
  const normalizedValue = Number.isFinite(value) ? value : min;
  const [focused, setFocused] = useState(false);
  const [draftText, setDraftText] = useState(() => String(normalizedValue));

  useEffect(() => {
    if (!focused) {
      setDraftText(String(normalizedValue));
    }
  }, [normalizedValue, focused]);

  const handleFocus = () => {
    setFocused(true);
    setDraftText(String(normalizedValue));
  };

  const handleChange = (raw: string) => {
    setDraftText(raw);
    if (raw.trim() === '') return;
    const parsed = Number(raw);
    if (!Number.isFinite(parsed)) return;
    if (parsed >= min) {
      onChange(parsed);
    }
  };

  const handleBlur = () => {
    setFocused(false);
    const trimmed = draftText.trim();
    if (trimmed === '') {
      setDraftText(String(normalizedValue));
      return;
    }
    const parsed = Number(trimmed);
    if (!Number.isFinite(parsed)) {
      setDraftText(String(normalizedValue));
      return;
    }
    const clamped = Math.max(min, parsed);
    setDraftText(String(clamped));
    if (clamped !== normalizedValue) {
      onChange(clamped);
    }
  };

  return (
    <label className="flex flex-col gap-1">
      <span className="text-[11px] font-medium text-slate-400">{label}</span>
      <input
        type="number"
        step={step}
        min={min}
        disabled={disabled}
        value={focused ? draftText : String(normalizedValue)}
        onFocus={handleFocus}
        onChange={(e) => handleChange(e.target.value)}
        onBlur={handleBlur}
        className={`w-full rounded border border-slate-700 bg-slate-950 px-2.5 py-1.5 font-mono text-xs tabular-nums focus:border-amber-500 focus:outline-none ${
          disabled ? 'cursor-not-allowed text-slate-500 opacity-70' : 'text-slate-100'
        }`}
      />
    </label>
  );
}

interface TextInputProps {
  label: string;
  value: string;
  onChange: (val: string) => void;
}

export function TextInput({ label, value, onChange }: TextInputProps) {
  return (
    <label className="flex flex-col gap-1">
      <span className="text-[11px] font-medium text-slate-400">{label}</span>
      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full rounded border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-slate-100 focus:border-amber-500 focus:outline-none"
      />
    </label>
  );
}

interface ToggleInputProps {
  label: string;
  description?: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}

export function ToggleInput({ label, description, checked, onChange }: ToggleInputProps) {
  return (
    <label className="flex cursor-pointer items-center justify-between gap-3 rounded-md border border-slate-800 bg-slate-950/60 px-3 py-2.5">
      <div className="min-w-0">
        <div className="text-xs font-medium text-slate-200">{label}</div>
        {description && <p className="mt-0.5 text-[11px] text-slate-400">{description}</p>}
      </div>
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="h-4 w-4 shrink-0 cursor-pointer accent-emerald-500"
      />
    </label>
  );
}

export interface SelectOption<T extends string> {
  value: T;
  label: string;
}

interface SelectInputProps<T extends string> {
  label: string;
  value: T;
  options: readonly SelectOption<T>[];
  disabled?: boolean;
  onChange: (val: T) => void;
}

export function SelectInput<T extends string>({
  label,
  value,
  options,
  disabled = false,
  onChange,
}: SelectInputProps<T>) {
  return (
    <label className="flex flex-col gap-1">
      <span className="text-[11px] font-medium text-slate-400">{label}</span>
      <select
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value as T)}
        className={`w-full rounded border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs focus:border-amber-500 focus:outline-none ${
          disabled ? 'cursor-not-allowed text-slate-500 opacity-70' : 'text-slate-100'
        }`}
      >
        {options.map((opt) => (
          <option key={opt.value} value={opt.value}>
            {opt.label}
          </option>
        ))}
      </select>
    </label>
  );
}
