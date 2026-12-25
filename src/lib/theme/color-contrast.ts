export type Rgb = [number, number, number];

const rgbaPattern =
  /^rgba?\(\s*(?<r>[\d.]+)\s*,\s*(?<g>[\d.]+)\s*,\s*(?<b>[\d.]+)(?:\s*,\s*(?<a>[\d.]+))?\s*\)$/u;

export const hexToRgb = (hex: string): Rgb => [
  Number.parseInt(hex.slice(1, 3), 16),
  Number.parseInt(hex.slice(3, 5), 16),
  Number.parseInt(hex.slice(5, 7), 16),
];

export const compositeRgb = (
  foreground: Rgb,
  alpha: number,
  backdrop: Rgb
): Rgb => [
  foreground[0] * alpha + backdrop[0] * (1 - alpha),
  foreground[1] * alpha + backdrop[1] * (1 - alpha),
  foreground[2] * alpha + backdrop[2] * (1 - alpha),
];

/** 解析 #rrggbb / rgb() / rgba()；半透明色在给定底色上合成 */
export const resolveCssColorRgb = (color: string, backdrop?: Rgb): Rgb => {
  const trimmed = color.trim();
  if (trimmed.startsWith("#")) {
    return hexToRgb(trimmed);
  }
  const groups = rgbaPattern.exec(trimmed)?.groups;
  if (!groups) {
    throw new Error(`Unsupported color format: ${color}`);
  }
  const rgb: Rgb = [Number(groups.r), Number(groups.g), Number(groups.b)];
  const alpha = groups.a === undefined ? 1 : Number(groups.a);
  if (alpha < 1) {
    if (!backdrop) {
      throw new Error(
        `Translucent color "${color}" requires a backdrop for contrast calculation`
      );
    }
    return compositeRgb(rgb, alpha, backdrop);
  }
  return rgb;
};

export const relativeLuminance = (rgb: Rgb): number => {
  const [red, green, blue] = rgb.map((channel) => {
    const value = channel / 255;
    return value <= 0.040_45 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
};

export const contrastRatio = (first: Rgb, second: Rgb): number => {
  const lighter = Math.max(relativeLuminance(first), relativeLuminance(second));
  const darker = Math.min(relativeLuminance(first), relativeLuminance(second));
  return (lighter + 0.05) / (darker + 0.05);
};
