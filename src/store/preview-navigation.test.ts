import { beforeEach, describe, expect, it, vi } from "vitest";
import { usePreviewNavigationStore } from "./preview-navigation";

const resetStore = () => {
  usePreviewNavigationStore.setState({
    activeSegmentIndex: 0,
    isExporting: false,
    segmentCount: 0,
    segmentStarts: [],
  });
};

describe("usePreviewNavigationStore", () => {
  beforeEach(resetStore);

  describe("goToSegment 自动拆分边界钳制", () => {
    it("段号越界（如末尾空 ---）时钳制到最后一个源码分段，不误跳到前置分段的续页", () => {
      const store = usePreviewNavigationStore.getState();
      // 两个源码分段：第 1 段自动拆成 3 张（0,1,2），第 2 段占 1 张（3）
      store.setSegmentCount(4);
      store.setSegmentStarts([0, 3]);
      store.setActiveSegmentIndex(3);

      // 越界段号 2 若直接回落原值会误跳到卡片 2（第 1 段的续页），应停在 segmentStarts[1] = 3
      store.goToSegment(2);
      expect(usePreviewNavigationStore.getState().activeSegmentIndex).toBe(3);

      store.goToSegment(99);
      expect(usePreviewNavigationStore.getState().activeSegmentIndex).toBe(3);
    });

    it("负段号钳制到第一段起点", () => {
      const store = usePreviewNavigationStore.getState();
      store.setSegmentCount(4);
      store.setSegmentStarts([0, 3]);
      store.setActiveSegmentIndex(3);

      store.goToSegment(-1);
      expect(usePreviewNavigationStore.getState().activeSegmentIndex).toBe(0);
    });

    it("正常段号跳到对应源码分段的第一张卡片", () => {
      const store = usePreviewNavigationStore.getState();
      store.setSegmentCount(5);
      store.setSegmentStarts([0, 2, 4]);

      store.goToSegment(1);
      expect(usePreviewNavigationStore.getState().activeSegmentIndex).toBe(2);

      store.goToSegment(2);
      expect(usePreviewNavigationStore.getState().activeSegmentIndex).toBe(4);
    });
  });

  describe("isExporting 导航锁定", () => {
    it("导出期间屏蔽外部导航（setActiveSegmentIndex / goNext / goPrev / goToSegment）", () => {
      const store = usePreviewNavigationStore.getState();
      store.setSegmentCount(4);
      store.setSegmentStarts([0, 2]);
      store.setActiveSegmentIndex(1);

      store.setIsExporting(true);

      store.setActiveSegmentIndex(3);
      store.goNext();
      store.goPrev();
      store.goToSegment(1);

      expect(usePreviewNavigationStore.getState().activeSegmentIndex).toBe(1);
    });

    it("导出期间允许内部 setExportSegmentIndex 在合法范围内切页", () => {
      const store = usePreviewNavigationStore.getState();
      store.setSegmentCount(3);
      store.setIsExporting(true);

      store.setExportSegmentIndex(2);
      expect(usePreviewNavigationStore.getState().activeSegmentIndex).toBe(2);

      store.setExportSegmentIndex(0);
      expect(usePreviewNavigationStore.getState().activeSegmentIndex).toBe(0);

      // 越界值被忽略
      store.setExportSegmentIndex(-1);
      store.setExportSegmentIndex(3);
      expect(usePreviewNavigationStore.getState().activeSegmentIndex).toBe(0);
    });

    it("退出导出锁定后恢复外部导航", () => {
      const store = usePreviewNavigationStore.getState();
      store.setSegmentCount(3);
      store.setIsExporting(true);
      store.goNext();
      expect(usePreviewNavigationStore.getState().activeSegmentIndex).toBe(0);

      store.setIsExporting(false);
      store.goNext();
      expect(usePreviewNavigationStore.getState().activeSegmentIndex).toBe(1);
    });
  });

  describe("setSegmentStarts 浅比较去重", () => {
    it("传入内容相同的数组时不触发订阅更新", () => {
      const store = usePreviewNavigationStore.getState();
      store.setSegmentStarts([0, 2, 5]);
      const listener = vi.fn();
      const unsubscribe = usePreviewNavigationStore.subscribe(listener);

      store.setSegmentStarts([0, 2, 5]);
      expect(listener).not.toHaveBeenCalled();

      store.setSegmentStarts([0, 3, 5]);
      expect(listener).toHaveBeenCalledTimes(1);

      unsubscribe();
    });
  });
});
