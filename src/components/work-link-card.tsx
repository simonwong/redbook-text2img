import { ArrowUpRight01Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";

interface WorkLinkCardProps {
  description: string;
  href: string;
  title: string;
}

/** 关于页里作者其他产品的链接卡片：整张卡是一个站外链接，标题即锚文本主体 */
export const WorkLinkCard = ({
  description,
  href,
  title,
}: WorkLinkCardProps) => (
  <a
    className="ds-well group flex items-start justify-between gap-2 rounded-[14px] px-3.5 py-3 transition-colors hover:bg-[var(--ds-chip-bg)]"
    href={href}
    rel="noopener"
    target="_blank"
  >
    <span className="min-w-0">
      <span className="text-ink block text-[14px] leading-snug font-semibold">
        {title}
      </span>
      <span className="text-ink-3 mt-0.5 block text-[12px]">{description}</span>
    </span>
    <HugeiconsIcon
      aria-hidden
      className="text-ink-3 group-hover:text-ink mt-0.5 size-3.5 shrink-0 transition-colors"
      icon={ArrowUpRight01Icon}
    />
  </a>
);
