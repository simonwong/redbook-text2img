import type { StyleSystemState } from "@/lib/style-system/style-system";

export const themeStorageKey = "redbook-content-theme";
export const themeStorageVersion = 6;

/**
 * 持久化体积上限（字符数）。localStorage 每源通常只有 5MB 左右，
 * 图片背景的 data URL 会随自定义主题一起写进去，留出余量后取 4.5M。
 */
export const maxPersistedSize = 4_500_000;

export type PersistedStyleState = Pick<
  StyleSystemState,
  "currentThemeId" | "customThemes" | "overrides"
>;

/**
 * 提取需要持久化的主题字段，供 persist 的 partialize 与体积估算共用唯一定义。
 */
export const pickPersistedStyleState = (
  state: StyleSystemState
): PersistedStyleState => ({
  currentThemeId: state.currentThemeId,
  customThemes: state.customThemes,
  overrides: state.overrides,
});

/**
 * 估算主题状态写进 localStorage 的体积。
 */
export const estimatePersistedSize = (state: StyleSystemState): number =>
  JSON.stringify(pickPersistedStyleState(state)).length;

/**
 * 统计同源 localStorage 中除指定键外的其他键占用字符数（键名 + 值）。
 */
export const measureOtherStorageSize = (
  storage: Storage | undefined,
  excludeKey: string = themeStorageKey
): number => {
  if (!storage) {
    return 0;
  }
  let total = 0;
  try {
    for (let index = 0; index < storage.length; index += 1) {
      const key = storage.key(index);
      if (key === null || key === excludeKey) {
        continue;
      }
      const value = storage.getItem(key) ?? "";
      total += key.length + value.length;
    }
  } catch {
    return 0;
  }
  return total;
};

/**
 * 估算写入新主题状态后，当前源 localStorage 的总占用字符数（含其他键与封装壳）。
 */
export const estimateTotalStorageSize = (
  state: StyleSystemState,
  storage?: Storage,
  storageKey: string = themeStorageKey
): number =>
  measureOtherStorageSize(storage, storageKey) +
  storageKey.length +
  JSON.stringify({
    state: pickPersistedStyleState(state),
    version: themeStorageVersion,
  }).length;
