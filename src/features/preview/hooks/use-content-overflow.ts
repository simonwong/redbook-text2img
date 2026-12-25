"use client";

import { useEffect, useState } from "react";
import { useContentThemeStore, useWatermarkStore } from "@/store/theme";
import { selectLayoutStyleKey } from "./layout-style-key";

const OVERFLOW_TOLERANCE = 1;

/** Chrome 161 起 flex-start 的计算值写作 flow-start，两种都要认 */
const TOP_ALIGNED = new Set(["flex-start", "flow-start", "normal", "start"]);

export interface ContentOverflow {
  /** 内容区裁切边（内容元素底边）到导出节点顶边的距离，卡片逻辑像素，未缩放 */
  cutOffset: number;
  isOverflowing: boolean;
}

const noOverflow: ContentOverflow = { cutOffset: 0, isOverflowing: false };

const measureTotalExtent = (
  el: HTMLElement,
  elStyle: CSSStyleDeclaration,
  scale: number
): number => {
  const first = el.firstElementChild;
  const last = el.lastElementChild;
  if (!(first && last)) {
    return 0;
  }
  const firstRect = first.getBoundingClientRect();
  const lastRect = last.getBoundingClientRect();
  const paddingTop = Number.parseFloat(elStyle.paddingTop) || 0;
  const paddingBottom = Number.parseFloat(elStyle.paddingBottom) || 0;
  const firstMarginTop =
    Number.parseFloat(getComputedStyle(first).marginTop) || 0;
  // 内容顶对齐时，末项下外边距无害地垂出底部；居中或沉底（封面版式）时
  // 它会把整块内容往上顶，必须计入总高度，与 auto-split-measurer 保持一致
  const lastMarginBottom = TOP_ALIGNED.has(elStyle.justifyContent)
    ? 0
    : Number.parseFloat(getComputedStyle(last).marginBottom) || 0;
  return (
    (lastRect.bottom - firstRect.top) / scale +
    firstMarginTop +
    lastMarginBottom +
    paddingTop +
    paddingBottom
  );
};

/**
 * 检测预览卡片内容是否超出可视高度（超出部分导出时会被截断），并给出裁切边的位置。
 * 同时检查 scrollHeight 与子块总高度，覆盖封面居中（center-poster）和沉底（bottom-left）向上溢出的场景；
 * 仅在内容、排版布局样式或署名/页码变化时重新测量，忽略纯颜色/强调色改动。
 * 裁切边位置按导出节点（.img-preview）的实际缩放比换算回逻辑像素，供缩放层内的覆盖物定位。
 */
export function useContentOverflow(
  contentElement: HTMLDivElement | null,
  content: string
): ContentOverflow {
  const layoutStyleKey = useContentThemeStore(selectLayoutStyleKey);
  const { signature, showPageNumber } = useWatermarkStore();
  const [overflow, setOverflow] = useState<ContentOverflow>(noOverflow);

  // biome-ignore lint/correctness/useExhaustiveDependencies: content/layoutStyleKey/watermark 变化后需重新测量溢出状态
  useEffect(() => {
    const el = contentElement;
    const root = el?.closest<HTMLElement>(".img-preview");
    if (!(el && root)) {
      setOverflow(noOverflow);
      return;
    }
    const measure = () => {
      const rootRect = root.getBoundingClientRect();
      const scale =
        root.offsetWidth > 0 ? rootRect.width / root.offsetWidth : 0;
      if (!(Number.isFinite(scale) && scale > 0)) {
        return;
      }
      const totalExtent = measureTotalExtent(el, getComputedStyle(el), scale);
      const isOverflowing =
        el.scrollHeight - el.clientHeight > OVERFLOW_TOLERANCE ||
        totalExtent - el.clientHeight > OVERFLOW_TOLERANCE;
      const cutOffset =
        (el.getBoundingClientRect().bottom - rootRect.top) / scale;
      setOverflow((current) =>
        current.cutOffset === cutOffset &&
        current.isOverflowing === isOverflowing
          ? current
          : { cutOffset, isOverflowing }
      );
    };
    measure();
    el.addEventListener("load", measure, true);
    const mutationObserver = new MutationObserver(measure);
    mutationObserver.observe(el, { childList: true, subtree: true });
    const resizeObserver =
      typeof ResizeObserver === "undefined"
        ? null
        : new ResizeObserver(measure);
    resizeObserver?.observe(el);
    resizeObserver?.observe(root);
    return () => {
      el.removeEventListener("load", measure, true);
      mutationObserver.disconnect();
      resizeObserver?.disconnect();
    };
  }, [content, contentElement, layoutStyleKey, signature, showPageNumber]);

  return overflow;
}
