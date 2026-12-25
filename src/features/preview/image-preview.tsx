"use client";

import { useMemo, useSyncExternalStore } from "react";
import type { UrlTransform } from "react-markdown";
import ReactMarkdown, { defaultUrlTransform } from "react-markdown";
import type { BlockLines, PositionedNode } from "@/lib/auto-split/auto-split";
import { autoSplit } from "@/lib/auto-split/auto-split";
import { imageAssets } from "@/lib/image-assets/image-assets";
import { imageReference } from "@/lib/image-reference";
import type { ImageSegment } from "@/lib/markdown-parser";
import { styleSystem } from "@/lib/style-system/style-system";
import { useContentThemeStore, useWatermarkStore } from "@/store/theme";
import { CardWatermark } from "./card-watermark";
import { ContentImage } from "./content-image";
import { HeaderBar } from "./header-bar";
import { ImageParagraph } from "./image-paragraph";

const remoteImagePattern = /^https?:\/\//iu;

interface HastNode extends PositionedNode {
  children?: HastNode[];
  properties?: Record<string, unknown>;
}

const markPreviewNodes = (node: HastNode, parentTagName?: string): void => {
  if (
    node.type === "element" &&
    node.tagName === "code" &&
    parentTagName === "pre"
  ) {
    node.properties = {
      ...node.properties,
      "data-code-block": "true",
    };
  }
  if (!node.children) {
    return;
  }
  if (node.type === "root") {
    const firstElement = node.children.find(
      (child) => child.type === "element"
    );
    if (firstElement?.tagName === "ol") {
      firstElement.properties = {
        ...firstElement.properties,
        "data-first-ol": "true",
      };
    }
  }
  const currentTag = node.type === "element" ? node.tagName : undefined;
  for (const child of node.children) {
    markPreviewNodes(child, currentTag);
  }
};

const rehypeMarkPreviewNodes = () => (tree: HastNode) => {
  markPreviewNodes(tree);
};

const orderedListIndent = (maxNumber: number): string => {
  const digits = String(Math.max(1, maxNumber)).length;
  if (digits <= 1) {
    return "1.7em";
  }
  if (digits === 2) {
    return "2.35em";
  }
  return `${(0.85 + digits * 0.72).toFixed(2)}em`;
};

const transformImageUrl: UrlTransform = (url, key, node) => {
  if (key === "src") {
    if (remoteImagePattern.test(url)) {
      node.properties["data-image-source"] = url;
    }
    return url.startsWith("image:") ? url : "";
  }
  return defaultUrlTransform(url);
};

interface ImagePreviewProps {
  /** 自动拆分量高度时用：渲染时写入每个顶层内容块的源码行号 */
  blockLinesRef?: React.RefObject<BlockLines[]>;
  contentRef?: React.Ref<HTMLDivElement>;
  /** 仅用于量高度的隐藏副本：不带导出节点的类名，避免被当成真正的预览卡片 */
  measureOnly?: boolean;
  pageNumber: { current: number; total: number };
  ref?: React.Ref<HTMLDivElement>;
  segment: ImageSegment;
}

export const ImagePreview: React.FC<ImagePreviewProps> = ({
  blockLinesRef,
  contentRef,
  measureOnly,
  pageNumber,
  ref,
  segment,
}) => {
  const { currentThemeId, customThemes, overrides } = useContentThemeStore();
  const { signature, showPageNumber } = useWatermarkStore();

  const textPage = segment.isCover ? "cover" : "body";
  const page = segment.isImagePage ? "image" : textPage;
  const pageImage = segment.image;
  const imageId = pageImage
    ? (imageReference.parse(pageImage.source)?.id ?? "")
    : "";
  const imageSnapshot = useSyncExternalStore(
    imageAssets.subscribe,
    () => imageAssets.snapshot(imageId),
    () => undefined
  );

  const { styles, headerBar } = useMemo(
    () =>
      styleSystem.resolve(
        { currentThemeId, customThemes, overrides },
        { page }
      ),
    [currentThemeId, customThemes, overrides, page]
  );

  const rehypePlugins = useMemo(
    () =>
      blockLinesRef
        ? [
            rehypeMarkPreviewNodes,
            () => (tree: PositionedNode) => {
              blockLinesRef.current = autoSplit.collectBlockLines(tree);
            },
          ]
        : [rehypeMarkPreviewNodes],
    [blockLinesRef]
  );
  const rootClassName = measureOnly ? "img-measure" : "img-preview";

  // 页码只在非封面页显示（封面为第 1 张，计数含封面）；署名在所有卡片显示
  const watermarkPage =
    showPageNumber && !segment.isCover ? pageNumber : undefined;

  // 白边（cardFrame = white）是导出内容的一部分：导出节点变为白边层，卡片画布退到内层
  const cardBody = pageImage ? (
    <>
      <div
        style={
          imageSnapshot?.status === "ready"
            ? { height: "100%" }
            : { ...styles.innerContainer, height: "100%" }
        }
      >
        <ContentImage
          alt={pageImage.alt}
          src={pageImage.source}
          style={styles.imagePage}
        />
      </div>
      <CardWatermark
        pageNumber={watermarkPage}
        signature={signature.trim()}
        style={styles.imagePageFooter}
      />
    </>
  ) : (
    <>
      {headerBar ? <HeaderBar config={headerBar} /> : null}
      <div
        style={{
          ...styles.innerContainer,
          height: headerBar ? "calc(100% - 40px)" : "100%",
        }}
      >
        <div ref={contentRef} style={styles.content}>
          <ReactMarkdown
            components={{
              a: ({ children, href }) => (
                <a href={href} style={styles.a}>
                  {children}
                </a>
              ),
              blockquote: ({ children }) => (
                <blockquote style={styles.blockquote}>{children}</blockquote>
              ),
              code: ({ children, node }) => {
                const isCodeBlock = Boolean(
                  node?.properties?.["data-code-block"]
                );
                if (isCodeBlock) {
                  return <code>{children}</code>;
                }
                return <code style={styles.code}>{children}</code>;
              },
              em: ({ children }) => <em style={styles.em}>{children}</em>,
              h1: ({ children }) => <h1 style={styles.h1}>{children}</h1>,
              h2: ({ children }) => <h2 style={styles.h2}>{children}</h2>,
              h3: ({ children }) => <h3 style={styles.h3}>{children}</h3>,
              h4: ({ children }) => <h4 style={styles.h4}>{children}</h4>,
              h5: ({ children }) => <h5 style={styles.h5}>{children}</h5>,
              h6: ({ children }) => <h6 style={styles.h6}>{children}</h6>,
              img: ({ node, ...props }) => (
                <ContentImage
                  {...props}
                  remoteSource={String(
                    node?.properties["data-image-source"] ?? ""
                  )}
                  style={styles.img}
                />
              ),
              li: ({ children }) => <li style={styles.li}>{children}</li>,
              ol: ({ children, node, start }) => {
                const isFirstOl = Boolean(node?.properties?.["data-first-ol"]);
                const effectiveStart =
                  isFirstOl && segment.orderedListStart !== undefined
                    ? segment.orderedListStart
                    : (start ?? 1);
                const itemCount = (node?.children ?? []).filter(
                  (child) => child.type === "element" && child.tagName === "li"
                ).length;
                const maxNumber = effectiveStart + Math.max(itemCount - 1, 0);
                return (
                  <ol
                    start={effectiveStart}
                    style={
                      {
                        ...styles.ol,
                        "--ol-indent": orderedListIndent(maxNumber),
                        counterReset: `rb-ol ${effectiveStart - 1}`,
                      } as React.CSSProperties
                    }
                  >
                    {children}
                  </ol>
                );
              },
              p: (props) => (
                <ImageParagraph
                  {...props}
                  imageLayout={styles.imageLayout}
                  style={styles.p}
                />
              ),
              pre: ({ children }) => <pre style={styles.pre}>{children}</pre>,
              strong: ({ children }) => (
                <strong style={styles.strong}>{children}</strong>
              ),
              ul: ({ children }) => <ul style={styles.ul}>{children}</ul>,
            }}
            rehypePlugins={rehypePlugins}
            urlTransform={transformImageUrl}
          >
            {segment.content}
          </ReactMarkdown>
        </div>
        <CardWatermark
          pageNumber={watermarkPage}
          signature={signature.trim()}
          style={styles.footer}
        />
      </div>
    </>
  );

  // 磨砂：模糊图片层与蒙层铺在卡片容器内、内容之下，全部属于导出节点
  const canvasBody = styles.frost ? (
    <>
      <div style={styles.frost.blurLayer} />
      <div style={styles.frost.veil} />
      <div style={styles.frost.contentLayer}>{cardBody}</div>
    </>
  ) : (
    cardBody
  );

  if (styles.card.frame) {
    return (
      <div className={rootClassName} ref={ref} style={styles.card.frame}>
        <div style={styles.container}>{canvasBody}</div>
      </div>
    );
  }

  return (
    <div className={rootClassName} ref={ref} style={styles.container}>
      {canvasBody}
    </div>
  );
};
