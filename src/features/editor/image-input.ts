import type { EditorView } from "@codemirror/view";
import {
  ImageBatchError,
  imageInputError,
} from "../../lib/image-assets/errors";
import { imageAssets } from "../../lib/image-assets/image-assets";
import { fetchRemoteImage } from "../../lib/image-assets/remote-image";
import { imageReference } from "../../lib/image-reference";
import { insertContentImage } from "./markdown-commands";

export { imageInputError } from "../../lib/image-assets/errors";

interface Range {
  from: number;
  to: number;
}
const pending = new WeakMap<EditorView, Set<Range>>();
const lineBreakPattern = /\r?\n/u;

function extractImageFiles(data: DataTransfer | null): File[] {
  return Array.from(data?.files ?? []).filter((file) =>
    file.type.startsWith("image/")
  );
}

function hasAccompanyingPasteText(text: string, files: File[]): boolean {
  const trimmed = text.trim();
  if (trimmed.length === 0) {
    return false;
  }
  const lines = trimmed
    .split(lineBreakPattern)
    .map((line) => line.trim())
    .filter((line) => line.length > 0);
  if (lines.length === files.length) {
    const sortedLines = [...lines].sort();
    const sortedNames = files.map((file) => file.name.trim()).sort();
    if (sortedLines.every((line, index) => line === sortedNames[index])) {
      return false;
    }
  }
  return true;
}

export async function importContentImages(
  view: EditorView,
  source: Blob[] | string,
  range: Range = view.state.selection.main
): Promise<void> {
  const target = { from: range.from, to: range.to };
  let ranges = pending.get(view);
  if (!ranges) {
    ranges = new Set();
    pending.set(view, ranges);
  }
  ranges.add(target);
  try {
    const files =
      typeof source === "string" ? [await fetchRemoteImage(source)] : source;
    const results = await Promise.allSettled(
      files.map((file) => imageAssets.import(file))
    );
    const ids = results.flatMap((result) =>
      result.status === "fulfilled" ? [result.value] : []
    );
    if (ids.length > 0 && view.dom.isConnected) {
      insertContentImage(
        view,
        ids.map((id) =>
          imageReference.format({ align: "center", id, size: "full" })
        ),
        target
      );
    }
    const failures = results.flatMap((result, index) =>
      result.status === "rejected"
        ? [
            `${files[index] instanceof File ? files[index].name : "图片链接"}：${imageInputError(result.reason)}`,
          ]
        : []
    );
    if (failures.length > 0) {
      throw new ImageBatchError(failures.join("；"));
    }
  } finally {
    ranges.delete(target);
  }
}

export function remapPendingImageRanges(
  view: EditorView,
  mapPos: (pos: number, assoc: number) => number
): void {
  for (const range of pending.get(view) ?? []) {
    const collapsed = range.from === range.to;
    range.from = mapPos(range.from, 1);
    range.to = collapsed ? range.from : mapPos(range.to, 1);
  }
}

export function handleImageDrop(
  view: EditorView,
  data: DataTransfer | null,
  position: number | null,
  onError: (message: string) => void
): boolean {
  const files = extractImageFiles(data);
  if (files.length === 0) {
    return false;
  }
  const range =
    typeof position === "number"
      ? { from: position, to: position }
      : view.state.selection.main;
  onError("");
  importContentImages(view, files, range).catch((error) =>
    onError(imageInputError(error))
  );
  return true;
}

export function handleImagePaste(
  view: EditorView,
  data: DataTransfer | null,
  onError: (message: string) => void
): boolean {
  const files = extractImageFiles(data);
  if (files.length === 0) {
    return false;
  }
  const selection = view.state.selection.main;
  const text = data?.getData("text/plain") ?? "";
  const keepTextPaste = hasAccompanyingPasteText(text, files);
  const range = keepTextPaste
    ? { from: selection.to, to: selection.to }
    : selection;
  onError("");
  importContentImages(view, files, range).catch((error) =>
    onError(imageInputError(error))
  );
  return !keepTextPaste;
}
