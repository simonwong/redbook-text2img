import "fake-indexeddb/auto";
import { afterEach, expect, it, vi } from "vitest";
import { useMarkdownContentStore } from "../../store/markdown-content";
import { imageAssets } from "./image-assets";

const pixels = new Blob(["pixels"], { type: "image/png" });

function canvasEnvironment() {
  vi.stubGlobal(
    "Image",
    class {
      naturalWidth = 1;
      naturalHeight = 1;
      onload: (() => void) | null = null;
      set src(_value: string) {
        queueMicrotask(() => this.onload?.());
      }
    }
  );
  vi.stubGlobal("createImageBitmap", async () => ({
    close: vi.fn(),
    height: 1,
    width: 1,
  }));
  vi.stubGlobal("document", {
    createElement: () => ({
      getContext: () => ({
        drawImage: vi.fn(),
        getImageData: () => ({ data: new Uint8ClampedArray([255, 0, 0, 0]) }),
      }),
      toBlob: (callback: (blob: Blob) => void) => callback(pixels),
    }),
  });
}
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

it("删除引用、重置、恢复正文均保留资产；显式清理移除列表与 ready 快照", async () => {
  canvasEnvironment();
  const id = await imageAssets.import(pixels);
  const content = `![说明](image:${id})`;
  useMarkdownContentStore.getState().setContent(content);
  expect(await imageAssets.list()).toContain(id);
  useMarkdownContentStore.getState().setContent("");
  useMarkdownContentStore.getState().resetContent();
  useMarkdownContentStore.getState().setContent(content);
  await imageAssets.load(id);
  const snapshot = imageAssets.snapshot(id);
  expect(snapshot?.status).toBe("ready");
  if (snapshot?.status !== "ready") {
    throw new Error("Image missing");
  }
  expect(await (await fetch(snapshot.url)).text()).toBe("pixels");
  await imageAssets.delete(id);
  expect(await imageAssets.list()).not.toContain(id);
  await imageAssets.load(id);
  expect(imageAssets.snapshot(id)).toEqual({ status: "missing" });
});

it("瞬时读取失败显示占位且可重试，不降级会话存储", async () => {
  vi.resetModules();
  const { IDBObjectStore } = await import("fake-indexeddb");
  const { createIndexedDBImageStore } = await import("./store");
  const store = await createIndexedDBImageStore();
  const id = await store.put(pixels);
  const { imageAssets: assets } = await import("./image-assets");
  const get = vi
    .spyOn(IDBObjectStore.prototype, "get")
    .mockImplementationOnce(() => {
      throw new Error("temporary read failure");
    });
  const changed = vi.fn();
  const unsubscribe = assets.subscribe(changed);
  await assets.load(id);
  expect(assets.snapshot(id)).toEqual({ status: "missing" });
  expect(assets.isSessionOnly()).toBe(false);
  expect(changed).toHaveBeenCalledTimes(1);
  await assets.load(id);
  expect(assets.snapshot(id)?.status).toBe("ready");
  get.mockRestore();
  unsubscribe();
});

it("写入失败才进入会话存储，图片仍可读与删除", async () => {
  vi.resetModules();
  canvasEnvironment();
  const { IDBObjectStore } = await import("fake-indexeddb");
  const put = vi
    .spyOn(IDBObjectStore.prototype, "put")
    .mockImplementationOnce(() => {
      throw new Error("quota");
    });
  const { imageAssets: assets } = await import("./image-assets");
  const id = await assets.import(pixels);
  expect(assets.isSessionOnly()).toBe(true);
  expect(assets.snapshot(id)?.status).toBe("ready");
  expect(await assets.list()).toContain(id);
  await assets.delete(id);
  expect(await assets.list()).not.toContain(id);
  expect(assets.snapshot(id)).toEqual({ status: "missing" });
  put.mockRestore();
});

it("删除等待在途读取，延迟返回不能复活已删除资产", async () => {
  vi.resetModules();
  const { IDBDatabase } = await import("fake-indexeddb");
  const { createIndexedDBImageStore } = await import("./store");
  const store = await createIndexedDBImageStore();
  const id = await store.put(pixels);
  const { imageAssets: assets } = await import("./image-assets");
  let release: () => void = () => undefined;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  let started: () => void = () => undefined;
  const reading = new Promise<void>((resolve) => {
    started = resolve;
  });
  const original = IDBDatabase.prototype.transaction;
  const transaction = vi
    .spyOn(IDBDatabase.prototype, "transaction")
    .mockImplementation(function (this: IDBDatabase, ...args) {
      const result = original.apply(this, args);
      if (args[1] === "readonly") {
        Object.defineProperty(result, "oncomplete", {
          set(callback) {
            result.addEventListener("complete", async (event) => {
              started();
              await gate;
              callback.call(result, event);
            });
          },
        });
      }
      return result;
    });
  const loading = assets.load(id);
  await reading;
  let deleted = false;
  const deletion = assets.delete(id).then(() => {
    deleted = true;
  });
  await new Promise((resolve) => setTimeout(resolve, 10));
  expect(deleted).toBe(false);
  release();
  await Promise.all([loading, deletion]);
  transaction.mockRestore();
  expect(assets.snapshot(id)).toEqual({ status: "missing" });
  expect(await store.get(id)).toBeNull();
});

it("打开数据库失败不缓存永久缺失，恢复后可重试读取", async () => {
  vi.resetModules();
  const { IDBFactory } = await import("fake-indexeddb");
  const { createIndexedDBImageStore } = await import("./store");
  const store = await createIndexedDBImageStore();
  const id = await store.put(pixels);
  const open = vi
    .spyOn(IDBFactory.prototype, "open")
    .mockImplementationOnce(() => {
      throw new Error("unavailable");
    });
  const { imageAssets: assets } = await import("./image-assets");
  await assets.load(id);
  expect(assets.isSessionOnly()).toBe(false);
  expect(assets.snapshot(id)).toEqual({ status: "missing" });
  await assets.load(id);
  expect(assets.snapshot(id)?.status).toBe("ready");
  open.mockRestore();
});

it("删除资产清除 ready 快照并通知订阅者，但不撤销 object URL", async () => {
  vi.resetModules();
  canvasEnvironment();
  const { imageAssets: assets } = await import("./image-assets");
  const id = await assets.import(pixels);
  const before = assets.snapshot(id);
  expect(before?.status).toBe("ready");
  if (before?.status !== "ready") {
    throw new Error("Image missing");
  }
  const revoke = vi.spyOn(URL, "revokeObjectURL");
  const changed = vi.fn();
  const unsubscribe = assets.subscribe(changed);
  await assets.delete(id);
  expect(assets.snapshot(id)).toEqual({ status: "missing" });
  expect(changed).toHaveBeenCalledTimes(1);
  expect(revoke).not.toHaveBeenCalled();
  expect(await (await fetch(before.url)).text()).toBe("pixels");
  unsubscribe();
});

it("连接触发 versionchange、onclose 或直接 close 后，后续操作自动重连", async () => {
  vi.resetModules();
  canvasEnvironment();
  const { IDBFactory } = await import("fake-indexeddb");
  const databases: IDBDatabase[] = [];
  const originalOpen = IDBFactory.prototype.open;
  vi.spyOn(IDBFactory.prototype, "open").mockImplementation(function (
    this: IDBFactory,
    ...args
  ) {
    const request = originalOpen.apply(this, args);
    request.addEventListener("success", () => {
      databases.push(request.result);
    });
    return request;
  });

  const { createIndexedDBImageStore } = await import("./store");
  const { imageAssets: assets } = await import("./image-assets");

  const firstId = await assets.import(pixels);
  expect(databases.length).toBe(1);

  // 1. versionchange 触发关闭并清理句柄
  const [firstDb] = databases;
  firstDb.onversionchange?.(
    new Event("versionchange") as IDBVersionChangeEvent
  );
  expect(await assets.list()).toContain(firstId);
  expect(databases.length).toBe(2);

  // 2. onclose 触发重连并能读取其他实例写入的资产
  const externalStore = await createIndexedDBImageStore();
  const externalId = await externalStore.put(pixels);
  const [, secondDb] = databases;
  secondDb.close();
  secondDb.onclose?.(new Event("close"));
  await assets.load(externalId);
  expect(assets.snapshot(externalId)?.status).toBe("ready");

  // 3. 即使底层连接直接 close() 未派发 close 事件，后续 import / delete 仍自动重连
  const latestDb = databases.at(-1);
  latestDb?.close();
  const secondId = await assets.import(pixels);
  expect(assets.isSessionOnly()).toBe(false);
  expect(await externalStore.get(secondId)).not.toBeNull();
  const afterImportDb = databases.at(-1);
  afterImportDb?.close();
  await assets.delete(secondId);
  expect(await externalStore.get(secondId)).toBeNull();
});

it("瞬时写入失败不会永久锁定会话存储，恢复后继续持久化，每次回退都通知监听者", async () => {
  vi.resetModules();
  canvasEnvironment();
  const { IDBObjectStore } = await import("fake-indexeddb");
  const { createIndexedDBImageStore } = await import("./store");
  const { imageAssets: assets } = await import("./image-assets");

  const put = vi
    .spyOn(IDBObjectStore.prototype, "put")
    .mockImplementationOnce(() => {
      throw new Error("transient quota error");
    });

  const changed = vi.fn();
  const unsubscribe = assets.subscribe(changed);

  const fallbackId = await assets.import(pixels);
  expect(assets.isSessionOnly()).toBe(true);
  expect(assets.sessionFallbackCount()).toBe(1);
  expect(changed).toHaveBeenCalledTimes(1);

  const recoveredId = await assets.import(pixels);
  expect(assets.isSessionOnly()).toBe(false);
  expect(assets.sessionFallbackCount()).toBe(1);
  const store = await createIndexedDBImageStore();
  expect(await store.get(fallbackId)).toBeNull();
  expect(await store.get(recoveredId)).not.toBeNull();

  // 连续回退时每次都触发通知并递增计数
  put
    .mockImplementationOnce(() => {
      throw new Error("quota 2");
    })
    .mockImplementationOnce(() => {
      throw new Error("quota 3");
    });
  changed.mockClear();
  await assets.import(pixels);
  expect(assets.isSessionOnly()).toBe(true);
  expect(assets.sessionFallbackCount()).toBe(2);
  expect(changed).toHaveBeenCalledTimes(1);

  await assets.import(pixels);
  expect(assets.isSessionOnly()).toBe(true);
  expect(assets.sessionFallbackCount()).toBe(3);
  expect(changed).toHaveBeenCalledTimes(2);

  unsubscribe();
  put.mockRestore();
});

it("持久化读取或删除失败时，list 仍返回内存资产，且内存资产可正常删除", async () => {
  vi.resetModules();
  canvasEnvironment();
  const { IDBDatabase, IDBObjectStore } = await import("fake-indexeddb");
  const { imageAssets: assets } = await import("./image-assets");

  const persistedId = await assets.import(pixels);
  vi.spyOn(IDBObjectStore.prototype, "put").mockImplementationOnce(() => {
    throw new Error("quota");
  });
  const memoryId = await assets.import(pixels);

  const txSpy = vi
    .spyOn(IDBDatabase.prototype, "transaction")
    .mockImplementation(() => {
      throw new Error("db broken");
    });

  expect(await assets.list()).toEqual([memoryId]);

  await expect(assets.delete(memoryId)).resolves.toBeUndefined();
  expect(assets.snapshot(memoryId)).toEqual({ status: "missing" });
  // 内存资产清完且持久库仍损坏时，list 向上抛错供清理入口提示重试
  await expect(assets.list()).rejects.toThrow("db broken");

  await expect(assets.delete(persistedId)).rejects.toThrow("db broken");
  expect(assets.snapshot(persistedId)?.status).toBe("ready");

  txSpy.mockRestore();
});

it("IndexedDB 打开失败且内存为空时 list 抛错，有内存资产时仍返回内存列表", async () => {
  vi.resetModules();
  canvasEnvironment();
  const { IDBFactory } = await import("fake-indexeddb");
  const openSpy = vi
    .spyOn(IDBFactory.prototype, "open")
    .mockImplementation(() => {
      throw new DOMException("blocked", "SecurityError");
    });
  try {
    const { imageAssets: assets } = await import("./image-assets");
    await expect(assets.list()).rejects.toThrow("图片库不可用");

    const memoryId = await assets.import(pixels);
    expect(await assets.list()).toEqual([memoryId]);
  } finally {
    openSpy.mockRestore();
  }
});
