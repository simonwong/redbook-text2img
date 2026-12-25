import { expect, it, vi } from "vitest";
import "fake-indexeddb/auto";
import { createIndexedDBImageStore, createMemoryImageStore } from "./store";

const shortIdPattern = /^[a-z0-9]{10}$/u;

it("资产库可存入、读取、列出、删除 Blob，读取缺失资产返回 null", async () => {
  const store = createMemoryImageStore();
  const blob = new Blob(["pixels"], { type: "image/png" });
  const id = await store.put(blob);
  expect(id).toMatch(shortIdPattern);
  expect(await (await store.get(id))?.text()).toBe("pixels");
  expect((await store.get(id))?.type).toBe("image/png");
  expect(await store.list()).toEqual([id]);
  await store.delete(id);
  await store.delete(id);
  expect(await store.get(id)).toBeNull();
  expect(await store.list()).toEqual([]);
});

it("IndexedDB 资产库跨实例存取、列出、删除", async () => {
  const store = await createIndexedDBImageStore();
  const id = await store.put(new Blob(["persisted"], { type: "image/png" }));
  const reopened = await createIndexedDBImageStore();
  expect(id).toMatch(shortIdPattern);
  expect(await (await reopened.get(id))?.text()).toBe("persisted");
  expect((await reopened.get(id))?.type).toBe("image/png");
  expect(await reopened.list()).toContain(id);
  await reopened.delete(id);
  await reopened.delete(id);
  expect(await store.get(id)).toBeNull();
  expect(await store.list()).not.toContain(id);
});

it("IndexedDB 触发 versionchange 或 onclose 时通知 onClose 回调", async () => {
  const { IDBFactory } = await import("fake-indexeddb");
  const databases: IDBDatabase[] = [];
  const originalOpen = IDBFactory.prototype.open;
  const openSpy = vi
    .spyOn(IDBFactory.prototype, "open")
    .mockImplementation(function (this: IDBFactory, ...args) {
      const request = originalOpen.apply(this, args);
      request.addEventListener("success", () => {
        databases.push(request.result);
      });
      return request;
    });

  const onVersionChangeClose = vi.fn();
  await createIndexedDBImageStore(onVersionChangeClose);
  databases[0].onversionchange?.(
    new Event("versionchange") as IDBVersionChangeEvent
  );
  expect(onVersionChangeClose).toHaveBeenCalledTimes(1);

  const onUnexpectedClose = vi.fn();
  await createIndexedDBImageStore(onUnexpectedClose);
  databases[1].onclose?.(new Event("close"));
  expect(onUnexpectedClose).toHaveBeenCalledTimes(1);

  openSpy.mockRestore();
});
