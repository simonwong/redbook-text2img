import { create } from "zustand";
import { devtools, persist } from "zustand/middleware";

interface PaginationState {
  /** 自动拆分：内容超出卡片时自动续到下一张，默认开启 */
  autoSplit: boolean;
  setAutoSplit: (autoSplit: boolean) => void;
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/** 分页偏好，独立于主题和样式配置，切换或重置主题时保持不变 */
export const usePaginationStore = create<PaginationState>()(
  devtools(
    persist(
      (set) => ({
        autoSplit: true,
        setAutoSplit: (autoSplit: boolean) => set({ autoSplit }),
      }),
      {
        merge: (persisted, current) => {
          const data = isRecord(persisted) ? persisted : {};
          return {
            ...current,
            autoSplit:
              typeof data.autoSplit === "boolean"
                ? data.autoSplit
                : current.autoSplit,
          };
        },
        name: "redbook-pagination",
        partialize: (state) => ({
          autoSplit: state.autoSplit,
        }),
      }
    ),
    { enabled: process.env.NODE_ENV === "development" }
  )
);
