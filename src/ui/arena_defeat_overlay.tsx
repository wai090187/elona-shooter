interface ArenaDefeatOverlayProps {
  onReviveOrReset: () => void;
}

export function ArenaDefeatOverlay({ onReviveOrReset }: ArenaDefeatOverlayProps) {
  return (
    <div className="absolute inset-0 flex items-center justify-center bg-slate-950/75 backdrop-blur-xs">
      <div className="flex flex-col items-center gap-3 rounded-xl border border-rose-500/40 bg-slate-900/95 px-8 py-6 text-center shadow-2xl">
        <h2 className="font-display text-2xl font-bold text-rose-400">THẤT BẠI</h2>
        <p className="text-sm text-slate-300">
          Castle đã hết máu! Tất cả lực lượng đã sụp đổ.
        </p>
        <button
          type="button"
          onClick={onReviveOrReset}
          className="mt-1 rounded-md bg-rose-600 px-5 py-2 text-xs font-semibold text-white transition-colors hover:bg-rose-500 cursor-pointer"
        >
          Chơi lại
        </button>
      </div>
    </div>
  );
}
