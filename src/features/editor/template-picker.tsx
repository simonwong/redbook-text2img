/** biome-ignore-all lint/performance/noJsxPropsBind: React Compiler caches event handlers. */
"use client";

import { NoteIcon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { useState } from "react";
import { Tooltip } from "@/components/tooltip";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import type { Template } from "@/lib/templates";
import { templates } from "@/lib/templates";
import { useMarkdownContentStore } from "@/store/markdown-content";
import { toolbarButtonSkin } from "./toolbar-skin";

export const TemplatePicker = () => {
  const setContent = useMarkdownContentStore((s) => s.setContent);
  const isChange = useMarkdownContentStore((s) => s.isChange);
  const [open, setOpen] = useState(false);
  const [pendingTemplate, setPendingTemplate] = useState<Template | null>(null);

  const handleOpenChange = (nextOpen: boolean) => {
    setOpen(nextOpen);
    if (!nextOpen) {
      setPendingTemplate(null);
    }
  };

  const handleSelect = (template: Template) => {
    if (isChange) {
      setPendingTemplate(template);
      return;
    }
    setContent(template.content);
    handleOpenChange(false);
  };

  const handleConfirm = () => {
    if (!pendingTemplate) {
      return;
    }
    setContent(pendingTemplate.content);
    handleOpenChange(false);
  };

  return (
    <Popover onOpenChange={handleOpenChange} open={open}>
      <Tooltip content="模板">
        <PopoverTrigger aria-label="模板" className={toolbarButtonSkin}>
          <HugeiconsIcon className="size-4" icon={NoteIcon} />
        </PopoverTrigger>
      </Tooltip>
      <PopoverContent align="start" className="w-64 gap-1 p-1.5" side="bottom">
        {pendingTemplate ? (
          <div className="flex flex-col gap-3 p-1.5">
            <p className="text-ink text-[13px]">
              用「{pendingTemplate.name}」替换当前内容？
            </p>
            <div className="flex justify-end gap-2">
              <Button
                onClick={() => setPendingTemplate(null)}
                size="sm"
                variant="ghost"
              >
                取消
              </Button>
              <Button
                className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                onClick={handleConfirm}
                size="sm"
                variant="ghost"
              >
                替换
              </Button>
            </div>
          </div>
        ) : (
          <>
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
                    <span className="text-ink text-[13px] font-semibold">
                      {t.name}
                    </span>
                    <span className="text-ink-3 text-[11px]">
                      {t.description}
                    </span>
                  </span>
                </button>
              ))}
            </div>
          </>
        )}
      </PopoverContent>
    </Popover>
  );
};
