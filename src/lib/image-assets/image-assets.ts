import { compressContentImage } from "./compress";
import type { ImageAssetStore } from "./store";
import { createIndexedDBImageStore, createMemoryImageStore } from "./store";

type ImageSnapshot = { status: "ready"; url: string } | { status: "missing" };
const failedReads = new Set<string>();
const missingSnapshot = { status: "missing" } as const;
const snapshots = new Map<string, ImageSnapshot>();
const pending = new Map<string, Promise<void>>();
const listeners = new Set<() => void>();
const memory = createMemoryImageStore();
let persistent: Promise<ImageAssetStore | null> | undefined;
let sessionOnly = false;
let fallbackCount = 0;

function isClosedDatabaseError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "name" in error &&
    error.name === "InvalidStateError"
  );
}

function emit() {
  for (const listener of listeners) {
    listener();
  }
}

function database(): Promise<ImageAssetStore | null> {
  if (!persistent) {
    let current: Promise<ImageAssetStore | null>;
    const reset = () => {
      if (persistent === current) {
        persistent = undefined;
      }
    };
    current = createIndexedDBImageStore(reset).catch(() => {
      reset();
      return null;
    });
    persistent = current;
  }
  return persistent;
}

async function withPersistent<T>(
  operation: (store: ImageAssetStore) => Promise<T>
): Promise<{ ok: true; value: T } | { ok: false }> {
  const store = await database();
  if (!store) {
    return { ok: false };
  }
  try {
    return { ok: true, value: await operation(store) };
  } catch (error) {
    if (!isClosedDatabaseError(error)) {
      throw error;
    }
    const reopened = await database();
    if (!reopened || reopened === store) {
      throw error;
    }
    return { ok: true, value: await operation(reopened) };
  }
}

function cache(id: string, blob: Blob | null) {
  failedReads.delete(id);
  snapshots.set(
    id,
    blob
      ? { status: "ready", url: URL.createObjectURL(blob) }
      : { status: "missing" }
  );
  emit();
}

export const imageAssets = {
  async delete(id: string): Promise<void> {
    await pending.get(id);
    const inMemory = (await memory.get(id)) !== null;
    if (inMemory) {
      await memory.delete(id);
    }
    let persistentError: unknown;
    let persistedFound = false;
    try {
      const result = await withPersistent(async (store) => {
        if (inMemory) {
          persistedFound = (await store.get(id)) !== null;
          if (!persistedFound) {
            return;
          }
        }
        await store.delete(id);
      });
      if (!(result.ok || inMemory)) {
        persistentError = new Error("图片库不可用");
      }
    } catch (error) {
      persistentError = error;
    }
    if (persistentError && (!inMemory || persistedFound)) {
      throw persistentError;
    }
    cache(id, null);
  },
  async import(file: Blob): Promise<string> {
    const blob = await compressContentImage(file);
    let id: string;
    try {
      const saved = await withPersistent((store) => store.put(blob));
      if (!saved.ok) {
        throw new Error("图片库不可用");
      }
      id = saved.value;
      sessionOnly = false;
    } catch {
      id = await memory.put(blob);
      sessionOnly = true;
      fallbackCount += 1;
    }
    cache(id, blob);
    return id;
  },
  isSessionOnly: () => sessionOnly,
  async list(): Promise<string[]> {
    const memoryIds = await memory.list();
    let persistentIds: string[] = [];
    try {
      const result = await withPersistent((store) => store.list());
      if (!result.ok) {
        throw new Error("图片库不可用");
      }
      persistentIds = result.value;
    } catch (error) {
      if (memoryIds.length === 0) {
        throw error;
      }
      persistentIds = [];
    }
    return [...new Set([...memoryIds, ...persistentIds])];
  },
  load(id: string): Promise<void> {
    if (snapshots.has(id)) {
      return Promise.resolve();
    }
    const existing = pending.get(id);
    if (existing) {
      return existing;
    }
    const request = (async () => {
      try {
        const fromMemory = await memory.get(id);
        if (fromMemory) {
          cache(id, fromMemory);
          return;
        }
        const result = await withPersistent((store) => store.get(id));
        if (!result.ok) {
          throw new Error("图片库不可用");
        }
        cache(id, result.value);
      } catch {
        failedReads.add(id);
        emit();
      }
    })().finally(() => pending.delete(id));
    pending.set(id, request);
    return request;
  },
  sessionFallbackCount: () => fallbackCount,
  snapshot: (id: string) =>
    snapshots.get(id) ?? (failedReads.has(id) ? missingSnapshot : undefined),
  subscribe(listener: () => void) {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
};
