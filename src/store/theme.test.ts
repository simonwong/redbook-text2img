import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import {
  estimatePersistedSize,
  estimateTotalStorageSize,
  maxPersistedSize,
  measureOtherStorageSize,
  themeStorageKey,
} from "./persist-size";

class MemoryStorage implements Storage {
  readonly #items = new Map<string, string>();

  get length(): number {
    return this.#items.size;
  }

  clear(): void {
    this.#items.clear();
  }

  getItem(key: string): string | null {
    return this.#items.get(key) ?? null;
  }

  key(index: number): string | null {
    return [...this.#items.keys()][index] ?? null;
  }

  removeItem(key: string): void {
    this.#items.delete(key);
  }

  setItem(key: string, value: string): void {
    this.#items.set(key, value);
  }
}

type StorageListener = (event: { key: string | null }) => void;
type PageShowListener = (event: { persisted: boolean }) => void;

const storage = new MemoryStorage();
const storageListeners = new Set<StorageListener>();
const pageShowListeners = new Set<PageShowListener>();
let stores: typeof import("./theme");
let navStore: typeof import("./preview-navigation");

const dispatchStorageEvent = (key: string | null) => {
  for (const listener of storageListeners) {
    listener({ key });
  }
};

const dispatchPageShowEvent = (persisted: boolean) => {
  for (const listener of pageShowListeners) {
    listener({ persisted });
  }
};

beforeAll(async () => {
  vi.stubGlobal("window", {
    addEventListener: (
      type: string,
      listener: StorageListener | PageShowListener
    ) => {
      if (type === "storage") {
        storageListeners.add(listener as StorageListener);
      } else if (type === "pageshow") {
        pageShowListeners.add(listener as PageShowListener);
      }
    },
    localStorage: storage,
  });
  stores = await import("./theme");
  navStore = await import("./preview-navigation");
});

beforeEach(() => {
  storage.clear();
  navStore.usePreviewNavigationStore.setState({ isExporting: false });
  stores.useContentThemeStore.setState({
    currentThemeId: "clean-light",
    customThemes: [],
    overrides: {},
    previousSelection: undefined,
    storageError: null,
  });
  stores.useWatermarkStore.setState({
    showPageNumber: true,
    signature: "",
  });
});

describe("content theme store", () => {
  it("只持久化主题标识和稀疏覆盖", () => {
    stores.useContentThemeStore
      .getState()
      .updateConfiguration({ density: "compact" });

    expect(JSON.parse(storage.getItem("redbook-content-theme") ?? "")).toEqual({
      state: {
        currentThemeId: "clean-light",
        customThemes: [],
        overrides: { density: "compact" },
      },
      version: 6,
    });
  });

  it("通过 store 持久化背景覆盖", () => {
    const themeStore = stores.useContentThemeStore.getState();
    themeStore.updateConfiguration({
      background: { color: "#111827", kind: "solid" },
    });

    expect(JSON.parse(storage.getItem("redbook-content-theme") ?? "")).toEqual({
      state: {
        currentThemeId: "clean-light",
        customThemes: [],
        overrides: {
          background: { color: "#111827", kind: "solid" },
        },
      },
      version: 6,
    });
  });

  it("通过 store 撤销主题切换", () => {
    const themeStore = stores.useContentThemeStore;
    themeStore.getState().updateConfiguration({ density: "compact" });
    themeStore.getState().selectPresetTheme("reading-mode");
    themeStore.getState().undoThemeSelection();

    expect({
      currentThemeId: themeStore.getState().currentThemeId,
      overrides: themeStore.getState().overrides,
      previousSelection: themeStore.getState().previousSelection,
    }).toEqual({
      currentThemeId: "clean-light",
      overrides: { density: "compact" },
      previousSelection: undefined,
    });
  });

  it("刷新时迁移 v2 稀疏状态", async () => {
    storage.setItem(
      "redbook-content-theme",
      JSON.stringify({
        state: {
          currentThemeId: "clean-light",
          overrides: {
            accentColor: "#e64f7a",
            density: "compact",
            headingAlignment: "left",
          },
        },
        version: 2,
      })
    );
    vi.resetModules();

    const reloadedStores = await import("./theme");
    const state = reloadedStores.useContentThemeStore.getState();

    expect({
      currentThemeId: state.currentThemeId,
      overrides: state.overrides,
    }).toEqual({
      currentThemeId: "clean-light",
      // 强调色重新成为配置字段，v2 里存过的合法色值直接生效
      overrides: {
        accentColor: "#e64f7a",
        bodyHeadingAlignment: "left",
        density: "compact",
      },
    });
  });

  it("刷新时迁移 v1 完整配置", async () => {
    storage.setItem(
      "redbook-content-theme",
      JSON.stringify({
        state: {
          configuration: {
            density: "compact",
            fontId: "auto",
            headingAlignment: "left",
            headingDecoration: "none",
          },
          currentThemeId: "reading-mode",
        },
        version: 1,
      })
    );
    vi.resetModules();

    const reloadedStores = await import("./theme");
    const state = reloadedStores.useContentThemeStore.getState();

    expect({
      currentThemeId: state.currentThemeId,
      overrides: state.overrides,
    }).toEqual({
      currentThemeId: "reading-mode",
      overrides: { density: "compact" },
    });
  });

  it("刷新时保留五档密度并迁移旧字体", async () => {
    storage.setItem(
      "redbook-content-theme",
      JSON.stringify({
        state: {
          currentThemeId: "clean-light",
          overrides: { density: "snug", fontId: "rounded" },
        },
        version: 4,
      })
    );
    vi.resetModules();

    const reloadedStores = await import("./theme");

    expect(reloadedStores.useContentThemeStore.getState().overrides).toEqual({
      density: "snug",
    });
  });

  it("刷新时把旧三档密度迁移为像素等价的新档", async () => {
    storage.setItem(
      "redbook-content-theme",
      JSON.stringify({
        state: {
          currentThemeId: "reading-mode",
          overrides: { density: "balanced" },
        },
        version: 6,
      })
    );
    vi.resetModules();

    const reloadedStores = await import("./theme");

    // reading-mode 默认密度即 normal，迁移后不残留覆盖
    expect(reloadedStores.useContentThemeStore.getState().overrides).toEqual(
      {}
    );
  });

  it("刷新时让 v5 等宽字体直接生效", async () => {
    storage.setItem(
      "redbook-content-theme",
      JSON.stringify({
        state: {
          currentThemeId: "clean-light",
          overrides: { fontId: "mono" },
        },
        version: 5,
      })
    );
    vi.resetModules();

    const reloadedStores = await import("./theme");

    expect(reloadedStores.useContentThemeStore.getState().overrides).toEqual({
      fontId: "mono",
    });
  });

  it("刷新时丢弃已移除的正文标题大小覆盖并保留其他字段", async () => {
    storage.setItem(
      "redbook-content-theme",
      JSON.stringify({
        state: {
          currentThemeId: "clean-light",
          overrides: { bodyHeadingSize: "large", density: "compact" },
        },
        version: 6,
      })
    );
    vi.resetModules();

    const reloadedStores = await import("./theme");

    expect(reloadedStores.useContentThemeStore.getState().overrides).toEqual({
      density: "compact",
    });
  });

  it("刷新时丢弃已移除的内容底板覆盖并保留其他字段", async () => {
    storage.setItem(
      "redbook-content-theme",
      JSON.stringify({
        state: {
          currentThemeId: "clean-light",
          overrides: { contentSurface: "notebook", density: "compact" },
        },
        version: 6,
      })
    );
    vi.resetModules();

    const reloadedStores = await import("./theme");

    expect(reloadedStores.useContentThemeStore.getState().overrides).toEqual({
      density: "compact",
    });
  });

  it("保存自定义主题后持久化并切换到它", () => {
    const themeStore = stores.useContentThemeStore;
    themeStore.getState().updateConfiguration({ density: "compact" });

    expect(themeStore.getState().saveCustomTheme("我的主题 1")).toEqual({
      ok: true,
    });

    const persisted = JSON.parse(
      storage.getItem("redbook-content-theme") ?? ""
    );
    expect(persisted.state.currentThemeId).toBe(
      persisted.state.customThemes[0].id
    );
    expect(persisted.state.customThemes[0]).toMatchObject({
      configuration: { density: "compact" },
      name: "我的主题 1",
    });
    expect(persisted.state.overrides).toEqual({});
  });

  it("刷新后仍然选中保存的自定义主题", async () => {
    const themeStore = stores.useContentThemeStore;
    themeStore.getState().updateConfiguration({ density: "compact" });
    themeStore.getState().saveCustomTheme("我的主题 1");
    vi.resetModules();

    const reloadedStores = await import("./theme");
    const state = reloadedStores.useContentThemeStore.getState();

    expect(state.customThemes).toHaveLength(1);
    expect(state.currentThemeId).toBe(state.customThemes[0].id);
    expect(state.overrides).toEqual({});
  });

  it("达到上限时拒绝保存", () => {
    const themeStore = stores.useContentThemeStore;
    for (let index = 0; index < 8; index += 1) {
      expect(themeStore.getState().saveCustomTheme(`主题 ${index}`)).toEqual({
        ok: true,
      });
    }

    expect(themeStore.getState().saveCustomTheme("第九个")).toEqual({
      ok: false,
      reason: "limit",
    });
    expect(themeStore.getState().customThemes).toHaveLength(8);
  });

  it("持久化体积超限时拒绝保存且不写入", () => {
    const themeStore = stores.useContentThemeStore;
    const dataUrl = `data:image/jpeg;base64,${"a".repeat(3_900_000)}`;
    themeStore.getState().updateConfiguration({
      background: { dataUrl, frost: "none", kind: "image", tone: "light" },
    });
    expect(themeStore.getState().saveCustomTheme("大图一")).toEqual({
      ok: true,
    });

    expect(themeStore.getState().saveCustomTheme("大图二")).toEqual({
      ok: false,
      reason: "quota",
    });
    expect(themeStore.getState().customThemes).toHaveLength(1);
  });

  it("更新与删除自定义主题", () => {
    const themeStore = stores.useContentThemeStore;
    themeStore.getState().saveCustomTheme("我的主题 1");
    const themeId = themeStore.getState().currentThemeId;

    themeStore.getState().updateConfiguration({ density: "spacious" });
    themeStore.getState().updateCustomTheme();

    expect(themeStore.getState().overrides).toEqual({});
    expect(themeStore.getState().customThemes[0].configuration).toMatchObject({
      density: "spacious",
    });

    themeStore.getState().deleteCustomTheme(themeId);

    expect({
      currentThemeId: themeStore.getState().currentThemeId,
      customThemes: themeStore.getState().customThemes,
    }).toEqual({ currentThemeId: "clean-light", customThemes: [] });
  });

  it("估算持久化体积只算持久化的三个字段", () => {
    const state = {
      currentThemeId: "clean-light",
      customThemes: [],
      overrides: {},
      previousSelection: {
        currentThemeId: "reading-mode",
        overrides: { density: "compact" as const },
      },
    };

    expect(estimatePersistedSize(state)).toBe(
      JSON.stringify({
        currentThemeId: "clean-light",
        customThemes: [],
        overrides: {},
      }).length
    );
    expect(estimatePersistedSize(state)).toBeLessThan(maxPersistedSize);
  });

  it("主题切换和重置不修改卡片标记", () => {
    const watermarkStore = stores.useWatermarkStore;
    watermarkStore.getState().setSignature("@simon");
    watermarkStore.getState().setShowPageNumber(false);

    stores.useContentThemeStore.getState().selectPresetTheme("reading-mode");
    stores.useContentThemeStore.getState().resetConfiguration();

    expect({
      showPageNumber: watermarkStore.getState().showPageNumber,
      signature: watermarkStore.getState().signature,
    }).toEqual({ showPageNumber: false, signature: "@simon" });
  });

  it("updateConfiguration 遇到真实 QuotaExceededError 时回滚内存且返回 quota", () => {
    const themeStore = stores.useContentThemeStore;
    themeStore.getState().updateConfiguration({ density: "compact" });
    const persistedBefore = storage.getItem(themeStorageKey);

    vi.spyOn(storage, "setItem").mockImplementationOnce(() => {
      throw new DOMException("Quota exceeded", "QuotaExceededError");
    });
    const result = themeStore
      .getState()
      .updateConfiguration({ density: "spacious" });

    expect(result).toEqual({ ok: false, reason: "quota" });
    expect(themeStore.getState().overrides).toEqual({ density: "compact" });
    expect(storage.getItem(themeStorageKey)).toBe(persistedBefore);
  });

  it("saveCustomTheme 遇到真实 QuotaExceededError 时回滚内存且返回 quota", () => {
    const themeStore = stores.useContentThemeStore;
    themeStore.getState().updateConfiguration({ density: "compact" });
    const persistedBefore = storage.getItem(themeStorageKey);

    vi.spyOn(storage, "setItem").mockImplementationOnce(() => {
      throw new DOMException("Quota exceeded", "QuotaExceededError");
    });
    const result = themeStore.getState().saveCustomTheme("配额失败主题");

    expect(result).toEqual({ ok: false, reason: "quota" });
    expect(themeStore.getState().customThemes).toEqual([]);
    expect(themeStore.getState().currentThemeId).toBe("clean-light");
    expect(themeStore.getState().overrides).toEqual({ density: "compact" });
    expect(storage.getItem(themeStorageKey)).toBe(persistedBefore);
  });

  it("updateCustomTheme 在内置主题下返回 missing，遇到配额失败时回滚", () => {
    const themeStore = stores.useContentThemeStore;
    expect(themeStore.getState().updateCustomTheme()).toEqual({
      ok: false,
      reason: "missing",
    });

    themeStore.getState().saveCustomTheme("可更新主题");
    themeStore.getState().updateConfiguration({ density: "spacious" });
    const persistedBefore = storage.getItem(themeStorageKey);

    vi.spyOn(storage, "setItem").mockImplementationOnce(() => {
      throw new DOMException("Quota exceeded", "QuotaExceededError");
    });
    const result = themeStore.getState().updateCustomTheme();

    expect(result).toEqual({ ok: false, reason: "quota" });
    expect(themeStore.getState().overrides).toEqual({ density: "spacious" });
    expect(themeStore.getState().customThemes[0].configuration.density).toBe(
      "normal"
    );
    expect(storage.getItem(themeStorageKey)).toBe(persistedBefore);
  });

  it("同源其他键占用计入配额，超出总上限时拒绝写入并保持原状态", () => {
    const themeStore = stores.useContentThemeStore;
    const otherBefore = measureOtherStorageSize(storage);
    storage.setItem("redbook-markdown-content", "x".repeat(700_000));
    expect(measureOtherStorageSize(storage) - otherBefore).toBe(
      "redbook-markdown-content".length + 700_000
    );

    const dataUrl = `data:image/jpeg;base64,${"a".repeat(3_900_000)}`;
    const nextState = {
      currentThemeId: "clean-light",
      customThemes: [],
      overrides: {
        background: {
          dataUrl,
          frost: "none" as const,
          kind: "image" as const,
          tone: "light" as const,
        },
      },
    };
    expect(estimateTotalStorageSize(nextState, storage)).toBeGreaterThan(
      maxPersistedSize
    );

    const result = themeStore.getState().updateConfiguration({
      background: nextState.overrides.background,
    });
    expect(result).toEqual({ ok: false, reason: "quota" });
    expect(themeStore.getState().overrides).toEqual({});
  });

  it("多标签页：保存、更新、删除自定义主题前合并其他标签页新增的主题", () => {
    const themeStore = stores.useContentThemeStore;
    themeStore.getState().saveCustomTheme("标签 B 主题");
    const themeBId = themeStore.getState().currentThemeId;

    // 模拟标签 A 独立向 localStorage 写入了 custom-taba，而标签 B 尚未收到 storage 事件
    const currentPersisted = JSON.parse(storage.getItem(themeStorageKey) ?? "");
    const themeFromTabA = {
      ...currentPersisted.state.customThemes[0],
      id: "custom-taba",
      name: "标签 A 主题",
    };
    storage.setItem(
      themeStorageKey,
      JSON.stringify({
        state: {
          ...currentPersisted.state,
          customThemes: [...currentPersisted.state.customThemes, themeFromTabA],
        },
        version: 6,
      })
    );

    // 1. 标签 B 更新自己的主题：不能覆盖掉标签 A 的主题
    themeStore.getState().updateConfiguration({ density: "spacious" });
    expect(themeStore.getState().updateCustomTheme()).toEqual({ ok: true });
    expect(themeStore.getState().customThemes.map(({ id }) => id)).toEqual([
      themeBId,
      "custom-taba",
    ]);

    // 2. 标签 A 再新增 custom-taba2，标签 B 保存新主题时合并保留
    const afterUpdate = JSON.parse(storage.getItem(themeStorageKey) ?? "");
    storage.setItem(
      themeStorageKey,
      JSON.stringify({
        state: {
          ...afterUpdate.state,
          customThemes: [
            ...afterUpdate.state.customThemes,
            { ...themeFromTabA, id: "custom-taba2", name: "标签 A 主题 2" },
          ],
        },
        version: 6,
      })
    );
    expect(themeStore.getState().saveCustomTheme("标签 B 主题 2")).toEqual({
      ok: true,
    });
    expect(themeStore.getState().customThemes.map(({ id }) => id)).toContain(
      "custom-taba2"
    );

    // 3. 标签 A 新增 custom-taba3，标签 B 删除自己主题时保留标签 A 的主题
    const afterSave = JSON.parse(storage.getItem(themeStorageKey) ?? "");
    storage.setItem(
      themeStorageKey,
      JSON.stringify({
        state: {
          ...afterSave.state,
          customThemes: [
            ...afterSave.state.customThemes,
            { ...themeFromTabA, id: "custom-taba3", name: "标签 A 主题 3" },
          ],
        },
        version: 6,
      })
    );
    themeStore.getState().deleteCustomTheme(themeBId);
    const remainingIds = themeStore.getState().customThemes.map(({ id }) => id);
    expect(remainingIds).not.toContain(themeBId);
    expect(remainingIds).toContain("custom-taba3");
  });

  it("已有存储超 4.5M 时，小改动（如密度/比例）与缩小体积仍允许写入；真实配额失败才回滚并报告面板错误", () => {
    const themeStore = stores.useContentThemeStore;
    const largeImage = `data:image/jpeg;base64,${"a".repeat(2_950_000)}`;
    expect(
      themeStore.getState().updateConfiguration({
        background: {
          dataUrl: largeImage,
          frost: "none",
          kind: "image",
          tone: "light",
        },
      })
    ).toEqual({ ok: true });
    // 同源其他键占 1.6M，使总计 > 4.5M
    storage.setItem("redbook-markdown-content", "x".repeat(1_600_000));

    // 改密度不走 4.5M 人工拦截，真实 setItem 成功时应生效
    expect(
      themeStore.getState().updateConfiguration({ density: "compact" })
    ).toEqual({ ok: true });
    expect(themeStore.getState().overrides.density).toBe("compact");
    expect(themeStore.getState().storageError).toBeNull();

    // 真实 localStorage 抛配额异常时，selectPresetTheme 与 updateConfiguration 均回滚并设置 storageError
    vi.spyOn(storage, "setItem").mockImplementationOnce(() => {
      throw new DOMException("Quota exceeded", "QuotaExceededError");
    });
    expect(themeStore.getState().selectPresetTheme("reading-mode")).toEqual({
      ok: false,
      reason: "quota",
    });
    expect(themeStore.getState().currentThemeId).toBe("clean-light");
    expect(themeStore.getState().storageError).toBeTruthy();

    themeStore.getState().clearStorageError();
    expect(themeStore.getState().storageError).toBeNull();
  });

  it("多标签页：遗漏 storage 事件时，已删除的自定义主题不会复活；pageshow(persisted) 同步删除", () => {
    const themeStore = stores.useContentThemeStore;
    themeStore.getState().saveCustomTheme("待删除主题");
    const deletedId = themeStore.getState().currentThemeId;

    // 模拟另一个标签页删掉了该主题（未派发 storage 事件给本页）
    storage.setItem(
      themeStorageKey,
      JSON.stringify({
        state: {
          currentThemeId: "clean-light",
          customThemes: [],
          overrides: {},
        },
        version: 6,
      })
    );

    // 本页改一个字段，不能把 deletedId 复活写回 storage
    expect(
      themeStore.getState().updateConfiguration({ aspectRatio: "1:1" })
    ).toEqual({ ok: true });
    expect(themeStore.getState().customThemes).toEqual([]);
    const persisted = JSON.parse(storage.getItem(themeStorageKey) ?? "");
    expect(persisted.state.customThemes).toEqual([]);
    expect(persisted.state.currentThemeId).not.toBe(deletedId);

    // bfcache 恢复触发 pageshow(persisted=true) 同步别处新增/删除的主题
    storage.setItem(
      themeStorageKey,
      JSON.stringify({
        state: {
          currentThemeId: "clean-light",
          customThemes: [
            {
              configuration: { density: "compact" },
              createdAt: 2,
              id: "custom-bfcache",
              name: "恢复同步主题",
            },
          ],
          overrides: {},
        },
        version: 6,
      })
    );
    dispatchPageShowEvent(true);
    expect(themeStore.getState().customThemes.map(({ id }) => id)).toEqual([
      "custom-bfcache",
    ]);
  });

  it("多标签页：storage 事件仅同步 customThemes，保留本页选择、微调与撤销记录；导出期间推迟同步", () => {
    const themeStore = stores.useContentThemeStore;
    themeStore.getState().updateConfiguration({ density: "compact" });
    themeStore.getState().selectPresetTheme("apple-notes");
    const previousBefore = themeStore.getState().previousSelection;
    expect(previousBefore).toBeDefined();

    storage.setItem(
      themeStorageKey,
      JSON.stringify({
        state: {
          currentThemeId: "reading-mode",
          customThemes: [
            {
              configuration: { density: "spacious" },
              createdAt: 1,
              id: "custom-sync1",
              name: "同步主题",
            },
          ],
          overrides: { density: "relaxed" },
        },
        version: 6,
      })
    );

    // 其他键变更不触发主题同步
    dispatchStorageEvent("redbook-watermark");
    expect(themeStore.getState().customThemes).toEqual([]);

    // 导出期间收到 storage 事件先推迟，导出结束后自动补齐
    navStore.usePreviewNavigationStore.setState({ isExporting: true });
    dispatchStorageEvent(themeStorageKey);
    expect(themeStore.getState().customThemes).toEqual([]);

    navStore.usePreviewNavigationStore.setState({ isExporting: false });
    expect(themeStore.getState().customThemes.map(({ id }) => id)).toEqual([
      "custom-sync1",
    ]);
    // 本页的主题选择和撤销记录均保持不变
    expect(themeStore.getState().currentThemeId).toBe("apple-notes");
    expect(themeStore.getState().previousSelection).toEqual(previousBefore);

    // 存在本页未保存微调时，别处 storage 事件同样只同步 customThemes、不覆盖 overrides
    themeStore.getState().updateConfiguration({ aspectRatio: "1:1" });
    storage.setItem(
      themeStorageKey,
      JSON.stringify({
        state: {
          currentThemeId: "clean-dark",
          customThemes: [],
          overrides: { density: "spacious" },
        },
        version: 6,
      })
    );
    dispatchStorageEvent(themeStorageKey);
    expect(themeStore.getState().customThemes).toEqual([]);
    expect(themeStore.getState().currentThemeId).toBe("apple-notes");
    expect(themeStore.getState().overrides).toEqual({ aspectRatio: "1:1" });
  });

  it("高占用时磨砂切换不被误判为图片上传，且失败写入/早退命令/清空 storage 均不会复活已删主题", () => {
    const themeStore = stores.useContentThemeStore;
    const largeImage = `data:image/jpeg;base64,${"a".repeat(2_950_000)}`;
    const bg = {
      dataUrl: largeImage,
      frost: "none" as const,
      kind: "image" as const,
      tone: "light" as const,
    };
    expect(
      themeStore.getState().updateConfiguration({ background: bg })
    ).toEqual({ ok: true });
    storage.setItem("redbook-markdown-content", "x".repeat(1_600_000));

    // 同一张图切磨砂：不触发 4.5M 图片上传预检，真实 setItem 成功即生效
    expect(
      themeStore.getState().updateConfiguration({
        background: { ...bg, frost: "medium" },
      })
    ).toEqual({ ok: true });
    expect(themeStore.getState().overrides.background).toEqual({
      ...bg,
      frost: "medium",
    });

    // 真实 setItem 抛错时，磨砂切换也通过面板级 storageError 提示
    vi.spyOn(storage, "setItem").mockImplementationOnce(() => {
      throw new DOMException("Quota exceeded", "QuotaExceededError");
    });
    expect(
      themeStore.getState().updateConfiguration({
        background: { ...bg, frost: "strong" },
      })
    ).toEqual({ ok: false, reason: "quota" });
    expect(themeStore.getState().storageError).toBeTruthy();
    themeStore.getState().clearStorageError();

    // Astra H1：先保存自定义主题，再模拟别处删掉（且漏收 storage 事件）
    storage.clear();
    themeStore.setState({
      currentThemeId: "clean-light",
      customThemes: [],
      overrides: {},
      previousSelection: undefined,
      storageError: null,
    });
    expect(themeStore.getState().saveCustomTheme("会被别处删除")).toEqual({
      ok: true,
    });
    storage.setItem(
      themeStorageKey,
      JSON.stringify({
        state: {
          currentThemeId: "clean-light",
          customThemes: [],
          overrides: {},
        },
        version: 6,
      })
    );

    // 触发早退命令 updateCustomTheme() -> 返回 missing，并把对齐后的空目录同步进内存
    expect(themeStore.getState().updateCustomTheme()).toEqual({
      ok: false,
      reason: "missing",
    });
    // 紧接着做一次小改动：已删主题绝不会复活
    expect(
      themeStore.getState().updateConfiguration({ density: "compact" })
    ).toEqual({ ok: true });
    expect(themeStore.getState().customThemes).toEqual([]);
    const afterRetry = JSON.parse(storage.getItem(themeStorageKey) ?? "");
    expect(afterRetry.state.customThemes).toEqual([]);

    // 别处 removeItem 清空键（漏收 storage 事件）后再修改，同样不复活旧自定义主题
    expect(themeStore.getState().saveCustomTheme("会被清空")).toEqual({
      ok: true,
    });
    storage.removeItem(themeStorageKey);
    expect(
      themeStore.getState().updateConfiguration({ density: "spacious" })
    ).toEqual({ ok: true });
    expect(themeStore.getState().customThemes).toEqual([]);
  });

  it("浏览器 window.localStorage 不可访问时显式返回失败并回滚，不静默报成功", async () => {
    vi.resetModules();
    vi.stubGlobal("window", {
      addEventListener: () => undefined,
      get localStorage() {
        throw new DOMException("SecurityError", "SecurityError");
      },
    });
    try {
      const blockedStores = await import("./theme");
      const store = blockedStores.useContentThemeStore;
      expect(store.getState().saveCustomTheme("不可用存储")).toEqual({
        ok: false,
        reason: "quota",
      });
      expect(store.getState().customThemes).toEqual([]);
      expect(
        store.getState().updateConfiguration({ density: "compact" })
      ).toEqual({ ok: false, reason: "quota" });
      expect(store.getState().overrides).toEqual({});
      expect(store.getState().storageError).toBeTruthy();
    } finally {
      vi.stubGlobal("window", {
        addEventListener: (
          type: string,
          listener: StorageListener | PageShowListener
        ) => {
          if (type === "storage") {
            storageListeners.add(listener as StorageListener);
          } else if (type === "pageshow") {
            pageShowListeners.add(listener as PageShowListener);
          }
        },
        localStorage: storage,
      });
    }
  });

  it("useWatermarkStore 损坏持久化数据回落默认值且保留动作函数", async () => {
    storage.setItem(
      "redbook-watermark",
      JSON.stringify({
        state: {
          setSignature: "broken",
          showPageNumber: "not-a-boolean",
          signature: 12_345,
        },
        version: 0,
      })
    );
    vi.resetModules();

    const reloadedStores = await import("./theme");
    const watermark = reloadedStores.useWatermarkStore.getState();

    expect(watermark.showPageNumber).toBe(true);
    expect(watermark.signature).toBe("");
    expect(typeof watermark.setSignature).toBe("function");
    expect(typeof watermark.setShowPageNumber).toBe("function");
  });
});
