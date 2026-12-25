"use client";

import { ArrowReloadHorizontalIcon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { useState } from "react";
import { Tooltip } from "@/components/tooltip";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import { useMarkdownContentStore } from "@/store/markdown-content";
import { toolbarButtonSkin } from "./toolbar-skin";

interface ResetContentPopoverProps {
  iconOnly?: boolean;
}

/** 重置正文为默认示例内容，二次确认在弹层内完成 */
export const ResetContentPopover = ({
  iconOnly = false,
}: ResetContentPopoverProps) => {
  const resetContent = useMarkdownContentStore((s) => s.resetContent);
  const [open, setOpen] = useState(false);

  const cancel = () => setOpen(false);
  const confirm = () => {
    resetContent();
    setOpen(false);
  };

  return (
    <Popover onOpenChange={setOpen} open={open}>
      {iconOnly ? (
        <Tooltip content="重置">
          <PopoverTrigger aria-label="重置" className={toolbarButtonSkin}>
            <HugeiconsIcon
              className="size-4"
              icon={ArrowReloadHorizontalIcon}
            />
          </PopoverTrigger>
        </Tooltip>
      ) : (
        <PopoverTrigger
          className={cn(
            buttonVariants({ size: "sm", variant: "ghost" }),
            "min-h-10 md:min-h-0"
          )}
        >
          <HugeiconsIcon
            className="size-[13px]"
            icon={ArrowReloadHorizontalIcon}
          />
          重置
        </PopoverTrigger>
      )}
      <PopoverContent
        align="end"
        aria-label="重置内容"
        className="w-[248px] gap-3"
        side="bottom"
        sideOffset={8}
      >
        <p className="text-ink text-[13px]">
          重置为默认示例内容？当前修改将被覆盖
        </p>
        <div className="flex justify-end gap-2">
          <Button onClick={cancel} size="sm" variant="ghost">
            取消
          </Button>
          <Button
            className="text-destructive hover:bg-destructive/10 hover:text-destructive"
            onClick={confirm}
            size="sm"
            variant="ghost"
          >
            确认重置
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  );
};
