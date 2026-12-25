"use client";

import { ChevronLeftIcon } from "@/components/icons/chevron-left";
import { MenuCircleIcon } from "@/components/icons/menu-circle";
import { ShareIcon } from "@/components/icons/share";
import type {
  RenderHeader,
  RenderStyle,
  ThemeCatalogItem,
} from "@/lib/style-system/style-system";

interface ThemeThumbnailProps {
  bodyStyles: RenderStyle;
  coverStyles: RenderStyle;
  headerBar?: RenderHeader;
  theme: ThemeCatalogItem;
}

export const ThemeThumbnail = ({
  bodyStyles,
  coverStyles,
  headerBar,
  theme,
}: ThemeThumbnailProps) => {
  const barStyle = {
    backgroundColor: bodyStyles.p.color,
    height: 2.5,
    opacity: 0.45,
  };

  return (
    <div
      aria-hidden="true"
      className="absolute inset-0 flex h-full w-full flex-col overflow-hidden rounded-[10px]"
      data-cover-align={coverStyles.content.alignItems}
      data-cover-vertical={coverStyles.content.justifyContent}
      data-density={bodyStyles.container.fontSize}
      data-theme-thumbnail={theme.id}
    >
      {coverStyles.frost ? (
        <>
          <div style={coverStyles.frost.blurLayer} />
          <div style={coverStyles.frost.veil} />
        </>
      ) : null}
      {headerBar ? (
        <div
          className="relative z-[1] flex h-4 shrink-0 items-center justify-between px-1.5"
          data-theme-header="true"
          style={{ background: headerBar.background }}
        >
          <span>
            {headerBar.icons.backArrow ? (
              <ChevronLeftIcon color={headerBar.iconColor} size={8} />
            ) : null}
          </span>
          <span className="flex gap-1">
            {headerBar.icons.share ? (
              <ShareIcon color={headerBar.iconColor} size={7} />
            ) : null}
            {headerBar.icons.menu ? (
              <MenuCircleIcon color={headerBar.iconColor} size={7} />
            ) : null}
          </span>
        </div>
      ) : null}
      <div
        className="relative z-[1] flex min-h-0 flex-1 flex-col p-2"
        style={{
          alignItems: coverStyles.content.alignItems,
          justifyContent: coverStyles.content.justifyContent,
        }}
      >
        <span
          className="max-w-full truncate text-[11px] leading-tight"
          data-theme-title="true"
          style={{
            color: coverStyles.h1.color,
            fontFamily: coverStyles.container.fontFamily,
            fontWeight: coverStyles.h1.fontWeight,
            textAlign: coverStyles.h1.textAlign,
          }}
        >
          {theme.name}
        </span>
        <div className="mt-2 flex w-3/5 flex-col gap-[3px]">
          <div className="w-full rounded-full" style={barStyle} />
          <div className="w-3/4 rounded-full" style={barStyle} />
        </div>
      </div>
    </div>
  );
};
