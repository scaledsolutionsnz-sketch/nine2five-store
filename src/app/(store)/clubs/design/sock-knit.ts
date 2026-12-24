/*
  The knit of the "Blank white crew sock" model: ribbed leg, folded hem, open mesh, finer heel,
  arch band and toe seam. It is worked out once on the graphics card and kept as two pictures,
  one for the bumps and one for the shade down in the knit.
*/
import * as THREE from "three";
import { KNIT, RIBS, ringMarks, sockShape } from "./sock-shape";

const f = (n: number) => n.toFixed(4);

const PATTERN = /* glsl */ `
precision highp float;
varying vec2 w; // x once round the sock with the front in the middle, y cuff to toe
uniform float K[NK]; // where each ring sits along the sock
uniform float LEN; // cm along the sock
float ss(float a, float b, float x) { return smoothstep(a, b, x); }
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
float ringOf(float v) {
  float t = 0.0;
  for (int i = 0; i < NK - 1; i++) { if (v >= K[i]) t = float(i) + (v - K[i]) / (K[i + 1] - K[i]); }
  return t;
}
// plain knit: rows of small Vs
float plain(vec2 p) {
  float x = fract(p.x) - 0.5, y = fract(p.y + abs(x) * 1.3) - 0.5;
  return sqrt(max(0.0, 1.0 - 3.6 * y * y)) * (1.0 - pow(abs(abs(x) * 4.0 - 1.0), 3.0) * 0.75);
}
// height of the fabric in cm
float H(vec2 q) {
  float u = fract(q.x), t = ringOf(q.y), A = abs((u - 0.5) * 6.2831853), y = q.y * LEN;
  float wob = noise(vec2(u * 40.0, y * 2.0)) * 0.12;
  float kn = plain(vec2(u * 220.0, y * 9.5 + wob)), fine = plain(vec2(u * 176.0, y * 9.5 + wob));
  // ribs with a narrow open groove between them
  float groove = 1.0 - ss(0.0, 0.3, 1.0 - abs(fract(u * ${f(RIBS)} + 0.5) - 0.5) * 2.0);
  float ladder = 0.55 + 0.45 * ss(0.25, 0.6, abs(fract(y * 7.5) - 0.5) * 2.0);
  float rib = 0.05 * (1.0 - groove * ladder) + 0.012 * fine;
  vec2 g = vec2(u * 132.0, y * 6.6);
  vec2 c = vec2(fract(g.x + mod(floor(g.y), 2.0) * 0.5) - 0.5, fract(g.y) - 0.5);
  float mesh = 0.042 * ss(0.12, 0.5, length(c * vec2(1.0, 1.05))) + 0.006 * kn;
  float arch = 0.024 * ss(0.0, 0.45, 1.0 - abs(fract(u * 88.0 + 0.5) - 0.5) * 2.0) + 0.010 * kn;

  float below = ss(${f(KNIT.ribEnd)}, ${f(KNIT.ribEnd + 0.02)}, t), side = ${f(KNIT.meshAngle)};
  float h = 0.014 * kn;
  float heel = ss(side - 0.01, side + 0.01, A) * below * (1.0 - ss(${f(KNIT.heelEnd)}, ${f(KNIT.heelEnd + 0.05)}, t + (A - 1.42) * 0.2));
  h = mix(h, 0.016 * plain(vec2(u * 220.0, y * 13.0 + wob)), heel);
  h = mix(h, mesh, (1.0 - ss(side - 0.01, side + 0.01, A + ss(6.0, 8.0, t) * 0.18)) * below * (1.0 - ss(${f(KNIT.meshEnd - 0.03)}, ${f(KNIT.meshEnd)}, t)));
  h = mix(h, arch, ss(${f(KNIT.meshEnd)}, ${f(KNIT.meshEnd + 0.02)}, t) * (1.0 - ss(${f(KNIT.archEnd)}, ${f(KNIT.archEnd + 0.02)}, t)));
  h = mix(h, mesh, (1.0 - ss(0.98, 1.0, A)) * ss(${f(KNIT.archEnd)}, ${f(KNIT.archEnd + 0.02)}, t) * (1.0 - ss(${f(KNIT.toeMeshEnd - 0.01)}, ${f(KNIT.toeMeshEnd + 0.01)}, t)));
  h = mix(h, rib, 1.0 - ss(${f(KNIT.ribEnd - 0.02)}, ${f(KNIT.ribEnd + 0.02)}, t));
  // the folded hem at the top
  h = mix(h, 0.028 + 0.022 * (1.0 - groove * 0.8) + 0.012 * plain(vec2(u * 176.0, y * 9.5)), 1.0 - ss(${f(KNIT.hem - 0.1)}, ${f(KNIT.hem - 0.04)}, y));
  h -= 0.03 * exp(-pow((y - ${f(KNIT.hem)}) / 0.05, 2.0));
  // the heel seam: small open holes along the diagonal, and the line down the edge of the mesh
  h -= exp(-pow((t - 5.25) / 0.045, 2.0)) * ss(1.40, 1.46, A) * (1.0 - ss(2.35, 2.5, A)) * 0.05 * (0.45 + 0.55 * ss(0.2, 0.7, abs(fract(u * 110.0) - 0.5) * 2.0));
  h -= 0.018 * exp(-pow((A - side) / 0.012, 2.0)) * ss(3.1, 3.2, t) * (1.0 - ss(6.5, 6.7, t));
  // the toe seam
  h += 0.03 * exp(-pow((t - ${f(KNIT.toeSeam)}) / 0.02, 2.0)) * (0.7 + 0.3 * sin(u * 6.2831853 * 110.0));
  h -= 0.03 * exp(-pow((t - ${f(KNIT.toeSeam + 0.05)}) / 0.02, 2.0));
  return h + 0.006 * noise(vec2(u * 900.0, y * 34.0)) + 0.012 * noise(vec2(u * 60.0, y * 3.0));
}
void main() {
  const float C = 24.0; // about how many cm it is round the sock
  float t = ringOf(w.y);
#if BUMPS == 1
  vec2 e = vec2(1.0 / SIZE);
  float dx = (H(w + vec2(e.x, 0.0)) - H(w - vec2(e.x, 0.0))) / (2.0 * e.x * C), dy = (H(w + vec2(0.0, e.y)) - H(w - vec2(0.0, e.y))) / (2.0 * e.y * LEN);
  float fade = 1.0 - ss(11.75, 12.0, t);
  gl_FragColor = vec4(normalize(vec3(-dx * fade, -dy * fade, 1.0)) * 0.5 + 0.5, 1.0);
#else
  float h = H(w), shut = 0.0;
  for (int i = 0; i < 8; i++) { float g = float(i) * 0.785398; shut += max(0.0, H(w + vec2(cos(g) / C, sin(g) / LEN) * 0.055) - h); }
  float light = mix(clamp(1.0 - shut / 8.0 * 15.0, 0.42, 1.0), 1.0, ss(11.8, 12.0, t));
  gl_FragColor = vec4(light * vec3(1.0, 0.995, 0.985), 1.0);
#endif
}`;

export interface Knit { bumps: THREE.Texture; shade: THREE.Texture; draw(): void; dispose(): void }

/** Call draw again if the browser ever takes the graphics card away and gives it back. */
export function makeKnit(renderer: THREE.WebGLRenderer, size: number): Knit {
  const marks = ringMarks();
  const [bumps, shade] = [1, 0].map(() => {
    const target = new THREE.WebGLRenderTarget(size, size, {
      generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, wrapS: THREE.RepeatWrapping, depthBuffer: false,
      anisotropy: Math.min(8, renderer.capabilities.getMaxAnisotropy()),
    });
    target.texture.channel = 1; // it has its own coordinates on the sock
    return target;
  });
  const draw = () => {
    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
    quad.frustumCulled = false;
    const scene = new THREE.Scene(), camera = new THREE.Camera();
    scene.add(quad);
    [shade, bumps].forEach((target, mode) => {
      const paint = new THREE.ShaderMaterial({
        uniforms: { K: { value: marks }, LEN: { value: sockShape().length } },
        defines: { BUMPS: mode, NK: marks.length, SIZE: size.toFixed(1) },
        vertexShader: "varying vec2 w; void main() { w = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }",
        fragmentShader: PATTERN,
      });
      quad.material = paint;
      renderer.setRenderTarget(target);
      renderer.render(scene, camera);
      renderer.setRenderTarget(null);
      paint.dispose();
    });
    quad.geometry.dispose();
  };
  draw();
  return { bumps: bumps.texture, shade: shade.texture, draw, dispose() { bumps.dispose(); shade.dispose(); } };
}
