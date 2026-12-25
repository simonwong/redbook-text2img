import { GraphiteLowPoly } from "./backgroundSet";
import type { Rgb } from "./color-contrast";
import { hexToRgb, relativeLuminance } from "./color-contrast";
import {
  CherryCream,
  CoolMist,
  NightAurora,
  ReadingPaper,
  WarmSun,
} from "./preset-backgrounds";
import { gradients } from "./tokens";
import type {
  BackgroundPreset,
  BackgroundStyle,
  CanvasBackground,
  FullStyle,
  GradientDirection,
} from "./types";

/** 背景明暗基调：决定语义色取深底还是浅底，也决定强调色向哪个方向调整 */
export type CanvasTone = "dark" | "light";
const lightToneLuminanceThreshold = 0.179;

interface BackgroundDefinition {
  background: BackgroundStyle;
  /** 实测画布正文区最严苛的代表色（浅底取 p0.5 暗部、深底取 p99.5 亮部），供强调色对比度保障与测试共用 */
  referenceColor: string;
  tone: CanvasTone;
}

export const backgroundPresetIds: readonly BackgroundPreset[] = [
  "clean-light",
  "trianglify-gray",
  "night-aurora",
  "warm-sun",
  "cool-mist",
  "cherry-cream",
  "reading-paper",
];

const gradientDirectionAngles: Record<GradientDirection, number> = {
  diagonal: 135,
  horizontal: 90,
  vertical: 180,
};

/**
 * 自定义双色渐变：两端都是不透明实色，没有跨区间透明淡出，
 * html2canvas-pro 导出与浏览器一致（见 docs/html2canvas-pitfalls.md 第 6 条）。
 */
export const customGradientValue = (
  from: string,
  to: string,
  direction: GradientDirection
): string =>
  `linear-gradient(${gradientDirectionAngles[direction]}deg, ${from} 0%, ${to} 100%)`;

const backgroundDefinitions: Record<BackgroundPreset, BackgroundDefinition> = {
  "cherry-cream": {
    background: {
      fallbackColor: "#fdf3f6",
      type: "image",
      value: CherryCream,
    },
    referenceColor: "#f4e0ee",
    tone: "light",
  },
  "clean-light": {
    background: { type: "gradient", value: gradients.cleanLight },
    referenceColor: "#e5e9f1",
    tone: "light",
  },
  "cool-mist": {
    background: {
      fallbackColor: "#ecf1f9",
      type: "image",
      value: CoolMist,
    },
    referenceColor: "#e0e9f4",
    tone: "light",
  },
  "night-aurora": {
    background: {
      fallbackColor: "#070b14",
      type: "image",
      value: NightAurora,
    },
    referenceColor: "#1a525b",
    tone: "dark",
  },
  "reading-paper": {
    background: {
      fallbackColor: "#f4eee0",
      type: "image",
      value: ReadingPaper,
    },
    referenceColor: "#ebe4d4",
    tone: "light",
  },
  // 石墨低多边形是深色图案：基调 dark，语义色与强调色都按深底派生
  "trianglify-gray": {
    background: {
      fallbackColor: "#2c3038",
      type: "image",
      value: GraphiteLowPoly,
    },
    referenceColor: "#3e424a",
    tone: "dark",
  },
  "warm-sun": {
    background: {
      fallbackColor: "#faf1e2",
      type: "image",
      value: WarmSun,
    },
    referenceColor: "#f3e6d2",
    tone: "light",
  },
};

/** 预设背景正文区实测最严苛的代表色（供对比度保障与静态守卫共用） */
export const presetReferenceColor = (preset: BackgroundPreset): string =>
  backgroundDefinitions[preset].referenceColor;

/** 按 RGB 相对亮度判定画布明暗基调（纯色与图片采样共用唯一阈值） */
export const toneFromRgb = (rgb: Rgb): CanvasTone =>
  relativeLuminance(rgb) > lightToneLuminanceThreshold ? "light" : "dark";

const getSolidTone = (color: string): CanvasTone =>
  toneFromRgb(hexToRgb(color));

const getGradientTone = (from: string, to: string): CanvasTone =>
  (relativeLuminance(hexToRgb(from)) + relativeLuminance(hexToRgb(to))) / 2 >
  lightToneLuminanceThreshold
    ? "light"
    : "dark";

const getBackgroundDefinition = (
  choice: CanvasBackground
): BackgroundDefinition => {
  if (choice.kind === "preset") {
    return backgroundDefinitions[choice.preset];
  }
  if (choice.kind === "custom-gradient") {
    const tone = getGradientTone(choice.from, choice.to);
    return {
      background: {
        type: "gradient",
        value: customGradientValue(choice.from, choice.to, choice.direction),
      },
      referenceColor: tone === "dark" ? "#111114" : "#ffffff",
      tone,
    };
  }
  if (choice.kind === "image") {
    return {
      background: { type: "image", value: choice.dataUrl },
      referenceColor: choice.tone === "dark" ? "#111114" : "#ffffff",
      tone: choice.tone,
    };
  }
  return {
    background: { type: "solid", value: choice.color },
    referenceColor: choice.color,
    tone: getSolidTone(choice.color),
  };
};

/** 背景的明暗基调；强调色的对比度保障按它取代表色 */
export const canvasTone = (choice: CanvasBackground): CanvasTone =>
  getBackgroundDefinition(choice).tone;

const sameBackgroundStyle = (
  first: BackgroundStyle,
  second: BackgroundStyle
): boolean => first.type === second.type && first.value === second.value;

export const canvasBackgroundsEqual = (
  first: CanvasBackground,
  second: CanvasBackground
): boolean => {
  if (first.kind === "preset" && second.kind === "preset") {
    return first.preset === second.preset;
  }
  if (first.kind === "solid" && second.kind === "solid") {
    return first.color === second.color;
  }
  if (first.kind === "custom-gradient" && second.kind === "custom-gradient") {
    return (
      first.direction === second.direction &&
      first.from === second.from &&
      first.to === second.to
    );
  }
  if (first.kind === "image" && second.kind === "image") {
    // 磨砂档位是图片背景的一部分：只切档也要算作背景被修改
    return first.dataUrl === second.dataUrl && first.frost === second.frost;
  }
  return false;
};

const applySemanticPalette = (
  style: FullStyle,
  tone: CanvasTone
): FullStyle => {
  if (tone === "dark") {
    return {
      ...style,
      blockquote: {
        background: "rgba(255, 255, 255, 0.08)",
        borderColor: "#9ca3af",
        textColor: "#ffffff",
      },
      code: {
        block: { background: "rgba(255, 255, 255, 0.08)", color: "#ffffff" },
        inline: { background: "rgba(255, 255, 255, 0.1)", color: "#ffffff" },
      },
      emphasis: {
        bold: { color: "#ffffff", fontWeight: style.emphasis.bold.fontWeight },
        highlight: { background: "#fbbf24", color: "#111827" },
        italic: { color: "#ffffff" },
      },
      heading: { ...style.heading, color: "#ffffff" },
      link: { color: "#ffffff", underline: true },
      list: { color: "#ffffff", markerColor: "#d1d5db" },
      paragraph: { color: "#ffffff" },
    };
  }

  return {
    ...style,
    blockquote: {
      background: "rgba(255, 255, 255, 0.58)",
      borderColor: "#9ca3af",
      textColor: "#000000",
    },
    code: {
      block: { background: "rgba(255, 255, 255, 0.62)", color: "#000000" },
      inline: { background: "rgba(255, 255, 255, 0.72)", color: "#000000" },
    },
    emphasis: {
      bold: { color: "#000000", fontWeight: style.emphasis.bold.fontWeight },
      highlight: { background: "#fbbf24", color: "#111827" },
      italic: { color: "#000000" },
    },
    heading: { ...style.heading, color: "#000000" },
    link: { color: "#000000", underline: true },
    list: { color: "#000000", markerColor: "#374151" },
    paragraph: { color: "#000000" },
  };
};

export const applyCanvasConfiguration = (
  baseStyle: FullStyle,
  backgroundChoice: CanvasBackground
): FullStyle => {
  const definition = getBackgroundDefinition(backgroundChoice);

  // 幂等：foundation 与 adjustments 会连续套用同一背景，第二次直接返回，
  // 避免重复覆盖语义色；自定义渐变/图片值无法反查标识，直接比对样式值。
  if (sameBackgroundStyle(baseStyle.background, definition.background)) {
    return baseStyle;
  }

  return applySemanticPalette(
    { ...baseStyle, background: definition.background },
    definition.tone
  );
};
