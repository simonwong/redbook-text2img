import { cn } from "@/lib/utils";

interface SeparatorProps {
  className?: string;
}

/** 胶囊控件里分组用的竖向刻线 */
export const Separator = ({ className }: SeparatorProps) => (
  <span
    aria-hidden="true"
    className={cn("ds-groove mx-1 block h-4 shrink-0", className)}
  />
);
