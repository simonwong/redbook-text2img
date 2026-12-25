import { useEffect } from "react";
import { computeSegmentIndex } from "@/lib/markdown-parser";
import { usePreviewNavigationStore } from "@/store/preview-navigation";

import type { CursorLine } from "./use-cursor-line";

export function useCursorSegment(cursor: CursorLine | null) {
  const goToSegment = usePreviewNavigationStore((s) => s.goToSegment);
  useEffect(() => {
    if (!cursor?.userEvent) {
      return;
    }
    const timer = setTimeout(() => {
      goToSegment(computeSegmentIndex(cursor.doc, cursor.cursorPos));
    }, 150);
    return () => clearTimeout(timer);
  }, [cursor, goToSegment]);
}
