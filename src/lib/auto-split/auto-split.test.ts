import { describe, expect, it } from "vitest";
import { parseMarkdownToImages } from "../markdown-parser";
import type { SplitUnit } from "./auto-split";
import { autoSplit } from "./auto-split";

const unit = (
  line: number,
  top: number,
  bottom: number,
  isHeading = false
): SplitUnit => ({ bottom, isHeading, line, top });

describe("autoSplit.findSplitLine", () => {
  const units = [unit(1, 0, 100), unit(3, 110, 300), unit(5, 310, 520)];

  it("没有溢出时不拆", () => {
    expect(
      autoSplit.findSplitLine({
        available: 400,
        isOverflowing: false,
        origin: 0,
        units,
      })
    ).toBeNull();
  });

  it("从第一个放不下的单位开始挪到下一张", () => {
    expect(
      autoSplit.findSplitLine({
        available: 400,
        isOverflowing: true,
        origin: 0,
        units,
      })
    ).toBe(5);
  });

  it("第一个单位再高也留在当前这张", () => {
    expect(
      autoSplit.findSplitLine({
        available: 50,
        isOverflowing: true,
        origin: 0,
        units,
      })
    ).toBe(3);
  });

  it("只有一个单位时拆不了", () => {
    expect(
      autoSplit.findSplitLine({
        available: 50,
        isOverflowing: true,
        origin: 0,
        units: [unit(1, 0, 900)],
      })
    ).toBeNull();
  });

  it("标题不留在页尾，和后面的内容一起挪走", () => {
    expect(
      autoSplit.findSplitLine({
        available: 400,
        isOverflowing: true,
        origin: 0,
        units: [unit(1, 0, 100), unit(3, 110, 160, true), unit(5, 170, 520)],
      })
    ).toBe(3);
  });

  it("溢出但每个单位都量得下时挪走最后一个", () => {
    expect(
      autoSplit.findSplitLine({
        available: 600,
        isOverflowing: true,
        origin: 0,
        units,
      })
    ).toBe(5);
  });
});

describe("autoSplit.collectBlockLines", () => {
  it("读出顶层块的行号，列表带上每一项的行号", () => {
    const at = (line: number) => ({ start: { line } });
    expect(
      autoSplit.collectBlockLines({
        children: [
          { position: at(1), tagName: "h2", type: "element" },
          { type: "text" },
          {
            children: [
              { position: at(3), tagName: "li", type: "element" },
              { type: "text" },
              { position: at(4), tagName: "li", type: "element" },
            ],
            position: at(3),
            tagName: "ul",
            type: "element",
          },
        ],
        type: "root",
      })
    ).toEqual([
      { itemLines: [], line: 1, tagName: "h2" },
      { itemLines: [3, 4], line: 3, tagName: "ul" },
    ]);
  });
});

describe("autoSplit.splitSegment", () => {
  const [cover] = parseMarkdownToImages("# 标题\n\n第一段\n\n- 甲\n- 乙");

  it("前一张保留封面身份，续页按正文处理", () => {
    const result = autoSplit.splitSegment(cover, 5);
    expect(result?.[0]).toMatchObject({
      content: "# 标题\n\n第一段\n",
      id: "segment-1",
      isCover: true,
    });
    expect(result?.[1]).toMatchObject({
      content: "- 甲\n- 乙",
      id: "segment-1-next",
      isCover: false,
      title: "标题",
    });
  });

  it("可以在列表项之间拆开", () => {
    expect(autoSplit.splitSegment(cover, 6)?.[1].content).toBe("- 乙");
  });

  it("任何一边为空时不拆", () => {
    expect(autoSplit.splitSegment(cover, 1)).toBeNull();
    expect(autoSplit.splitSegment(cover, 99)).toBeNull();
  });

  it("末尾单张内容图片拆到续页后仍按正文处理，不变成裁切图片页", () => {
    const [mixed] = parseMarkdownToImages(
      "# 标题\n\n一段正文\n\n![说明](image:abc?size=m)"
    );
    const result = autoSplit.splitSegment(mixed, 5);
    expect(result?.[1]).toMatchObject({
      content: "![说明](image:abc?size=m)",
      id: "segment-1-next",
      image: null,
      isCover: false,
      isImagePage: false,
      title: "标题",
    });
  });

  it("首张被拆出后仅剩单张内容图片时也保持正文身份，不误判为图片页", () => {
    const [imageFirst] = parseMarkdownToImages(
      "![说明](image:abc?size=s)\n\n很长的后续正文"
    );
    const result = autoSplit.splitSegment(imageFirst, 3);
    expect(result?.[0]).toMatchObject({
      content: "![说明](image:abc?size=s)\n",
      id: "segment-1",
      image: null,
      isCover: false,
      isImagePage: false,
    });
  });

  it("全写 1. 的有序列表跨多页拆分时，续页携带递增的 orderedListStart 且不改写源码", () => {
    const lines = Array.from({ length: 6 }, (_, i) => `1. 第 ${i + 1} 项`);
    const [segment] = parseMarkdownToImages(lines.join("\n"));
    const blocks = autoSplit.collectBlockLines({
      children: [
        {
          children: lines.map((_, i) => ({
            position: { start: { line: i + 1 } },
            tagName: "li",
            type: "element",
          })),
          position: { start: { line: 1 } },
          properties: {},
          tagName: "ol",
          type: "element",
        },
      ],
      type: "root",
    });

    // 第 1 次拆分：第 3 项（line=3）开始落到第 2 页 -> orderedListStart = 3
    const firstSplit = autoSplit.splitSegment(segment, 3, blocks);
    expect(firstSplit?.[0].orderedListStart).toBeUndefined();
    expect(firstSplit?.[1].orderedListStart).toBe(3);
    expect(firstSplit?.[1].content.startsWith("1. 第 3 项")).toBe(true);

    // 第 2 次拆分（对续页再拆）：从第 2 页的第 3 项（line=3）落到第 3 页 -> orderedListStart = 3 + 2 = 5
    const secondPage = firstSplit?.[1];
    expect(secondPage).toBeDefined();
    if (secondPage) {
      const secondBlocks = autoSplit.collectBlockLines({
        children: [
          {
            children: [1, 2, 3, 4].map((line) => ({
              position: { start: { line } },
              tagName: "li",
              type: "element",
            })),
            position: { start: { line: 1 } },
            properties: {},
            tagName: "ol",
            type: "element",
          },
        ],
        type: "root",
      });
      const secondSplit = autoSplit.splitSegment(secondPage, 3, secondBlocks);
      expect(secondSplit?.[0].orderedListStart).toBe(3);
      expect(secondSplit?.[1].orderedListStart).toBe(5);
    }
  });

  it("非 1 起始（start=5）的有序列表拆分时按原起始值累加", () => {
    const [segment] = parseMarkdownToImages("5. 五\n6. 六\n7. 七\n8. 八");
    const blocks = autoSplit.collectBlockLines({
      children: [
        {
          children: [1, 2, 3, 4].map((line) => ({
            position: { start: { line } },
            tagName: "li",
            type: "element",
          })),
          position: { start: { line: 1 } },
          properties: { start: 5 },
          tagName: "ol",
          type: "element",
        },
      ],
      type: "root",
    });
    const split = autoSplit.splitSegment(segment, 3, blocks);
    expect(split?.[1].orderedListStart).toBe(7);
  });
});
