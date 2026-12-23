"use client";

import { useEffect, useRef, useState } from "react";
import { LogoIcon } from "@/components/icons/logo-icon";
import {
  isFoilAtRest,
  restingMotion,
  startGlint,
  stepFoilMotion,
} from "@/lib/brand/foil-motion";
import { createFoilRenderer } from "@/lib/brand/foil-renderer";
import { cn } from "@/lib/utils";

/** 悬停时标志会放大，画布多留些像素，放大后仍然清晰 */
const oversample = 1.25;
/** 切到后台再回来时，单帧时长可能很大，截住免得动画跳变 */
const maxFrameSeconds = 0.05;
/** 彩光的首次时机、间隔（毫秒）与次数：够引起注意，又不会一直闪着打扰写作 */
const firstGlintDelay = 1200;
const glintInterval = 8000;
const maxGlints = 4;
const colorChannels = /[\d.]+/gu;

const readPaleColor = (canvas: HTMLCanvasElement) => {
  const [red = 0, green = 0, blue = 0] = (
    getComputedStyle(canvas).color.match(colorChannels) ?? []
  ).map((channel) => Number(channel) / 255);
  return [red, green, blue] as const;
};

/** 接管画布的绘制与交互，返回清理函数；设备不支持时返回 null */
const mountFoil = (canvas: HTMLCanvasElement, trigger: Element) => {
  const renderer = createFoilRenderer(canvas);
  if (!renderer) {
    return null;
  }
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  const controller = new AbortController();
  const { signal } = controller;
  let pale = readPaleColor(canvas);
  let motion = restingMotion;
  let target = { isActive: false, light: { x: 0, y: 0 } };
  let frame = 0;
  let previousTime = 0;
  let glintTimer = 0;

  const draw = (time: number) => {
    const pixels = Math.ceil(
      canvas.clientWidth * window.devicePixelRatio * oversample
    );
    if (canvas.width !== pixels) {
      canvas.width = pixels;
      canvas.height = pixels;
    }
    renderer.draw({ ...motion, pale, time: time / 1000 });
  };

  const tick = (time: number) => {
    const elapsed = Math.min((time - previousTime) / 1000, maxFrameSeconds);
    previousTime = time;
    motion = stepFoilMotion(motion, target, Math.max(elapsed, 0));
    draw(time);
    frame = isFoilAtRest(motion, target) ? 0 : requestAnimationFrame(tick);
  };

  const run = () => {
    if (frame === 0) {
      previousTime = performance.now();
      frame = requestAnimationFrame(tick);
    }
  };

  const scheduleGlint = (delay: number, remaining: number) => {
    glintTimer = window.setTimeout(() => {
      if (!(document.hidden || reducedMotion.matches)) {
        motion = startGlint(motion);
        run();
      }
      if (remaining > 1) {
        scheduleGlint(glintInterval, remaining - 1);
      }
    }, delay);
  };

  const moveTo = (next: typeof target) => {
    target = next;
    if (next.isActive) {
      // 已经被发现，不用再引导
      window.clearTimeout(glintTimer);
    }
    if (reducedMotion.matches) {
      // 不做过程动画，直接换面，灯光也不跟随
      motion = { ...restingMotion, reveal: next.isActive ? 1 : 0 };
      draw(0);
    } else {
      run();
    }
  };

  const handlePointer = (event: Event) => {
    const { clientX, clientY } = event as PointerEvent;
    const box = canvas.getBoundingClientRect();
    const clamp = (value: number) => Math.max(-1, Math.min(1, value));
    moveTo({
      isActive: true,
      light: {
        x: clamp(((clientX - box.left) / box.width) * 2 - 1),
        y: clamp(1 - ((clientY - box.top) / box.height) * 2),
      },
    });
  };
  const handleFocus = () => {
    if (trigger.matches(":focus-visible")) {
      moveTo({ isActive: true, light: { x: 0, y: 0 } });
    }
  };
  const handleLeave = () => {
    moveTo({
      isActive: trigger.matches(":focus-visible"),
      light: { x: 0, y: 0 },
    });
  };
  const handleBlur = () => {
    if (!trigger.matches(":hover")) {
      moveTo({ isActive: false, light: { x: 0, y: 0 } });
    }
  };

  trigger.addEventListener("pointerenter", handlePointer, { signal });
  trigger.addEventListener("pointermove", handlePointer, { signal });
  trigger.addEventListener("pointerleave", handleLeave, { signal });
  trigger.addEventListener("pointercancel", handleLeave, { signal });
  trigger.addEventListener("focus", handleFocus, { signal });
  trigger.addEventListener("blur", handleBlur, { signal });

  // 深浅色切换改的是根元素的 class，淡色膜要跟着重画
  const themeObserver = new MutationObserver(() => {
    pale = readPaleColor(canvas);
    if (frame === 0) {
      draw(0);
    }
  });
  themeObserver.observe(document.documentElement, {
    attributeFilter: ["class"],
  });

  draw(0);
  scheduleGlint(firstGlintDelay, maxGlints);

  return () => {
    window.clearTimeout(glintTimer);
    controller.abort();
    themeObserver.disconnect();
    cancelAnimationFrame(frame);
    renderer.dispose();
  };
};

/**
 * 镭射标志：黑色圆底上的图案平时是珍珠白，尾端漏一点镭射，偶尔有彩光滑过，引人去碰。
 * 所在的 `.ds-foil` 悬停或聚焦时从左扫过变成镭射膜，灯光跟着鼠标走。
 * 画布就绪前、以及没有 GPU 的设备上，显示同轮廓的平面图案。
 */
export const FoilLogo = ({ className }: { className?: string }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [isRendered, setIsRendered] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    const trigger = canvas?.closest(".ds-foil");
    const unmount = canvas && trigger && mountFoil(canvas, trigger);
    if (!(canvas && unmount)) {
      return;
    }
    setIsRendered(true);
    // 浏览器回收显存后画布会变空白，退回平面图案
    const handleLost = () => setIsRendered(false);
    canvas.addEventListener("webglcontextlost", handleLost);
    return () => {
      canvas.removeEventListener("webglcontextlost", handleLost);
      unmount();
    };
  }, []);

  return (
    <span
      aria-hidden="true"
      className={cn(
        "ds-foil-plate relative block shrink-0 rounded-full",
        className
      )}
    >
      <LogoIcon
        className={cn(
          "ds-foil-flat absolute inset-[22%] size-[56%]",
          isRendered && "invisible"
        )}
      />
      <canvas
        className={cn(
          "ds-foil-canvas absolute inset-[22%] size-[56%]",
          !isRendered && "invisible"
        )}
        ref={canvasRef}
      />
    </span>
  );
};
