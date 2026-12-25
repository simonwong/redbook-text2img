"use client";

import { Album02Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { useRef, useState } from "react";
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer";
import { SettingsDrawer } from "@/features/configurator/settings-drawer";
import { EditorCard } from "@/features/editor";
import { PreviewCard } from "@/features/preview";
import { usePreviewNavigationStore } from "@/store/preview-navigation";
import { useSettingsPanelStore } from "@/store/theme";

export const MobileLayout = () => {
  const [previewOpen, setPreviewOpen] = useState(false);
  const [settingsPending, setSettingsPending] = useState(false);
  const previewButtonRef = useRef<HTMLButtonElement>(null);
  const settingsPendingRef = useRef(false);
  const isExporting = usePreviewNavigationStore((s) => s.isExporting);
  const { isOpen: settingsOpen, setIsOpen: setSettingsOpen } =
    useSettingsPanelStore();

  const handlePreviewAnimationEnd = (open: boolean) => {
    if (open || !settingsPendingRef.current) {
      return;
    }
    settingsPendingRef.current = false;
    setSettingsPending(false);
  };

  const handlePreviewOpenChange = (open: boolean) => {
    if (!open && isExporting) {
      return;
    }
    setPreviewOpen(open);
  };

  const handleOpenSettings = () => {
    if (isExporting) {
      return;
    }
    settingsPendingRef.current = true;
    setSettingsPending(true);
    setSettingsOpen(true);
  };

  return (
    <div className="flex h-full flex-col">
      <EditorCard className="min-h-0 flex-1 [&_.cm-content]:pb-24" />

      <button
        aria-label="预览图片"
        className="ds-ink ds-press focus-visible:outline-focus fixed right-4 bottom-[calc(env(safe-area-inset-bottom)+1rem)] z-20 flex size-12 items-center justify-center rounded-full focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"
        onClick={() => setPreviewOpen(true)}
        ref={previewButtonRef}
        type="button"
      >
        <HugeiconsIcon className="h-5 w-5" icon={Album02Icon} />
      </button>

      <Drawer
        dismissible={!isExporting}
        onAnimationEnd={handlePreviewAnimationEnd}
        onOpenChange={handlePreviewOpenChange}
        open={previewOpen}
      >
        <DrawerContent className="h-[85dvh] max-h-[88dvh] data-[vaul-drawer-direction=bottom]:max-h-[88dvh]">
          <DrawerHeader className="p-0">
            <DrawerTitle className="sr-only">图片预览</DrawerTitle>
            <DrawerDescription className="sr-only">
              预览并导出分页图片
            </DrawerDescription>
          </DrawerHeader>
          <div className="mt-3 flex min-h-0 flex-1 flex-col overflow-x-hidden overflow-y-auto pb-[env(safe-area-inset-bottom)]">
            <PreviewCard
              className="h-auto min-h-[420px] flex-1"
              closeDrawerOnOpenSettings
              onOpenSettings={handleOpenSettings}
            />
          </div>
        </DrawerContent>
      </Drawer>

      <SettingsDrawer
        onOpenChange={setSettingsOpen}
        open={settingsOpen && !settingsPending}
        returnFocusRef={previewButtonRef}
      />
    </div>
  );
};
