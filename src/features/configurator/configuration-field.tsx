import { ArrowReloadHorizontalIcon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import type { ReactNode } from "react";

interface ConfigurationFieldProps {
  children: ReactNode;
  description?: string;
  descriptionId?: string;
  isModified: boolean;
  label: string;
  labelId: string;
  onReset: () => void;
}

export const ConfigurationField = ({
  children,
  description,
  descriptionId,
  isModified,
  label,
  labelId,
  onReset,
}: ConfigurationFieldProps) => (
  <div className="flex min-w-0 flex-col items-start gap-1.5">
    <div className="flex min-h-5 w-full items-center justify-between gap-2">
      <span
        className="text-ink-2 flex items-center gap-1.5 text-[11px]"
        id={labelId}
      >
        {label}
        {isModified ? (
          <>
            <span
              aria-hidden="true"
              className="bg-ink-2 size-[5px] rounded-full"
            />
            <span className="sr-only">（已调整）</span>
          </>
        ) : null}
      </span>
      {isModified ? (
        <button
          aria-label={`${label}已调整，恢复主题值`}
          className="text-ink-2 hover:text-ink focus-visible:outline-focus relative z-10 -my-3 -mr-2 flex size-11 items-center justify-center rounded-[9px] transition-colors duration-150 ease-out hover:bg-[var(--ds-well)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 md:size-7"
          onClick={onReset}
          title="恢复主题值"
          type="button"
        >
          <HugeiconsIcon
            className="size-[13px]"
            icon={ArrowReloadHorizontalIcon}
          />
        </button>
      ) : null}
    </div>
    {children}
    {description ? (
      <p className="text-ink-3 text-[11px]" id={descriptionId}>
        {description}
      </p>
    ) : null}
  </div>
);
