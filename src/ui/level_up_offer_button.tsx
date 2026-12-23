import { ArrowBigUp } from 'lucide-react';

interface LevelUpOfferButtonProps {
  count: number;
  onClick: () => void;
}

export function LevelUpOfferButton({ count, onClick }: LevelUpOfferButtonProps) {
  if (count <= 0) return null;

  return (
    <button
      type="button"
      onClick={onClick}
      title="Level Up! Click để chọn mua 1/3 kỹ năng ngẫu nhiên"
      aria-label="Level Up! Mở chọn kỹ năng"
      className="inline-flex items-center gap-0.5 rounded border border-amber-400/80 bg-amber-500/20 px-1.5 py-0.5 font-mono text-[10px] font-bold text-amber-300 shadow-[0_0_8px_rgba(251,191,36,0.35)] transition-colors hover:bg-amber-400/30 animate-pulse cursor-pointer shrink-0"
    >
      <ArrowBigUp className="h-3.5 w-3.5 fill-amber-400 text-amber-300" />
      <span>LVL UP{count > 1 ? ` x${count}` : ''}</span>
    </button>
  );
}
