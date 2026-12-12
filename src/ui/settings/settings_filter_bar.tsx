import type { SelectOption } from './settings_inputs';

interface SettingsFilterBarProps<T extends string> {
  searchQuery: string;
  onSearchChange: (val: string) => void;
  filterValue: T;
  onFilterChange: (val: T) => void;
  filterOptions: readonly SelectOption<T>[];
  searchPlaceholder?: string;
  filterLabel?: string;
}

export function matchesSearchQuery(query: string, ...fields: Array<string | undefined>): boolean {
  const normalized = query.trim().toLowerCase();
  if (!normalized) return true;
  return fields.some((field) => field && field.toLowerCase().includes(normalized));
}

export function SettingsFilterBar<T extends string>({
  searchQuery,
  onSearchChange,
  filterValue,
  onFilterChange,
  filterOptions,
  searchPlaceholder = 'Tìm theo tên...',
  filterLabel = 'Lọc',
}: SettingsFilterBarProps<T>) {
  const defaultFilter = filterOptions[0]?.value ?? ('all' as T);
  const hasActiveFilter = searchQuery.trim().length > 0 || filterValue !== defaultFilter;

  return (
    <div className="flex flex-wrap items-center gap-2.5 rounded-lg border border-slate-800 bg-slate-950/60 p-3">
      <div className="relative min-w-[200px] flex-1">
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder={searchPlaceholder}
          aria-label={searchPlaceholder}
          className="w-full rounded border border-slate-700 bg-slate-900 px-3 py-1.5 pr-8 text-xs text-slate-100 placeholder:text-slate-500 focus:border-amber-500 focus:outline-none"
        />
        {searchQuery && (
          <button
            type="button"
            onClick={() => onSearchChange('')}
            aria-label="Xóa từ khóa tìm kiếm"
            className="absolute right-2 top-1/2 -translate-y-1/2 text-xs text-slate-400 hover:text-slate-200 cursor-pointer"
          >
            ✕
          </button>
        )}
      </div>

      <label className="flex items-center gap-2">
        <span className="text-[11px] font-medium text-slate-400">{filterLabel}:</span>
        <select
          value={filterValue}
          onChange={(e) => onFilterChange(e.target.value as T)}
          aria-label={filterLabel}
          className="rounded border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-slate-100 focus:border-amber-500 focus:outline-none cursor-pointer"
        >
          {filterOptions.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
      </label>

      {hasActiveFilter && (
        <button
          type="button"
          onClick={() => {
            onSearchChange('');
            onFilterChange(defaultFilter);
          }}
          className="rounded border border-slate-700 bg-slate-800 px-2.5 py-1.5 text-[11px] font-medium text-slate-300 transition-colors hover:bg-slate-700 cursor-pointer"
        >
          Xóa lọc
        </button>
      )}
    </div>
  );
}
