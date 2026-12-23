import { describe, expect, it } from "vitest";
import type { DotField } from "./dot-field";
import { createDotField } from "./dot-field";

const createField = () => {
  const field = createDotField();
  field.resize(600, 600);
  return field;
};

const run = (field: DotField, seconds: number, fps = 60) => {
  let isMoving = true;
  for (let frame = 0; frame < Math.round(seconds * fps); frame += 1) {
    isMoving = field.step(1 / fps);
  }
  return isMoving;
};

const litDots = (field: DotField) => {
  const dots: { radius: number; x: number; y: number }[] = [];
  field.eachLit((x, y, radius) => dots.push({ radius, x, y }));
  return dots;
};

const radiusAt = (field: DotField, x: number, y: number) =>
  litDots(field).find((dot) => dot.x === x && dot.y === y)?.radius ?? 0;

describe("预览台面点阵", () => {
  it("没有交互时全暗且静止", () => {
    const field = createField();
    expect(field.step(1 / 60)).toBe(false);
    expect(litDots(field)).toEqual([]);
  });

  it("指针附近亮起，越近点越大，远处不亮", () => {
    const field = createField();
    field.pointTo({ x: 303, y: 303 });
    run(field, 0.5);
    expect(radiusAt(field, 303, 303)).toBeGreaterThan(
      radiusAt(field, 363, 303)
    );
    expect(radiusAt(field, 363, 303)).toBeGreaterThan(0);
    expect(radiusAt(field, 33, 33)).toBe(0);
  });

  it("指针停住后保持点亮并停止绘制，离开后完全熄灭", () => {
    const field = createField();
    field.pointTo({ x: 303, y: 303 });
    expect(run(field, 3)).toBe(false);
    expect(litDots(field).length).toBeGreaterThan(0);

    field.pointTo(null);
    expect(run(field, 0.2)).toBe(true);
    expect(run(field, 4)).toBe(false);
    expect(litDots(field)).toEqual([]);
  });

  it("快速划过时，两帧之间的路径也会亮", () => {
    const field = createField();
    field.pointTo({ x: 63, y: 303 });
    field.step(1 / 60);
    field.pointTo({ x: 543, y: 303 });
    field.step(1 / 20);
    expect(radiusAt(field, 303, 303)).toBeGreaterThan(0);
  });

  it("波纹向外扩散，结束后回到静止", () => {
    const field = createField();
    field.ripple({ x: 303, y: 303 });
    run(field, 0.1);
    expect(radiusAt(field, 363, 303)).toBeGreaterThan(0);
    expect(radiusAt(field, 543, 303)).toBe(0);
    run(field, 0.25);
    expect(radiusAt(field, 543, 303)).toBeGreaterThan(0);
    expect(run(field, 5)).toBe(false);
    expect(litDots(field)).toEqual([]);
  });

  it("拖尾长短不随刷新率变化", () => {
    const radii = [30, 120].map((fps) => {
      const field = createField();
      field.pointTo({ x: 303, y: 303 });
      run(field, 1, fps);
      field.pointTo(null);
      run(field, 0.3, fps);
      return radiusAt(field, 303, 303);
    });
    expect(radii[0]).toBeCloseTo(radii[1] ?? 0, 2);
  });
});
