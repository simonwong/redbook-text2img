import { ChevronLeftIcon } from "@/components/icons/chevron-left";
import { MenuCircleIcon } from "@/components/icons/menu-circle";
import { ShareIcon } from "@/components/icons/share";
import type { RenderHeader } from "@/lib/style-system/types";

interface HeaderBarProps {
  config: RenderHeader;
}

/** 装饰性导航栏组件（如 Apple Notes 风格） */
export const HeaderBar: React.FC<HeaderBarProps> = ({ config }) => {
  const { iconColor, background = "transparent", icons } = config;

  return (
    <div
      aria-hidden="true"
      style={{
        display: "flex",
        justifyContent: "space-between",
        alignItems: "center",
        padding: "8px 12px",
        background,
      }}
    >
      <div>
        {icons.backArrow ? <ChevronLeftIcon color={iconColor} /> : null}
      </div>
      <div style={{ display: "flex", gap: "12px" }}>
        {icons.share ? <ShareIcon color={iconColor} /> : null}
        {icons.menu ? <MenuCircleIcon color={iconColor} /> : null}
      </div>
    </div>
  );
};
