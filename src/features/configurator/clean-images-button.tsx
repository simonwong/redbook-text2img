"use client";

import type { ReactNode } from "react";
import { useCallback, useState } from "react";
import { Button } from "@/components/ui/button";
import { cleanUnusedImages } from "@/lib/image-assets/clean-unused";
import { imageAssets } from "@/lib/image-assets/image-assets";
import { unusedImageIds } from "@/lib/image-assets/markdown-images";
import { useMarkdownContentStore } from "@/store/markdown-content";

export function CleanImagesButton({
  onMessage,
  render,
  visible,
}: {
  onMessage: (message: string) => void;
  render: (action: ReactNode, confirmation: ReactNode) => ReactNode;
  visible: boolean;
}) {
  const [candidates, setCandidates] = useState<string[] | null>(null);
  const [busy, setBusy] = useState(false);
  const inspect = useCallback(async () => {
    setBusy(true);
    onMessage("");
    try {
      setCandidates(
        unusedImageIds(
          await imageAssets.list(),
          useMarkdownContentStore.getState().content
        )
      );
    } catch {
      onMessage("无法读取图片库，请重试");
    } finally {
      setBusy(false);
    }
  }, [onMessage]);
  const clean = useCallback(async () => {
    setBusy(true);
    try {
      const result = await cleanUnusedImages({
        assets: imageAssets,
        candidates: candidates ?? [],
        getMarkdown: () => useMarkdownContentStore.getState().content,
      });
      onMessage(
        result.failed > 0
          ? `已清理 ${result.deleted} 张图片，其余删除失败，请重试`
          : `已清理 ${result.deleted} 张图片`
      );
    } finally {
      setCandidates(null);
      setBusy(false);
    }
  }, [candidates, onMessage]);
  const cancel = useCallback(() => setCandidates(null), []);
  return render(
    visible ? (
      <Button
        disabled={busy}
        onClick={inspect}
        size="sm"
        type="button"
        variant="ghost"
      >
        清理未使用图片
      </Button>
    ) : null,
    candidates === null ? null : (
      <div className="text-ink-2 space-y-2 text-xs">
        <p role="status">
          发现 {candidates.length}{" "}
          张未使用图片。多标签页只以当前内容为准，清理后无法恢复。
        </p>
        <div className="flex gap-2">
          <Button
            disabled={busy || candidates.length === 0}
            onClick={clean}
            size="sm"
            type="button"
            variant="secondary"
          >
            确认清理
          </Button>
          <Button
            disabled={busy}
            onClick={cancel}
            size="sm"
            type="button"
            variant="ghost"
          >
            取消
          </Button>
        </div>
      </div>
    )
  );
}
