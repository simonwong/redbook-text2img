"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

interface NavItem {
  /** 手机宽度放不下：制作页点标志可达，更新日志与隐私说明从关于页进入 */
  hiddenOnMobile?: boolean;
  href: string;
  label: string;
}

const navItems: NavItem[] = [
  { hiddenOnMobile: true, href: "/", label: "制作" },
  { href: "/#guide", label: "使用说明" },
  { href: "/faq", label: "常见问题" },
  { hiddenOnMobile: true, href: "/changelog", label: "更新日志" },
  { href: "/about", label: "关于" },
  { hiddenOnMobile: true, href: "/privacy", label: "隐私说明" },
];

/** 顶栏导航：一枚白色胶囊装下所有入口，当前页是里面凸起的一小块 */
export const HeaderNav = () => {
  const pathname = usePathname();

  return (
    <nav
      aria-label="Main Navigation"
      className="ds-raised ds-scrollbar-none flex h-10 min-w-0 items-center gap-0.5 rounded-full p-1 max-sm:overflow-x-auto sm:h-11"
    >
      {navItems.map(({ hiddenOnMobile, href, label }) => {
        const isActive = pathname === href;
        const className = cn(
          "ds-press focus-visible:outline-focus flex h-full shrink-0 items-center rounded-full px-2 text-[13px] font-medium whitespace-nowrap focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 md:px-3 lg:px-3.5",
          hiddenOnMobile && "max-sm:hidden",
          isActive
            ? "ds-chip-on text-ink"
            : "text-ink-2 hover:text-ink hover:bg-[var(--ds-well)]"
        );

        // 带片段的入口用普通链接：同页点击要触发 hashchange 才能打开首页的说明弹窗
        return href.includes("#") ? (
          <a className={className} href={href} key={href}>
            {label}
          </a>
        ) : (
          <Link
            aria-current={isActive ? "page" : undefined}
            className={className}
            href={href}
            key={href}
          >
            {label}
          </Link>
        );
      })}
    </nav>
  );
};
