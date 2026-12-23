import { foilFragmentShader, foilVertexShader } from "./foil-shader";
import { logoShape } from "./logo-shape";

export interface FoilFrame {
  /** 彩光滑过标志的进度，0 到 1，0 表示没有 */
  glint: number;
  /** 灯光偏移，两个分量都在 -1 到 1，y 朝上为正 */
  light: { x: number; y: number };
  /** 淡色膜的颜色，三个分量都在 0 到 1 */
  pale: readonly [number, number, number];
  /** 显现进度：0 全是淡色膜，1 全是镭射膜 */
  reveal: number;
  /** 秒，驱动反光的缓慢游移 */
  time: number;
}

export interface FoilRenderer {
  dispose: () => void;
  draw: (frame: FoilFrame) => void;
}

const shapeResolution = 512;

/** 把轮廓画成距离场：描边由粗到细叠上去，每个点最后留下的就是到轮廓的距离 */
const drawShapeMap = (): HTMLCanvasElement | null => {
  const canvas = document.createElement("canvas");
  canvas.width = shapeResolution;
  canvas.height = shapeResolution;
  const context = canvas.getContext("2d");
  if (!context) {
    return null;
  }
  const { path, strokeRadius, view } = logoShape;
  const scale = shapeResolution / view.size;
  const outline = new Path2D(path);
  context.scale(scale, scale);
  context.translate(-view.x, -view.y);
  context.clip(outline);
  context.fillStyle = "#fff";
  context.fill(outline);
  for (let distance = strokeRadius; distance > 0; distance -= 0.5) {
    const level = Math.round((distance / strokeRadius) * 255);
    context.strokeStyle = `rgb(${level} ${level} ${level})`;
    context.lineWidth = distance * 2;
    context.stroke(outline);
  }
  return canvas;
};

const createProgram = (gl: WebGLRenderingContext): WebGLProgram | null => {
  const program = gl.createProgram();
  const sources = [
    [gl.VERTEX_SHADER, foilVertexShader],
    [gl.FRAGMENT_SHADER, foilFragmentShader],
  ] as const;
  for (const [type, source] of sources) {
    const shader = gl.createShader(type);
    if (!shader) {
      return null;
    }
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  return gl.getProgramParameter(program, gl.LINK_STATUS) ? program : null;
};

/** 没有 WebGL 或只有软件渲染时返回 null，调用方保留平面图标 */
export const createFoilRenderer = (
  canvas: HTMLCanvasElement
): FoilRenderer | null => {
  const gl = canvas.getContext("webgl", {
    antialias: false,
    depth: false,
    failIfMajorPerformanceCaveat: true,
    powerPreference: "low-power",
  });
  const shapeMap = gl && drawShapeMap();
  const program = gl && createProgram(gl);
  if (!(gl && shapeMap && program)) {
    return null;
  }

  // biome-ignore lint/correctness/useHookAtTopLevel: WebGL 的 useProgram，不是 React Hook
  gl.useProgram(program);

  // 一个超出画布的大三角形铺满画面
  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(
    gl.ARRAY_BUFFER,
    new Float32Array([-1, -1, 3, -1, -1, 3]),
    gl.STATIC_DRAW
  );
  const position = gl.getAttribLocation(program, "aPosition");
  gl.enableVertexAttribArray(position);
  gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);

  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, shapeMap);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

  const uniform = (name: string) => gl.getUniformLocation(program, name);
  const uniforms = {
    glint: uniform("uGlint"),
    reveal: uniform("uReveal"),
    light: uniform("uLight"),
    pale: uniform("uPale"),
    pixel: uniform("uPixel"),
    time: uniform("uTime"),
  };
  gl.uniform1f(uniform("uTexel"), 4 / shapeResolution);

  return {
    dispose: () => {
      gl.deleteTexture(texture);
      gl.deleteBuffer(buffer);
      gl.deleteProgram(program);
    },
    draw: ({ glint, reveal, light, pale, time }) => {
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.uniform1f(uniforms.glint, glint);
      gl.uniform1f(uniforms.reveal, reveal);
      gl.uniform2f(uniforms.light, light.x, light.y);
      gl.uniform3f(uniforms.pale, ...pale);
      gl.uniform1f(uniforms.pixel, 1 / canvas.width);
      gl.uniform1f(uniforms.time, time);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
  };
};
