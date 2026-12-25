import { expect, it, vi } from "vitest";
import { cleanUnusedImages } from "./clean-unused";

it("清理未被引用的图片，保留仍在正文中的图片", async () => {
  const deletedIds: string[] = [];
  const assets = {
    delete: vi.fn((id: string) => {
      deletedIds.push(id);
      return Promise.resolve();
    }),
    list: vi.fn(() =>
      Promise.resolve(["used000001", "unused0001", "unused0002"])
    ),
  };

  const result = await cleanUnusedImages({
    assets,
    getMarkdown: () => "![图](image:used000001)",
  });

  expect(result).toEqual({ deleted: 2, failed: 0, skipped: 0 });
  expect(deletedIds).toEqual(["unused0001", "unused0002"]);
});

it("清理过程中引用被恢复时跳过该图片", async () => {
  let markdown = "正文无图";
  const deletedIds: string[] = [];
  const assets = {
    delete: vi.fn((id: string) => {
      deletedIds.push(id);
      if (id === "unused0001") {
        markdown = "![恢复](image:unused0002)";
      }
      return Promise.resolve();
    }),
    list: vi.fn(() =>
      Promise.resolve(["unused0001", "unused0002", "unused0003"])
    ),
  };

  const result = await cleanUnusedImages({
    assets,
    getMarkdown: () => markdown,
  });

  expect(result).toEqual({ deleted: 2, failed: 0, skipped: 1 });
  expect(deletedIds).toEqual(["unused0001", "unused0003"]);
});

it("单项删除失败时不中断后续清理，并准确统计成功与失败数量", async () => {
  const assets = {
    delete: vi.fn((id: string) => {
      if (id === "unused0002") {
        return Promise.reject(new Error("delete failed"));
      }
      return Promise.resolve();
    }),
    list: vi.fn(() =>
      Promise.resolve(["unused0001", "unused0002", "unused0003"])
    ),
  };

  const result = await cleanUnusedImages({
    assets,
    getMarkdown: () => "",
  });

  expect(result).toEqual({ deleted: 2, failed: 1, skipped: 0 });
  expect(assets.delete).toHaveBeenCalledTimes(3);
});
