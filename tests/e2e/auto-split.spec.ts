import type { Page } from "@playwright/test";
import { expect, test } from "@playwright/test";

const paragraph =
  "这是一段用来检查自动拆分的正文，足够长，可以占满好几行，看它会不会换到下一张卡片。";

const longContent = `# 自动拆分

封面

---

## 超长正文

${`${paragraph}\n\n`.repeat(12)}
${Array.from({ length: 12 }, (_, index) => `- 第 ${index + 1} 条：${paragraph}`).join("\n")}

---

## 最后一页

短内容。`;

const pageButtonName = /^第 \d+ 张图片$/u;
const warningText = "以下内容导出时被截断，用 --- 分页";

const resetState = async (page: Page, content: string) => {
  await page.addInitScript((markdown) => {
    if (localStorage.getItem("auto-split-seeded")) {
      return;
    }
    localStorage.clear();
    localStorage.setItem("auto-split-seeded", "1");
    localStorage.setItem(
      "redbook-markdown-content",
      JSON.stringify({
        state: { content: markdown, isChange: true },
        version: 0,
      })
    );
  }, content);
};

test("自动拆分默认开启，超长正文续到后面的卡片且不再截断", async ({ page }) => {
  await resetState(page, longContent);
  await page.setViewportSize({ height: 900, width: 1200 });
  await page.goto("/");

  const pages = page.getByRole("button", { name: pageButtonName });
  const toggle = page.getByRole("button", { exact: true, name: "自动拆分" });
  const warning = page.getByText(warningText, { exact: true });
  await expect(toggle).toHaveAttribute("aria-pressed", "true");
  await expect.poll(() => pages.count()).toBeGreaterThan(3);
  const total = await pages.count();

  const preview = page.locator(".img-preview");
  await expect(preview).toHaveCount(1);
  for (let index = 0; index < total; index += 1) {
    // biome-ignore lint/performance/noAwaitInLoops: 逐张翻页检查，必须按顺序进行
    await pages.nth(index).click();
    await expect(warning).toHaveCount(0);
  }
  // 手动分页仍然有效：最后一个分段还是单独一张
  await expect(preview).toContainText("最后一页");
  await expect(preview).toContainText(
    `${String(total).padStart(2, "0")} / ${String(total).padStart(2, "0")}`
  );

  // 工具栏开关关掉后回到按 --- 分的 3 张，超长那张给出截断提示
  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-pressed", "false");
  await expect(pages).toHaveCount(3);
  await page.getByRole("button", { name: "第 2 张图片" }).click();
  await expect(warning).toBeVisible();

  // 偏好会保存，刷新后仍是关闭
  await page.reload();
  await expect(toggle).toHaveAttribute("aria-pressed", "false");
  await expect(pages).toHaveCount(3);

  // 截断提示旁的按钮可以直接重新开启
  await page.getByRole("button", { name: "第 2 张图片" }).click();
  await page.getByRole("button", { name: "开启自动拆分" }).click();
  await expect(toggle).toHaveAttribute("aria-pressed", "true");
  await expect(pages).toHaveCount(total);
  await expect(warning).toHaveCount(0);
});

test("长分段自动拆分整链量完后一次更新页数，不暴露中间页数", async ({
  page,
}) => {
  await resetState(page, longContent);
  await page.setViewportSize({ height: 900, width: 1200 });
  await page.goto("/");

  const pages = page.getByRole("button", { name: pageButtonName });
  const toggle = page.getByRole("button", { exact: true, name: "自动拆分" });
  await expect.poll(() => pages.count()).toBeGreaterThan(3);
  const settledTotal = await pages.count();

  // 关闭自动拆分回到 3 张，再重新开启，用 MutationObserver 记录每一次 DOM 页数变化
  await toggle.click();
  await expect(pages).toHaveCount(3);

  await page.evaluate(() => {
    const counts: number[] = [];
    const readCount = () =>
      document.querySelectorAll(
        'button[aria-label^="第 "][aria-label$=" 张图片"]'
      ).length;
    const record = () => {
      const count = readCount();
      if (counts.at(-1) !== count) {
        counts.push(count);
      }
    };
    record();
    const observer = new MutationObserver(record);
    observer.observe(document.body, { childList: true, subtree: true });
    (
      window as unknown as {
        __autoSplitCountObserver?: MutationObserver;
        __autoSplitObservedCounts?: number[];
      }
    ).__autoSplitCountObserver = observer;
    (
      window as unknown as { __autoSplitObservedCounts?: number[] }
    ).__autoSplitObservedCounts = counts;
  });

  await toggle.click();
  await expect(pages).toHaveCount(settledTotal);

  const observedCounts = await page.evaluate(() => {
    const win = window as unknown as {
      __autoSplitCountObserver?: MutationObserver;
      __autoSplitObservedCounts?: number[];
    };
    win.__autoSplitCountObserver?.disconnect();
    return win.__autoSplitObservedCounts ?? [];
  });

  // 应当直接从 3 跳到最终页数，不允许出现 4、5、6... 等半成品中间页数
  expect(observedCounts).toEqual([3, settledTotal]);
});
