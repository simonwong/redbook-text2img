import { create } from "zustand";
import type { StateStorage } from "zustand/middleware";
import { createJSONStorage, devtools, persist } from "zustand/middleware";
import type {
  CustomTheme,
  StyleConfiguration,
  StyleSystemState,
} from "@/lib/style-system/style-system";
import { maxCustomThemes, styleSystem } from "@/lib/style-system/style-system";
import {
  estimatePersistedSize,
  estimateTotalStorageSize,
  maxPersistedSize,
  pickPersistedStyleState,
  themeStorageKey,
  themeStorageVersion,
} from "./persist-size";
import { usePreviewNavigationStore } from "./preview-navigation";

// ============================================================
// Content Theme (Image/Markdown styling)
// ============================================================

const STORAGE_QUOTA_ERROR_MESSAGE =
  "本地存储不可用或空间不足，修改未保存。请删除部分自定义主题或换一张更小的背景图。";

/** 保存失败的原因：已达上限、名称非法、本地存储放不下 */
export type SaveCustomThemeResult =
  | { readonly ok: true }
  | { readonly ok: false; readonly reason: "limit" | "name" | "quota" };

export type UpdateConfigurationResult =
  { readonly ok: true } | { readonly ok: false; readonly reason: "quota" };

export type UpdateCustomThemeResult =
  | { readonly ok: true }
  | { readonly ok: false; readonly reason: "missing" | "quota" };

interface ContentThemeState extends StyleSystemState {
  clearStorageError: () => void;
  deleteCustomTheme: (id: string) => UpdateConfigurationResult;
  resetConfiguration: () => UpdateConfigurationResult;
  resetConfigurationField: (
    field: keyof StyleConfiguration
  ) => UpdateConfigurationResult;
  saveCustomTheme: (name: string) => SaveCustomThemeResult;
  selectPresetTheme: (themeId: string) => UpdateConfigurationResult;
  storageError: string | null;
  undoThemeSelection: () => UpdateConfigurationResult;
  updateConfiguration: (
    patch: Partial<StyleConfiguration>
  ) => UpdateConfigurationResult;
  updateCustomTheme: () => UpdateCustomThemeResult;
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const getLocalStorage = (): Storage | undefined => {
  if (typeof window === "undefined") {
    return undefined;
  }
  try {
    return window.localStorage;
  } catch {
    return undefined;
  }
};

let skipNextPersist = false;
let lastObservedRaw: string | null | undefined;
let pendingStorageSync = false;

const createThemeStateStorage = (): StateStorage => ({
  getItem: (name) => {
    const storage = getLocalStorage();
    if (!storage) {
      return null;
    }
    try {
      const value = storage.getItem(name);
      if (name === themeStorageKey) {
        lastObservedRaw = value;
      }
      return value;
    } catch {
      return null;
    }
  },
  removeItem: (name) => {
    const storage = getLocalStorage();
    if (!storage) {
      return;
    }
    try {
      storage.removeItem(name);
      if (name === themeStorageKey) {
        lastObservedRaw = null;
      }
    } catch {
      // Ignore storage access errors
    }
  },
  setItem: (name, value) => {
    if (skipNextPersist) {
      return;
    }
    // 服务端渲染没有 window，跳过落盘；浏览器环境下若 localStorage 不可访问则显式抛错，
    // 防止保存自定义主题或样式修改时静默报成功而刷新丢失。
    if (typeof window === "undefined") {
      return;
    }
    const storage = getLocalStorage();
    if (!storage) {
      throw new Error("localStorage unavailable");
    }
    storage.setItem(name, value);
    if (name === themeStorageKey) {
      lastObservedRaw = value;
    }
  },
});

const parsePersistedCustomThemes = (
  raw: string | null
): readonly CustomTheme[] | undefined => {
  if (raw === null) {
    return [];
  }
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!(isRecord(parsed) && "state" in parsed)) {
      return undefined;
    }
    return styleSystem.hydrate(parsed.state).customThemes;
  } catch {
    return undefined;
  }
};

const initialStyleState = styleSystem.hydrate(undefined);

const applySyncedCustomThemes = (
  state: StyleSystemState,
  customThemes: readonly CustomTheme[]
): StyleSystemState => {
  const candidate: StyleSystemState = {
    currentThemeId: state.currentThemeId,
    customThemes,
    overrides: state.overrides,
    previousSelection: state.previousSelection,
  };
  const catalogIds = new Set(
    styleSystem.catalog(candidate).map((item) => item.id)
  );
  const currentStillExists = catalogIds.has(state.currentThemeId);
  const previousStillExists =
    state.previousSelection !== undefined &&
    catalogIds.has(state.previousSelection.currentThemeId);
  return {
    currentThemeId: currentStillExists
      ? state.currentThemeId
      : initialStyleState.currentThemeId,
    customThemes,
    overrides: currentStillExists ? state.overrides : {},
    previousSelection: previousStillExists
      ? state.previousSelection
      : undefined,
  };
};

interface ReconcileResult {
  changed: boolean;
  raw: string | null;
  state: StyleSystemState;
}

/**
 * 若其他标签页更新、删除或清空了自定义主题（包括遗漏 storage 事件的场景），
 * 读取 localStorage 中的权威自定义主题列表，但不提前推进 lastObservedRaw；
 * 只有当对齐结果真正落入内存或成功落盘后才更新缓存，避免早退/失败回滚后复活已删主题。
 */
const reconcileWithPersistedCustomThemes = (
  state: StyleSystemState
): ReconcileResult => {
  const storage = getLocalStorage();
  if (!storage) {
    return { changed: false, raw: null, state };
  }
  let raw: string | null;
  try {
    raw = storage.getItem(themeStorageKey);
  } catch {
    return { changed: false, raw: null, state };
  }
  if (raw === lastObservedRaw) {
    return { changed: false, raw, state };
  }
  // 首次尚未向 storage 落盘（lastObservedRaw 未初始化且 raw 为空）时保留内存中的自定义主题
  if (raw === null && lastObservedRaw === undefined) {
    return { changed: false, raw: null, state };
  }
  const persisted = parsePersistedCustomThemes(raw);
  if (persisted === undefined) {
    return { changed: false, raw, state };
  }
  return {
    changed: true,
    raw,
    state: applySyncedCustomThemes(state, persisted),
  };
};

const toStyleState = (next: StyleSystemState): StyleSystemState => ({
  currentThemeId: next.currentThemeId,
  customThemes: next.customThemes,
  overrides: next.overrides,
  previousSelection: next.previousSelection,
});

export const useContentThemeStore = create<ContentThemeState>()(
  devtools(
    persist(
      (set, get) => {
        const setSilently = (partial: Partial<ContentThemeState>) => {
          skipNextPersist = true;
          try {
            set(partial);
          } finally {
            skipNextPersist = false;
          }
        };

        /** 若对齐观察到跨标签变化但当前命令早退，先把对齐后的目录同步到内存再推进缓存 */
        const commitReconciledInMemory = (reconciled: ReconcileResult) => {
          if (!reconciled.changed) {
            return;
          }
          setSilently(toStyleState(reconciled.state));
          lastObservedRaw = reconciled.raw;
        };

        const rollbackState = (
          reconciled: ReconcileResult,
          storageError: string | null
        ) => {
          setSilently({ ...toStyleState(reconciled.state), storageError });
          if (reconciled.changed) {
            lastObservedRaw = reconciled.raw;
          }
        };

        /**
         * 原子写入：仅对会显著增加体积的操作（保存/更新自定义主题、新上传/更换背景图）
         * 在「新体积超过 4.5M 预留上限且比当前更大」时预先拦截；磨砂/密度等小改动与缩小体积
         * 交由真实 localStorage.setItem 判断，不可用或配额抛错时原子回滚。
         */
        const commitWrite = (
          reconciled: ReconcileResult,
          next: StyleSystemState,
          options: { precheckQuota: boolean; reportPanelError: boolean }
        ): UpdateConfigurationResult => {
          const storage = getLocalStorage();
          if (
            options.precheckQuota &&
            estimatePersistedSize(next) >
              estimatePersistedSize(reconciled.state) &&
            estimateTotalStorageSize(next, storage) > maxPersistedSize
          ) {
            rollbackState(
              reconciled,
              options.reportPanelError ? STORAGE_QUOTA_ERROR_MESSAGE : null
            );
            return { ok: false, reason: "quota" };
          }
          try {
            set({ ...toStyleState(next), storageError: null });
            return { ok: true };
          } catch {
            rollbackState(
              reconciled,
              options.reportPanelError ? STORAGE_QUOTA_ERROR_MESSAGE : null
            );
            return { ok: false, reason: "quota" };
          }
        };

        return {
          ...initialStyleState,
          storageError: null,

          clearStorageError: () => setSilently({ storageError: null }),

          deleteCustomTheme: (id: string): UpdateConfigurationResult => {
            const reconciled = reconcileWithPersistedCustomThemes(get());
            const next = styleSystem.transition(reconciled.state, {
              id,
              type: "delete-custom-theme",
            });
            return commitWrite(reconciled, next, {
              precheckQuota: false,
              reportPanelError: true,
            });
          },

          resetConfiguration: (): UpdateConfigurationResult => {
            const reconciled = reconcileWithPersistedCustomThemes(get());
            const next = styleSystem.transition(reconciled.state, {
              type: "reset-configuration",
            });
            return commitWrite(reconciled, next, {
              precheckQuota: false,
              reportPanelError: true,
            });
          },

          resetConfigurationField: (
            field: keyof StyleConfiguration
          ): UpdateConfigurationResult => {
            const reconciled = reconcileWithPersistedCustomThemes(get());
            const next = styleSystem.transition(reconciled.state, {
              field,
              type: "reset-field",
            });
            return commitWrite(reconciled, next, {
              precheckQuota: false,
              reportPanelError: true,
            });
          },

          saveCustomTheme: (name: string): SaveCustomThemeResult => {
            const reconciled = reconcileWithPersistedCustomThemes(get());
            if (reconciled.state.customThemes.length >= maxCustomThemes) {
              commitReconciledInMemory(reconciled);
              return { ok: false, reason: "limit" };
            }
            const next = styleSystem.transition(reconciled.state, {
              name,
              type: "save-custom-theme",
            });
            if (
              next.customThemes.length === reconciled.state.customThemes.length
            ) {
              commitReconciledInMemory(reconciled);
              return { ok: false, reason: "name" };
            }
            return commitWrite(reconciled, next, {
              precheckQuota: true,
              reportPanelError: false,
            });
          },

          selectPresetTheme: (themeId: string): UpdateConfigurationResult => {
            const reconciled = reconcileWithPersistedCustomThemes(get());
            const next = styleSystem.transition(reconciled.state, {
              themeId,
              type: "select-theme",
            });
            return commitWrite(reconciled, next, {
              precheckQuota: false,
              reportPanelError: true,
            });
          },

          undoThemeSelection: (): UpdateConfigurationResult => {
            const reconciled = reconcileWithPersistedCustomThemes(get());
            const next = styleSystem.transition(reconciled.state, {
              type: "undo-theme-selection",
            });
            return commitWrite(reconciled, next, {
              precheckQuota: false,
              reportPanelError: true,
            });
          },

          updateConfiguration: (
            patch: Partial<StyleConfiguration>
          ): UpdateConfigurationResult => {
            const reconciled = reconcileWithPersistedCustomThemes(get());
            const currentBackground = styleSystem.read(reconciled.state)
              .configuration.background;
            // 仅当真正上传/更换图片 dataUrl 时归类为图片上传；磨砂档位切换复用同一张图，不走 4.5M 预检
            const isImageUpload =
              patch.background?.kind === "image" &&
              (currentBackground.kind !== "image" ||
                patch.background.dataUrl !== currentBackground.dataUrl);
            const next = styleSystem.transition(reconciled.state, {
              patch,
              type: "update-configuration",
            });
            return commitWrite(reconciled, next, {
              precheckQuota: isImageUpload,
              reportPanelError: !isImageUpload,
            });
          },

          updateCustomTheme: (): UpdateCustomThemeResult => {
            const reconciled = reconcileWithPersistedCustomThemes(get());
            if (
              !reconciled.state.customThemes.some(
                (theme) => theme.id === reconciled.state.currentThemeId
              )
            ) {
              commitReconciledInMemory(reconciled);
              return { ok: false, reason: "missing" };
            }
            const next = styleSystem.transition(reconciled.state, {
              type: "update-custom-theme",
            });
            return commitWrite(reconciled, next, {
              precheckQuota: true,
              reportPanelError: false,
            });
          },
        };
      },
      {
        merge: (persisted, current) => ({
          ...current,
          ...styleSystem.hydrate(persisted),
          previousSelection: undefined,
          storageError: null,
        }),
        migrate: styleSystem.hydrate,
        name: themeStorageKey,
        partialize: (state) => pickPersistedStyleState(state),
        storage: createJSONStorage(() => createThemeStateStorage()),
        version: themeStorageVersion,
      }
    ),
    { enabled: process.env.NODE_ENV === "development" }
  )
);

/**
 * 跨标签页仅同步 customThemes 列表，保留当前标签页的选择、未保存微调与撤销记录；
 * 仅当当前选中的自定义主题已在别处被删除时才回落默认主题。
 */
const syncCustomThemesFromStorage = () => {
  const storage = getLocalStorage();
  if (!storage) {
    return;
  }
  let raw: string | null;
  try {
    raw = storage.getItem(themeStorageKey);
  } catch {
    return;
  }
  const persisted = parsePersistedCustomThemes(raw);
  if (persisted === undefined) {
    return;
  }
  const current = useContentThemeStore.getState();
  const next = applySyncedCustomThemes(current, persisted);
  skipNextPersist = true;
  try {
    useContentThemeStore.setState(toStyleState(next));
    lastObservedRaw = raw;
  } finally {
    skipNextPersist = false;
  }
};

const scheduleCustomThemesSync = () => {
  if (usePreviewNavigationStore.getState().isExporting) {
    pendingStorageSync = true;
    return;
  }
  pendingStorageSync = false;
  syncCustomThemesFromStorage();
};

usePreviewNavigationStore.subscribe((state, previous) => {
  if (previous.isExporting && !state.isExporting && pendingStorageSync) {
    pendingStorageSync = false;
    syncCustomThemesFromStorage();
  }
});

if (
  typeof window !== "undefined" &&
  typeof window.addEventListener === "function"
) {
  window.addEventListener("storage", (event) => {
    if (event.key === themeStorageKey || event.key === null) {
      scheduleCustomThemesSync();
    }
  });
  window.addEventListener("pageshow", (event) => {
    if (event.persisted) {
      scheduleCustomThemesSync();
    }
  });
}

// ============================================================
// Watermark (署名/页码，卡片附属内容，独立于主题风格)
// ============================================================

interface WatermarkState {
  setShowPageNumber: (showPageNumber: boolean) => void;
  setSignature: (signature: string) => void;
  showPageNumber: boolean;
  signature: string;
}

export const useWatermarkStore = create<WatermarkState>()(
  devtools(
    persist(
      (set) => ({
        setShowPageNumber: (showPageNumber: boolean) => set({ showPageNumber }),

        setSignature: (signature: string) => set({ signature }),
        showPageNumber: true,
        signature: "",
      }),
      {
        merge: (persisted, current) => {
          const data = isRecord(persisted) ? persisted : {};
          return {
            ...current,
            showPageNumber:
              typeof data.showPageNumber === "boolean"
                ? data.showPageNumber
                : current.showPageNumber,
            signature:
              typeof data.signature === "string"
                ? data.signature
                : current.signature,
          };
        },
        name: "redbook-watermark",
        partialize: (state) => ({
          showPageNumber: state.showPageNumber,
          signature: state.signature,
        }),
      }
    ),
    { enabled: process.env.NODE_ENV === "development" }
  )
);

// ============================================================
// Settings Panel Visibility
// ============================================================

interface SettingsPanelState {
  isOpen: boolean;
  setIsOpen: (isOpen: boolean) => void;
  toggle: () => void;
}

export const useSettingsPanelStore = create<SettingsPanelState>()((set) => ({
  isOpen: false,
  setIsOpen: (isOpen: boolean) => set({ isOpen }),
  toggle: () => set((state) => ({ isOpen: !state.isOpen })),
}));
