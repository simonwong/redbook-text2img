import { describe, expect, it } from "vitest";
import { sampleToneFromPixels } from "./background-image";

describe("sampleToneFromPixels", () => {
  it("纯白与纯黑像素分别判定为 light 和 dark", () => {
    expect(sampleToneFromPixels([255, 255, 255, 255])).toBe("light");
    expect(sampleToneFromPixels([0, 0, 0, 255])).toBe("dark");
  });

  it("亮度边界遵循样式系统唯一阈值 0.179", () => {
    // #767676 (118) 相对亮度约 0.181 > 0.179 → light
    expect(sampleToneFromPixels([118, 118, 118, 255])).toBe("light");
    // #757575 (117) 相对亮度约 0.178 <= 0.179 → dark
    expect(sampleToneFromPixels([117, 117, 117, 255])).toBe("dark");
  });

  it("多像素按 RGB 均值判定明暗基调，空采样安全回落 light", () => {
    // 均值为 (200, 200, 200) → light
    expect(sampleToneFromPixels([255, 255, 255, 255, 145, 145, 145, 255])).toBe(
      "light"
    );
    // 均值为 (40, 40, 40) → dark
    expect(sampleToneFromPixels([80, 80, 80, 255, 0, 0, 0, 255])).toBe("dark");
    expect(sampleToneFromPixels([])).toBe("light");
  });

  it("透明或半透明 PNG 按白底合成判定基调，与 JPEG 白底编码一致", () => {
    // 全透明像素（RGB=0, A=0）合成在白底上应为纯白 → light
    expect(sampleToneFromPixels([0, 0, 0, 0])).toBe("light");
    // 半透明白像素（RGB=255, A=40）合成在白底上仍为 light
    expect(sampleToneFromPixels([255, 255, 255, 40])).toBe("light");
    // 高不透明度深灰像素仍为 dark
    expect(sampleToneFromPixels([20, 20, 20, 240])).toBe("dark");
  });
});
