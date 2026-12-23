import {
  ContactIcon,
  GithubIcon,
  NewTwitterIcon,
} from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import Link from "next/link";
import {
  GITHUB_LINK,
  PERSONAL_SITE_LINK,
  TWITTER_LINK,
  XIAO_HONG_SHU_LINK,
} from "@/lib/contact";
import { XiaohongshuIcon } from "./icons/xiaohongshu-icon";
import { ThemeToggle } from "./theme-toggle";
import { Button } from "./ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "./ui/popover";

/** 顶栏右侧：与导航同款的胶囊，图标是工具，带文字的是找到作者 */
export const HeaderActions = () => (
  <div className="ds-raised ml-auto flex h-10 shrink-0 items-center gap-0.5 rounded-full p-1 sm:h-11">
    <ThemeToggle />

    {/* 手机宽度放不下，仓库链接在关于页 */}
    <Button
      className="hidden sm:inline-flex"
      nativeButton={false}
      render={
        <Link
          aria-label="GitHub"
          href="https://github.com/simonwong/redbook-text2img"
          rel="noopener noreferrer"
          target="_blank"
        />
      }
      size="icon"
      title="GitHub Repository"
      variant="ghost"
    >
      <HugeiconsIcon
        aria-hidden="true"
        className="size-[17px]"
        icon={GithubIcon}
      />
    </Button>

    <span
      aria-hidden="true"
      className="mx-1 h-4 w-px bg-[var(--ds-line-strong)] max-sm:hidden"
    />

    <Popover>
      <PopoverTrigger
        render={
          <Button
            aria-label="联系作者"
            className="size-8 px-0 sm:size-9 lg:w-auto lg:px-3"
            title="联系作者"
            variant="ghost"
          />
        }
      >
        <HugeiconsIcon className="size-[17px]" icon={ContactIcon} />
        <span className="max-lg:hidden">联系作者</span>
      </PopoverTrigger>
      <PopoverContent className="w-64">
        <div className="space-y-3">
          <p className="text-ink text-[13px]">
            <span>嗨，我是 Simon，一名独立开发者。这是我的</span>
            <Link
              className="mx-0.5 font-semibold underline underline-offset-4"
              href={PERSONAL_SITE_LINK}
              rel="noopener noreferrer"
              target="_blank"
            >
              个人网站
            </Link>
            <span>，你还可以在下面的地方找到我：</span>
          </p>
          <div className="flex items-center gap-2">
            <Link
              className="text-ink-2 hover:text-ink flex size-9 items-center justify-center rounded-[11px] transition-colors hover:bg-[var(--ds-well)]"
              href={TWITTER_LINK}
              rel="noopener noreferrer"
              target="_blank"
              title="X (Twitter)"
            >
              <HugeiconsIcon className="size-4" icon={NewTwitterIcon} />
            </Link>
            <Link
              className="text-ink-2 hover:text-ink flex size-9 items-center justify-center rounded-[11px] transition-colors hover:bg-[var(--ds-well)]"
              href={GITHUB_LINK}
              rel="noopener noreferrer"
              target="_blank"
              title="GitHub"
            >
              <HugeiconsIcon className="size-4" icon={GithubIcon} />
            </Link>
            <Link
              className="flex size-9 items-center justify-center rounded-[11px] transition-colors hover:bg-[var(--ds-well)]"
              href={XIAO_HONG_SHU_LINK}
              rel="noopener noreferrer"
              target="_blank"
              title="小红书"
            >
              <XiaohongshuIcon className="text-brand size-6" />
            </Link>
          </div>
        </div>
      </PopoverContent>
    </Popover>
  </div>
);
