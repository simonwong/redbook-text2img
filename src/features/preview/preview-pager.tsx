"use client";

import { ArrowLeft01Icon, ArrowRight01Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { useEffect, useRef } from "react";
import { cn } from "@/lib/utils";

interface PreviewPagerProps {
  activeIndex: number;
  disabled?: boolean;
  onSelect: (index: number) => void;
  segmentIds: readonly string[];
}

const navClassName =
  "flex size-10 md:size-[30px] shrink-0 items-center justify-center rounded-full text-ink-2 transition-colors duration-150 ease-out hover:bg-[var(--ds-well)] hover:text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-focus focus-visible:outline-offset-2 disabled:pointer-events-none disabled:opacity-35";

export const PreviewPager = ({
  activeIndex,
  disabled = false,
  onSelect,
  segmentIds,
}: PreviewPagerProps) => {
  const segmentCount = segmentIds.length;
  const chipRefs = useRef<(HTMLButtonElement | null)[]>([]);

  useEffect(() => {
    chipRefs.current[activeIndex]?.scrollIntoView({
      behavior: "smooth",
      block: "nearest",
      inline: "nearest",
    });
  }, [activeIndex]);

  return (
    <div className="ds-raised flex h-12 max-w-full items-center gap-0.5 rounded-full px-1 md:h-10 md:px-[5px]">
      <button
        aria-label="上一张"
        className={navClassName}
        disabled={disabled || activeIndex === 0}
        onClick={() => onSelect(activeIndex - 1)}
        type="button"
      >
        <HugeiconsIcon className="size-[14px]" icon={ArrowLeft01Icon} />
      </button>

      <div className="ds-scrollbar-none ds-fade-x flex min-w-0 items-center gap-0.5 overflow-x-auto px-2">
        {segmentIds.map((segmentId, index) => (
          <button
            aria-label={`第 ${index + 1} 张图片`}
            aria-pressed={index === activeIndex}
            className={cn(
              "focus-visible:outline-focus flex size-10 shrink-0 items-center justify-center rounded-full text-[12px] font-medium tabular-nums transition-colors duration-150 ease-out focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 disabled:pointer-events-none md:size-[30px]",
              index === activeIndex
                ? "ds-ink-chip"
                : "text-ink-2 hover:text-ink hover:bg-[var(--ds-well)] disabled:opacity-35"
            )}
            disabled={disabled}
            key={segmentId}
            onClick={() => onSelect(index)}
            ref={(element) => {
              chipRefs.current[index] = element;
            }}
            type="button"
          >
            {index + 1}
          </button>
        ))}
      </div>

      <button
        aria-label="下一张"
        className={navClassName}
        disabled={disabled || activeIndex >= segmentCount - 1}
        onClick={() => onSelect(activeIndex + 1)}
        type="button"
      >
        <HugeiconsIcon className="size-[14px]" icon={ArrowRight01Icon} />
      </button>
    </div>
  );
};
