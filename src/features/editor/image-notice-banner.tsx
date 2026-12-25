/** biome-ignore-all lint/performance/noJsxPropsBind: Each close action identifies its notice. */
"use client";

import { Cancel01Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { createPortal } from "react-dom";
import { dismissImageNotice, useImageNotices } from "./image-notices";

export function ImageNoticeBanner() {
  const notices = useImageNotices((state) => state.notices);
  return createPortal(
    <div className="pointer-events-none fixed top-20 right-4 left-4 z-[100] flex flex-col gap-2 md:left-auto md:max-w-sm">
      {notices.map((notice) => (
        <div
          className="ds-pop text-ink pointer-events-auto flex items-start gap-2 p-3 text-[13px]"
          key={notice.id}
          role={notice.role}
        >
          <span className="min-w-0 flex-1 break-words">{notice.message}</span>
          <button
            aria-label="关闭提示"
            className="focus-visible:outline-focus -my-2 -mr-2 flex min-h-10 min-w-10 shrink-0 items-center justify-center rounded-full p-1 transition-colors duration-150 ease-out hover:bg-[var(--ds-well)] focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 md:my-0 md:mr-0 md:min-h-6 md:min-w-6"
            onClick={() => dismissImageNotice(notice.id)}
            type="button"
          >
            <HugeiconsIcon className="size-4" icon={Cancel01Icon} />
          </button>
        </div>
      ))}
    </div>,
    document.body
  );
}
