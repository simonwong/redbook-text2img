import { readFile } from "node:fs/promises";
import { expect, type Page, test } from "@playwright/test";

async function download(page: Page) {
  const pending = page.waitForEvent("download");
  await page.getByRole("button", { exact: true, name: "导出" }).click();
  const path = await (await pending).path();
  if (!path) {
    throw new Error("Download missing");
  }
  return readFile(path);
}

const pngSize = (png: Buffer) => ({
  height: png.readUInt32BE(20),
  width: png.readUInt32BE(16),
});

/** 两张 PNG 中明显不同的像素占比 */
function differingPixelRatio(page: Page, first: Buffer, second: Buffer) {
  return page.evaluate(
    async ({ a, b }) => {
      const pixels = async (base64: string) => {
        const bitmap = await createImageBitmap(
          new Blob([Uint8Array.from(atob(base64), (c) => c.charCodeAt(0))], {
            type: "image/png",
          })
        );
        const canvas = document.createElement("canvas");
        canvas.width = bitmap.width;
        canvas.height = bitmap.height;
        const context = canvas.getContext("2d");
        if (!context) {
          throw new Error("Canvas unavailable");
        }
        context.drawImage(bitmap, 0, 0);
        bitmap.close();
        return context.getImageData(0, 0, canvas.width, canvas.height);
      };
      const [left, right] = await Promise.all([pixels(a), pixels(b)]);
      if (left.width !== right.width || left.height !== right.height) {
        throw new Error("Image dimensions differ");
      }
      let differing = 0;
      for (let offset = 0; offset < left.data.length; offset += 4) {
        if (Math.abs(left.data[offset] - right.data[offset]) > 40) {
          differing += 1;
        }
      }
      return differing / (left.width * left.height);
    },
    { a: first.toString("base64"), b: second.toString("base64") }
  );
}

test("预览被缩小显示时，导出图仍是原始尺寸且文字不挤", async ({ page }) => {
  await page.setViewportSize({ height: 1000, width: 1440 });
  await page.addInitScript(() => {
    localStorage.clear();
    localStorage.setItem(
      "redbook-markdown-content",
      JSON.stringify({
        state: {
          content:
            "引用导出：引用块阴影现在会随导出，墨夜极光、晨雾微光、樱花奶霜与蜜光暖阳的引用外观与预览一致\n\n正文配图 Mixed **加粗 bold** 与 `code`，价格 ¥1,299.00",
          isChange: true,
        },
        version: 0,
      })
    );
  });
  await page.goto("/");
  const preview = page.locator(".img-preview");
  await expect(preview).toContainText("引用导出");
  const shownScale = () =>
    preview.evaluate(
      (element: HTMLElement) =>
        element.getBoundingClientRect().width / element.offsetWidth
    );

  expect(await shownScale()).toBe(1);
  const reference = await download(page);
  expect(pngSize(reference)).toEqual({ height: 1500, width: 1125 });

  // 1920×1200 屏幕在 150% 系统缩放下的可视区域，预览区放不下整张卡片
  await page.setViewportSize({ height: 650, width: 1280 });
  await expect.poll(shownScale).toBeLessThan(0.95);
  const scaled = await download(page);

  expect(pngSize(scaled)).toEqual({ height: 1500, width: 1125 });
  expect(await differingPixelRatio(page, reference, scaled)).toBeLessThan(
    0.002
  );
});
