# html2canvas-pro 导出约束

修改 Markdown 样式、画布背景、预览切页或 PNG 下载时，读取对应条目。浏览器 DOM 正确不代表 Canvas 导出正确。

## 1. inline 背景会扩展到整行

`html2canvas-pro` 可能把 `display: inline` 元素的 `background-color` 绘制成整行宽。项目中的 inline code 因此必须同时使用：

```ts
{
  display: "inline-block",
  lineHeight: "inherit",
}
```

该约束集中在 `src/lib/theme/generator.ts` 的 Implementation 中；调用方只读取 `GeneratedStyles.code`。

## 2. `overflow: hidden` 会严格裁切

Canvas 按容器边界裁切，不保留浏览器中“看起来没溢出”的内容。只在负责圆角或明确裁切的外层容器使用 `overflow: hidden`；内容层保持可测量。

## 3. 生产导出关闭 logging

`logging: true` 会在每张图的 DOM 遍历中输出大量日志，批量导出会明显卡顿。`src/features/preview/hooks/use-image-export.ts` 必须保持 `logging: false`。

## 4. 延迟释放 Object URL

`link.click()` 只启动下载；立即调用 `URL.revokeObjectURL()` 可能让大文件在浏览器读取前失效。PNG 与 ZIP 下载统一延迟 60 s 释放：

```ts
triggerDownload(url, filename);
setTimeout(() => URL.revokeObjectURL(url), 60_000);
```

## 5. 批量导出需等待切页渲染

`src/features/preview/preview-panel.tsx` 在更新 segment index 后等待两个 `requestAnimationFrame`，再读取导出节点：

```ts
await new Promise<void>((resolve) => {
  requestAnimationFrame(() => {
    requestAnimationFrame(() => resolve());
  });
});
```

这是批量导出 Module 的内部时序约束，不是 React commit 的强保证。若再出现页面错位，在该 Module 内集中替换等待机制，不把延时分散到调用方。

## 6. 渐变跨区间淡出不能使用 `transparent`

`transparent` 等于 `rgba(0, 0, 0, 0)`。CSS 渐变与 Canvas2D 渐变的 alpha 插值路径不同；Canvas 导出会把过渡 RGB 拉向黑色，造成灰褐色污染。

跨区间淡出必须使用相邻颜色的 alpha 0 版本：

```ts
// 错：导出后发灰
"radial-gradient(ellipse at 88% 12%, #ffe7c2 0%, transparent 55%)"

// 对：浏览器与 Canvas 保持一致
"radial-gradient(ellipse at 88% 12%, #ffe7c2 0%, rgba(255, 231, 194, 0) 55%)"
```

位置完全相同的硬色标没有插值区间，可使用 `transparent`：

```ts
`linear-gradient(180deg, transparent 55%, ${color} 55%, ${color} 92%, transparent 92%)`
```

相关 Implementation 位于 `src/lib/theme/tokens.ts` 和 `src/lib/theme/canvas.ts`。

## 验证完成条件

- 实际导出含非空正文的 PNG；可见 DOM 或背景色不能代替内容验证。
- 对像素敏感改动，以 Playwright 元素截图作 ground truth，解码导出 PNG 并比较内容、背景和页脚采样点。
- 运行命中改动的 `tests/e2e/theme-presets-*.spec.ts` 或 `tests/e2e/background-picker.spec.ts`。
- 内容图片需实际上传并导出 PNG，解码后采样图片区域，确认包含图片像素而非背景色；批量 ZIP 中逐张检查含图卡片，图片页检查裁切后的四角与中心。对应 `tests/e2e/content-image.spec.ts` 与 `tests/e2e/image-page.spec.ts`，圆角、阴影还需与导出前的预览截图比较。

## 7. `filter` 可以导出，`backdrop-filter` 不行

html2canvas-pro 把 CSS `filter`（`blur()`、`brightness()`、`saturate()`、`drop-shadow()` 等）直接写入 Canvas 2D 的 `ctx.filter`；`backdrop-filter` 没有属性描述符，导出时被整体忽略。

磨砂效果必须写成"独立的模糊图片层 + 半透明纯色蒙层"，两层都在导出节点内；任何 `backdrop-filter` 都只能留在导出节点之外的界面装饰层。模糊层要略微放大（约 1.08 倍）并被父容器裁切，否则边缘会露出透明发白。

`ctx.filter` 在设备像素空间生效，不随画布缩放放大，模糊半径必须乘导出倍率。2.6.9 起库自己完成这一步，调用方不能再乘一次，否则 3 倍图会模糊 3 倍。（2.4.1 不缩放，还会把单位写成 `blur(12pxpx)`，当时由项目内的兼容层补齐，升级时已移除。）

`tests/e2e/frost-export.spec.ts` 比较预览与 PNG 中模糊过渡带的宽度，没有模糊或倍率算错都会失败。

## 8. 椭圆径向渐变在"高比宽长"时不能有水平接缝

主题背景的光晕几乎都是椭圆径向渐变。纵向半径大于横向半径时（例如 9:16 卡片上 `ellipse 72% 52%` 解析成 270 × 347px），html2canvas-pro 2.4.1 会在渐变淡出前截断，导出图圆心下方出现横贯整宽的硬接缝；预览由浏览器绘制，不受影响。

仓库曾用补丁修正，2.6.9 上游已采用相同算法（`2rx × 2ry` 离屏画布，区域外填最后一个色标），补丁已移除。升级 html2canvas-pro 时以 `tests/e2e/theme-system-release.spec.ts` 的 9:16 接缝测试回归。

## 9. 内容图片与静态背景图导出前必须等解码与布局

html2canvas-pro 只等图片像素加载，不等预览 DOM 按图片尺寸完成布局；图片尚未解码时，测得的高度可能为 0。`src/features/preview/hooks/use-image-export.ts` 在单张与批量共用的绘制入口等待资产占位更新，再通过 `Promise.all` 等待节点内所有 `img.decode()` 以及导出节点树中所有 CSS `background-image: url(...)`（含 `public/themes/*.webp` 同源预设背景）加载并解码，最后调用 html2canvas-pro。加载超过 10 秒或解码失败时终止本次导出。不要把等待移到某个按钮或仅保留批量切页的两帧等待。

当前 `useCORS: true` 配置下，跨域图片没有 CORS 许可时，html2canvas-pro 会在加载失败后静默跳过图片：导出成功但缺图，而非抛出可捕获的导出错误。因此 http/https 图片必须先导入本地资产库；未导入外链与缺失资产均以文字占位导出，导入按钮与错误操作区通过 `data-export-ignore` 仅从克隆节点移除。

react-markdown 的默认 URL 过滤会清空 `image:`，内容图片需显式放行该协议。仅含图片的 p 必须替换为全宽 figure，否则收缩段落无法按内容区居中；正文和封面配图使用 auto 宽高与 max-width/max-height 双约束。

html2canvas-pro 支持 `object-fit`。图片页使用 `object-fit: cover` 与居中位置，把图片裁切铺满卡片；对应样式由 `src/lib/theme/generator.ts` 生成。正文配图保留完整画面，图片页接受边缘裁切，两者按各自规则验证导出。

## 10. `box-shadow` 的 Canvas 参数必须按导出倍率缩放

`ctx.shadowOffsetX/Y` 和 `ctx.shadowBlur` 使用设备像素，不随 `ctx.scale` 缩放。html2canvas-pro 2.4.1 直接写入 CSS 长度，3 倍导出时阴影会错位到画布外；仓库曾用补丁修正，2.6.9 上游已按倍率缩放，补丁已移除。

clean-dark、gradient-cool、xiaohongshu-pink、gradient-warm 的引用块阴影依赖这一行为。`tests/e2e/theme-blockquote-export.spec.ts` 比较引用块下沿与无阴影背景的像素差异，覆盖预览与三倍 PNG。`tests/e2e/content-image.spec.ts` 比较导出前预览截图与 PNG 的图片中心、圆角和下沿阴影采样点。截图必须在触发导出前获取，导出成功蒙层会覆盖可见预览，但不属于导出节点。

浏览器默认给 img 设置 `overflow: clip`，库会把这个裁切同时用于图片背景与阴影，导致自身阴影被截掉。导出模块只在 html2canvas 的克隆节点上将 img 设为 `overflow: visible`，圆角由库的 padding-box 绘制路径裁切。预览保留浏览器的 `overflow: clip`，否则浏览器会让图片像素越过圆角。

## 11. 导出节点的祖先不能带缩放

预览区放不下卡片时，`src/features/preview/preview-panel.tsx` 用 `transform: scale()` 把卡片缩小显示。html2canvas-pro 用 `getBoundingClientRect` 和 `Range.getClientRects` 量尺寸与文字位置，量到的是缩小后的值；字号却读自计算样式，不随缩放变化。结果是导出图整体变小（例如 987×1314 而不是 1125×1500），字相对自己的位置偏大，相邻的字挤在一起甚至重叠。

触发条件是可视区域偏小，与操作系统和字体无关：1920×1200 屏幕配 150% 系统缩放、小屏笔记本、未最大化的窗口都会出现（#76）。

`src/features/preview/hooks/use-image-export.ts` 在克隆文档里把导出节点所有祖先的 `transform` 与 `scale` 置为 `none`，让库按卡片原始尺寸测量；预览不受影响。给导出节点的祖先新增任何会改变尺寸的变换时，都要确认这里能还原。

`tests/e2e/export-scaled-preview.spec.ts` 在 1280×650 视口下导出，要求尺寸仍为 1125×1500 且与大视口导出一致。其余导出测试都在放得下卡片的视口里运行，测不到这一条。
