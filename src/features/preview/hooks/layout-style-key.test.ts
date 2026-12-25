import { describe, expect, it } from "vitest";
import { styleSystem } from "@/lib/style-system/style-system";
import { selectLayoutStyleKey } from "./layout-style-key";

describe("selectLayoutStyleKey", () => {
  const base = styleSystem.hydrate(undefined);

  it("纯视觉样式改动（强调色、背景、磨砂档位间切换、图片圆角与阴影）不改变布局键", () => {
    const baseKey = selectLayoutStyleKey(base);

    const accentChanged = styleSystem.transition(base, {
      patch: { accentColor: "#ff3b4a" },
      type: "update-configuration",
    });
    expect(selectLayoutStyleKey(accentChanged)).toBe(baseKey);

    const solidBgChanged = styleSystem.transition(base, {
      patch: { background: { color: "#121316", kind: "solid" } },
      type: "update-configuration",
    });
    expect(selectLayoutStyleKey(solidBgChanged)).toBe(baseKey);

    const imageBgNoFrost = styleSystem.transition(base, {
      patch: {
        background: {
          dataUrl: "data:image/jpeg;base64,/9j/4AAQ",
          frost: "none",
          kind: "image",
          tone: "dark",
        },
      },
      type: "update-configuration",
    });
    expect(selectLayoutStyleKey(imageBgNoFrost)).toBe(baseKey);

    const imageStyleChanged = styleSystem.transition(base, {
      patch: { imageRadius: "large", imageShadow: "strong" },
      type: "update-configuration",
    });
    expect(selectLayoutStyleKey(imageStyleChanged)).toBe(baseKey);

    // 开启磨砂后在轻/重之间切换，DOM 结构不变，布局键不变
    const frostLight = styleSystem.transition(base, {
      patch: {
        background: {
          dataUrl: "data:image/jpeg;base64,/9j/4AAQ",
          frost: "light",
          kind: "image",
          tone: "dark",
        },
      },
      type: "update-configuration",
    });
    const frostStrong = styleSystem.transition(base, {
      patch: {
        background: {
          dataUrl: "data:image/jpeg;base64,/9j/4AAQ",
          frost: "strong",
          kind: "image",
          tone: "dark",
        },
      },
      type: "update-configuration",
    });
    expect(selectLayoutStyleKey(frostLight)).not.toBe(baseKey);
    expect(selectLayoutStyleKey(frostStrong)).toBe(
      selectLayoutStyleKey(frostLight)
    );
  });

  it("会影响排版的字段（比例、白边、封面版式、正文标题对齐、密度、字体、顶栏）改变布局键", () => {
    const baseKey = selectLayoutStyleKey(base);

    const patches = [
      { aspectRatio: "9:16" as const },
      { bodyHeadingAlignment: "left" as const },
      { cardFrame: "white" as const },
      { coverLayout: "bottom-left" as const },
      { density: "compact" as const },
      { fontId: "serif" as const },
    ];

    for (const patch of patches) {
      const next = styleSystem.transition(base, {
        patch,
        type: "update-configuration",
      });
      expect(selectLayoutStyleKey(next)).not.toBe(baseKey);
    }

    const appleNotes = styleSystem.transition(base, {
      themeId: "apple-notes",
      type: "select-theme",
    });
    const appleSameConfigWithoutHeader = {
      ...styleSystem.transition(base, {
        patch: styleSystem.read(appleNotes).configuration,
        type: "update-configuration",
      }),
    };
    expect(selectLayoutStyleKey(appleNotes)).not.toBe(
      selectLayoutStyleKey(appleSameConfigWithoutHeader)
    );
  });
});
