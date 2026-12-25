import type { CanvasTone } from "@/lib/style-system/style-system";
import { canvasToneFromRgb } from "@/lib/style-system/style-system";

export interface ProcessedBackgroundImage {
  dataUrl: string;
  tone: CanvasTone;
}

const maxImageSide = 1600;
const fallbackImageSide = 1024;
const jpegQuality = 0.85;
const fallbackJpegQuality = 0.72;
// 背景图持久化在 localStorage（单键约 5MB 配额），压缩后仍超限则拒绝
const maxDataUrlLength = 3_000_000;
const toneSampleSize = 8;

const loadImage = (file: File): Promise<HTMLImageElement> =>
  new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => {
      URL.revokeObjectURL(url);
      resolve(image);
    };
    image.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("无法读取图片"));
    };
    image.src = url;
  });

const renderToJpegDataUrl = (
  image: HTMLImageElement,
  maxSide: number,
  quality: number
): string => {
  const scale = Math.min(
    1,
    maxSide / Math.max(image.naturalWidth, image.naturalHeight)
  );
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
  canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
  const context = canvas.getContext("2d");
  if (!context) {
    throw new Error("无法处理图片");
  }
  // JPEG 无透明通道，显式白底合成确保与 sampleTone 一致，避免半透明白图被压黑
  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL("image/jpeg", quality);
};

/** 从 RGBA 采样像素计算平均颜色对应的画布明暗基调（透明像素按白底合成） */
export const sampleToneFromPixels = (data: ArrayLike<number>): CanvasTone => {
  const pixelCount = Math.floor(data.length / 4);
  if (pixelCount === 0) {
    return "light";
  }
  let red = 0;
  let green = 0;
  let blue = 0;
  for (let index = 0; index < pixelCount * 4; index += 4) {
    const alpha = data[index + 3] / 255;
    const inv = 1 - alpha;
    red += data[index] * alpha + 255 * inv;
    green += data[index + 1] * alpha + 255 * inv;
    blue += data[index + 2] * alpha + 255 * inv;
  }
  return canvasToneFromRgb([
    red / pixelCount,
    green / pixelCount,
    blue / pixelCount,
  ]);
};

/** 缩样平均亮度判断明暗基调，供画布选取可读语义色 */
const sampleTone = (image: HTMLImageElement): CanvasTone => {
  const canvas = document.createElement("canvas");
  canvas.width = toneSampleSize;
  canvas.height = toneSampleSize;
  const context = canvas.getContext("2d");
  if (!context) {
    return "light";
  }
  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, toneSampleSize, toneSampleSize);
  context.drawImage(image, 0, 0, toneSampleSize, toneSampleSize);
  const { data } = context.getImageData(0, 0, toneSampleSize, toneSampleSize);
  return sampleToneFromPixels(data);
};

/** 上传图片压缩为本地 JPEG data URL 并采样明暗基调 */
export const processBackgroundImageFile = async (
  file: File
): Promise<ProcessedBackgroundImage> => {
  const image = await loadImage(file);
  const tone = sampleTone(image);
  let dataUrl = renderToJpegDataUrl(image, maxImageSide, jpegQuality);
  if (dataUrl.length > maxDataUrlLength) {
    dataUrl = renderToJpegDataUrl(
      image,
      fallbackImageSide,
      fallbackJpegQuality
    );
  }
  if (dataUrl.length > maxDataUrlLength) {
    throw new Error("图片过大");
  }
  return { dataUrl, tone };
};
