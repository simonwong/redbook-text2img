import { beforeEach, describe, expect, it, vi } from "vitest";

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

const storage = new MemoryStorage();

beforeEach(() => {
  storage.clear();
  vi.resetModules();
  vi.stubGlobal("localStorage", storage);
  vi.stubGlobal("window", {
    addEventListener: vi.fn(),
    localStorage: storage,
  });
  vi.stubGlobal("document", {
    addEventListener: vi.fn(),
    visibilityState: "visible",
  });
});

describe("markdown content store schema safety", () => {
  it("损坏的持久化数据回落默认正文和未修改状态，且不覆盖动作方法", async () => {
    storage.setItem(
      "redbook-markdown-content",
      JSON.stringify({
        state: {
          content: null,
          isChange: "yes",
          setContent: "corrupted",
        },
        version: 0,
      })
    );

    const { useMarkdownContentStore } = await import("./markdown-content");
    const state = useMarkdownContentStore.getState();

    expect(typeof state.content).toBe("string");
    expect(state.content.length).toBeGreaterThan(0);
    expect(state.isChange).toBe(false);
    expect(typeof state.setContent).toBe("function");
    expect(typeof state.resetContent).toBe("function");
  });

  it("非对象持久化载荷回落默认值", async () => {
    storage.setItem(
      "redbook-markdown-content",
      JSON.stringify({ state: ["bad"], version: 0 })
    );

    const { useMarkdownContentStore } = await import("./markdown-content");
    const state = useMarkdownContentStore.getState();

    expect(typeof state.content).toBe("string");
    expect(state.content).toContain("欢迎使用图片生成器");
    expect(state.isChange).toBe(false);
  });

  it("合法持久化数据正常水合且 partialize 只保留数据字段", async () => {
    storage.setItem(
      "redbook-markdown-content",
      JSON.stringify({
        state: { content: "# 自定义标题", isChange: true },
        version: 0,
      })
    );

    const { useMarkdownContentStore } = await import("./markdown-content");
    const state = useMarkdownContentStore.getState();

    expect(state.content).toBe("# 自定义标题");
    expect(state.isChange).toBe(true);

    const { partialize } = useMarkdownContentStore.persist.getOptions();
    expect(partialize?.(state)).toEqual({
      content: "# 自定义标题",
      isChange: true,
    });
  });
});
