import type { EditorView } from "@codemirror/view";
import type { TransactionSpec } from "@uiw/react-codemirror";
import { EditorState } from "@uiw/react-codemirror";
import { afterEach, describe, expect, it, vi } from "vitest";
import { imageAssets } from "../../lib/image-assets/image-assets";
import { handleImagePaste, remapPendingImageRanges } from "./image-input";

function createTestEditor(doc: string, anchor: number, head = anchor) {
  let state = EditorState.create({
    doc,
    selection: { anchor, head },
  });

  const view = {
    dispatch(spec: TransactionSpec) {
      const tr = state.update(spec);
      ({ state } = tr);
      if (tr.docChanged) {
        remapPendingImageRanges(view, (pos, assoc) =>
          tr.changes.mapPos(pos, assoc)
        );
      }
    },
    dom: { isConnected: true },
    focus() {
      // 无头单测不依赖 DOM 焦点
    },
    get state() {
      return state;
    },
  } as unknown as EditorView;

  return {
    get doc() {
      return state.doc.toString();
    },
    view,
  };
}

function createClipboardData(files: File[], plainText = ""): DataTransfer {
  return {
    files,
    getData: (type: string) => (type === "text/plain" ? plainText : ""),
  } as unknown as DataTransfer;
}

async function flushMicrotasks() {
  await Promise.resolve();
  await Promise.resolve();
  await new Promise((resolve) => setTimeout(resolve, 0));
}

describe("handleImagePaste", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("无图片文件时返回 false 且不触发导入", () => {
    const importSpy = vi.spyOn(imageAssets, "import");
    const editor = createTestEditor("正文", 2);
    const onError = vi.fn();

    const handled = handleImagePaste(
      editor.view,
      createClipboardData([], "纯文本"),
      onError
    );

    expect(handled).toBe(false);
    expect(importSpy).not.toHaveBeenCalled();
  });

  it("纯图片粘贴返回 true 并直接插入图片引用", async () => {
    vi.spyOn(imageAssets, "import").mockResolvedValue("img-pure");
    const editor = createTestEditor("前文后文", 2);
    const onError = vi.fn();
    const image = new File(["png"], "screenshot.png", { type: "image/png" });

    const handled = handleImagePaste(
      editor.view,
      createClipboardData([image], ""),
      onError
    );

    expect(handled).toBe(true);
    await flushMicrotasks();
    expect(editor.doc).toBe("前文\n\n![内容图片](image:img-pure)\n\n后文");
  });

  it("仅附带文件名的图片粘贴视为纯图片，返回 true", async () => {
    vi.spyOn(imageAssets, "import").mockResolvedValue("img-finder");
    const editor = createTestEditor("开头", 2);
    const onError = vi.fn();
    const image = new File(["png"], "photo.png", { type: "image/png" });

    const handled = handleImagePaste(
      editor.view,
      createClipboardData([image], "photo.png"),
      onError
    );

    expect(handled).toBe(true);
    await flushMicrotasks();
    expect(editor.doc).toBe("开头\n\n![内容图片](image:img-finder)\n\n");
  });

  it("多张图片仅附带多行文件名时也视为纯图片，返回 true", async () => {
    vi.spyOn(imageAssets, "import")
      .mockResolvedValueOnce("img-a")
      .mockResolvedValueOnce("img-b");
    const editor = createTestEditor("开头", 2);
    const onError = vi.fn();
    const first = new File(["png"], "a.png", { type: "image/png" });
    const second = new File(["png"], "b.png", { type: "image/png" });

    const handled = handleImagePaste(
      editor.view,
      createClipboardData([first, second], "a.png\nb.png"),
      onError
    );

    expect(handled).toBe(true);
    await flushMicrotasks();
    expect(editor.doc).toBe(
      "开头\n\n![内容图片](image:img-a)\n\n![内容图片](image:img-b)\n\n"
    );
  });

  it("混合文本与图片粘贴返回 false 保留文本，并将图片映射到粘贴文本之后", async () => {
    let resolveImport!: (id: string) => void;
    vi.spyOn(imageAssets, "import").mockImplementation(
      () =>
        new Promise<string>((resolve) => {
          resolveImport = resolve;
        })
    );
    const editor = createTestEditor("hello world", 2, 5);
    const onError = vi.fn();
    const image = new File(["png"], "photo.png", { type: "image/png" });

    const handled = handleImagePaste(
      editor.view,
      createClipboardData([image], "THERE"),
      onError
    );

    // 返回 false 让 CodeMirror 执行默认文本粘贴
    expect(handled).toBe(false);

    // 模拟 CodeMirror 执行默认粘贴：用 "THERE" 替换选区 [2, 5)
    editor.view.dispatch({
      changes: { from: 2, insert: "THERE", to: 5 },
      selection: { anchor: 7 },
    });
    expect(editor.doc).toBe("heTHERE world");

    // 异步图片导入完成后应落在粘贴文本之后，不覆盖已粘贴文本
    resolveImport("img-mixed");
    await flushMicrotasks();
    expect(editor.doc).toBe(
      "heTHERE\n\n![内容图片](image:img-mixed)\n\n world"
    );
  });

  it("折叠光标处混合粘贴文本与图片时，图片也落在粘贴文本之后", async () => {
    let resolveImport!: (id: string) => void;
    vi.spyOn(imageAssets, "import").mockImplementation(
      () =>
        new Promise<string>((resolve) => {
          resolveImport = resolve;
        })
    );
    const editor = createTestEditor("前文后文", 2, 2);
    const onError = vi.fn();
    const image = new File(["png"], "photo.png", { type: "image/png" });

    const handled = handleImagePaste(
      editor.view,
      createClipboardData([image], "说明文字"),
      onError
    );

    expect(handled).toBe(false);
    editor.view.dispatch({
      changes: { from: 2, insert: "说明文字", to: 2 },
      selection: { anchor: 6 },
    });
    resolveImport("img-collapsed");
    await flushMicrotasks();
    expect(editor.doc).toBe(
      "前文说明文字\n\n![内容图片](image:img-collapsed)\n\n后文"
    );
  });
});
