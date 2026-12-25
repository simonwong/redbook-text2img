import { expect, it } from "vitest";
import { createRateLimiter } from "./rate-limit";

it("窗口内超过上限后拒绝，窗口过期后恢复", () => {
  let time = 0;
  const allow = createRateLimiter(2, 1000, () => time);
  expect(allow("a")).toBe(true);
  expect(allow("a")).toBe(true);
  expect(allow("a")).toBe(false);
  time = 1000;
  expect(allow("a")).toBe(true);
});

it("不同来源分别计数", () => {
  const allow = createRateLimiter(1, 1000, () => 0);
  expect(allow("a")).toBe(true);
  expect(allow("b")).toBe(true);
  expect(allow("a")).toBe(false);
});

it("达到上限时仅淘汰最旧条目，不清空其他活跃限流记录", () => {
  let time = 0;
  const allow = createRateLimiter(1, 1000, () => time, 3);
  expect(allow("a")).toBe(true);
  time = 10;
  expect(allow("b")).toBe(true);
  time = 20;
  expect(allow("c")).toBe(true);
  time = 30;
  // 达到上限 3，插入 d 只淘汰最旧的 a，b 与 c 仍保持限流
  expect(allow("d")).toBe(true);
  expect(allow("b")).toBe(false);
  expect(allow("c")).toBe(false);
  expect(allow("d")).toBe(false);
  // a 已被淘汰，再次请求会作为新条目进入（并淘汰 b）
  expect(allow("a")).toBe(true);
  expect(allow("c")).toBe(false);
  expect(allow("d")).toBe(false);
});

it("达到上限时优先清理过期条目再决定是否淘汰", () => {
  let time = 0;
  const allow = createRateLimiter(1, 1000, () => time, 2);
  expect(allow("a")).toBe(true);
  time = 500;
  expect(allow("b")).toBe(true);
  time = 1000;
  // a 已过期、b 仍活跃；插入 c 清理 a 后不淘汰 b
  expect(allow("c")).toBe(true);
  expect(allow("b")).toBe(false);
  expect(allow("c")).toBe(false);
});
