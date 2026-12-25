/**
 * Design Tokens
 * Atomic values for gradients, typography, and spacing
 */

// ============================================================
// Gradients
// ============================================================

/**
 * 渐变里**跨区间淡出**的色标必须写成"同色 alpha 0"（如 rgba(255, 231, 194, 0)），
 * 不要用 `transparent`。`transparent` 等价于 rgba(0, 0, 0, 0)，CSS 按预乘 alpha
 * 插值所以浏览器里看不出问题，但导出走的 canvas 渐变按非预乘插值，RGB 会一路拉向
 * 黑色，导出图背景发灰发脏。
 *
 * 例外：硬色标（两侧位置相同，如 `transparent 55%, color 55%`）没有插值区间，用
 * `transparent` 是安全的。
 * 详见 docs/html2canvas-pitfalls.md 第 6 条。
 */
export const gradients = {
  // Light gradients
  /** 清新白：纸面白 + 右下冷灰光晕，底部略沉，让卡片有厚度而不是纯白 */
  cleanLight:
    "radial-gradient(ellipse 60% 50% at 92% 100%, rgba(184, 194, 212, 0.34) 0%, rgba(184, 194, 212, 0) 100%), radial-gradient(ellipse 50% 40% at 4% 0%, rgba(200, 208, 222, 0.26) 0%, rgba(200, 208, 222, 0) 100%), linear-gradient(180deg, #ffffff 0%, #f6f7fa 100%)",
} as const;

// ============================================================
// Typography
// ============================================================

export const typography = {
  fontSize: {
    compact: 14,
    snug: 15,
    normal: 16,
    relaxed: 17.5,
    spacious: 19,
  },

  lineHeight: {
    compact: 1.5,
    snug: 1.58,
    normal: 1.65,
    relaxed: 1.72,
    spacious: 1.8,
  },

  fontWeight: {
    normal: 400,
    medium: 500,
    semibold: 600,
    bold: 700,
  },

  // Heading scale multipliers (relative to base font size)
  headingScale: {
    h1: 1.625, // ×密度 baseFontSize（如 normal 16px → 26px）
    h2: 1.25,
    h3: 1.125,
    h4: 1,
    h5: 0.875,
    h6: 0.75,
  },
} as const;

// ============================================================
// Spacing
// ============================================================

export const spacing = {
  padding: {
    compact: 16,
    snug: 20,
    normal: 24,
    relaxed: 28,
    spacious: 32,
  },

  paragraphGap: {
    compact: 12,
    snug: 16,
    normal: 20,
    relaxed: 26,
    spacious: 32,
  },

  headingGap: {
    compact: 12,
    snug: 14,
    normal: 16,
    relaxed: 20,
    spacious: 24,
  },
} as const;
