interface Point {
  x: number;
  y: number;
}

export interface FoilMotion {
  /** 彩光滑过标志的进度，0 到 1，0 表示没有 */
  glint: number;
  light: Point;
  /** 显现进度，0 淡色膜，1 镭射膜 */
  reveal: number;
}

interface FoilTarget {
  isActive: boolean;
  /** 灯光要去的位置，两个分量都在 -1 到 1 */
  light: Point;
}

/** 显现和褪去的时长（秒），离开时收得更快 */
const revealDuration = 0.9;
const hideDuration = 0.6;
const glintDuration = 1.3;
/** 灯光追随鼠标的速度，越大越跟手 */
const lightFollowRate = 9;
const settledDistance = 0.002;

export const restingMotion: FoilMotion = {
  glint: 0,
  light: { x: 0, y: 0 },
  reveal: 0,
};

/** 让一道彩光开始滑过。进度为 0 表示没有，所以从一个极小值起步 */
export const startGlint = (motion: FoilMotion): FoilMotion => ({
  ...motion,
  glint: 0.001,
});

/** 推进一帧。按经过的时间算，刷新率不同的屏幕上快慢一致 */
export const stepFoilMotion = (
  { glint, reveal, light }: FoilMotion,
  target: FoilTarget,
  elapsed: number
): FoilMotion => {
  const follow = 1 - Math.exp(-lightFollowRate * elapsed);
  const nextGlint = glint > 0 ? glint + elapsed / glintDuration : 0;
  return {
    glint: nextGlint < 1 ? nextGlint : 0,
    reveal: target.isActive
      ? Math.min(1, reveal + elapsed / revealDuration)
      : Math.max(0, reveal - elapsed / hideDuration),
    light: {
      x: light.x + (target.light.x - light.x) * follow,
      y: light.y + (target.light.y - light.y) * follow,
    },
  };
};

/** 没有悬停和彩光、已褪回淡色且灯光归位，可以停掉动画循环 */
export const isFoilAtRest = (
  { glint, reveal, light }: FoilMotion,
  { isActive }: FoilTarget
): boolean =>
  !isActive &&
  glint === 0 &&
  reveal === 0 &&
  Math.hypot(light.x, light.y) < settledDistance;
