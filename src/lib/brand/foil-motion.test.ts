import { describe, expect, it } from "vitest";
import type { FoilMotion } from "./foil-motion";
import {
  isFoilAtRest,
  restingMotion,
  startGlint,
  stepFoilMotion,
} from "./foil-motion";

const run = (
  start: FoilMotion,
  target: Parameters<typeof stepFoilMotion>[1],
  { fps, seconds }: { fps: number; seconds: number }
) => {
  let motion = start;
  for (let frame = 0; frame < Math.round(fps * seconds); frame += 1) {
    motion = stepFoilMotion(motion, target, 1 / fps);
  }
  return motion;
};

const hovering = { isActive: true, light: { x: 0.8, y: -0.4 } };
const idle = { isActive: false, light: { x: 0, y: 0 } };

describe("镭射膜动效", () => {
  it("悬停后完全显现，灯光停在鼠标处", () => {
    const motion = run(restingMotion, hovering, { fps: 60, seconds: 2 });
    expect(motion.reveal).toBe(1);
    expect(motion.light.x).toBeCloseTo(0.8, 3);
    expect(motion.light.y).toBeCloseTo(-0.4, 3);
  });

  it("离开后褪回淡色并停下", () => {
    const revealed = run(restingMotion, hovering, { fps: 60, seconds: 2 });
    expect(isFoilAtRest(revealed, idle)).toBe(false);
    const motion = run(revealed, idle, { fps: 60, seconds: 2 });
    expect(isFoilAtRest(motion, idle)).toBe(true);
  });

  it("悬停后的第一帧还没有时间流逝，也不能当作已停下", () => {
    const motion = stepFoilMotion(restingMotion, hovering, 0);
    expect(isFoilAtRest(motion, hovering)).toBe(false);
  });

  it("彩光滑过一次后自己停下", () => {
    const started = startGlint(restingMotion);
    expect(isFoilAtRest(started, idle)).toBe(false);
    const halfway = run(started, idle, { fps: 60, seconds: 0.6 });
    expect(halfway.glint).toBeGreaterThan(0.3);
    expect(halfway.reveal).toBe(0);
    const finished = run(started, idle, { fps: 60, seconds: 2 });
    expect(isFoilAtRest(finished, idle)).toBe(true);
  });

  it("快慢与屏幕刷新率无关", () => {
    const slow = run(restingMotion, hovering, { fps: 60, seconds: 0.5 });
    const fast = run(restingMotion, hovering, { fps: 120, seconds: 0.5 });
    expect(fast.reveal).toBeCloseTo(slow.reveal, 5);
    expect(fast.light.x).toBeCloseTo(slow.light.x, 5);
  });
});
