export const foilVertexShader = `
attribute vec2 aPosition;
varying vec2 vUv;
void main() {
  vUv = vec2(aPosition.x, -aPosition.y) * 0.5 + 0.5;
  gl_Position = vec4(aPosition, 0.0, 1.0);
}`;

/**
 * 镭射贴纸膜：平整的银色膜上压着同心光栅，反光从中心放射开，
 * 正对灯光的扇区发白，两侧散成彩虹，其余保持银灰。灯光移动时扇区绕中心转。
 */
export const foilFragmentShader = `
precision highp float;
varying vec2 vUv;
uniform sampler2D uShape;   // r: 到轮廓的距离（0 边缘，1 笔画中线），a: 轮廓内外
uniform float uTexel;
uniform float uPixel;       // 一个输出像素对应的 uv 宽度
uniform float uReveal;      // 0 全是淡色膜，1 全是镭射膜
uniform float uGlint;       // 一道彩光滑过标志的进度，0 表示没有
uniform float uTime;
uniform vec2 uLight;
uniform vec3 uPale;

const float TAU = 6.2831853;
// 放射中心放在字形的镂空里：笔画绕着它走，颜色就顺着笔画流，也不会在笔画上挤成一点
const vec2 CENTER = vec2(0.47, 0.37);

// 一圈色相：粉、紫、蓝、青、黄再回到粉。直接用余弦色环会经过褐色和橄榄色，显脏
vec3 spectrum(float phase) {
  float t = fract(phase) * 5.0;
  vec3 pink = vec3(1.0, 0.42, 0.78);
  vec3 color = mix(pink, vec3(0.60, 0.46, 1.0), smoothstep(0.0, 1.0, t));
  color = mix(color, vec3(0.28, 0.66, 1.0), smoothstep(1.0, 2.0, t));
  color = mix(color, vec3(0.36, 0.98, 0.90), smoothstep(2.0, 3.0, t));
  color = mix(color, vec3(1.0, 0.95, 0.52), smoothstep(3.0, 4.0, t));
  return mix(color, pink, smoothstep(4.0, 5.0, t));
}

// 朝 center 方向的一道扇形反光，width 是半宽（弧度）
float ray(float angle, float center, float width) {
  float offset = abs(mod(angle - center + TAU * 0.5, TAU) - TAU * 0.5);
  float x = offset / width;
  return exp(-x * x);
}

vec4 shade(vec2 uv) {
  vec4 shape = texture2D(uShape, uv);
  if (shape.a < 0.5) return vec4(0.0);

  // 灯光带着整圈反光转动，放射中心也略微偏过去
  float spin = uLight.x * 0.75 - uLight.y * 0.45 + 0.10 * sin(uTime * 0.8) * uReveal;
  vec2 q = uv - CENTER - vec2(uLight.x, -uLight.y) * 0.05;
  float radius = length(q);
  float angle = atan(-q.y, q.x) + spin;

  // 银色底：只留几道宽的明暗扇区。标志很小，细密的拉丝缩小后会变成脏点
  float silver = 0.90 + 0.07 * cos(angle * 2.0 - 1.9) + 0.05 * cos(angle * 3.0 + 0.6);

  // 灯光正对的扇区最亮，彩虹铺在它两侧，其余保持银色
  float glare = ray(angle, 2.05, 0.22) + ray(angle, -0.85, 0.24);
  float fringe = ray(angle, 2.05, 1.00) + ray(angle, -0.85, 1.05);
  vec3 rainbow = spectrum(angle / TAU * 3.0 + radius * 0.50 + 0.08);

  vec3 metal = vec3(0.96, 0.97, 1.02) * silver;
  metal = mix(metal, rainbow * (0.94 + silver * 0.18), clamp(fringe * 1.1, 0.0, 1.0) * 0.88);
  metal = mix(metal, vec3(1.0), clamp(glare, 0.0, 1.0) * 0.60);

  // 淡色膜：干净的珍珠白，自上而下略微沉一点
  vec3 pale = uPale * (1.02 - 0.10 * uv.y);

  // 贴纸有一点厚度：切边朝左上的一侧受光，朝右下的一侧背光
  vec2 slope = vec2(
    texture2D(uShape, uv + vec2(uTexel, 0.0)).r - texture2D(uShape, uv - vec2(uTexel, 0.0)).r,
    texture2D(uShape, uv + vec2(0.0, uTexel)).r - texture2D(uShape, uv - vec2(0.0, uTexel)).r
  );
  float bevel = dot(slope / max(length(slope), 0.02), normalize(vec2(0.5, 0.85)));
  float rim = 1.0 - smoothstep(0.06, 0.20, shape.r);

  // 从左上扫到右下，交界处有一道亮边
  float along = dot(uv, vec2(0.80, 0.28)) / 1.08;
  float foil = smoothstep(0.0, 0.30, uReveal * 1.35 - along);
  float sweep = foil * (1.0 - foil) * 4.0;

  // 平时的两处破绽：尾端漏出一点镭射，偶尔有一道彩光滑过
  float leak = 0.92 * smoothstep(0.70, 0.97, dot(uv, vec2(0.50, 0.60)));
  float band = (along - uGlint * 1.5 + 0.25) / 0.13;
  float glint = step(0.0001, uGlint) * exp(-band * band);
  foil = max(foil, max(leak, glint));

  vec3 color = mix(pale, metal, foil) + sweep * 0.25;
  color += rim * bevel * 0.16 * foil;
  return vec4(clamp(color, 0.0, 1.0), 1.0);
}

void main() {
  vec4 sum = vec4(0.0);
  for (int y = 0; y < 4; y++) {
    for (int x = 0; x < 4; x++) {
      sum += shade(vUv + (vec2(float(x), float(y)) - 1.5) * 0.25 * uPixel);
    }
  }
  gl_FragColor = sum / 16.0;
}`;
