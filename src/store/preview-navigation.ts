import { create } from "zustand";

interface PreviewNavigationState {
  activeSegmentIndex: number;
  goNext: () => void;
  goPrev: () => void;
  /** 跳到某个源码分段（由 --- 划分）的第一张；自动拆分后一个分段可能占多张 */
  goToSegment: (segmentIndex: number) => void;
  isExporting: boolean;
  segmentCount: number;
  /** 每个源码分段的第一张在全部卡片中的序号 */
  segmentStarts: number[];
  setActiveSegmentIndex: (index: number) => void;
  /** 仅用于批量导出内部切页：即使处于导出锁定态也允许在合法范围内切换 */
  setExportSegmentIndex: (index: number) => void;
  setIsExporting: (isExporting: boolean) => void;
  setSegmentCount: (count: number) => void;
  setSegmentStarts: (starts: number[]) => void;
}

export const usePreviewNavigationStore = create<PreviewNavigationState>(
  (set, get) => ({
    activeSegmentIndex: 0,
    goNext: () => {
      const { activeSegmentIndex, isExporting, segmentCount } = get();
      if (isExporting) {
        return;
      }
      if (activeSegmentIndex < segmentCount - 1) {
        set({ activeSegmentIndex: activeSegmentIndex + 1 });
      }
    },
    goPrev: () => {
      const { activeSegmentIndex, isExporting } = get();
      if (isExporting) {
        return;
      }
      if (activeSegmentIndex > 0) {
        set({ activeSegmentIndex: activeSegmentIndex - 1 });
      }
    },
    goToSegment: (segmentIndex) => {
      const { isExporting, segmentStarts, setActiveSegmentIndex } = get();
      if (isExporting) {
        return;
      }
      if (segmentStarts.length > 0) {
        const clamped = Math.max(
          0,
          Math.min(segmentIndex, segmentStarts.length - 1)
        );
        setActiveSegmentIndex(segmentStarts[clamped]);
        return;
      }
      setActiveSegmentIndex(segmentIndex);
    },
    isExporting: false,
    segmentCount: 0,
    segmentStarts: [],
    setActiveSegmentIndex: (index) => {
      const { activeSegmentIndex, isExporting, segmentCount } = get();
      if (isExporting || index === activeSegmentIndex) {
        return;
      }
      if (index >= 0 && index < segmentCount) {
        set({ activeSegmentIndex: index });
      }
    },
    setExportSegmentIndex: (index) => {
      const { activeSegmentIndex, segmentCount } = get();
      if (index === activeSegmentIndex) {
        return;
      }
      if (index >= 0 && index < segmentCount) {
        set({ activeSegmentIndex: index });
      }
    },
    setIsExporting: (isExporting) => {
      if (isExporting === get().isExporting) {
        return;
      }
      set({ isExporting });
    },
    setSegmentCount: (count) => {
      if (count === get().segmentCount) {
        return;
      }
      set((state) => ({
        activeSegmentIndex: Math.min(
          state.activeSegmentIndex,
          Math.max(0, count - 1)
        ),
        segmentCount: count,
      }));
    },
    setSegmentStarts: (starts) => {
      const current = get().segmentStarts;
      if (
        starts.length === current.length &&
        starts.every((value, index) => value === current[index])
      ) {
        return;
      }
      set({ segmentStarts: starts });
    },
  })
);
