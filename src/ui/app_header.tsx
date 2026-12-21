interface AppHeaderProps {
  onQuickSave: () => void;
  onOpenSaveLoad: () => void;
  saveStatusMessage: string | null;
  onOpenDamageSummary: () => void;
  onOpenSettings: () => void;
  onFireWeapon: () => void;
}

export function AppHeader({
  onQuickSave,
  onOpenSaveLoad,
  saveStatusMessage,
  onOpenDamageSummary,
  onOpenSettings,
  onFireWeapon,
}: AppHeaderProps) {
  return (
    <header className="border-b border-slate-800/80 bg-slate-950/90">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-8 px-6 py-4">
        <a
          href="#defense-arena"
          className="font-display text-lg font-bold tracking-tight text-slate-100 whitespace-nowrap shrink-0"
        >
          Silver Horn Defense
        </a>

        <nav className="hidden items-center gap-6 text-sm font-medium text-slate-400 md:flex">
          <a
            href="#defense-arena"
            className="transition-colors hover:text-slate-100 whitespace-nowrap shrink-0"
          >
            Defense Arena
          </a>
          <a
            href="#squad-passives"
            className="transition-colors hover:text-slate-100 whitespace-nowrap shrink-0"
          >
            Squad &amp; Passives
          </a>
          <a
            href="#sprite-inspector"
            className="transition-colors hover:text-slate-100 whitespace-nowrap shrink-0"
          >
            Sprite Frames
          </a>
          <a
            href="#controls-guide"
            className="transition-colors hover:text-slate-100 whitespace-nowrap shrink-0"
          >
            Controls
          </a>
        </nav>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onQuickSave}
            className="rounded-md bg-emerald-600/90 px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-emerald-500 whitespace-nowrap shrink-0 cursor-pointer"
          >
            {saveStatusMessage ?? 'Quick Save'}
          </button>
          <button
            type="button"
            onClick={onOpenSaveLoad}
            className="rounded-md bg-slate-800 px-3 py-2 text-xs font-semibold text-emerald-300 transition-colors hover:bg-slate-700 whitespace-nowrap shrink-0 cursor-pointer"
          >
            Lưu / Tải
          </button>
          <button
            type="button"
            onClick={onOpenDamageSummary}
            className="rounded-md bg-slate-800 px-3 py-2 text-xs font-semibold text-amber-300 transition-colors hover:bg-slate-700 whitespace-nowrap shrink-0 cursor-pointer"
          >
            Bảng Dame
          </button>
          <button
            type="button"
            onClick={onOpenSettings}
            className="rounded-md bg-slate-800 px-3 py-2 text-xs font-semibold text-slate-100 transition-colors hover:bg-slate-700 whitespace-nowrap shrink-0 cursor-pointer"
          >
            Setting
          </button>
          <button
            type="button"
            onClick={onFireWeapon}
            className="rounded-md bg-amber-500 px-3.5 py-2 text-xs font-semibold text-slate-950 transition-colors hover:bg-amber-400 whitespace-nowrap shrink-0 cursor-pointer"
          >
            Fire Weapon
          </button>
        </div>
      </div>
    </header>
  );
}
