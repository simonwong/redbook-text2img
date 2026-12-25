import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { EditorToolbar } from "./editor-toolbar";
import { ResetContentPopover } from "./reset-content-popover";

it("插入图片紧随分割线，位于撤销之前", () => {
  const html = renderToStaticMarkup(<EditorToolbar editorView={null} />);
  expect(html.indexOf('aria-label="插入图片"')).toBeGreaterThan(
    html.indexOf('aria-label="分割线 ---"')
  );
  expect(html.indexOf('aria-label="插入图片"')).toBeLessThan(
    html.indexOf('aria-label="撤销"')
  );
});

it("完整渲染格式与文档操作按钮，初始未修改时不显示重置入口", () => {
  const html = renderToStaticMarkup(<EditorToolbar editorView={null} />);
  for (const label of [
    "加粗",
    "斜体",
    "一级标题",
    "二级标题",
    "三级标题",
    "无序列表",
    "引用",
    "行内代码",
    "分割线 ---",
    "自动拆分",
    "插入图片",
    "撤销",
    "模板",
  ]) {
    expect(html).toContain(`aria-label="${label}"`);
  }
  expect(html).not.toContain("重置");
});

it("重置确认弹层支持常规按钮与窄屏图标两种触发形态", () => {
  const buttonHtml = renderToStaticMarkup(<ResetContentPopover />);
  expect(buttonHtml).toContain("重置");

  const iconHtml = renderToStaticMarkup(<ResetContentPopover iconOnly />);
  expect(iconHtml).toContain('aria-label="重置"');
});
