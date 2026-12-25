"use client";

import { FileText } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type { ImageSegment } from "@/lib/markdown-parser";
import { parseMarkdownToImages } from "@/lib/markdown-parser";
import { styleSystem } from "@/lib/style-system/style-system";
import { cn, sanitizeFilename } from "@/lib/utils";
import { useMarkdownContentStore } from "@/store/markdown-content";
import { usePaginationStore } from "@/store/pagination";
import { usePreviewNavigationStore } from "@/store/preview-navigation";
import {
  useContentThemeStore,
  useSettingsPanelStore,
  useWatermarkStore,
} from "@/store/theme";
import { AutoSplitLayer } from "./auto-split-layer";
import { ExportError } from "./export-error";
import { ExportProgressBar } from "./export-progress-bar";
import { ExportSuccessOverlay } from "./export-success-overlay";
import { useContentOverflow } from "./hooks/use-content-overflow";
import { useImageExport } from "./hooks/use-image-export";
import { ImagePreview } from "./image-preview";
import { OverflowCutLine } from "./overflow-cut-line";
import { PreviewActionBar } from "./preview-action-bar";
import { PreviewMat } from "./preview-mat";
import { PreviewPager } from "./preview-pager";
import "./index.css";

const surfaceClassName =
  "ds-panel ds-mat relative flex h-full min-h-0 flex-col overflow-hidden";

const EXPORT_ABORTED_MESSAGE =
  "导出中断，请勿在导出期间修改内容、样式或关闭预览";

const IGNORED_SHORTCUT_TAGS = new Set(["INPUT", "SELECT", "TEXTAREA"]);
const IGNORED_SHORTCUT_SELECTOR =
  '.cm-editor, [role="slider"], [role="listbox"], [role="menu"], [role="tablist"]';

const waitForRenderFrames = (): Promise<void> =>
  new Promise((resolve) => {
    requestAnimationFrame(() => {
      requestAnimationFrame(() => resolve());
    });
  });

const readLiveExportStyleSignature = (): string => {
  const { currentThemeId, customThemes, overrides } =
    useContentThemeStore.getState();
  const { signature, showPageNumber } = useWatermarkStore.getState();
  const { configuration } = styleSystem.read({
    currentThemeId,
    customThemes,
    overrides,
  });
  return JSON.stringify({
    configuration,
    currentThemeId,
    showPageNumber,
    signature,
  });
};

const serializeExportPages = (segments: readonly ImageSegment[]): string =>
  JSON.stringify(
    segments.map((segment) => ({
      content: segment.content,
      id: segment.id,
      image: segment.image,
      isCover: segment.isCover,
      isImagePage: segment.isImagePage,
      orderedListStart: segment.orderedListStart,
      title: segment.title,
    }))
  );

const matchesExportSnapshot = (
  current: readonly ImageSegment[],
  expectedPagesSignature: string,
  expectedStyleSignature: string
): boolean =>
  serializeExportPages(current) === expectedPagesSignature &&
  readLiveExportStyleSignature() === expectedStyleSignature;

interface BatchExportContext {
  expectedPagesSignature: string;
  expectedStyleSignature: string;
  generateImageBlob: (element: HTMLElement) => Promise<Blob>;
  imageRef: React.RefObject<HTMLDivElement | null>;
  mountedRef: React.RefObject<boolean>;
  onProgress: (current: number, total: number) => void;
  segmentsRef: React.RefObject<ImageSegment[]>;
  setExportSegmentIndex: (index: number) => void;
  title: string;
  total: number;
}

const buildBatchExportZip = async ({
  expectedPagesSignature,
  expectedStyleSignature,
  generateImageBlob,
  imageRef,
  mountedRef,
  onProgress,
  segmentsRef,
  setExportSegmentIndex,
  title,
  total,
}: BatchExportContext) => {
  const { default: JSZip } = await import("jszip");
  const zip = new JSZip();
  let capturedCount = 0;

  const assertSnapshot = () => {
    if (
      !(
        mountedRef.current &&
        matchesExportSnapshot(
          segmentsRef.current,
          expectedPagesSignature,
          expectedStyleSignature
        )
      )
    ) {
      throw new Error(EXPORT_ABORTED_MESSAGE);
    }
  };

  for (let i = 0; i < total; i += 1) {
    onProgress(i + 1, total);
    setExportSegmentIndex(i);
    // biome-ignore lint/performance/noAwaitInLoops: Each export needs the current page DOM before advancing.
    await waitForRenderFrames();

    assertSnapshot();
    const el = imageRef.current;
    if (!el) {
      throw new Error(EXPORT_ABORTED_MESSAGE);
    }

    const blob = await generateImageBlob(el);
    assertSnapshot();
    zip.file(`${title}-${i + 1}.png`, blob);
    capturedCount += 1;
  }

  if (capturedCount !== total || !mountedRef.current) {
    throw new Error(EXPORT_ABORTED_MESSAGE);
  }

  return zip;
};

const isIgnoredShortcutTarget = (
  target: EventTarget | null,
  panelElement: HTMLElement | null
): boolean => {
  if (!(target instanceof Element)) {
    return false;
  }
  const closestDialog = target.closest('[role="dialog"]');
  if (
    closestDialog &&
    !(panelElement && closestDialog.contains(panelElement))
  ) {
    return true;
  }
  return (
    IGNORED_SHORTCUT_TAGS.has(target.tagName) ||
    target.getAttribute("role") === "textbox" ||
    (target instanceof HTMLElement && target.isContentEditable) ||
    Boolean(target.closest(IGNORED_SHORTCUT_SELECTOR))
  );
};

const shouldIgnorePreviewShortcut = (
  event: KeyboardEvent,
  isExporting: boolean,
  panelElement: HTMLElement | null
): boolean =>
  isExporting ||
  event.defaultPrevented ||
  event.altKey ||
  event.ctrlKey ||
  event.metaKey ||
  event.shiftKey ||
  Boolean(document.querySelector("dialog[open]")) ||
  isIgnoredShortcutTarget(event.target, panelElement);

interface AvailableBox {
  height: number;
  width: number;
}

const arePagesEqual = (
  current: ImageSegment[] | undefined,
  next: ImageSegment[]
): boolean =>
  current !== undefined &&
  current.length === next.length &&
  current.every(
    (page, index) =>
      page.id === next[index].id &&
      page.content === next[index].content &&
      page.isCover === next[index].isCover &&
      page.isImagePage === next[index].isImagePage &&
      page.orderedListStart === next[index].orderedListStart &&
      page.title === next[index].title
  );

/** 预览缩放：卡片尺寸来自渲染样式，按可用区域等比缩小，9:16 也能完整显示 */
function usePreviewScale(
  areaRef: React.RefObject<HTMLDivElement | null>,
  cardWidth: number,
  cardHeight: number
) {
  const [available, setAvailable] = useState<AvailableBox | null>(null);

  useLayoutEffect(() => {
    const el = areaRef.current;
    if (!el) {
      return;
    }

    const observer = new ResizeObserver(([entry]) => {
      setAvailable({
        height: entry.contentRect.height,
        width: entry.contentRect.width,
      });
    });

    observer.observe(el);
    return () => observer.disconnect();
  }, [areaRef]);

  if (!available || available.height <= 0 || available.width <= 0) {
    return 1;
  }

  return Math.min(
    1,
    available.width / cardWidth,
    available.height / cardHeight
  );
}

interface PreviewPanelProps {
  className?: string;
  closeDrawerOnOpenSettings?: boolean;
  onOpenSettings?: () => void;
}

export const PreviewPanel = ({
  className,
  closeDrawerOnOpenSettings,
  onOpenSettings,
}: PreviewPanelProps) => {
  const markdown = useMarkdownContentStore((s) => s.content);
  const toggleSettings = useSettingsPanelStore((s) => s.toggle);
  const {
    activeSegmentIndex,
    goNext,
    goPrev,
    isExporting,
    setActiveSegmentIndex,
    setExportSegmentIndex,
    setIsExporting,
    setSegmentCount,
    setSegmentStarts,
  } = usePreviewNavigationStore();

  const sourceSegments = useMemo(
    () => parseMarkdownToImages(markdown),
    [markdown]
  );
  const { autoSplit, setAutoSplit } = usePaginationStore();
  const [splitPages, setSplitPages] = useState<Record<string, ImageSegment[]>>(
    {}
  );
  const handleSplitPages = useCallback(
    (segmentId: string, pages: ImageSegment[]) =>
      setSplitPages((current) =>
        arePagesEqual(current[segmentId], pages)
          ? current
          : { ...current, [segmentId]: pages }
      ),
    []
  );
  const enableAutoSplit = useCallback(() => setAutoSplit(true), [setAutoSplit]);

  useEffect(() => {
    if (!autoSplit) {
      setSplitPages((current) =>
        Object.keys(current).length === 0 ? current : {}
      );
      return;
    }
    const activeIds = new Set(
      sourceSegments
        .filter((segment) => !segment.isImagePage)
        .map((segment) => segment.id)
    );
    setSplitPages((current) => {
      const keys = Object.keys(current);
      if (keys.every((key) => activeIds.has(key))) {
        return current;
      }
      const next: Record<string, ImageSegment[]> = {};
      for (const key of keys) {
        if (activeIds.has(key)) {
          next[key] = current[key];
        }
      }
      return next;
    });
  }, [autoSplit, sourceSegments]);

  // segments 是最终的卡片序列：自动拆分开启时，一个源码分段可能续出多张
  const { segments, segmentStarts } = useMemo(() => {
    const starts: number[] = [];
    const pages: ImageSegment[] = [];
    for (const segment of sourceSegments) {
      starts.push(pages.length);
      // 图片页不量高：分段 id 会复用，不能沿用它还是文字页时留下的拆分结果
      const split =
        autoSplit && !segment.isImagePage ? splitPages[segment.id] : undefined;
      pages.push(...(split ?? [segment]));
    }
    return { segmentStarts: starts, segments: pages };
  }, [autoSplit, sourceSegments, splitPages]);
  const title = useMemo(
    () => sanitizeFilename(segments.find((s) => s.isCover)?.title ?? ""),
    [segments]
  );

  const segmentIds = useMemo(
    () => segments.map((segment) => segment.id),
    [segments]
  );

  const mountedRef = useRef<boolean>(true);
  const segmentsRef = useRef(segments);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useLayoutEffect(() => {
    segmentsRef.current = segments;
  }, [segments]);

  useEffect(() => {
    setSegmentCount(segments.length);
  }, [segments.length, setSegmentCount]);

  useEffect(() => {
    setSegmentStarts(segmentStarts);
  }, [segmentStarts, setSegmentStarts]);

  const { currentThemeId, customThemes, overrides } = useContentThemeStore();
  // 卡片尺寸与圆角由渲染样式决定（比例与白边），预览不再写死
  const { card, container } = useMemo(
    () =>
      styleSystem.resolve(
        { currentThemeId, customThemes, overrides },
        { page: "body" }
      ).styles,
    [currentThemeId, customThemes, overrides]
  );
  const cardRadius = String(card.frame?.borderRadius ?? container.borderRadius);

  const panelRef = useRef<HTMLDivElement | null>(null);
  const imageRef = useRef<HTMLDivElement | null>(null);
  const [contentElement, setContentElement] = useState<HTMLDivElement | null>(
    null
  );
  const previewAreaRef = useRef<HTMLDivElement | null>(null);
  const scale = usePreviewScale(previewAreaRef, card.width, card.height);
  const [exportError, setExportError] = useState("");
  const [exportSuccess, setExportSuccess] = useState(false);
  const [exportProgress, setExportProgress] = useState({
    current: 0,
    total: 0,
  });
  const { downloadImageBlob, generateImageBlob, downloadZip } =
    useImageExport(title);
  const clearExportSuccess = useCallback(() => setExportSuccess(false), []);

  const clampedIndex =
    segments.length > 0 ? Math.min(activeSegmentIndex, segments.length - 1) : 0;

  const handleExportCurrent = useCallback(async () => {
    const element = imageRef.current;
    if (!element || usePreviewNavigationStore.getState().isExporting) {
      return;
    }
    const expectedPagesSignature = serializeExportPages(segmentsRef.current);
    const expectedStyleSignature = readLiveExportStyleSignature();
    setExportError("");
    setIsExporting(true);
    try {
      const blob = await generateImageBlob(element);
      if (
        !(
          mountedRef.current &&
          matchesExportSnapshot(
            segmentsRef.current,
            expectedPagesSignature,
            expectedStyleSignature
          )
        )
      ) {
        throw new Error(EXPORT_ABORTED_MESSAGE);
      }
      downloadImageBlob(blob, clampedIndex);
      if (mountedRef.current) {
        setExportSuccess(true);
      }
    } catch (error) {
      if (mountedRef.current) {
        setExportError(
          error instanceof Error ? error.message : "导出图片失败，请重试"
        );
      }
    } finally {
      setIsExporting(false);
    }
  }, [clampedIndex, downloadImageBlob, generateImageBlob, setIsExporting]);

  const handleExportAll = useCallback(async () => {
    if (usePreviewNavigationStore.getState().isExporting) {
      return;
    }
    const snapshot = segmentsRef.current;
    if (snapshot.length === 0) {
      return;
    }
    const expectedPagesSignature = serializeExportPages(snapshot);
    const expectedStyleSignature = readLiveExportStyleSignature();

    const savedIndex = clampedIndex;
    setExportError("");
    setIsExporting(true);

    try {
      const zip = await buildBatchExportZip({
        expectedPagesSignature,
        expectedStyleSignature,
        generateImageBlob,
        imageRef,
        mountedRef,
        onProgress: (current, total) => setExportProgress({ current, total }),
        segmentsRef,
        setExportSegmentIndex,
        title,
        total: snapshot.length,
      });

      await downloadZip(zip);
      if (mountedRef.current) {
        setExportSuccess(true);
      }
    } catch (error) {
      if (mountedRef.current) {
        setExportError(
          error instanceof Error ? error.message : "批量导出失败，请重试"
        );
      }
    } finally {
      if (mountedRef.current) {
        setExportSegmentIndex(savedIndex);
      }
      setIsExporting(false);
      setExportProgress({ current: 0, total: 0 });
    }
  }, [
    clampedIndex,
    downloadZip,
    generateImageBlob,
    setExportSegmentIndex,
    setIsExporting,
    title,
  ]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (shouldIgnorePreviewShortcut(e, isExporting, panelRef.current)) {
        return;
      }
      if (e.key === "ArrowLeft") {
        e.preventDefault();
        goPrev();
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        goNext();
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [goNext, goPrev, isExporting]);

  const activeSegment = segments[clampedIndex];
  const overflow = useContentOverflow(
    contentElement,
    activeSegment?.content ?? ""
  );

  return (
    <div className={cn(surfaceClassName, className)} ref={panelRef}>
      <PreviewMat />
      {autoSplit && segments.length > 0 ? (
        <AutoSplitLayer onPages={handleSplitPages} segments={sourceSegments} />
      ) : null}

      <ExportError message={exportError} />
      <ExportProgressBar
        current={exportProgress.current}
        isExporting={isExporting && exportProgress.total > 0}
        total={exportProgress.total}
      />

      <div
        className="relative flex min-h-0 flex-1 items-center justify-center px-5 pt-[26px] pb-3"
        ref={previewAreaRef}
      >
        {segments.length === 0 ? (
          <div
            className="ds-card-rim bg-surface relative flex flex-col items-center justify-center gap-3 overflow-hidden px-4 text-center"
            style={{
              borderRadius: cardRadius,
              height: card.height * scale,
              width: card.width * scale,
            }}
          >
            <HugeiconsIcon className="text-ink-3 size-10" icon={FileText} />
            <p className="text-ink-2 text-[13px]">在编辑器中输入 Markdown</p>
            <p className="text-ink-3 text-[12px]">使用 --- 分割不同图片</p>
          </div>
        ) : (
          /* 外框只有阴影与 1px 极淡描边；白边由 cardFrame 配置进入导出节点 */
          <div
            className="ds-card-rim relative"
            style={{ borderRadius: cardRadius, width: card.width * scale }}
          >
            <div
              className="relative w-full overflow-hidden"
              style={{ borderRadius: cardRadius }}
            >
              <div
                className="relative origin-top-left"
                style={{
                  height: card.height * scale,
                  transform: scale < 1 ? `scale(${scale})` : undefined,
                  // 缩小时保持卡片完整布局宽度参与缩放，否则内层 overflow 会先把卡片裁短
                  width: card.width,
                }}
              >
                <ExportSuccessOverlay
                  onDone={clearExportSuccess}
                  visible={exportSuccess}
                />
                {activeSegment ? (
                  <ImagePreview
                    contentRef={setContentElement}
                    pageNumber={{
                      current: clampedIndex + 1,
                      total: segments.length,
                    }}
                    ref={imageRef}
                    segment={activeSegment}
                  />
                ) : null}
                {/* 裁切线贴着内容区底边，在缩放层内随卡片缩放，但是导出节点的兄弟，绝不进导出图 */}
                {overflow.isOverflowing && !activeSegment?.isImagePage ? (
                  <OverflowCutLine
                    onAutoSplit={autoSplit ? undefined : enableAutoSplit}
                    top={overflow.cutOffset}
                  />
                ) : null}
              </div>
            </div>
          </div>
        )}
      </div>

      <div className="relative flex flex-col items-center gap-2 px-2.5 pb-3">
        {segments.length > 0 ? (
          <PreviewPager
            activeIndex={clampedIndex}
            disabled={isExporting}
            onSelect={setActiveSegmentIndex}
            segmentIds={segmentIds}
          />
        ) : null}
        <PreviewActionBar
          closeDrawerOnSettings={closeDrawerOnOpenSettings}
          isExporting={isExporting}
          onExportAll={handleExportAll}
          onExportCurrent={handleExportCurrent}
          onToggleSettings={onOpenSettings ?? toggleSettings}
          segmentCount={segments.length}
        />
      </div>
    </div>
  );
};
