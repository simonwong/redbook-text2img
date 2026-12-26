import { create } from "zustand";
import { createJSONStorage, devtools, persist } from "zustand/middleware";
import { createDebouncedStorage } from "./debounced-storage";

interface MarkdownContentState {
  content: string;
  isChange: boolean;
  resetContent: () => void;
  setContent: (content: string) => void;
}

const defaultMarkdown = `# 欢迎使用图片生成器

*@simonwong*

把 Markdown 排成一组图文卡片，实时预览，一键导出。

**适用于小红书、小绿书、公众号图文等多个平台。**

---

## 封面制作说明

💡 **封面规则**：以 \`# 标题\` 开头的一页会自动排成封面，版式可在样式设置中调整。

封面中可以添加：
- 标题文字
- 标题上方的配图
- 作者署名（如 *@yourname*）
- 简短介绍

---

## 主要特点

**写作方便**：支持标题、列表、引用、代码、加粗、斜体等常用 Markdown 语法。

**样式可调**：内置 8 个主题，也能把调好的样式存为自定义主题。

主要功能包括：
- 内容放不下时自动拆分到下一张
- 插入、粘贴或拖拽图片作为配图
- 单张导出 PNG，或全部打包成 ZIP
- 内容和图片保存在浏览器本地

---

## 使用方法

### 第一步：编写内容
在编辑器中输入或粘贴 Markdown，也可以从模板开始。

### 第二步：选择样式
点击预览下方的「主题」，选择主题并调整样式。

### 第三步：导出图片
点击「导出」下载当前图片，点击「全部」打包下载。

---

## 小贴士

- 使用 \`---\` 分割线手动分页
- 支持 **加粗** 和 *斜体* 文字
- 支持无序列表，使用 \`-\` 或 \`*\` 开头
- 单独一张图片占一页时，会铺满整张卡片
- 署名和页码可在样式设置中修改`;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

export const useMarkdownContentStore = create<MarkdownContentState>()(
  devtools(
    persist(
      (set) => ({
        content: defaultMarkdown,
        isChange: false,
        resetContent: () => set({ content: defaultMarkdown, isChange: false }),
        setContent: (content) => set({ content, isChange: true }),
      }),
      {
        merge: (persisted, current) => {
          const data = isRecord(persisted) ? persisted : {};
          return {
            ...current,
            content:
              typeof data.content === "string" ? data.content : current.content,
            isChange:
              typeof data.isChange === "boolean"
                ? data.isChange
                : current.isChange,
          };
        },
        name: "redbook-markdown-content",
        partialize: (state) => ({
          content: state.content,
          isChange: state.isChange,
        }),
        storage: createJSONStorage(() =>
          createDebouncedStorage(localStorage, 300)
        ),
      }
    ),
    { enabled: process.env.NODE_ENV === "development" }
  )
);
