export interface Point {
  x: number;
  y: number;
}

type VisitDot = (x: number, y: number, radius: number, color: string) => void;

export interface DotField {
  /** 逐个给出当前亮着的点 */
  eachLit: (visit: VisitDot) => void;
  /** 指针移到某处，null 表示离开 */
  pointTo: (point: Point | null) => void;
  /** 重设台面尺寸，亮着的点全部熄灭 */
  resize: (width: number, height: number) => void;
  /** 从某处荡开一圈波纹 */
  ripple: (center: Point) => void;
  /** 推进若干秒；返回 false 表示画面已经静止，可以停止绘制 */
  step: (elapsed: number) => boolean;
}

/** 间距是 .ds-mat 静态点阵（18px）的三分之一，首个点对齐后，静态的点正好落在网格上 */
const pitch = 6;
const firstDot = 3;
const maxDotRadius = 2.3;
/** 再小的点看不见，不画 */
const minDotRadius = 0.25;

const brushSpread = 56;
const brushStrength = 0.92;
/** 亮起要快，熄灭要慢，指针划过才会留下拖尾（秒） */
const riseTime = 0.07;
const fadeTime = 0.4;
/** 与目标差距小于它就算到位 */
const settled = 0.004;

/** 每秒扩散的像素 */
const rippleSpeed = 640;
const rippleSpread = 16;
const rippleStrength = 0.7;

/** 与镭射标志同一圈色相：粉、紫、蓝、青、黄，首尾相接 */
const hues = [
  [255, 107, 199],
  [153, 117, 255],
  [71, 168, 255],
  [76, 224, 210],
  [255, 214, 92],
] as const;
const stepsPerHue = 10;
const colors = hues.flatMap((from, index) => {
  const to = hues[(index + 1) % hues.length] ?? from;
  return Array.from({ length: stepsPerHue }, (_, step) => {
    const channels = from.map((channel, position) =>
      Math.round(
        channel + ((to[position] ?? channel) - channel) * (step / stepsPerHue)
      )
    );
    return `rgb(${channels.join(" ")})`;
  });
});

/** 颜色沿对角线缓慢变化，同一处只看到相邻的两三个色相；带一点起伏，不会看出直条纹 */
const colorAt = (x: number, y: number) => {
  const turn = x / 1500 + y / 2100 + 0.04 * Math.sin(y / 110 + x / 190);
  return colors[Math.floor(turn * colors.length) % colors.length] ?? "";
};

/** 中心为 1、向外平滑衰减；三倍 spread 以外直接归零，省掉大部分点的指数运算 */
const falloff = (squaredDistance: number, spread: number) =>
  squaredDistance > 9 * spread * spread
    ? 0
    : Math.exp(-squaredDistance / (2 * spread * spread));

/** 点到线段的距离平方：指针移动快时，两帧之间的路径也要亮，不会断成一个个圆斑 */
const squaredDistanceToPath = (
  x: number,
  y: number,
  from: Point,
  to: Point
) => {
  const pathX = to.x - from.x;
  const pathY = to.y - from.y;
  const squaredLength = pathX * pathX + pathY * pathY;
  const along =
    squaredLength === 0
      ? 0
      : ((x - from.x) * pathX + (y - from.y) * pathY) / squaredLength;
  const position = Math.min(1, Math.max(0, along));
  const offsetX = x - from.x - position * pathX;
  const offsetY = y - from.y - position * pathY;
  return offsetX * offsetX + offsetY * offsetY;
};

/** 预览台面上的半色调点阵：平时全暗，指针经过处亮起，离开后慢慢熄灭 */
export const createDotField = (): DotField => {
  let columns = 0;
  let size = { height: 0, width: 0 };
  let levels = new Float32Array(0);
  let pointer: Point | null = null;
  let previousPointer: Point | null = null;
  let ripples: { center: Point; radius: number; reach: number }[] = [];

  const xOf = (index: number) => firstDot + (index % columns) * pitch;
  const yOf = (index: number) => firstDot + Math.floor(index / columns) * pitch;

  const brushAt = (x: number, y: number) =>
    pointer
      ? brushStrength *
        falloff(
          squaredDistanceToPath(x, y, previousPointer ?? pointer, pointer),
          brushSpread
        )
      : 0;

  const rippleAt = (x: number, y: number) => {
    let strongest = 0;
    for (const { center, radius, reach } of ripples) {
      const offset = Math.hypot(x - center.x, y - center.y) - radius;
      // 前半程几乎不减弱，从卡片背后荡出来时仍然看得见
      const strength = rippleStrength * (1 - (radius / reach) ** 2);
      strongest = Math.max(
        strongest,
        strength * falloff(offset * offset, rippleSpread)
      );
    }
    return strongest;
  };

  return {
    eachLit: (visit) => {
      for (const [index, level] of levels.entries()) {
        const radius = maxDotRadius * level * level * (3 - 2 * level);
        if (radius >= minDotRadius) {
          const x = xOf(index);
          const y = yOf(index);
          visit(x, y, radius, colorAt(x, y));
        }
      }
    },
    pointTo: (point) => {
      // 刚进入时没有来路，从当前位置起笔
      previousPointer = point && (previousPointer ?? point);
      pointer = point;
    },
    resize: (width, height) => {
      size = { height, width };
      columns = Math.ceil(width / pitch);
      levels = new Float32Array(columns * Math.ceil(height / pitch));
      ripples = [];
    },
    ripple: (center) => {
      // 扩散到离得最远的一角为止
      const reach = Math.hypot(
        Math.max(center.x, size.width - center.x),
        Math.max(center.y, size.height - center.y)
      );
      ripples.push({ center, radius: 0, reach });
    },
    step: (elapsed) => {
      const rise = 1 - Math.exp(-elapsed / riseTime);
      const fade = Math.exp(-elapsed / fadeTime);
      ripples = ripples
        .map((ring) => ({
          ...ring,
          radius: ring.radius + rippleSpeed * elapsed,
        }))
        .filter(({ radius, reach }) => radius < reach);

      let isMoving = ripples.length > 0;
      for (const [index, level] of levels.entries()) {
        const x = xOf(index);
        const y = yOf(index);
        const target = brushAt(x, y);
        let next =
          target > level
            ? level + (target - level) * rise
            : target + (level - target) * fade;
        if (Math.abs(next - target) < settled) {
          next = target;
        }
        next = Math.max(next, rippleAt(x, y));
        if (next !== level) {
          levels[index] = next;
          // 存进 Float32Array 会有舍入，按存下的值比较，否则永远不会静止
          isMoving ||= levels[index] !== level;
        }
      }
      previousPointer = pointer;
      return isMoving;
    },
  };
};
