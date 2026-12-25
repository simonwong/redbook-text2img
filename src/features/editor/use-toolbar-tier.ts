import type { RefObject } from "react";
import { useLayoutEffect, useState } from "react";

/** 工具栏按自身宽度分的三档：宽度不够时，次要按钮收进「更多」 */
export type ToolbarTier = "full" | "medium" | "narrow";

const tierRank: Record<ToolbarTier, number> = { full: 2, medium: 1, narrow: 0 };

/** 桌面端（md 起按钮为 32px）完整一排与中档需要的宽度 */
const DESKTOP_FULL_MIN_WIDTH = 600;
const DESKTOP_MEDIUM_MIN_WIDTH = 450;
/** 移动端（< 768px 按钮放大至 40px 触控热区）完整一排与中档需要的宽度 */
const MOBILE_BREAKPOINT = 768;
const MOBILE_FULL_MIN_WIDTH = 720;
const MOBILE_MEDIUM_MIN_WIDTH = 540;

const tierOf = (width: number, viewportWidth: number): ToolbarTier => {
  // 还没量到宽度（服务端渲染、首帧）时按完整一排处理
  if (width <= 0) {
    return "full";
  }
  const isMobileButtons =
    viewportWidth > 0 && viewportWidth < MOBILE_BREAKPOINT;
  const fullMin = isMobileButtons
    ? MOBILE_FULL_MIN_WIDTH
    : DESKTOP_FULL_MIN_WIDTH;
  const mediumMin = isMobileButtons
    ? MOBILE_MEDIUM_MIN_WIDTH
    : DESKTOP_MEDIUM_MIN_WIDTH;
  if (width >= fullMin) {
    return "full";
  }
  return width >= mediumMin ? "medium" : "narrow";
};

/** 某个按钮在当前档位下是否直接显示在工具栏上 */
export const isVisibleAt = (visibleFrom: ToolbarTier, tier: ToolbarTier) =>
  tierRank[tier] >= tierRank[visibleFrom];

/** 跟随工具栏自身宽度与按钮尺寸断点给出档位，防止窄屏下裁切「更多格式」按钮 */
export function useToolbarTier(
  ref: RefObject<HTMLElement | null>
): ToolbarTier {
  const [tier, setTier] = useState<ToolbarTier>("full");

  useLayoutEffect(() => {
    const element = ref.current;
    if (!element) {
      return;
    }
    let viewportWidth = window.innerWidth;
    let toolbarWidth = element.clientWidth;
    const apply = () => setTier(tierOf(toolbarWidth, viewportWidth));
    apply();
    const observer = new ResizeObserver(([entry]) => {
      toolbarWidth = entry ? entry.contentRect.width : element.clientWidth;
      apply();
    });
    const onResize = () => {
      viewportWidth = window.innerWidth;
      apply();
    };
    observer.observe(element);
    window.addEventListener("resize", onResize);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", onResize);
    };
  }, [ref]);

  return tier;
}
