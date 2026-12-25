import { GraphiteLowPoly } from "./backgroundSet";
import { applyCanvasConfiguration } from "./canvas";
import {
  CherryCream,
  CoolMist,
  NightAurora,
  ReadingPaper,
  WarmSun,
} from "./preset-backgrounds";
import { gradients, spacing, typography } from "./tokens";
import type {
  CoverStyleOverride,
  FullStyle,
  HeaderBarStyle,
  StyleConfiguration,
  ThemeInternals,
} from "./types";

interface StyleFoundation {
  readonly coverStyle: CoverStyleOverride;
  readonly headerBar?: HeaderBarStyle;
  readonly style: FullStyle;
}

type FoundationProfile =
  | "apple"
  | "clean"
  | "cool"
  | "dark"
  | "pink"
  | "reading"
  | "triangle"
  | "warm";

/** 阅读模式底色：foundation 档位与 themes 声明共用，resolveProfile 靠它识别 */
export const readingBackgroundColor = "#f9f5ea";

const baseTypography = {
  baseFontSize: typography.fontSize.normal,
  lineHeight: typography.lineHeight.normal,
};

const baseSpacing = {
  headingGap: spacing.headingGap.normal,
  padding: spacing.padding.normal,
  paragraphGap: spacing.paragraphGap.normal,
};

const cleanStyle: FullStyle = {
  background: { type: "gradient", value: gradients.cleanLight },
  blockquote: {
    background: "#eff2f7",
    borderColor: "#1b2540",
    textColor: "#4d5468",
  },
  code: {
    block: { background: "#e9edf4", color: "#2c3f6e" },
    inline: { background: "#e9edf4", color: "#2c3f6e" },
  },
  emphasis: {
    bold: { color: "#1b2540", fontWeight: typography.fontWeight.semibold },
    highlight: { background: "#ffd75e", color: "#1b2540" },
    italic: { color: "#5e6474" },
  },
  heading: { color: "#1b2540", fontWeight: typography.fontWeight.semibold },
  link: { color: "#1b2540", underline: true },
  list: { color: "#3a3f4b", markerColor: "#1b2540" },
  paragraph: { color: "#3a3f4b" },
  spacing: baseSpacing,
  typography: baseTypography,
};

const foundationStyles: Record<FoundationProfile, FullStyle> = {
  apple: {
    background: { type: "solid", value: "#fbfbfb" },
    blockquote: {
      background: "#f5f5f7",
      borderColor: "#d1d1d6",
      textColor: "#48484a",
    },
    code: {
      block: { background: "#f5f5f7", color: "#1d1d1f" },
      inline: { background: "#f5f5f7", color: "#1d1d1f" },
    },
    emphasis: {
      bold: { color: "#1d1d1f", fontWeight: typography.fontWeight.semibold },
      highlight: { background: "#ffcc00", color: "#1d1d1f" },
      italic: { color: "#48484a" },
    },
    heading: { color: "#1d1d1f", fontWeight: typography.fontWeight.semibold },
    link: { color: "#0066cc", underline: true },
    list: { color: "#1d1d1f", markerColor: "#8e8e93" },
    paragraph: { color: "#1d1d1f" },
    spacing: baseSpacing,
    typography: baseTypography,
  },
  clean: cleanStyle,
  cool: {
    background: { fallbackColor: "#ecf1f9", type: "image", value: CoolMist },
    blockquote: {
      background: "rgba(235, 243, 253, 0.56)",
      borderColor: "#2a5a9c",
      boxShadow: "0 2px 14px rgba(34, 72, 122, 0.08)",
      textColor: "#394a66",
    },
    code: {
      block: {
        background: "rgba(220, 232, 248, 0.65)",
        color: "#214b85",
      },
      inline: {
        background: "rgba(220, 232, 248, 0.65)",
        color: "#214b85",
      },
    },
    emphasis: {
      bold: { color: "#2a5a9c", fontWeight: typography.fontWeight.semibold },
      highlight: { background: "#2a5a9c", color: "#ffffff" },
      italic: { color: "#4f5d78" },
    },
    heading: { color: "#2a5a9c", fontWeight: typography.fontWeight.semibold },
    link: { color: "#2a5a9c", underline: true },
    list: { color: "#2b364a", markerColor: "#2a5a9c" },
    paragraph: { color: "#2b364a" },
    spacing: baseSpacing,
    typography: baseTypography,
  },
  dark: {
    background: {
      fallbackColor: "#070b14",
      type: "image",
      value: NightAurora,
    },
    blockquote: {
      background: "rgba(15, 24, 38, 0.58)",
      borderColor: "#8ce8ce",
      boxShadow: "0 2px 14px rgba(54, 214, 173, 0.14)",
      textColor: "#d6e1f0",
    },
    code: {
      block: { background: "rgba(26, 38, 56, 0.68)", color: "#c8f4e6" },
      inline: { background: "rgba(26, 38, 56, 0.68)", color: "#c8f4e6" },
    },
    emphasis: {
      bold: { color: "#8ce8ce", fontWeight: typography.fontWeight.semibold },
      highlight: { background: "#8ce8ce", color: "#0b1220" },
      italic: { color: "#c8d3e2" },
    },
    heading: {
      color: "#8ce8ce",
      fontWeight: typography.fontWeight.semibold,
    },
    link: { color: "#8ce8ce", underline: true },
    list: { color: "#dde4ef", markerColor: "#8ce8ce" },
    paragraph: { color: "#dde4ef" },
    spacing: baseSpacing,
    typography: baseTypography,
  },
  pink: {
    background: {
      fallbackColor: "#fdf3f6",
      type: "image",
      value: CherryCream,
    },
    blockquote: {
      background: "rgba(255, 244, 247, 0.58)",
      borderColor: "#a82a5c",
      boxShadow: "0 2px 14px rgba(168, 42, 92, 0.08)",
      textColor: "#543843",
    },
    code: {
      block: {
        background: "rgba(248, 224, 232, 0.64)",
        color: "#8c224c",
      },
      inline: {
        background: "rgba(248, 224, 232, 0.64)",
        color: "#8c224c",
      },
    },
    emphasis: {
      bold: { color: "#a82a5c", fontWeight: typography.fontWeight.bold },
      highlight: { background: "#a82a5c", color: "#fff9fb" },
      italic: { color: "#694d58" },
    },
    heading: {
      color: "#a82a5c",
      fontWeight: typography.fontWeight.bold,
    },
    link: { color: "#a82a5c", underline: true },
    list: { color: "#3f2b33", markerColor: "#a82a5c" },
    paragraph: { color: "#3f2b33" },
    spacing: baseSpacing,
    typography: baseTypography,
  },
  reading: {
    background: {
      fallbackColor: "#f4eee0",
      type: "image",
      value: ReadingPaper,
    },
    blockquote: {
      background: "rgba(232, 222, 200, 0.45)",
      borderColor: "#7a4522",
      textColor: "#4e443b",
    },
    code: {
      block: { background: "rgba(226, 215, 192, 0.54)", color: "#5c391f" },
      inline: { background: "rgba(226, 215, 192, 0.54)", color: "#5c391f" },
    },
    emphasis: {
      bold: { color: "#7a4522", fontWeight: typography.fontWeight.semibold },
      highlight: { background: "#f2d272", color: "#362e28" },
      italic: { color: "#5e5349" },
    },
    heading: { color: "#7a4522", fontWeight: typography.fontWeight.medium },
    link: { color: "#7a4522", underline: true },
    list: { color: "#3a332d", markerColor: "#7a4522" },
    paragraph: { color: "#3a332d" },
    spacing: baseSpacing,
    typography: baseTypography,
  },
  triangle: {
    background: {
      fallbackColor: "#2c3038",
      type: "image",
      value: GraphiteLowPoly,
    },
    blockquote: {
      background: "#2f333c",
      borderColor: "#f4f6fb",
      textColor: "#e1e4eb",
    },
    code: {
      block: { background: "#3b3f4a", color: "#f4f6fb" },
      inline: { background: "#3b3f4a", color: "#f4f6fb" },
    },
    emphasis: {
      bold: { color: "#f4f6fb", fontWeight: typography.fontWeight.bold },
      highlight: { background: "#ffd75e", color: "#1d2026" },
      italic: { color: "#b9bec9" },
    },
    heading: {
      color: "#f4f6fb",
      fontWeight: typography.fontWeight.bold,
    },
    link: { color: "#f4f6fb", underline: true },
    list: { color: "#d6d9e1", markerColor: "#f4f6fb" },
    paragraph: { color: "#d6d9e1" },
    spacing: baseSpacing,
    typography: baseTypography,
  },
  warm: {
    background: { fallbackColor: "#faf1e2", type: "image", value: WarmSun },
    blockquote: {
      background: "rgba(255, 246, 232, 0.56)",
      borderColor: "#8f4318",
      boxShadow: "0 2px 14px rgba(176, 98, 42, 0.09)",
      textColor: "#523d2c",
    },
    code: {
      block: { background: "rgba(245, 224, 194, 0.62)", color: "#733814" },
      inline: { background: "rgba(245, 224, 194, 0.62)", color: "#733814" },
    },
    emphasis: {
      bold: { color: "#8f4318", fontWeight: typography.fontWeight.bold },
      highlight: { background: "#8f4318", color: "#fffaf2" },
      italic: { color: "#66503d" },
    },
    heading: {
      color: "#8f4318",
      fontWeight: typography.fontWeight.bold,
    },
    link: { color: "#8f4318", underline: true },
    list: { color: "#3d2e22", markerColor: "#8f4318" },
    paragraph: { color: "#3d2e22" },
    spacing: baseSpacing,
    typography: baseTypography,
  },
};

const resolveProfile = (
  configuration: StyleConfiguration
): FoundationProfile => {
  if (configuration.background.kind === "preset") {
    return {
      "cherry-cream": "pink",
      "clean-light": "clean",
      "cool-mist": "cool",
      "night-aurora": "dark",
      "reading-paper": "reading",
      "trianglify-gray": "triangle",
      "warm-sun": "warm",
    }[configuration.background.preset] as FoundationProfile;
  }
  if (configuration.background.kind === "solid") {
    if (configuration.background.color === readingBackgroundColor) {
      return "reading";
    }
    if (configuration.background.color === "#fbfbfb") {
      return "apple";
    }
  }
  // 自定义背景（纯色/渐变/图片）回落到 clean 基础，语义色由 applyCanvasConfiguration 按背景明暗覆盖
  return "clean";
};

export const resolveStyleFoundation = (
  configuration: StyleConfiguration,
  internals?: ThemeInternals
): StyleFoundation => {
  const profile = resolveProfile(configuration);
  const base = foundationStyles[profile];
  // 兼容旧版保存的阅读模式纯色背景（#f9f5ea）：保留暖棕阅读语义色，避免因背景类型变为 image 而被通用黑白语义色覆盖
  const matched =
    profile === "reading" && configuration.background.kind === "solid"
      ? {
          ...base,
          background: { type: "solid", value: readingBackgroundColor } as const,
        }
      : base;
  const styled = applyCanvasConfiguration(matched, configuration.background);

  return {
    coverStyle: {
      contentHorizontalAlign: "center",
      contentVerticalAlign: "center",
      headingAlignment: "center",
      headingScale: 1.25,
    },
    headerBar: internals?.headerBar,
    style: styled,
  };
};
