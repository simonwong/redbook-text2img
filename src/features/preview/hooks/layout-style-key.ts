import type { StyleSystemState } from "@/lib/style-system/style-system";
import { styleSystem } from "@/lib/style-system/style-system";

/**
 * 提取会影响卡片排版、高度或 DOM 层级的样式键。
 * 包含磨砂开关（切换磨砂会增删外层容器并重挂内容节点），
 * 排除纯颜色/强调色与图片圆角阴影等不改变排版与挂载结构的字段。
 */
export const selectLayoutStyleKey = (state: StyleSystemState): string => {
  const { configuration } = styleSystem.read(state);
  const resolved = styleSystem.resolve(state, { page: "body" });
  const hasHeaderBar = Boolean(resolved.headerBar);
  const hasFrost =
    configuration.background.kind === "image" &&
    configuration.background.frost !== "none";
  return [
    configuration.aspectRatio,
    configuration.bodyHeadingAlignment,
    configuration.cardFrame,
    configuration.coverLayout,
    configuration.density,
    configuration.fontId,
    hasHeaderBar ? "1" : "0",
    hasFrost ? "1" : "0",
    String(resolved.styles.h1.fontWeight ?? ""),
    String(resolved.styles.strong.fontWeight ?? ""),
  ].join("|");
};
