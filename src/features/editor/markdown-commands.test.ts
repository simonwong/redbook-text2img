import { history, undo } from "@codemirror/commands";
import type { EditorView } from "@codemirror/view";
import type { TransactionSpec } from "@uiw/react-codemirror";
import { EditorState, Transaction } from "@uiw/react-codemirror";
import { describe, expect, it } from "vitest";
import {
  insertHeading,
  toggleBlockquote,
  toggleBold,
  toggleInlineCode,
  toggleItalic,
  toggleList,
} from "./markdown-commands";

function createTestView(doc: string, anchor = 0, head = doc.length) {
  let state = EditorState.create({
    doc,
    extensions: [history()],
    selection: { anchor, head },
  });
  let dispatchCount = 0;

  const view = {
    dispatch(spec: Transaction | TransactionSpec) {
      dispatchCount += 1;
      state =
        spec instanceof Transaction ? spec.state : state.update(spec).state;
    },
    focus() {
      // 无头单测不依赖 DOM 焦点
    },
    get state() {
      return state;
    },
  } as unknown as EditorView;

  return {
    get dispatchCount() {
      return dispatchCount;
    },
    get doc() {
      return state.doc.toString();
    },
    get selection() {
      return state.selection.main;
    },
    view,
  };
}

describe("toggleItalic 与 toggleBold", () => {
  it("toggleItalic 在粗体文本上叠加斜体而不破坏粗体", () => {
    const editor = createTestView("**重点**");
    toggleItalic(editor.view);
    expect(editor.doc).toBe("***重点***");
  });

  it("toggleItalic 在粗斜体文本上仅移除斜体并保留粗体", () => {
    const editor = createTestView("***重点***");
    toggleItalic(editor.view);
    expect(editor.doc).toBe("**重点**");
  });

  it("toggleItalic 正常切换纯文本与斜体", () => {
    const plain = createTestView("重点");
    toggleItalic(plain.view);
    expect(plain.doc).toBe("*重点*");

    const italic = createTestView("*重点*");
    toggleItalic(italic.view);
    expect(italic.doc).toBe("重点");
  });

  it("toggleBold 在斜体文本上叠加粗体而不破坏斜体", () => {
    const editor = createTestView("*重点*");
    toggleBold(editor.view);
    expect(editor.doc).toBe("***重点***");
  });

  it("toggleBold 在粗斜体文本上仅移除粗体并保留斜体", () => {
    const editor = createTestView("***重点***");
    toggleBold(editor.view);
    expect(editor.doc).toBe("*重点*");
  });

  it("toggleBold 正常切换纯文本与粗体", () => {
    const plain = createTestView("重点");
    toggleBold(plain.view);
    expect(plain.doc).toBe("**重点**");

    const bold = createTestView("**重点**");
    toggleBold(bold.view);
    expect(bold.doc).toBe("重点");
  });

  it("连续切换粗体与斜体时无需重新框选星号", () => {
    const editor = createTestView("重点");
    toggleBold(editor.view);
    expect(editor.doc).toBe("**重点**");

    toggleItalic(editor.view);
    expect(editor.doc).toBe("***重点***");

    toggleItalic(editor.view);
    expect(editor.doc).toBe("**重点**");

    toggleBold(editor.view);
    expect(editor.doc).toBe("重点");
  });

  it("安全处理单个星号、双星号与空选区，不误剥离内容", () => {
    const singleStar = createTestView("*");
    toggleItalic(singleStar.view);
    expect(singleStar.doc).toBe("***");

    const doubleStarItalic = createTestView("**");
    toggleItalic(doubleStarItalic.view);
    expect(doubleStarItalic.doc).toBe("****");

    const doubleStarBold = createTestView("**");
    toggleBold(doubleStarBold.view);
    expect(doubleStarBold.doc).toBe("******");

    const empty = createTestView("", 0, 0);
    toggleBold(empty.view);
    expect(empty.doc).toBe("****");
    expect(empty.selection.anchor).toBe(2);
    expect(empty.selection.head).toBe(2);
  });
});

describe("toggleInlineCode 与 insertHeading", () => {
  it("切换行内代码并安全处理单个反引号", () => {
    const plain = createTestView("code");
    toggleInlineCode(plain.view);
    expect(plain.doc).toBe("`code`");

    toggleInlineCode(plain.view);
    expect(plain.doc).toBe("code");

    const wrapped = createTestView("`code`");
    toggleInlineCode(wrapped.view);
    expect(wrapped.doc).toBe("code");

    const singleTick = createTestView("`");
    toggleInlineCode(singleTick.view);
    expect(singleTick.doc).toBe("```");
  });

  it("插入或替换标题级别", () => {
    const editor = createTestView("小节标题", 0, 0);
    insertHeading(editor.view, 2);
    expect(editor.doc).toBe("## 小节标题");

    insertHeading(editor.view, 3);
    expect(editor.doc).toBe("### 小节标题");
  });
});

describe("多行 toggleList", () => {
  it("为多行选区每行添加与移除列表前缀，且单次撤销可回退全部", () => {
    const editor = createTestView("第一行\n第二行\n第三行");
    toggleList(editor.view);
    expect(editor.doc).toBe("- 第一行\n- 第二行\n- 第三行");
    expect(editor.dispatchCount).toBe(1);

    undo(editor.view);
    expect(editor.doc).toBe("第一行\n第二行\n第三行");

    const prefixed = createTestView("- 第一行\n- 第二行\n- 第三行");
    toggleList(prefixed.view);
    expect(prefixed.doc).toBe("第一行\n第二行\n第三行");
    expect(prefixed.dispatchCount).toBe(1);
  });

  it("选区末尾刚好落在下一行行首时不包含该尾行", () => {
    const doc = "第一行\n第二行\n第三行";
    const thirdLineStart = doc.indexOf("第三行");
    const editor = createTestView(doc, 0, thirdLineStart);
    toggleList(editor.view);
    expect(editor.doc).toBe("- 第一行\n- 第二行\n第三行");
  });

  it("跳过空行并补齐部分未带前缀的行", () => {
    const withBlank = createTestView("第一行\n\n第二行");
    toggleList(withBlank.view);
    expect(withBlank.doc).toBe("- 第一行\n\n- 第二行");

    toggleList(withBlank.view);
    expect(withBlank.doc).toBe("第一行\n\n第二行");

    const mixed = createTestView("- 第一行\n第二行\n- 第三行");
    toggleList(mixed.view);
    expect(mixed.doc).toBe("- 第一行\n- 第二行\n- 第三行");
  });

  it("选区全部为空行时仍可切换前缀", () => {
    const emptyLines = createTestView("\n", 0, 1);
    toggleList(emptyLines.view);
    expect(emptyLines.doc).toBe("- \n");

    const singleEmpty = createTestView("", 0, 0);
    toggleList(singleEmpty.view);
    expect(singleEmpty.doc).toBe("- ");
  });
});

describe("多行 toggleBlockquote", () => {
  it("为多行选区切换引用前缀并支持原子撤销", () => {
    const editor = createTestView("引用一\n\n引用二");
    toggleBlockquote(editor.view);
    expect(editor.doc).toBe("> 引用一\n\n> 引用二");
    expect(editor.dispatchCount).toBe(1);

    undo(editor.view);
    expect(editor.doc).toBe("引用一\n\n引用二");
  });

  it("全部带引用前缀时移除，部分带前缀时仅补齐缺失行", () => {
    const mixed = createTestView("> 第一行\n第二行");
    toggleBlockquote(mixed.view);
    expect(mixed.doc).toBe("> 第一行\n> 第二行");

    toggleBlockquote(mixed.view);
    expect(mixed.doc).toBe("第一行\n第二行");
  });

  it("选区停在尾行行首时不修改尾行", () => {
    const doc = "甲\n乙\n丙";
    const editor = createTestView(doc, 0, doc.indexOf("丙"));
    toggleBlockquote(editor.view);
    expect(editor.doc).toBe("> 甲\n> 乙\n丙");
  });
});
