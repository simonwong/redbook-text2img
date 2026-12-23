"use client";

import { useEffect, useRef } from "react";
import { createDotField } from "./dot-field";

/** 切到后台再回来时，单帧时长可能很大，截住免得动画跳变 */
const maxFrameSeconds = 0.05;
/** 进入页面后从卡片背后荡开一圈，告诉用户台面是活的 */
const introDelay = 700;

/** 接管画布的绘制，跟随所在面板的指针；返回清理函数 */
const mountMat = (canvas: HTMLCanvasElement, surface: HTMLElement) => {
  const context = canvas.getContext("2d");
  if (!context) {
    return;
  }
  const field = createDotField();
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  const controller = new AbortController();
  const options = { passive: true, signal: controller.signal };
  let frame = 0;
  let previousTime = 0;

  const draw = () => {
    context.clearRect(0, 0, canvas.width, canvas.height);
    field.eachLit((x, y, radius, color) => {
      context.fillStyle = color;
      context.beginPath();
      context.arc(x, y, radius, 0, Math.PI * 2);
      context.fill();
    });
  };

  const tick = (time: number) => {
    const elapsed = Math.min((time - previousTime) / 1000, maxFrameSeconds);
    previousTime = time;
    const isMoving = field.step(Math.max(elapsed, 0.001));
    draw();
    frame = isMoving ? requestAnimationFrame(tick) : 0;
  };

  const run = () => {
    if (frame === 0) {
      previousTime = performance.now();
      frame = requestAnimationFrame(tick);
    }
  };

  const positionOf = (event: PointerEvent) => {
    const { left, top } = canvas.getBoundingClientRect();
    return { x: event.clientX - left, y: event.clientY - top };
  };
  const follow = (event: PointerEvent) => {
    if (!reducedMotion.matches) {
      field.pointTo(positionOf(event));
      run();
    }
  };
  const release = () => {
    field.pointTo(null);
    run();
  };
  const press = (event: PointerEvent) => {
    // 点按钮是在操作，不是在玩台面
    const isControl =
      event.target instanceof Element && event.target.closest("button, a");
    if (!(isControl || reducedMotion.matches)) {
      field.ripple(positionOf(event));
      run();
    }
  };
  // 手指抬起后没有悬停位置，鼠标松开仍停在原处
  const lift = (event: PointerEvent) => {
    if (event.pointerType !== "mouse") {
      release();
    }
  };
  surface.addEventListener("pointermove", follow, options);
  surface.addEventListener("pointerdown", press, options);
  surface.addEventListener("pointerup", lift, options);
  surface.addEventListener("pointercancel", release, options);
  surface.addEventListener("pointerleave", release, options);

  const resizeObserver = new ResizeObserver(() => {
    const { clientHeight, clientWidth } = canvas;
    const ratio = Math.min(window.devicePixelRatio, 2);
    canvas.width = Math.round(clientWidth * ratio);
    canvas.height = Math.round(clientHeight * ratio);
    context.scale(ratio, ratio);
    field.resize(clientWidth, clientHeight);
  });
  resizeObserver.observe(canvas);

  const introTimer = window.setTimeout(() => {
    if (!reducedMotion.matches) {
      field.ripple({ x: canvas.clientWidth / 2, y: canvas.clientHeight / 2 });
      run();
    }
  }, introDelay);

  return () => {
    window.clearTimeout(introTimer);
    cancelAnimationFrame(frame);
    resizeObserver.disconnect();
    controller.abort();
  };
};

/**
 * 预览台面的互动背景，放在 .ds-mat 里最前面：指针经过处的点阵亮成镭射色，点一下荡开波纹。
 * 画面静止时不占用任何帧；系统要求减少动态效果时只剩静态点阵。
 */
export const PreviewMat = () => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const surface = canvas?.closest<HTMLElement>(".ds-mat");
    return canvas && surface ? mountMat(canvas, surface) : undefined;
  }, []);

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 opacity-60"
      data-html2canvas-ignore="true"
    >
      <canvas className="size-full" ref={canvasRef} />
    </div>
  );
};
