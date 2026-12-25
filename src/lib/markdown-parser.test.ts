import { describe, expect, it } from "vitest";
import { computeSegmentIndex, parseMarkdownToImages } from "./markdown-parser";

describe("图片页判定", () => {
  it("单条内容图片引用忽略空行，保留参数并显示图片页标题", () => {
    const [segment] = parseMarkdownToImages(
      "\n![说明](image:abc?align=left&size=s)\n\n"
    );
    expect(segment).toMatchObject({
      isCover: false,
      isImagePage: true,
      title: "图片页",
    });
    expect(segment.content).toContain("?align=left&size=s");
    expect(segment.image).toEqual({
      alt: "说明",
      source: "image:abc?align=left&size=s",
    });
  });
  it.each([
    "文字\n\n![图](image:abc)",
    "![一](image:abc)\n![二](image:def)",
    "![一](image:abc) ![二](image:def)",
    "![远程](https://example.com/a.png)",
    "`![代码](image:abc)`",
    "```\n![代码](image:abc)\n```",
    "    ![代码](image:abc)",
    "正文 ![图](image:abc)",
  ])("非单图段落仍是正文：%s", (content) => {
    expect(parseMarkdownToImages(content)[0].isImagePage).toBe(false);
  });
  it("分割线两侧独立判定，过滤空段落", () => {
    expect(
      parseMarkdownToImages("---\n![图](image:abc)\n---\n正文\n---").map(
        (segment) => segment.isImagePage
      )
    ).toEqual([true, false]);
  });
});

describe("配图封面", () => {
  it("跳过开头多条图片与空行，提取实际一级标题", () => {
    const content =
      "\n![# 错误标题](image:abc)\n\n![图](image:def?size=s)\n\n# 正确标题\n\n正文";
    const [segment] = parseMarkdownToImages(content);
    expect(segment).toMatchObject({
      isCover: true,
      isImagePage: false,
      title: "正确标题",
    });
    expect(segment.content).toContain("![# 错误标题](image:abc)");
  });
  it.each([
    "正文\n# 标题",
    "![图](image:abc)\n## 二级标题",
    "![图](image:abc)\n正文\n# 标题",
  ])("不跳过普通正文：%s", (content) => {
    expect(parseMarkdownToImages(content)[0].isCover).toBe(false);
  });
  it("无前置图片的封面行为不变", () => {
    expect(parseMarkdownToImages("\n# 标题\n正文")[0]).toMatchObject({
      isCover: true,
      title: "标题",
    });
  });
});

it("外链导入前后保持封面身份与标题", () => {
  for (const source of [
    "https://example.com/a.png",
    "HTTPS://example.com/a.png",
    "/local.png",
    "image:abc",
  ]) {
    expect(
      parseMarkdownToImages(`![# 假标题](${source})\n\n# 标题`)[0]
    ).toMatchObject({ isCover: true, title: "标题" });
  }
});

describe("围栏代码块", () => {
  it("代码块内的 --- 同样分页，用于拆分长代码块", () => {
    expect(parseMarkdownToImages("```\na\n---\nb\n```")).toHaveLength(2);
  });
});

describe("computeSegmentIndex", () => {
  it("空文档或仅含分割线时返回 0", () => {
    expect(computeSegmentIndex("", 0)).toBe(0);
    expect(computeSegmentIndex("---\n---", 5)).toBe(0);
  });

  it("按光标位置返回对应的有效源码分段序号", () => {
    const doc = "第一段\n---\n第二段\n---\n第三段";
    expect(computeSegmentIndex(doc, 0)).toBe(0);
    expect(computeSegmentIndex(doc, 3)).toBe(0);
    expect(computeSegmentIndex(doc, 8)).toBe(1);
    expect(computeSegmentIndex(doc, 11)).toBe(1);
    expect(computeSegmentIndex(doc, 16)).toBe(2);
    expect(computeSegmentIndex(doc, doc.length)).toBe(2);
  });

  it("跳过开头分割线与连续空分割线，与有效分段对齐", () => {
    const leading = "---\n第一段\n---\n第二段";
    expect(computeSegmentIndex(leading, 0)).toBe(0);
    expect(computeSegmentIndex(leading, 4)).toBe(0);
    expect(computeSegmentIndex(leading, leading.length)).toBe(1);

    const consecutive = "第一段\n---\n\n---\n第二段";
    expect(computeSegmentIndex(consecutive, 0)).toBe(0);
    expect(computeSegmentIndex(consecutive, consecutive.length)).toBe(1);
  });

  it("光标落在末尾空 --- 之后时停在最后一个有效分段，不越界", () => {
    const singleWithTrailing = "第一段\n---\n";
    expect(parseMarkdownToImages(singleWithTrailing)).toHaveLength(1);
    expect(
      computeSegmentIndex(singleWithTrailing, singleWithTrailing.length)
    ).toBe(0);

    const multiWithTrailing = "第一段\n---\n第二段\n---\n   \n";
    expect(parseMarkdownToImages(multiWithTrailing)).toHaveLength(2);
    expect(
      computeSegmentIndex(multiWithTrailing, multiWithTrailing.length)
    ).toBe(1);
  });
});
