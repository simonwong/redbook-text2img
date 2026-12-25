import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { styleSystem } from "@/lib/style-system/style-system";
import { BackgroundPicker } from "./background-picker";
import { ThemeThumbnail } from "./theme-thumbnail";

const frostedBackground = {
  dataUrl: "data:image/png;base64,iVBORw0KGgo=",
  frost: "medium",
  kind: "image",
  tone: "light",
} as const;

describe("磨砂自定义主题缩略图与主题背景色块", () => {
  it("ThemeThumbnail 在 styles.frost 存在时渲染模糊层与蒙层", () => {
    const state = styleSystem.transition(styleSystem.hydrate(undefined), {
      patch: { background: frostedBackground },
      type: "update-configuration",
    });
    const body = styleSystem.resolve(state, { page: "body" });
    const cover = styleSystem.resolve(state, { page: "cover" });

    const html = renderToStaticMarkup(
      <ThemeThumbnail
        bodyStyles={body.styles}
        coverStyles={cover.styles}
        theme={{ id: "custom-1", name: "磨砂主题", source: "custom" }}
      />
    );

    expect(html).toContain("filter:blur(12px)");
    expect(html).toContain("rgba(255, 255, 255, 0.42)");
    expect(html).toContain("data:image/png;base64,iVBORw0KGgo=");
  });

  it("BackgroundPicker 主题背景色块在 themeFrost 存在时渲染模糊层与蒙层", () => {
    const state = styleSystem.transition(styleSystem.hydrate(undefined), {
      patch: { background: frostedBackground },
      type: "update-configuration",
    });
    const { styles } = styleSystem.resolve(state, { page: "body" });

    const html = renderToStaticMarkup(
      <BackgroundPicker
        isThemeBackground={true}
        labelledBy="bg-label"
        onChange={() => ({ ok: true })}
        onResetToTheme={() => undefined}
        themeFrost={styles.frost}
        themePreviewStyle={{}}
        value={frostedBackground}
      />
    );

    expect(html).toContain("filter:blur(12px)");
    expect(html).toContain("rgba(255, 255, 255, 0.42)");
  });

  it("SegmentedControl 透传 describedBy 为 aria-describedby", () => {
    const html = renderToStaticMarkup(
      <SegmentedControl
        describedBy="frost-unsupported-notice"
        disabled={true}
        labelledBy="frost-label"
        onChange={() => undefined}
        options={[
          { label: "无", value: "none" },
          { label: "轻", value: "light" },
        ]}
        value="none"
      />
    );

    expect(html).toContain('aria-describedby="frost-unsupported-notice"');
  });
});
