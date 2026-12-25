import { imageAssets } from "./image-assets";
import { unusedImageIds } from "./markdown-images";

export interface CleanUnusedImagesOptions {
  assets?: Pick<typeof imageAssets, "delete" | "list">;
  candidates?: readonly string[];
  getMarkdown: () => string;
}

export interface CleanUnusedImagesResult {
  deleted: number;
  failed: number;
  skipped: number;
}

export async function cleanUnusedImages({
  assets = imageAssets,
  candidates,
  getMarkdown,
}: CleanUnusedImagesOptions): Promise<CleanUnusedImagesResult> {
  const ids = candidates ?? unusedImageIds(await assets.list(), getMarkdown());
  let deleted = 0;
  let failed = 0;
  let skipped = 0;

  for (const id of ids) {
    if (unusedImageIds([id], getMarkdown()).length === 0) {
      skipped += 1;
      continue;
    }
    try {
      // biome-ignore lint/performance/noAwaitInLoops: Recheck current content before each deletion and continue on per-item failure.
      await assets.delete(id);
      deleted += 1;
    } catch {
      failed += 1;
    }
  }

  return { deleted, failed, skipped };
}
