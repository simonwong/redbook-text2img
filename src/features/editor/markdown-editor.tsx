/** biome-ignore-all lint/performance/noJsxPropsBind: React Compiler caches event handlers. */
"use client";

import { isolateHistory } from "@codemirror/commands";
import { markdown, markdownLanguage } from "@codemirror/lang-markdown";
import { languages } from "@codemirror/language-data";
import type { ViewUpdate } from "@codemirror/view";
import { EditorView } from "@codemirror/view";
import { tags } from "@lezer/highlight";
import { githubDarkInit, githubLightInit } from "@uiw/codemirror-theme-github";
import CodeMirror, { EditorState, ExternalChange } from "@uiw/react-codemirror";
import { useTheme } from "next-themes";
import { useLayoutEffect, useMemo, useRef } from "react";
import { useMarkdownContentStore } from "@/store/markdown-content";
import { contentImageEvents } from "./content-image-events";
import { ImageNoticeBanner } from "./image-notice-banner";
import { showImageNotice } from "./image-notices";

const editorClassName = [
  "h-full",
  "[&_.cm-editor]:h-full [&_.cm-editor]:bg-transparent",
  "[&_.cm-gutters]:bg-transparent [&_.cm-gutters]:border-0",
  "[&_.cm-scroller]:overflow-auto [&_.cm-scroller]:font-mono",
  "[&_.cm-content]:font-mono [&_.cm-content]:text-[13px] [&_.cm-content]:leading-[1.85]",
].join(" ");

// 内边距通过 EditorView.theme 注入：CodeMirror 自带的 .cm-content / .cm-line
// 样式晚于 Tailwind 注入，同等优先级下会盖掉 className 里的 padding。
const editorLayoutTheme = EditorView.theme({
  ".cm-content": { padding: "14px 20px 56px" },
  ".cm-line": { padding: "0" },
});

// 编辑区直接落在面板材质上：主题自带的底色会在工具栏下方切出一条色差
const editorSurface = {
  background: "transparent",
  caret: "var(--ds-ink)",
  foreground: "var(--ds-ink)",
  gutterBackground: "transparent",
};
// 正文只分墨色深浅：标题与强调最深，#、**、--- 这些标记退到后面，读起来先看到内容。
// 主题自带的配色只留给代码块里的语法
const proseStyles = [
  {
    color: "var(--ds-ink)",
    fontWeight: "bold",
    tag: [tags.heading, tags.strong],
  },
  { color: "var(--ds-ink)", fontStyle: "italic", tag: tags.emphasis },
  { color: "var(--ds-ink)", tag: tags.monospace },
  { color: "var(--ds-ink-2)", tag: tags.quote },
  {
    color: "var(--ds-ink-3)",
    tag: [tags.processingInstruction, tags.contentSeparator],
  },
];
const lightTheme = githubLightInit({
  settings: editorSurface,
  styles: proseStyles,
});
const darkTheme = githubDarkInit({
  settings: editorSurface,
  styles: proseStyles,
});

interface MarkdownEditorProps {
  onEditorViewReady?: (view: EditorView) => void;
  onUpdate?: (update: ViewUpdate, isExternal: boolean) => void;
  placeholder?: string;
}

export function MarkdownEditor({
  placeholder,
  onEditorViewReady,
  onUpdate,
}: MarkdownEditorProps) {
  const updateCallback = useRef(onUpdate);
  useLayoutEffect(() => {
    updateCallback.current = onUpdate;
  }, [onUpdate]);
  const extensions = useMemo(
    () => [
      markdown({ base: markdownLanguage, codeLanguages: languages }),
      EditorView.lineWrapping,
      editorLayoutTheme,
      // 外部全量替换（重置 / 选模板）独立成一条撤销记录，避免并入相邻输入
      EditorState.transactionExtender.of((tr) =>
        tr.annotation(ExternalChange)
          ? { annotations: isolateHistory.of("full") }
          : null
      ),
      contentImageEvents(showImageNotice),
      EditorView.updateListener.of((update) => {
        const isExternal = update.transactions.some((tr) =>
          Boolean(tr.annotation(ExternalChange))
        );
        updateCallback.current?.(update, isExternal);
      }),
    ],
    []
  );
  const { content, setContent } = useMarkdownContentStore();
  const { resolvedTheme } = useTheme();
  const isDarkMode = resolvedTheme === "dark";

  return (
    <div className="h-full overflow-hidden">
      <ImageNoticeBanner />
      <CodeMirror
        basicSetup={{
          foldGutter: false,
          highlightActiveLine: false,
          lineNumbers: false,
        }}
        className={editorClassName}
        extensions={extensions}
        onChange={setContent}
        onCreateEditor={(view) => onEditorViewReady?.(view)}
        placeholder={placeholder || "在这里输入您的 Markdown 内容..."}
        theme={isDarkMode ? darkTheme : lightTheme}
        value={content}
      />
    </div>
  );
}
