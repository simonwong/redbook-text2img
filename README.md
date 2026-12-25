# 小红书图片生成器

免费将 Markdown 文字转成小红书风格图片，内置 8 个主题并支持自定义主题，实时预览、自动拆分分页、批量导出高清 PNG。

**在线体验：** [https://redbook-text2img.com](https://redbook-text2img.com)

![screenshot1](./public/screenshot-1.png)
![screenshot2](./public/screenshot-2.png)
![screenshot3](./public/screenshot-3.png)

## 功能特点

- **Markdown 与正文配图**：支持标题、粗体、斜体、列表、引用、代码等常用语法，支持本地选择、粘贴、拖拽或远程链接导入内容图片；单图独立成页自动呈现满版图片页，一级标题页自动排成封面
- **主题与样式配置**：内置 8 个主题一键切换，支持调整画布背景（纯色、渐变或本地图片背景及磨砂）、卡片比例（3:4 / 1:1 / 9:16）与白边、强调色、密度、4 种系统字体、正文标题对齐、封面版式与内容图片外观，并可保存最多 8 个自定义主题到本地
- **实时预览与自动拆分**：所见即所得，用 `---` 手动分页；默认开启自动拆分，单张放不下的内容自动续到下一页，不改写原文
- **批量导出**：支持单张导出高清 PNG 或一键打包为 ZIP 下载，可选署名与页码（卡片标记）
- **本地优先隐私**：正文内容、主题配置、本地图片背景与内容图片均保存在浏览器本地，排版与导出都在本地完成；通过远程链接导入图片时先由浏览器直连，直连失败则统一通过服务端代理代为抓取并立即回传，不保存图片
- **免费使用**：完全免费，无需注册

## 本地开发

```bash
# 安装依赖
pnpm install

# 启动开发服务器
pnpm dev

# 构建生产版本
pnpm build
```

## 技术栈

- [Next.js](https://nextjs.org/) - React 框架
- [Tailwind CSS](https://tailwindcss.com/) - 样式
- [CodeMirror](https://codemirror.net/) - Markdown 编辑器
- [html2canvas-pro](https://github.com/yorickshan/html2canvas-pro) - 图片导出

## 背景素材来源

- [BGJar](https://bgjar.com/)
- [Cool Backgrounds](https://coolbackgrounds.io/white-background/)
- [Mesh Gradient](https://meshgradient.in/)

## 联系作者

- X: [@simon_wong](https://x.com/simon_wong)
- GitHub: [@simonwong](https://github.com/simonwong)

## License

MIT
