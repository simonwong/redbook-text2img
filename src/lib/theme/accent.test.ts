import { describe, expect, it } from "vitest";
import { backgroundReferenceColor, ensureAccentContrast } from "./accent";
import { contrastRatio, hexToRgb } from "./color-contrast";
import type { CanvasBackground } from "./types";

const ratio = (foreground: string, background: string): number =>
  contrastRatio(hexToRgb(foreground), hexToRgb(background));

const lightBackgrounds: readonly [string, CanvasBackground][] = [
  ["纯白背景", { color: "#ffffff", kind: "solid" }],
  ["阅读米色背景", { color: "#f9f5ea", kind: "solid" }],
  ["浅灰背景 #999999", { color: "#999999", kind: "solid" }],
  ["清新白预设", { kind: "preset", preset: "clean-light" }],
  [
    "浅色图片背景",
    {
      dataUrl: "data:image/png;base64,AA==",
      frost: "none",
      kind: "image",
      tone: "light",
    },
  ],
];

const darkBackgrounds: readonly [string, CanvasBackground][] = [
  ["纯黑背景", { color: "#000000", kind: "solid" }],
  ["墨黑背景 #111114", { color: "#111114", kind: "solid" }],
  ["深灰背景 #555555", { color: "#555555", kind: "solid" }],
  ["墨夜极光预设", { kind: "preset", preset: "night-aurora" }],
  [
    "深色图片背景",
    {
      dataUrl: "data:image/png;base64,AA==",
      frost: "none",
      kind: "image",
      tone: "dark",
    },
  ],
];

describe("ensureAccentContrast 边界明度保障", () => {
  it.each(lightBackgrounds)(
    "纯白强调色 #ffffff 在%s上压暗至对比度不低于 4.5:1",
    (_label, background) => {
      const result = ensureAccentContrast("#ffffff", background);
      const reference = backgroundReferenceColor(background);

      expect(result).not.toBe("#ffffff");
      expect(ratio(result, reference)).toBeGreaterThanOrEqual(4.5);
    }
  );

  it.each(darkBackgrounds)(
    "纯黑强调色 #000000 在%s上提亮至对比度不低于 4.5:1",
    (_label, background) => {
      const result = ensureAccentContrast("#000000", background);
      const reference = backgroundReferenceColor(background);

      expect(result).not.toBe("#000000");
      expect(ratio(result, reference)).toBeGreaterThanOrEqual(4.5);
    }
  );

  it("已达标的极端明度强调色原样返回", () => {
    expect(
      ensureAccentContrast("#000000", { color: "#ffffff", kind: "solid" })
    ).toBe("#000000");
    expect(
      ensureAccentContrast("#ffffff", { color: "#111114", kind: "solid" })
    ).toBe("#ffffff");
  });

  it("中间调均匀自定义渐变（如 #767676 / #777777）按实际渲染色保证 ≥ 4.5:1 对比度", () => {
    for (const stop of ["#767676", "#777777", "#888888"]) {
      const gradient: CanvasBackground = {
        direction: "diagonal",
        from: stop,
        kind: "custom-gradient",
        to: stop,
      };
      const adjusted = ensureAccentContrast("#ffffff", gradient);
      // 直接拿实际渲染底色（而不是代表色 helper）验算真实对比度
      expect(ratio(adjusted, stop)).toBeGreaterThanOrEqual(4.5);
    }
  });
});
