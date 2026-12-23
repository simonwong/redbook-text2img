import type { SVGProps } from "react";
import { logoShape } from "@/lib/brand/logo-shape";

const { path, view } = logoShape;

/** 单色标志，颜色跟随 currentColor */
export const LogoIcon = (props: SVGProps<SVGSVGElement>) => (
  <svg
    aria-hidden="true"
    viewBox={`${view.x} ${view.y} ${view.size} ${view.size}`}
    xmlns="http://www.w3.org/2000/svg"
    {...props}
  >
    <path d={path} fill="currentColor" />
  </svg>
);
