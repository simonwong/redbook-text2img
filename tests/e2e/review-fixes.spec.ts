import { readFile } from "node:fs/promises";
import type { Page } from "@playwright/test";
import { expect, test } from "@playwright/test";
import JSZip from "jszip";

const APP_HEADING_PATTERN = /小红书图片生成器/u;
const PAGE_BUTTON_PATTERN = /^第 \d+ 张图片$/u;
const TINY_BLUE_PNG_BASE64 =
  "iVBORw0KGgoAAAANSUhEUgAAAAgAAAAICAYAAADED76LAAAAF0lEQVR4nGP8z8DwnwEPYMQhQ0oNAAAs+QIB/0W6mAAAAABJRU5ErkJggg==";

const decodePngInBrowser = (
  page: Page,
  png: Buffer,
  region: { h: number; w: number; x: number; y: number }
) =>
  page.evaluate(
    async ({ box, source }) => {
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
        Math.max(0, Math.min(bitmap.width - 1, box.x)),
        Math.max(0, Math.min(bitmap.height - 1, box.y)),
        Math.max(1, Math.min(bitmap.width - box.x, box.w)),
        Math.max(1, Math.min(bitmap.height - box.y, box.h))
      );
      let nonWhitePixels = 0;
      for (let i = 0; i < data.length; i += 4) {
        if (data[i] < 220 || data[i + 1] < 220 || data[i + 2] < 220) {
          nonWhitePixels += 1;
        }
      }
      return {
        firstPixel: [data[0], data[1], data[2]],
        height: bitmap.height,
        nonWhitePixels,
        width: bitmap.width,
      };
    },
    { box: region, source: png.toString("base64") }
  );

const seedMarkdown = async (
  page: Page,
  content: string,
  extra?: { autoSplit?: boolean; darkMode?: boolean }
) => {
  await page.addInitScript(
    ({ autoSplit, darkMode, markdown }) => {
      if (localStorage.getItem("review-fixes-seeded")) {
        return;
      }
      localStorage.clear();
      localStorage.setItem("review-fixes-seeded", "1");
      localStorage.setItem(
        "redbook-markdown-content",
        JSON.stringify({
          state: { content: markdown, isChange: true },
          version: 0,
        })
      );
      if (autoSplit !== undefined) {
        localStorage.setItem(
          "redbook-pagination",
          JSON.stringify({ state: { autoSplit }, version: 0 })
        );
      }
      if (darkMode) {
        localStorage.setItem("theme", "dark");
      }
    },
    {
      autoSplit: extra?.autoSplit,
      darkMode: extra?.darkMode,
      markdown: content,
    }
  );
};

test("有序列表、松散列表对齐与无语言代码块在预览和导出中表现一致", async ({
  page,
}) => {
  const markdown = `## 列表与代码

1. 有序第一项
2. 有序第二项
3. 有序第三项

- 松散甲

- 松散乙

\`\`\`
const x = 1;
\`\`\`

普通 \`行内代码\` 文本`;

  await seedMarkdown(page, markdown);
  await page.setViewportSize({ height: 900, width: 1280 });
  await page.goto("/");

  const preview = page.locator(".img-preview");
  await expect(preview).toBeVisible();

  const layoutCheck = await preview.evaluate((root) => {
    const olItems = Array.from(root.querySelectorAll("ol > li"));
    const olMarkerContents = olItems.map(
      (item) => getComputedStyle(item, "::before").content
    );

    const ulFirst = root.querySelector("ul > li");
    const ulParagraph = ulFirst?.querySelector("p");
    const ulLiTop = ulFirst?.getBoundingClientRect().top ?? 0;
    const ulPTop = ulParagraph?.getBoundingClientRect().top ?? 0;

    const blockCode = root.querySelector("pre > code");
    const inlineCode = root.querySelector("p > code");
    const preFontSize = blockCode?.parentElement
      ? Number.parseFloat(getComputedStyle(blockCode.parentElement).fontSize)
      : 0;
    const blockCodeFontSize = blockCode
      ? Number.parseFloat(getComputedStyle(blockCode).fontSize)
      : 0;
    const blockCodeDisplay = blockCode
      ? getComputedStyle(blockCode).display
      : "";
    const inlineCodeDisplay = inlineCode
      ? getComputedStyle(inlineCode).display
      : "";

    const firstOlRect = olItems[0]?.getBoundingClientRect();
    const rootRect = root.getBoundingClientRect();

    return {
      blockCodeDisplay,
      blockCodeFontSize,
      inlineCodeDisplay,
      markerBox: firstOlRect
        ? {
            height: firstOlRect.height,
            x: firstOlRect.left - rootRect.left,
            y: firstOlRect.top - rootRect.top,
          }
        : null,
      olCount: olItems.length,
      olMarkerContents,
      preFontSize,
      ulLooseTopDelta: Math.abs(ulPTop - ulLiTop),
    };
  });

  expect(layoutCheck.olCount).toBe(3);
  expect(layoutCheck.olMarkerContents.every((c) => c !== "none")).toBe(true);
  // 松散列表的 <p> 与 <li> 顶部齐平（圆点不单独占一行）
  expect(layoutCheck.ulLooseTopDelta).toBeLessThan(6);
  // 无语言代码块不套行内代码 inline-block 与双重缩字
  expect(layoutCheck.blockCodeDisplay).not.toBe("inline-block");
  expect(layoutCheck.blockCodeFontSize).toBeCloseTo(layoutCheck.preFontSize, 1);
  expect(layoutCheck.inlineCodeDisplay).toBe("inline-block");

  // 实际导出 PNG 并确认有序列表编号区域存在非背景像素
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button", { exact: true, name: "导出" }).click(),
  ]);
  const path = await download.path();
  expect(path).toBeTruthy();

  const { markerBox } = layoutCheck;
  expect(markerBox).not.toBeNull();
  if (markerBox) {
    const sample = await decodePngInBrowser(page, await readFile(path ?? ""), {
      h: 72,
      w: 66,
      x: Math.floor(markerBox.x * 3),
      y: Math.floor(markerBox.y * 3),
    });
    expect(sample.width).toBe(1125);
    expect(sample.height).toBe(1500);
    expect(sample.nonWhitePixels).toBeGreaterThan(15);
  }
});

test("自定义主题全流程：空名回车报错、磨砂缩略图非空、撤销主题切换与删除", async ({
  page,
}) => {
  await page.addInitScript(() => localStorage.clear());
  await page.setViewportSize({ height: 900, width: 1280 });
  await page.goto("/");
  await page.getByRole("button", { name: "设置样式" }).click();

  // 上传背景图并开启中度磨砂
  await page
    .locator('input[type="file"][accept="image/*"]')
    .last()
    .setInputFiles({
      buffer: Buffer.from(TINY_BLUE_PNG_BASE64, "base64"),
      mimeType: "image/png",
      name: "frost-bg.png",
    });
  await expect(page.getByRole("group", { name: "磨砂" })).toBeVisible();
  await page
    .getByRole("group", { name: "磨砂" })
    .locator("label", { hasText: "中" })
    .click();

  // 点另存为主题：清空名称按回车应提示输入名称（不再误报最多保存 8 个）
  await page.getByRole("button", { name: "另存为主题" }).click();
  const nameInput = page.getByLabel("主题名称");
  await nameInput.fill("   ");
  await nameInput.press("Enter");
  await expect(
    page.getByRole("alert").filter({ hasText: "请输入主题名称" })
  ).toBeVisible();

  // 正常命名并保存
  await nameInput.fill("测试磨砂主题");
  await page.getByRole("button", { exact: true, name: "保存" }).click();

  // 自定义主题缩略图与「主题背景」色块都渲染了磨砂背景图（不是空白）
  const customRadio = page.getByRole("radio", { name: "测试磨砂主题" });
  await expect(customRadio).toBeChecked();
  const thumbnailHasBg = await customRadio.evaluate((radio) => {
    const label = radio.closest("label");
    if (!label) {
      return false;
    }
    return Array.from(label.querySelectorAll("div")).some((div) =>
      getComputedStyle(div).backgroundImage.includes("data:image/")
    );
  });
  expect(thumbnailHasBg).toBe(true);

  const themeSwatchHasBg = await page
    .getByRole("button", { name: "主题背景" })
    .evaluate((button) =>
      Array.from(button.querySelectorAll("span, div")).some((el) =>
        getComputedStyle(el).backgroundImage.includes("data:image/")
      )
    );
  expect(themeSwatchHasBg).toBe(true);

  // 切换到别的内置主题后，主题标题行出现「撤销」按钮，点击后恢复自定义主题
  await page.locator("label", { hasText: "墨夜极光" }).click();
  await expect(page.getByRole("radio", { name: "墨夜极光" })).toBeChecked();
  const undoButton = page
    .getByRole("region", { name: "主题" })
    .getByRole("button", { name: "撤销" });
  await expect(undoButton).toBeVisible();
  await undoButton.click();
  await expect(customRadio).toBeChecked();

  // 删除自定义主题
  await page.getByRole("button", { exact: true, name: "删除" }).click();
  await page
    .getByRole("dialog", { name: "删除主题" })
    .getByRole("button", { exact: true, name: "删除" })
    .click();
  await expect(customRadio).toHaveCount(0);
});

test("强调色极值自动达标、白边 1:1 导出与 bottom-left 封面溢出检测", async ({
  page,
}) => {
  const longCover = `# ${"超长封面标题不可折行测试内容".repeat(26)}`;
  await seedMarkdown(page, longCover, { autoSplit: false });
  await page.setViewportSize({ height: 900, width: 1280 });
  await page.goto("/");
  await page.getByRole("button", { name: "设置样式" }).click();

  // 浅色主题选 #ffffff 强调色，应被调暗而非纯白
  await page.getByRole("button", { name: "自定义强调色" }).click();
  const hexInput = page.getByRole("textbox", {
    name: "自定义强调色十六进制值",
  });
  await hexInput.fill("ffffff");
  await hexInput.press("Enter");
  await page.keyboard.press("Escape");
  const lightHeadingColor = await page
    .locator(".img-preview h1")
    .evaluate((el) => getComputedStyle(el).color);
  expect(lightHeadingColor).not.toBe("rgb(255, 255, 255)");

  // 切换到墨夜极光（默认 bottom-left 封面）：超长封面应触发溢出提示
  await page.locator("label", { hasText: "墨夜极光" }).click();
  await expect(
    page.getByText("以下内容导出时被截断，用 --- 分页", { exact: true })
  ).toBeVisible();

  // 深色主题选 #000000 强调色，应被调亮而非纯黑
  await page.getByRole("button", { name: "自定义强调色" }).click();
  const darkHexInput = page.getByRole("textbox", {
    name: "自定义强调色十六进制值",
  });
  await darkHexInput.fill("000000");
  await darkHexInput.press("Enter");
  await page.keyboard.press("Escape");
  const darkHeadingColor = await page
    .locator(".img-preview h1")
    .evaluate((el) => getComputedStyle(el).color);
  expect(darkHeadingColor).not.toBe("rgb(0, 0, 0)");

  // 1:1 比例 + 白边导出验证尺寸与边框像素
  await page.locator("label", { hasText: "1:1" }).click();
  await page.locator("label", { hasText: "白边" }).click();
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button", { exact: true, name: "导出" }).click(),
  ]);
  const path = await download.path();
  const sample = await decodePngInBrowser(page, await readFile(path ?? ""), {
    h: 1,
    w: 1,
    x: 2,
    y: 500,
  });
  expect(sample.width).toBe(1125);
  expect(sample.height).toBe(1125);
  expect(sample.firstPixel[0]).toBeGreaterThan(245);
  expect(sample.firstPixel[1]).toBeGreaterThan(245);
  expect(sample.firstPixel[2]).toBeGreaterThan(245);
});

test("暗色空状态可读且保留样式设置入口，重置/模板二次确认、方向键守卫与批量导出完整 ZIP", async ({
  page,
}) => {
  await seedMarkdown(page, "# 第一页\n\n---\n\n第二页\n\n---\n\n第三页", {
    darkMode: true,
  });
  await page.setViewportSize({ height: 900, width: 1280 });
  await page.goto("/");

  // 首页始终存在可访问的 <h1> 与跳至主内容链接
  await expect(
    page.getByRole("heading", { level: 1, name: APP_HEADING_PATTERN })
  ).toHaveCount(1);
  await expect(page.getByRole("link", { name: "跳至主内容" })).toHaveAttribute(
    "href",
    "#main-content"
  );

  // Alt+ArrowRight 不劫持浏览器快捷键（不翻页）
  await page.locator(".img-preview").click();
  await page.keyboard.press("Alt+ArrowRight");
  await expect(
    page.getByRole("button", { exact: true, name: "第 1 张图片" })
  ).toHaveAttribute("aria-pressed", "true");

  // 批量导出全部 3 张生成包含 3 个 PNG 的 ZIP
  const [zipDownload] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button", { exact: true, name: "全部" }).click(),
  ]);
  const zipPath = await zipDownload.path();
  const zip = await JSZip.loadAsync(await readFile(zipPath ?? ""));
  const pngNames = Object.keys(zip.files).filter((n) => n.endsWith(".png"));
  expect(pngNames).toHaveLength(3);

  // 模板二次确认：取消保留原内容，确认才替换
  const editor = page.locator(".cm-content");
  await page.getByRole("button", { exact: true, name: "模板" }).click();
  await page.getByRole("button", { name: "产品测评" }).click();
  await page.getByRole("button", { exact: true, name: "取消" }).click();
  await expect(editor).toContainText("第一页");

  // 重置二次确认：取消保留，确认重置
  await page.getByRole("button", { exact: true, name: "重置" }).click();
  await page.getByRole("button", { exact: true, name: "取消" }).click();
  await expect(editor).toContainText("第一页");
  await page.getByRole("button", { exact: true, name: "重置" }).click();
  await page.getByRole("button", { exact: true, name: "确认重置" }).click();
  await expect(editor).toContainText("小贴士");

  // 暗色模式清空正文：空状态不使用白底且保留「设置样式」按钮
  await editor.fill("");
  await expect(page.getByText("在编辑器中输入 Markdown")).toBeVisible();
  await expect(page.getByRole("button", { name: "设置样式" })).toBeVisible();
  const emptyCardBg = await page
    .getByText("在编辑器中输入 Markdown")
    .evaluate((el) => {
      const card = el.closest(".ds-card-rim");
      return card ? getComputedStyle(card).backgroundColor : "";
    });
  expect(emptyCardBg).not.toBe("rgb(255, 255, 255)");
});

test("H2 回归：切换磨砂后截断提示不消失", async ({ page }) => {
  const longText =
    `${"这是一段用于验证切换磨砂后截断提示不消失的超长正文内容。".repeat(3)}\n\n`.repeat(
      14
    );
  await seedMarkdown(page, `# 磨砂溢出\n\n${longText}`, { autoSplit: false });
  await page.setViewportSize({ height: 900, width: 1400 });
  await page.goto("/");
  await page.getByRole("button", { name: "设置样式" }).click();

  await page
    .locator('input[type="file"][accept="image/*"]')
    .last()
    .setInputFiles({
      buffer: Buffer.from(TINY_BLUE_PNG_BASE64, "base64"),
      mimeType: "image/png",
      name: "frost-overflow.png",
    });
  const warning = page.getByText("以下内容导出时被截断，用 --- 分页", {
    exact: true,
  });
  await expect(warning).toBeVisible();
  await page
    .getByRole("group", { name: "磨砂" })
    .locator("label", { hasText: "中" })
    .click();
  await expect(warning).toBeVisible();
});

test("H3/M1/M2/L1 回归：全 1. 续页精确编号、99→100 三位数等宽不压正文、引用内列表不串号与圆点对齐", async ({
  page,
}) => {
  const thirtyItems = Array.from(
    { length: 30 },
    (_, i) => `1. 第${i + 1}项列表内容用于验证续页编号`
  ).join("\n");
  const markdown = [
    thirtyItems,
    "",
    "> 1. 引用内列表第一项",
    "> 2. 引用内列表第二项",
    "",
    "---",
    "",
    "99. 第九十九项",
    "100. 第一百项三位数间距检查",
    "",
    "---",
    "",
    "- 圆点对齐检查",
    "",
    "- 松散圆点检查",
  ].join("\n");

  await seedMarkdown(page, markdown, { autoSplit: true });
  await page.setViewportSize({ height: 900, width: 1400 });
  await page.goto("/");
  await page.getByRole("button", { name: "设置样式" }).click();
  await page
    .getByRole("group", { name: "字体" })
    .locator("label", { hasText: "等宽" })
    .click();

  const pageButtons = page.getByRole("button", { name: PAGE_BUTTON_PATTERN });
  await expect.poll(() => pageButtons.count()).toBeGreaterThanOrEqual(5);
  const totalPages = await pageButtons.count();

  // 第 1 页统计真实 <li> 数，精确校验第 2 页 start === 1 + page1Count
  const page1Count = await page.locator(".img-preview ol > li").count();
  expect(page1Count).toBeGreaterThan(5);

  await page.getByRole("button", { exact: true, name: "第 2 张图片" }).click();
  await expect(
    page.getByRole("button", { exact: true, name: "第 2 张图片" })
  ).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator(".img-preview ol").first()).toBeVisible();
  const page2Metrics = await page.locator(".img-preview").evaluate((root) => {
    const ol = root.querySelector("ol");
    const firstLi = ol?.querySelector("li") ?? null;
    const liStyle = firstLi ? getComputedStyle(firstLi) : null;
    const paddingLeft = liStyle ? Number.parseFloat(liStyle.paddingLeft) : 0;
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d");
    const start = Number(ol?.getAttribute("start") ?? "1");
    const count = ol ? ol.querySelectorAll(":scope > li").length : 0;
    let markerWidth = 0;
    if (ctx && firstLi) {
      const before = getComputedStyle(firstLi, "::before");
      ctx.font = `${before.fontWeight} ${before.fontSize} ${before.fontFamily}`;
      markerWidth = ctx.measureText(`${start + count - 1}.`).width;
    }
    return { count, markerWidth, paddingLeft, start };
  });
  expect(page2Metrics.start).toBe(1 + page1Count);
  expect(page2Metrics.paddingLeft).toBeGreaterThan(
    page2Metrics.markerWidth + 2
  );

  // 倒数第 2 张：99. → 100. 三位数在等宽字体下留白大于 "100." 宽度
  await pageButtons.nth(totalPages - 2).click();
  await expect(pageButtons.nth(totalPages - 2)).toHaveAttribute(
    "aria-pressed",
    "true"
  );
  await expect(page.locator('.img-preview ol[start="99"]')).toBeVisible();
  const threeDigit = await page.locator(".img-preview").evaluate((root) => {
    const ol = root.querySelector("ol");
    const firstLi = ol?.querySelector("li") ?? null;
    const paddingLeft = firstLi
      ? Number.parseFloat(getComputedStyle(firstLi).paddingLeft)
      : 0;
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d");
    let markerWidth = 0;
    if (ctx && firstLi) {
      const before = getComputedStyle(firstLi, "::before");
      ctx.font = `${before.fontWeight} ${before.fontSize} ${before.fontFamily}`;
      markerWidth = ctx.measureText("100.").width;
    }
    return {
      markerWidth,
      paddingLeft,
      start: Number(ol?.getAttribute("start") ?? "1"),
    };
  });
  expect(threeDigit.start).toBe(99);
  expect(threeDigit.paddingLeft).toBeGreaterThan(threeDigit.markerWidth + 2);

  // 最后一张：M2 无序列表圆点字号与行高与正文完全对齐
  await pageButtons.nth(totalPages - 1).click();
  await expect(pageButtons.nth(totalPages - 1)).toHaveAttribute(
    "aria-pressed",
    "true"
  );
  await expect(page.locator(".img-preview ul > li").first()).toBeVisible();
  const bulletMetrics = await page.locator(".img-preview").evaluate((root) => {
    const li = root.querySelector("ul > li");
    if (!li) {
      return {
        beforeFontSize: 0,
        beforeLineHeight: 0,
        liFontSize: -1,
        liLineHeight: -1,
      };
    }
    const liStyle = getComputedStyle(li);
    const beforeStyle = getComputedStyle(li, "::before");
    return {
      beforeFontSize: Number.parseFloat(beforeStyle.fontSize),
      beforeLineHeight: Number.parseFloat(beforeStyle.lineHeight),
      liFontSize: Number.parseFloat(liStyle.fontSize),
      liLineHeight: Number.parseFloat(liStyle.lineHeight),
    };
  });
  expect(bulletMetrics.beforeFontSize).toBeCloseTo(bulletMetrics.liFontSize, 1);
  expect(bulletMetrics.beforeLineHeight).toBeCloseTo(
    bulletMetrics.liLineHeight,
    1
  );

  // 基于当前字体实测的 page1Count 构造「page1Count + 2 项列表 + 引用内有序列表」，确保跨平台字体下续页同屏出现根 <ol> 与 blockquote <ol>
  const mixedWithBlockquote = [
    ...Array.from(
      { length: page1Count + 2 },
      (_, i) => `1. 第${i + 1}项列表内容用于验证续页编号`
    ),
    "",
    "> 1. 引用内列表第一项",
    "> 2. 引用内列表第二项",
  ].join("\n");
  await page.locator(".cm-content").fill(mixedWithBlockquote);
  await expect.poll(() => pageButtons.count()).toBe(2);
  await expect(pageButtons.first()).toHaveAttribute("aria-pressed", "true");

  await pageButtons.nth(1).click();
  await expect(pageButtons.nth(1)).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator(".img-preview blockquote ol")).toHaveCount(1);
  const continuationStarts = await page
    .locator(".img-preview")
    .evaluate((root) => {
      const directOl = root.querySelector("div > ol");
      const quoteOl = root.querySelector("blockquote ol");
      return {
        directStart: directOl
          ? Number(directOl.getAttribute("start") ?? "1")
          : null,
        quoteStart: quoteOl
          ? Number(quoteOl.getAttribute("start") ?? "1")
          : null,
      };
    });
  expect(continuationStarts.directStart).toBe(1 + page1Count);
  expect(continuationStarts.quoteStart).toBe(1);
});

test("H3 压测：单段 30 个超长代码块自动拆分成 25+ 页不触发 React 嵌套更新崩溃", async ({
  page,
}) => {
  const pageErrors: string[] = [];
  page.on("pageerror", (error) => pageErrors.push(error.message));
  const lines = Array.from({ length: 14 }, (_, i) => `line ${i + 1}`).join(
    "\n"
  );
  const block = `\`\`\`\n${lines}\n\`\`\``;
  const hugeSegment = Array.from({ length: 30 }, () => block).join("\n\n");

  await seedMarkdown(page, hugeSegment, { autoSplit: true });
  await page.setViewportSize({ height: 900, width: 1280 });
  await page.goto("/");

  const pageButtons = page.getByRole("button", { name: PAGE_BUTTON_PATTERN });
  await expect.poll(() => pageButtons.count()).toBeGreaterThanOrEqual(25);
  expect(pageErrors).toEqual([]);
});

test("H1 回归：批量导出锁定已打开设置面板，中途改内容立即中止报错且不下载", async ({
  page,
}) => {
  const eightPages = Array.from(
    { length: 8 },
    (_, i) => `## 第 ${i + 1} 页\n\n批量导出中止检查正文内容。`
  ).join("\n\n---\n\n");
  await seedMarkdown(page, eightPages, { autoSplit: false });
  await page.setViewportSize({ height: 900, width: 1400 });
  await page.goto("/");
  await page.getByRole("button", { name: "设置样式" }).click();

  let unexpectedDownload = false;
  page.on("download", () => {
    unexpectedDownload = true;
  });

  await page.getByRole("button", { exact: true, name: "全部" }).click();
  await expect(page.locator("[aria-disabled][inert]")).toHaveCount(1);
  await page.locator(".cm-content").fill("# 导出中途被改写");
  await expect(
    page
      .getByRole("alert")
      .filter({ hasText: "导出中断，请勿在导出期间修改内容、样式或关闭预览" })
  ).toBeVisible();
  await expect(page.locator("[aria-disabled][inert]")).toHaveCount(0);
  expect(unexpectedDownload).toBe(false);
});

test("H4 + M2 回归：存储占用超 4.5M 时仍可正常调整密度与磨砂档位", async ({
  page,
}) => {
  await page.addInitScript(() => {
    if (localStorage.getItem("h4-m2-seeded")) {
      return;
    }
    localStorage.clear();
    localStorage.setItem("h4-m2-seeded", "1");
    localStorage.setItem("dummy-other-key", "x".repeat(1_600_000));
    localStorage.setItem(
      "redbook-markdown-content",
      JSON.stringify({
        state: { content: "# 标题\n\n普通正文段落内容。", isChange: true },
        version: 0,
      })
    );
    localStorage.setItem(
      "redbook-content-theme",
      JSON.stringify({
        state: {
          currentThemeId: "clean-light",
          customThemes: [],
          overrides: {
            background: {
              dataUrl: `data:image/jpeg;base64,${"a".repeat(2_950_000)}`,
              frost: "none",
              kind: "image",
              tone: "light",
            },
          },
        },
        version: 6,
      })
    );
  });
  await page.setViewportSize({ height: 900, width: 1400 });
  await page.goto("/");
  await page.getByRole("button", { name: "设置样式" }).click();

  const fontSizeBefore = await page
    .locator(".img-preview p")
    .first()
    .evaluate((el) => Number.parseFloat(getComputedStyle(el).fontSize));
  await page
    .getByRole("group", { name: "密度" })
    .locator("label", { hasText: "紧凑" })
    .click();
  const fontSizeAfter = await page
    .locator(".img-preview p")
    .first()
    .evaluate((el) => Number.parseFloat(getComputedStyle(el).fontSize));
  expect(fontSizeAfter).toBeLessThan(fontSizeBefore);

  await page
    .getByRole("group", { name: "磨砂" })
    .locator("label", { hasText: "中" })
    .click();
  await expect(
    page.getByRole("group", { name: "磨砂" }).getByRole("radio", { name: "中" })
  ).toBeChecked();
});

test("移动端工具栏 375px 不裁切更多格式按钮，且 600px 预览抽屉支持方向键翻页", async ({
  page,
}) => {
  await seedMarkdown(page, "# 一\n\n---\n\n二\n\n---\n\n三", {
    autoSplit: false,
  });
  await page.setViewportSize({ height: 844, width: 375 });
  await page.goto("/");

  // 375px 下含「重置」按钮时，左侧格式工具药丸不溢出且「更多格式」完整可见
  const insert = page.getByRole("button", { exact: true, name: "插入图片" });
  const leftPill = page.locator(".ds-raised").filter({ has: insert });
  const moreBtn = leftPill.getByRole("button", {
    exact: true,
    name: "更多格式",
  });
  await expect(moreBtn).toBeVisible();
  const clipCheck = await leftPill.evaluate((el) => ({
    clientWidth: el.clientWidth,
    scrollWidth: el.scrollWidth,
  }));
  expect(clipCheck.scrollWidth).toBeLessThanOrEqual(clipCheck.clientWidth + 1);

  // 600px 预览抽屉内按 ArrowRight 正常翻到第 3 页
  await page.setViewportSize({ height: 844, width: 600 });
  await page.getByRole("button", { name: "预览图片" }).click();
  await page.getByRole("button", { exact: true, name: "第 2 张图片" }).click();
  await page.keyboard.press("ArrowRight");
  await expect(
    page.getByRole("button", { exact: true, name: "第 3 张图片" })
  ).toHaveAttribute("aria-pressed", "true");
});

test("静态 WebP 背景延迟加载时，点击导出会等待解码完成并包含极光像素", async ({
  page,
}) => {
  await page.route("**/themes/night-aurora.webp", async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 400));
    await route.continue();
  });
  await page.addInitScript(() => {
    localStorage.clear();
    localStorage.setItem(
      "redbook-markdown-content",
      JSON.stringify({
        state: { content: "# 极光导出等待验证", isChange: true },
        version: 0,
      })
    );
    localStorage.setItem(
      "redbook-content-theme",
      JSON.stringify({
        state: {
          currentThemeId: "clean-dark",
          customThemes: [],
          overrides: {},
        },
        version: 2,
      })
    );
  });
  await page.setViewportSize({ height: 900, width: 1280 });
  await page.goto("/");

  const exportButton = page.getByRole("button", { exact: true, name: "导出" });
  await expect(exportButton).toBeVisible();
  const downloadPromise = page.waitForEvent("download");
  await exportButton.click();
  const downloadPath = await (await downloadPromise).path();
  expect(downloadPath).not.toBeNull();
  if (!downloadPath) {
    return;
  }

  // 解码导出 PNG，在极光天幕亮带区（x=0.5, y=0.28）采样，确认非纯黑兜底色 #070b14（绿色通道应显著高于兜底 11）
  const base64 = (await readFile(downloadPath)).toString("base64");
  const auroraGreen = await page.evaluate(async (encoded) => {
    const bytes = Uint8Array.from(atob(encoded), (c) => c.charCodeAt(0));
    const bitmap = await createImageBitmap(
      new Blob([bytes], { type: "image/png" })
    );
    const canvas = document.createElement("canvas");
    canvas.width = bitmap.width;
    canvas.height = bitmap.height;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      throw new Error("Canvas unavailable");
    }
    ctx.drawImage(bitmap, 0, 0);
    bitmap.close();
    const pixel = ctx.getImageData(
      Math.floor(canvas.width * 0.5),
      Math.floor(canvas.height * 0.28),
      1,
      1
    ).data;
    return pixel[1];
  }, base64);
  expect(auroraGreen).toBeGreaterThan(45);
});
