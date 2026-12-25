import { ArrowTurnBackwardIcon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";

interface UndoThemeButtonProps {
  onUndo: () => void;
}

export const UndoThemeButton = ({ onUndo }: UndoThemeButtonProps) => (
  <button
    aria-label="撤销上次主题操作"
    className="text-ink-2 hover:text-ink focus-visible:outline-focus -my-2 flex min-h-11 min-w-11 shrink-0 items-center justify-center gap-1 rounded-full px-2 text-[11px] transition-colors duration-150 ease-out hover:bg-[var(--ds-well)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 md:min-h-7 md:min-w-0"
    onClick={onUndo}
    title="撤销上次主题操作"
    type="button"
  >
    <HugeiconsIcon className="size-[13px]" icon={ArrowTurnBackwardIcon} />
    撤销
  </button>
);
