import { describe, expect, it } from "vitest";
import type { StyleConfiguration } from "../style-system/style-system";
import { styleSystem } from "../style-system/style-system";
import { backgroundReferenceColor } from "./accent";
import { contrastRatio, hexToRgb, resolveCssColorRgb } from "./color-contrast";

const firstFourConfigurations = {
  "clean-dark": {
    accentColor: "#8ce8ce",
    aspectRatio: "3:4",
    background: { kind: "preset", preset: "night-aurora" },
    bodyHeadingAlignment: "left",
    cardFrame: "none",
    coverLayout: "bottom-left",
    density: "normal",
    fontId: "sans",
    imageRadius: "large",
    imageShadow: "light",
  },
  "clean-light": {
    accentColor: "#1b2540",
    aspectRatio: "3:4",
    background: { kind: "preset", preset: "clean-light" },
    bodyHeadingAlignment: "center",
    cardFrame: "none",
    coverLayout: "center-poster",
    density: "normal",
    fontId: "sans",
    imageRadius: "small",
    imageShadow: "light",
  },
  "gradient-warm": {
    accentColor: "#8f4318",
    aspectRatio: "3:4",
    background: { kind: "preset", preset: "warm-sun" },
    bodyHeadingAlignment: "center",
    cardFrame: "none",
    coverLayout: "center-poster",
    density: "normal",
    fontId: "sans",
    imageRadius: "large",
    imageShadow: "light",
  },
  "trianglify-minimalist": {
    accentColor: "#f4f6fb",
    aspectRatio: "3:4",
    background: { kind: "preset", preset: "trianglify-gray" },
    bodyHeadingAlignment: "left",
    cardFrame: "none",
    coverLayout: "top-left",
    density: "snug",
    fontId: "sans",
    imageRadius: "large",
    imageShadow: "none",
  },
} satisfies Record<string, StyleConfiguration>;

const secondFourConfigurations = {
  "apple-notes": {
    accentColor: "#1d1d1f",
    aspectRatio: "3:4",
    background: { color: "#fbfbfb", kind: "solid" },
    bodyHeadingAlignment: "left",
    cardFrame: "none",
    coverLayout: "center-poster",
    density: "snug",
    fontId: "sans",
    imageRadius: "small",
    imageShadow: "none",
  },
  "gradient-cool": {
    accentColor: "#2a5a9c",
    aspectRatio: "3:4",
    background: { kind: "preset", preset: "cool-mist" },
    bodyHeadingAlignment: "center",
    cardFrame: "none",
    coverLayout: "center-poster",
    density: "normal",
    fontId: "serif",
    imageRadius: "small",
    imageShadow: "light",
  },
  "reading-mode": {
    accentColor: "#7a4522",
    aspectRatio: "3:4",
    background: { kind: "preset", preset: "reading-paper" },
    bodyHeadingAlignment: "left",
    cardFrame: "none",
    coverLayout: "top-left",
    density: "normal",
    fontId: "serif",
    imageRadius: "none",
    imageShadow: "none",
  },
  "xiaohongshu-pink": {
    accentColor: "#a82a5c",
    aspectRatio: "3:4",
    background: { kind: "preset", preset: "cherry-cream" },
    bodyHeadingAlignment: "center",
    cardFrame: "none",
    coverLayout: "center-poster",
    density: "normal",
    fontId: "sans",
    imageRadius: "large",
    imageShadow: "strong",
  },
} satisfies Record<string, StyleConfiguration>;

const allConfigurations = {
  ...firstFourConfigurations,
  ...secondFourConfigurations,
} satisfies Record<string, StyleConfiguration>;

const ratio = (
  foreground: string,
  background: string,
  backdrop?: string
): number => {
  const backdropRgb = backdrop ? hexToRgb(backdrop) : undefined;
  return contrastRatio(
    resolveCssColorRgb(foreground, backdropRgb),
    resolveCssColorRgb(background, backdropRgb)
  );
};

describe("内置主题 1–4", () => {
  it.each(Object.entries(firstFourConfigurations))(
    "%s 通过 Seam 公开完整样式配置",
    (themeId, configuration) => {
      const snapshot = styleSystem.read(
        styleSystem.hydrate({ currentThemeId: themeId })
      );

      expect(snapshot.themeConfiguration).toEqual(configuration);
      expect(snapshot.configuration).toEqual(configuration);
      expect(snapshot.isModified).toBe(false);
    }
  );

  it.each([
    "trianglify-minimalist",
    "gradient-warm",
    "clean-dark",
    "gradient-cool",
    "xiaohongshu-pink",
    "reading-mode",
  ])("%s 的容器化语义色满足 WCAG AA", (themeId) => {
    const state = styleSystem.hydrate({ currentThemeId: themeId });
    const backdrop = backgroundReferenceColor(
      styleSystem.read(state).configuration.background
    );
    const { styles } = styleSystem.resolve(state, { page: "body" });

    // 文字直接落在图案/渐变背景上，正文级对比由 e2e 像素采样校验；
    // 这里断言容器化元素（高亮/引用/代码，半透明容器按背景代表色合成）与链接下划线。
    expect(
      ratio(
        String(styles.mark.color),
        String(styles.mark.backgroundColor),
        backdrop
      )
    ).toBeGreaterThanOrEqual(4.5);
    expect(
      ratio(
        String(styles.blockquote.color),
        String(styles.blockquote.backgroundColor),
        backdrop
      )
    ).toBeGreaterThanOrEqual(4.5);
    expect(
      ratio(
        String(styles.code.color),
        String(styles.code.backgroundColor),
        backdrop
      )
    ).toBeGreaterThanOrEqual(4.5);
    expect(
      ratio(
        String(styles.pre.color),
        String(styles.pre.backgroundColor),
        backdrop
      )
    ).toBeGreaterThanOrEqual(4.5);
    expect(styles.a.textDecoration).toBe("underline");
  });
});

describe("内置主题 5–8", () => {
  it.each(Object.entries(secondFourConfigurations))(
    "%s 通过 Seam 公开完整样式配置",
    (themeId, configuration) => {
      const snapshot = styleSystem.read(
        styleSystem.hydrate({ currentThemeId: themeId })
      );

      expect(snapshot.themeConfiguration).toEqual(configuration);
      expect(snapshot.configuration).toEqual(configuration);
      expect(snapshot.isModified).toBe(false);
    }
  );

  it.each(Object.entries(secondFourConfigurations))(
    "%s 保留用户覆盖，未覆盖字段采用主题配置",
    (themeId, configuration) => {
      const state = styleSystem.hydrate({
        currentThemeId: themeId,
        overrides: { density: "spacious" },
      });
      const snapshot = styleSystem.read(state);

      expect(snapshot.themeConfiguration).toEqual(configuration);
      expect(snapshot.configuration).toEqual({
        ...configuration,
        density: "spacious",
      });
      expect(snapshot.overridden.density).toBe(true);
    }
  );

  it.each(["apple-notes"])("%s 的纯色或底板语义色满足 WCAG AA", (themeId) => {
    const { styles } = styleSystem.resolve(
      styleSystem.hydrate({ currentThemeId: themeId }),
      { page: "body" }
    );
    const background = String(
      styles.innerContainer.backgroundColor ?? styles.container.backgroundColor
    );
    const textColors = [
      styles.h1.color,
      styles.p.color,
      styles.strong.color,
      styles.em.color,
      styles.ul.color,
      styles.ol.color,
      styles.a.color,
      styles.footer.color,
    ];

    for (const color of textColors) {
      expect(ratio(String(color), background)).toBeGreaterThanOrEqual(4.5);
    }
    expect(
      ratio(String(styles.mark.color), String(styles.mark.backgroundColor))
    ).toBeGreaterThanOrEqual(4.5);
    expect(styles.a.textDecoration).toBe("underline");
  });

  it("Apple 备忘录由主题内部细节生成装饰顶栏且无底板", () => {
    const resolved = styleSystem.resolve(
      styleSystem.hydrate({ currentThemeId: "apple-notes" }),
      { page: "body" }
    );

    expect(resolved.headerBar).toEqual({
      iconColor: "#8a6800",
      icons: { backArrow: true, menu: true, share: true },
    });
    expect(resolved.styles.container.padding).toBeUndefined();
    expect(resolved.styles.innerContainer.backgroundColor).toBeUndefined();
  });
});

describe("全部 8 个内置主题两两可区分", () => {
  it("任意两个主题（全部 28 对）至少有一个可见配置维度不同", () => {
    const configurations = Object.values(allConfigurations);
    let pairCount = 0;

    for (const [index, configuration] of configurations.entries()) {
      for (const candidate of configurations.slice(index + 1)) {
        pairCount += 1;
        const differences = Object.keys(configuration).filter((field) => {
          const key = field as keyof StyleConfiguration;
          return (
            JSON.stringify(configuration[key]) !==
            JSON.stringify(candidate[key])
          );
        });
        expect(differences.length).toBeGreaterThanOrEqual(1);
      }
    }

    expect(pairCount).toBe(28);
  });
});

// 强调色的对比度保障只覆盖强调色本身；正文、标记等仍由 Foundation 声明。
// 这条守卫按 accent.ts 的背景代表色（纯色取自身，渐变/图片取基调代表色）
// 统一复核 8 个主题在封面与正文两页上直接落在背景上的文字。
const onBackgroundColors = (
  styles: ReturnType<typeof styleSystem.resolve>["styles"]
): readonly [string, string][] => [
  ["标题", String(styles.h1.color)],
  ["正文", String(styles.p.color)],
  ["加粗", String(styles.strong.color)],
  ["斜体", String(styles.em.color)],
  ["页脚", String(styles.footer.color)],
  // 列表符号统一由 ::before 绘制，强调色只在自定义属性里
  [
    "无序列表标记",
    String((styles.ul as Record<string, unknown>)["--marker-color"]),
  ],
  [
    "有序列表标记",
    String((styles.ol as Record<string, unknown>)["--marker-color"]),
  ],
  ["链接", String(styles.a.color)],
];

describe("内置主题落在背景上的文字对比度", () => {
  it.each(
    styleSystem
      .catalog()
      .flatMap((theme) =>
        (["cover", "body"] as const).map(
          (page) => [theme.id, page] as [string, "body" | "cover"]
        )
      )
  )("%s 的 %s 页文字对背景代表色不低于 4.5:1", (themeId, page) => {
    const state = styleSystem.hydrate({ currentThemeId: themeId });
    const reference = backgroundReferenceColor(
      styleSystem.read(state).configuration.background
    );
    const { styles } = styleSystem.resolve(state, { page });

    for (const [field, color] of onBackgroundColors(styles)) {
      expect({ field, ratio: ratio(color, reference) >= 4.5 }).toEqual({
        field,
        ratio: true,
      });
    }
  });
});
