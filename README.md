<div align="center">

<img src="./public/icon-512.png" alt="小红书图片生成器 Logo" width="88" />

# 小红书图片生成器

把 Markdown 排成一组小红书图文卡片，实时预览，批量导出高清 PNG。

[![CI](https://github.com/simonwong/redbook-text2img/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/simonwong/redbook-text2img/actions/workflows/ci.yml)

[在线使用](https://redbook-text2img.com) · [常见问题](https://redbook-text2img.com/faq) · [更新日志](./CHANGELOG.md) · [反馈问题](https://github.com/simonwong/redbook-text2img/issues)

</div>

![编辑器与实时预览](./public/screenshot-1.png)

打开网页就能用，免费，无需注册。除小红书外，也适用于小绿书和公众号配图。

## 功能

**写作与分页**

- 支持标题、粗体、斜体、列表、引用、代码等常用 Markdown 语法，内置 6 套内容模板
- 以一级标题开头的一页自动排成封面
- 用 `---` 手动分页；自动拆分默认开启，放不下的内容会续到下一张，不改写原文

**正文配图**

- 支持选择本地文件、粘贴、拖拽和远程链接导入
- 可逐图调整尺寸与对齐，圆角和阴影跟随主题
- 单独一张图片占一页时，自动铺满整张卡片

**样式**

- 8 个内置主题，另可在本地保存最多 8 个自定义主题
- 可调整背景、卡片比例、白边、强调色、密度、字体、标题对齐和封面版式
- 背景支持纯色、渐变和本地图片，图片背景可加磨砂

**导出**

- 单张导出 PNG，或把全部卡片打包成 ZIP
- 3 倍分辨率输出，可附带署名和页码

| 卡片比例 | 导出尺寸（像素） |
| --- | --- |
| 3:4 | 1125 × 1500 |
| 1:1 | 1125 × 1125 |
| 9:16 | 1125 × 2001 |

## 界面与主题

### 内置主题

以下均为工具直接导出的封面。

![8 个内置主题的封面效果](./docs/images/themes.png)

### 样式设置

![样式设置面板](./public/screenshot-2.png)

### 深色模式

![深色模式下的正文页预览](./public/screenshot-3.png)

## 快速上手

1. 在编辑器中输入或粘贴 Markdown，也可以从内容模板开始。
2. 点击预览下方的「主题」，选择主题并调整样式。
3. 点击「导出」保存当前卡片，或点击「全部」下载 ZIP。

下面这段内容会生成一张封面和一张正文：

```markdown
# 大理四日慢游

*@慢走日记*

---

## 行前准备

**住宿**：住在古城南门附近，离洱海骑行起点也近。

- 防晒衣
- 薄外套
```

## 隐私与数据

- 正文、主题配置和图片保存在当前浏览器，排版与导出也在浏览器中完成。
- 通过远程链接导入图片时，浏览器会先直接获取；失败后由服务端代为抓取并传回，服务端不保存图片。
- 数据不会跨设备同步，清除站点数据会一并删除正文和图片，请自行保留原稿与原图。

线上站点使用的统计服务见[隐私说明](https://redbook-text2img.com/privacy)。

## 本地开发

需要 Node.js 24（24.15 或更高版本，与 CI 的主版本一致）和 [pnpm](https://pnpm.io/)。

```bash
git clone https://github.com/simonwong/redbook-text2img.git
cd redbook-text2img
pnpm install
pnpm dev
```

启动后访问 <http://localhost:3000>。本地运行不需要配置环境变量。

| 命令 | 用途 |
| --- | --- |
| `pnpm dev` | 启动开发服务器 |
| `pnpm build` | 构建生产版本 |
| `pnpm start` | 运行已构建的生产版本 |
| `pnpm test` | 运行 Vitest 单元测试 |
| `pnpm test:e2e` | 运行 Playwright 端到端测试 |
| `pnpm exec ultracite check <files...>` | 检查指定文件的代码规范 |

首次运行端到端测试前，先执行 `pnpm exec playwright install chromium`。

### 技术栈

| 用途 | 技术 |
| --- | --- |
| 应用框架 | [Next.js](https://nextjs.org/)、[React](https://react.dev/)、[TypeScript](https://www.typescriptlang.org/) |
| 界面 | [Tailwind CSS](https://tailwindcss.com/)、[Base UI](https://base-ui.com/) |
| 编辑与渲染 | [CodeMirror](https://codemirror.net/)、[react-markdown](https://github.com/remarkjs/react-markdown) |
| 状态管理 | [Zustand](https://zustand.docs.pmnd.rs/) |
| 图片导出 | [html2canvas-pro](https://github.com/yorickshan/html2canvas-pro)、[JSZip](https://stuk.github.io/jszip/) |

### 目录结构

```text
src/
├── app/          页面、元数据与图片代理接口
├── components/   通用组件与图标
├── features/     编辑器、预览、样式设置与布局
├── lib/          主题、分页、图片资产等领域逻辑
└── store/        Zustand 状态与本地持久化
tests/e2e/        Playwright 端到端测试
docs/             架构决策与专题文档
```

### 项目文档

- [领域术语](./CONTEXT.md)：主题、卡片、图片页等概念的定义
- [文档索引](./docs/README.md)：架构决策记录（ADR）与专题文档
- [导出兼容性](./docs/html2canvas-pitfalls.md)：修改卡片样式或导出逻辑前必读

## 参与贡献

欢迎通过 [Issues](https://github.com/simonwong/redbook-text2img/issues) 反馈问题或提出建议。提交 Pull Request 前，请运行 `pnpm test` 和 `pnpm build`；改动涉及界面、预览或导出时，再运行 `pnpm test:e2e`。

## 致谢

背景素材来自 [BGJar](https://bgjar.com/)、[Cool Backgrounds](https://coolbackgrounds.io/white-background/) 和 [Mesh Gradient](https://meshgradient.in/)。

## 作者

Simon Wong：[个人网站](https://simonw.dev/) · [GitHub](https://github.com/simonwong) · [X](https://x.com/simon_wong) · [小红书](https://www.xiaohongshu.com/user/profile/67b605b3000000000a03f08d)

## 许可证

[MIT](./LICENSE)
