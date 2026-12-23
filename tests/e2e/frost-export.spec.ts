import { readFile } from "node:fs/promises";
import type { Page } from "@playwright/test";
import { expect, test } from "@playwright/test";

const jpegDataUrlPattern = /url\("data:image\/jpeg/u;

/** 左黑右白的 3:4 图片：中线的模糊过渡带宽度直接反映模糊半径 */
const createSplitImage = async (page: Page) => {
  const base64 = await page.evaluate(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 900;
    canvas.height = 1200;
    const context = canvas.getContext("2d");
    if (!context) {
      throw new Error("Canvas unavailable");
    }
    context.fillStyle = "#000";
    context.fillRect(0, 0, 450, 1200);
    context.fillStyle = "#fff";
    context.fillRect(450, 0, 450, 1200);
    return canvas.toDataURL("image/png").split(",")[1];
  });
  return Buffer.from(base64, "base64");
};

/** 85% 高度处从 10% 到 90% 亮度的过渡带宽度，按图片宽度归一 */
const transitionWidth = (page: Page, png: Buffer) =>
  page.evaluate(async (source) => {
    const bitmap = await createImageBitmap(
      new Blob([Uint8Array.from(atob(source), (c) => c.charCodeAt(0))], {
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
    const { data } = context.getImageData(
      0,
      Math.round(bitmap.height * 0.85),
      bitmap.width,
      1
    );
    const start = Math.round(bitmap.width * 0.15);
    const end = Math.round(bitmap.width * 0.85);
    const dark = data[start * 4];
    const light = data[end * 4];
    let count = 0;
    for (let x = start; x < end; x += 1) {
      const level = (data[x * 4] - dark) / (light - dark);
      if (level > 0.1 && level < 0.9) {
        count += 1;
      }
    }
    return count / bitmap.width;
  }, png.toString("base64"));

test("图片磨砂的模糊程度在预览与三倍 PNG 中一致", async ({ page }) => {
  await page.setViewportSize({ height: 1000, width: 1440 });
  await page.addInitScript(() => {
    localStorage.clear();
    localStorage.setItem(
      "redbook-markdown-content",
      JSON.stringify({
        state: { content: "正文", isChange: true },
        version: 0,
      })
    );
  });
  await page.goto("/");
  await expect(page.locator(".cm-content")).toBeVisible();
  const image = await createSplitImage(page);
  await page.getByRole("button", { name: "设置样式" }).click();
  await page
    .getByRole("region", { name: "背景" })
    .locator('input[type="file"]')
    .setInputFiles({ buffer: image, mimeType: "image/png", name: "split.png" });
  const preview = page.locator(".img-preview");
  await expect(preview).toHaveCSS("background-image", jpegDataUrlPattern);
  await page
    .getByRole("radio", { exact: true, name: "重" })
    .locator("..")
    .click();
  await page.getByRole("button", { exact: true, name: "关闭样式设置" }).click();

  const expected = await transitionWidth(page, await preview.screenshot());
  const pending = page.waitForEvent("download");
  await page.getByRole("button", { exact: true, name: "导出" }).click();
  const actual = await transitionWidth(
    page,
    await readFile(await (await pending).path())
  );

  // 没有模糊时过渡带接近 0；倍率重复计算时会宽到约 3 倍
  expect(expected).toBeGreaterThan(0.05);
  expect(actual / expected).toBeGreaterThan(0.85);
  expect(actual / expected).toBeLessThan(1.15);
});
