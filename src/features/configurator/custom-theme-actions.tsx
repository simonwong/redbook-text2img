"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { styleSystem } from "@/lib/style-system/style-system";
import { useContentThemeStore } from "@/store/theme";
import { DeleteThemePopover } from "./delete-theme-popover";
import { SaveThemePopover } from "./save-theme-popover";

const updateErrorMessages = {
  missing: "当前主题已不存在",
  quota: "本地存储空间不足，请删除部分自定义主题后重试",
} as const;

const stateScopeKey = (
  themeId: string,
  overrides: Record<string, unknown>
): string => `${themeId}:${JSON.stringify(overrides)}`;

/**
 * 面板底部的自定义主题工具行：按「是否有修改」与「当前主题来源」决定入口。
 * 都不满足且无失败提示时整行不渲染，无修改的内置主题下面板底部保持干净。
 */
export const CustomThemeActions = () => {
  const { currentThemeId, customThemes, overrides, updateCustomTheme } =
    useContentThemeStore();
  const [error, setError] = useState<{
    message: string;
    scope: string;
  } | null>(null);
  const { isModified, theme } = styleSystem.read({
    currentThemeId,
    customThemes,
    overrides,
  });
  const isCustom = theme.source === "custom";
  const currentScope = stateScopeKey(currentThemeId, overrides);
  const visibleError =
    error && error.scope === currentScope ? error.message : "";

  const handleUpdate = () => {
    const result = updateCustomTheme();
    if (result.ok) {
      setError(null);
      return;
    }
    const after = useContentThemeStore.getState();
    setError({
      message: updateErrorMessages[result.reason],
      scope: stateScopeKey(after.currentThemeId, after.overrides),
    });
  };

  if (!(isModified || isCustom || visibleError)) {
    return null;
  }

  return (
    <div className="flex flex-wrap items-center gap-2 pt-0.5">
      {isModified && isCustom ? (
        <Button onClick={handleUpdate} size="sm">
          更新此主题
        </Button>
      ) : null}
      {isModified ? (
        <SaveThemePopover variant={isCustom ? "ghost" : "raised"} />
      ) : null}
      {isCustom ? (
        <div className="ml-auto">
          <DeleteThemePopover themeId={theme.id} themeName={theme.name} />
        </div>
      ) : null}
      {visibleError ? (
        <p className="text-destructive w-full text-[11px]" role="alert">
          {visibleError}
        </p>
      ) : null}
    </div>
  );
};
