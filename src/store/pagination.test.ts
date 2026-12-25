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
  vi.stubGlobal("window", { localStorage: storage });
});

describe("pagination store schema safety", () => {
  it("损坏的 autoSplit 持久化数据回落默认值 true 且保留动作函数", async () => {
    storage.setItem(
      "redbook-pagination",
      JSON.stringify({
        state: {
          autoSplit: "false",
          setAutoSplit: 42,
        },
        version: 0,
      })
    );

    const { usePaginationStore } = await import("./pagination");
    const state = usePaginationStore.getState();

    expect(state.autoSplit).toBe(true);
    expect(typeof state.setAutoSplit).toBe("function");
  });

  it("非对象持久化载荷回落默认值 true", async () => {
    storage.setItem(
      "redbook-pagination",
      JSON.stringify({ state: null, version: 0 })
    );

    const { usePaginationStore } = await import("./pagination");
    expect(usePaginationStore.getState().autoSplit).toBe(true);
  });

  it("合法布尔值正常水合且 partialize 只保留 autoSplit", async () => {
    storage.setItem(
      "redbook-pagination",
      JSON.stringify({ state: { autoSplit: false }, version: 0 })
    );

    const { usePaginationStore } = await import("./pagination");
    const state = usePaginationStore.getState();

    expect(state.autoSplit).toBe(false);
    const { partialize } = usePaginationStore.persist.getOptions();
    expect(partialize?.(state)).toEqual({ autoSplit: false });
  });
});
