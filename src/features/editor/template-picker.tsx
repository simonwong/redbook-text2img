/** biome-ignore-all lint/performance/noJsxPropsBind: React Compiler caches event handlers. */
"use client";

import { NoteIcon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { useState } from "react";
import { Tooltip } from "@/components/tooltip";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import type { Template } from "@/lib/templates";
import { templates } from "@/lib/templates";
import { useMarkdownContentStore } from "@/store/markdown-content";

export const TemplatePicker = () => {
  const setContent = useMarkdownContentStore((s) => s.setContent);
  const [open, setOpen] = useState(false);

  const handleSelect = (template: Template) => {
    setContent(template.content);
    setOpen(false);
  };

  return (
    <Popover onOpenChange={setOpen} open={open}>
      <Tooltip content="模板">
        <PopoverTrigger
          aria-label="模板"
          className="text-ink-2 hover:text-ink aria-expanded:text-ink flex size-8 shrink-0 items-center justify-center rounded-full transition-colors duration-150 ease-out hover:bg-[var(--ds-well)] aria-expanded:bg-[var(--ds-chip-bg)] aria-expanded:shadow-[var(--ds-sh-chip)]"
        >
          <HugeiconsIcon className="size-4" icon={NoteIcon} />
        </PopoverTrigger>
      </Tooltip>
      <PopoverContent align="start" className="w-64 gap-1 p-1.5" side="bottom">
        <div className="text-ink-3 px-2 pt-1 pb-0.5 text-[11px] font-semibold">
          选择模板
        </div>
        <div className="flex flex-col">
          {templates.map((t) => (
            <button
              className="focus-visible:outline-focus flex items-center gap-2.5 rounded-[10px] px-[9px] py-[7px] text-left transition-colors duration-150 ease-out hover:bg-[var(--ds-well)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"
              key={t.id}
              onClick={() => handleSelect(t)}
              type="button"
            >
              <span className="text-[15px] leading-none">{t.emoji}</span>
              <span className="flex min-w-0 flex-col gap-px">
                <span className="text-ink text-[12.5px] font-semibold">
                  {t.name}
                </span>
                <span className="text-ink-3 text-[11px]">{t.description}</span>
              </span>
            </button>
          ))}
        </div>
      </PopoverContent>
    </Popover>
  );
};
