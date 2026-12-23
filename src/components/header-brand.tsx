"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { FoilLogo } from "@/components/foil-logo";
import { cn } from "@/lib/utils";

/** 打开页面后名称停留的时间，够读完一遍 */
const introDuration = 3000;

/**
 * 顶栏标志：打开页面时带名称亮相，几秒后向左收成图标，悬停或键盘聚焦时再展开。
 * 宽屏下导航居中，名称只在左侧留白里伸缩，不会推动导航。
 */
export const HeaderBrand = () => {
  const [isIntro, setIsIntro] = useState(true);

  useEffect(() => {
    const timer = setTimeout(() => setIsIntro(false), introDuration);
    return () => clearTimeout(timer);
  }, []);

  return (
    <Link
      aria-label="小红书图片生成器首页"
      className="ds-foil group/logo focus-visible:outline-focus flex shrink-0 items-center justify-self-start rounded-lg focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"
      href="/"
    >
      <span className="transition-[scale] duration-300 ease-[var(--ds-spring)] group-hover/logo:scale-[1.06] motion-reduce:transition-none">
        <FoilLogo className="size-10 sm:size-11" />
      </span>
      {/* 0fr ↔ 1fr 让宽度跟随文字本身过渡；展开稍等一下，鼠标路过时不触发 */}
      <span
        className={cn(
          "hidden transition-[grid-template-columns,opacity] duration-[450ms] ease-[cubic-bezier(0.22,1,0.36,1)] group-hover/logo:grid-cols-[1fr] group-hover/logo:opacity-100 group-hover/logo:delay-75 group-focus-visible/logo:grid-cols-[1fr] group-focus-visible/logo:opacity-100 motion-reduce:transition-none lg:grid",
          isIntro ? "grid-cols-[1fr]" : "grid-cols-[0fr] opacity-0 delay-150"
        )}
      >
        <span className="text-ink min-w-0 overflow-hidden text-[15px] font-semibold tracking-[-0.02em] whitespace-nowrap">
          <span className="pl-3">小红书图片生成器</span>
        </span>
      </span>
    </Link>
  );
};
