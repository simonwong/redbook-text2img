import type { IconSvgElement } from "@hugeicons/react";
import { HugeiconsIcon } from "@hugeicons/react";
import { Tooltip } from "@/components/tooltip";
import { toolbarButtonSkin } from "./toolbar-skin";

interface ToolbarButtonProps {
  disabled?: boolean;
  icon: IconSvgElement;
  label: string;
  onClick: () => void;
}

export const ToolbarButton = ({
  disabled,
  icon,
  label,
  onClick,
}: ToolbarButtonProps) => (
  <Tooltip content={label}>
    <button
      aria-label={label}
      className={toolbarButtonSkin}
      disabled={disabled}
      onClick={onClick}
      type="button"
    >
      <HugeiconsIcon className="size-4" icon={icon} />
    </button>
  </Tooltip>
);
