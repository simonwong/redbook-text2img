"use client";

import type JSZip from "jszip";
import { useCallback } from "react";

/** 导出倍率：3 倍图既清晰又不至于让 Canvas 过大 */
const exportScale = 3;
const imageLoadTimeoutMs = 10_000;
const cssUrlPattern =
  /url\(\s*(?:"(?<dq>[^"]+)"|'(?<sq>[^']+)'|(?<raw>[^)"'\s]+))\s*\)/gu;

const extractBackgroundUrls = (element: HTMLElement): string[] => {
  const urls = new Set<string>();
  const nodes: Element[] = [element, ...element.querySelectorAll("*")];
  for (const node of nodes) {
    const { backgroundImage } = getComputedStyle(node);
    if (!backgroundImage || backgroundImage === "none") {
      continue;
    }
    for (const match of backgroundImage.matchAll(cssUrlPattern)) {
      const url = match.groups?.dq ?? match.groups?.sq ?? match.groups?.raw;
      if (url) {
        urls.add(url);
      }
    }
  }
  return [...urls];
};

const decodeImageUrl = (url: string): Promise<void> =>
  new Promise((resolve, reject) => {
    const img = new Image();
    let settled = false;
    const timeout = setTimeout(() => {
      if (!settled) {
        settled = true;
        reject(new Error("图片仍在加载，请稍后重试"));
      }
    }, imageLoadTimeoutMs);
    const done = (callback: () => void) => {
      if (settled) {
        return;
      }
      settled = true;
      clearTimeout(timeout);
      callback();
    };
    img.src = url;
    img
      .decode()
      .then(() => done(resolve))
      .catch((cause) =>
        done(() => reject(new Error("背景图片加载失败，请稍后重试", { cause })))
      );
  });

const generateCanvas = async (element: HTMLElement) => {
  await new Promise<void>((resolve, reject) => {
    const observer = new MutationObserver(check);
    const timeout = setTimeout(() => {
      observer.disconnect();
      reject(new Error("图片仍在加载，请稍后重试"));
    }, imageLoadTimeoutMs);
    function check() {
      if (!element.querySelector('[data-image-loading="true"]')) {
        observer.disconnect();
        clearTimeout(timeout);
        resolve();
      }
    }
    observer.observe(element, {
      attributes: true,
      childList: true,
      subtree: true,
    });
    check();
  });
  await Promise.all(
    Array.from(element.querySelectorAll("img"), (img) => img.decode())
  ).catch((cause) => {
    throw new Error("图片解码失败，请重新插入该图片", { cause });
  });
  const backgroundUrls = extractBackgroundUrls(element);
  if (backgroundUrls.length > 0) {
    await Promise.all(backgroundUrls.map(decodeImageUrl));
  }
  const { default: html2canvas } = await import("html2canvas-pro");
  return html2canvas(element, {
    allowTaint: true,
    backgroundColor: null,
    logging: false,
    onclone: (_document, clonedElement) => {
      for (const control of clonedElement.querySelectorAll(
        "[data-export-ignore]"
      )) {
        control.remove();
      }
      // html2canvas clips img shadows with the browser's default overflow: clip.
      // Its image painter already clips pixels to the rounded padding box.
      for (const img of clonedElement.querySelectorAll("img")) {
        img.style.overflow = "visible";
      }
      // 预览区放不下卡片时会缩小显示；导出必须按卡片原始尺寸量位置
      // （见 docs/html2canvas-pitfalls.md 第 11 条）
      for (
        let ancestor = clonedElement.parentElement;
        ancestor;
        ancestor = ancestor.parentElement
      ) {
        ancestor.style.transform = "none";
        ancestor.style.scale = "none";
      }
    },
    scale: exportScale,
    useCORS: true,
  });
};

const triggerDownload = (href: string, filename: string) => {
  const link = document.createElement("a");
  link.download = filename;
  link.href = href;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
};

const canvasToBlob = (canvas: HTMLCanvasElement): Promise<Blob> =>
  new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) {
        resolve(blob);
      } else {
        reject(new Error("Canvas toBlob failed"));
      }
    }, "image/png");
  });

const formatTimestamp = () => {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}_${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`;
};

export function useImageExport(title: string) {
  const downloadImageBlob = useCallback(
    (blob: Blob, index = 0) => {
      const url = URL.createObjectURL(blob);
      triggerDownload(url, `${title}-${index + 1}.png`);
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
    },
    [title]
  );

  const generateImageBlob = useCallback(async (element: HTMLElement) => {
    const canvas = await generateCanvas(element);
    return canvasToBlob(canvas);
  }, []);

  const downloadZip = useCallback(
    async (zip: JSZip) => {
      const zipBlob = await zip.generateAsync({ type: "blob" });
      const url = URL.createObjectURL(zipBlob);
      triggerDownload(url, `${title}_${formatTimestamp()}.zip`);
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
    },
    [title]
  );

  return {
    downloadImageBlob,
    downloadZip,
    generateImageBlob,
  };
}
