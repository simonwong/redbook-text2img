import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, expect, it, vi } from "vitest";
import { ImageSettingsGroup } from "./image-settings-group";

let mockedContent = "";

vi.mock("@/store/markdown-content", () => ({
  useMarkdownContentStore: (
    selector: (state: { content: string }) => unknown
  ) => selector({ content: mockedContent }),
}));

beforeEach(() => {
  mockedContent = "";
});

it("正文含本地图片引用时显示图片设置标题和圆角阴影", () => {
  mockedContent = "正文\n\n![配图](image:missing)";
  const html = renderToStaticMarkup(<ImageSettingsGroup />);
  expect(html).toContain('id="image-section-heading">图片设置</h2>');
  expect(html).toContain("圆角");
  expect(html).toContain("阴影");
});

it("正文无图且库为空时不渲染区块", () => {
  mockedContent = "纯文本正文";
  expect(renderToStaticMarkup(<ImageSettingsGroup />)).toBe("");
});

it("正文仅含外链图片且库为空时不渲染区块", () => {
  mockedContent = "![外链](https://example.com/a.png)";
  expect(renderToStaticMarkup(<ImageSettingsGroup />)).toBe("");
});
