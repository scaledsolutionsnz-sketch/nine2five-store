/*
  The shape of the crew sock, in centimetres. It is Wiremu's "Blank white crew sock" model,
  ring for ring. No three.js in here, so the canvas artwork and the 3D scene can both use it.

  X points to the toe, Y points up, Z is across the foot (the inside of the foot is +z).

  Wrap coordinates: u goes round the sock (0 front, 0.25 left view, 0.5 back and sole, 0.75
  right view) and s goes along it (0 cuff, 1 toe). Both are even in centimetres, so artwork is
  not stretched. The knit has its own coordinates: the angle round each ring from the front,
  and t, the number of the ring in the table below.
*/

/* Side profile. Each row is one ring: front x, y, back or sole x, y, half width, widest point (0 front, 1 back). */
const RINGS = [
  [10.7, 24.2, 0.1, 23.7, 4.75, 0.5],
  [9.95, 19, 0.95, 18.6, 4.2, 0.5],
  [9.35, 14.6, 1.55, 13.6, 3.65, 0.5],
  [9.35, 11.6, 1.3, 9.7, 3.45, 0.5],
  [9.95, 9.9, 0.45, 6.3, 3.4, 0.52],
  [10.8, 8.8, 0, 3.3, 3.35, 0.55],
  [11.8, 8.05, 1.1, 0.75, 3.3, 0.58],
  [13.1, 7.3, 4.4, 0.08, 3.35, 0.6],
  [15.3, 6.2, 9.6, 0.45, 3.65, 0.6],
  [18, 5.05, 15.2, 0.4, 4.2, 0.58],
  [20.9, 4.05, 20.2, 0.08, 4.65, 0.56],
  [22.9, 3.5, 22.9, 0.1, 4.6, 0.54],
];
const LAST = RINGS.length - 1;
const TIP = LAST + 1; // from the last ring to here is the rounded toe
const TOE_LENGTH = 3.7;
const TURN = Math.PI * 2;

export const RIBS = 44;
/** Where the knit changes, as ring numbers and angles from the front. The 3D fabric uses the same ones. */
export const KNIT = { hem: 1.1, ribEnd: 3.1, meshAngle: 1.41, heelEnd: 6.6, meshEnd: 8, archEnd: 9.1, toeMeshEnd: 10.66, toeSeam: 11.28 };

type V3 = [number, number, number];
const dist = (a: V3, b: V3) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const ease = (a: number, b: number, x: number) => {
  const t = Math.min(Math.max((x - a) / (b - a), 0), 1);
  return t * t * (3 - 2 * t);
};
const power = (x: number, p: number) => Math.sign(x) * Math.pow(Math.abs(x), p);

/** A smooth curve through the rings. */
function rowAt(t: number): number[] {
  const i = Math.min(LAST - 1, Math.floor(t)), f = t - i;
  const row = (k: number) => RINGS[Math.min(Math.max(k, 0), LAST)];
  const [p, q, r, s] = [row(i - 1), row(i), row(i + 1), row(i + 2)];
  return q.map((b, k) => 0.5 * (2 * b + (r[k] - p[k]) * f + (2 * p[k] - 5 * b + 4 * r[k] - s[k]) * f * f + (3 * b - p[k] - 3 * r[k] + s[k]) * f * f * f));
}

/** One ring of the sock. flat gives its plain outline, at gives the finished surface. */
function ring(t: number) {
  const past = Math.max(t - LAST, 0), close = Math.max(0, Math.cos((past * Math.PI) / 2));
  const [fx, fy, bx, by, half, m] = rowAt(Math.min(t, LAST));
  const k = past ? Math.pow(close, 0.8) : 1, w = past ? half * Math.pow(close, 0.72) : half;
  const foot = ease(5, 8, t);
  const L = Math.hypot(bx - fx, by - fy), ux = (fx - bx) / L, uy = (fy - by) / L;
  const cx = fx + (bx - fx) * m + TOE_LENGTH * Math.sin((past * Math.PI) / 2);
  const cy0 = fy + (by - fy) * m, cy = cy0 + (1.62 - cy0) * past * 0.6;
  const shift = 0.35 * foot * ease(7, LAST, t);

  const flat = (a: number): [number, number] => {
    const c = Math.cos(a), s = Math.sin(a);
    return [power(c, c > 0 ? 1 : 1 - 0.24 * foot) * (c > 0 ? m : 1 - m) * L * k, power(s, c > 0 ? 0.94 : 1 - 0.2 * foot) * w];
  };
  const ribs = (1 - ease(3, 3.25, t)) * ease(0.02, 0.25, t);
  const ankle = ease(3, 3.8, t) * (1 - ease(5.2, 6.8, t)), slack = (1 - ease(9, 11, t)) * ease(0.5, 1.5, t);
  const toes = t > LAST - 0.6 ? ease(LAST - 0.6, LAST + 0.35, t) * (1 - ease(LAST + 0.7, TIP, t)) : 0;
  const at = (a: number, inset: number): V3 => {
    let [p, q] = flat(a);
    const front = Math.pow(Math.max(0, Math.cos(a)), 1.5), r = Math.hypot(p, q) || 1;
    // the small natural shapes: ribs, ankle folds, soft toes and a rolled top edge
    let d = -inset + ribs * 0.03 * (Math.pow(Math.abs(Math.cos((a * RIBS) / 2)), 0.6) - 0.6);
    d += 0.045 * Math.sin(t * 6.1 + Math.sin(a * 2 + 0.6) * 0.9) * front * ankle;
    d += 0.035 * Math.sin(t * 4.1 + a * 3) * slack;
    d += 0.05 * Math.cos(q * 3.7) * front * toes;
    if (!inset && t < 0.05) d -= THICK * (1 - Math.sqrt(1 - Math.pow(1 - t / 0.05, 2)));
    p += (p / r) * d;
    q += (q / r) * d;
    return [cx + ux * p + q * 0.16 * past, cy + uy * p, q + shift];
  };
  return { flat, at };
}
/** How thick the fabric is at the top edge. */
export const THICK = 0.13;

/* Even spacing along the sock: a table from ring number to distance, and back. */
const along = (() => {
  const M = 1200, sum = [0], lines = [0.01, 1.57, 3.13];
  let before = lines.map((a) => ring(0).at(a, 0));
  for (let i = 1; i <= M; i++) {
    const r = ring((i / M) * TIP), now = lines.map((a) => r.at(a, 0));
    sum.push(sum[i - 1] + now.reduce((d, p, j) => d + dist(p, before[j]) / 3, 0));
    before = now;
  }
  const length = sum[M];
  const sOf = (t: number) => {
    const x = (Math.min(Math.max(t, 0), TIP) / TIP) * M, i = Math.min(Math.floor(x), M - 1);
    return (sum[i] + (sum[i + 1] - sum[i]) * (x - i)) / length;
  };
  const tOf = (s: number) => {
    const want = s * length;
    let a = 0, b = M;
    while (b - a > 1) { const mid = (a + b) >> 1; if (sum[mid] <= want) a = mid; else b = mid; }
    return ((a + Math.min((want - sum[a]) / (sum[b] - sum[a] || 1), 1)) / M) * TIP;
  };
  return { length, sOf, tOf };
})();

/** The s value of each ring, for the 3D fabric. */
export const ringMarks = (): number[] => Array.from({ length: TIP + 1 }, (_, t) => along.sOf(t));

export interface SockShape {
  rows: number;
  cols: number;
  points: V3[][]; // [row][col], cols + 1 per row
  angles: Float32Array[]; // the angle round the ring at each point, 0 at the front down to minus a full turn
  s: number[]; // 0 to 1 along the sock, per row
  length: number; // cm along the sock
  girth: number[]; // cm round the sock, per row
  sole: number[]; // cm along the heel and sole, per row, 0 at the bottom of the heel
  soleEnd: number; // cm from the heel to the tip of the toe
  /** Landmarks along the sock, as s values. */
  marks: { cuff: number; ribEnd: number; toe: number };
}

/** Builds the sock. inset makes the inside layer, and until stops it at a ring. */
export function buildSock(cols: number, rows: number, inset = 0, until = TIP): SockShape {
  const points: V3[][] = [], angles: Float32Array[] = [], girth: number[] = [], s: number[] = [], back: number[] = [0];
  const end = along.sOf(until), n = cols / 2, FINE = 240;
  for (let r = 0; r <= rows; r++) {
    s.push((r / rows) * end);
    const { flat, at } = ring(along.tOf(s[r]));
    // walk half the outline finely, then pick evenly spaced points and mirror them
    const len = [0];
    for (let i = 1, prev = flat(0); i <= FINE; i++) {
      const now = flat((i / FINE) * Math.PI);
      len.push(len[i - 1] + Math.hypot(now[0] - prev[0], now[1] - prev[1]));
      prev = now;
    }
    const half = len[FINE], turn = new Float32Array(cols + 1);
    for (let j = 0, k = 0; j <= n; j++) {
      const want = (j / n) * half;
      while (k < FINE - 1 && len[k + 1] < want) k++;
      const a = half < 1e-5 ? (j / n) * Math.PI : ((k + Math.min(Math.max((want - len[k]) / (len[k + 1] - len[k] || 1), 0), 1)) / FINE) * Math.PI;
      turn[j] = -a;
      turn[cols - j] = a - TURN;
    }
    angles.push(turn);
    points.push(Array.from(turn, (a) => at(a, inset)));
    girth.push(half * 2);
    if (r) back.push(back[r - 1] + dist(points[r][n], points[r - 1][n]));
  }
  const heelLow = back[Math.min(Math.round((along.sOf(6.45) / end) * rows), rows)];
  return {
    rows, cols, points, angles, s, girth, length: along.length,
    sole: back.map((v) => v - heelLow),
    soleEnd: back[rows] - heelLow,
    marks: { cuff: KNIT.hem / along.length, ribEnd: along.sOf(KNIT.ribEnd), toe: along.sOf(KNIT.toeSeam) },
  };
}

let cached: SockShape | null = null;
/** The light version, for measuring and for finding where the pointer is. */
export function sockShape(): SockShape {
  return (cached ??= buildSock(144, 216));
}

/** Where a spot on the knit lands on the wrap. The angle is 0 at the front and half a turn at the back. */
export function wrapAt(angle: number, t: number): { u: number; s: number } {
  const { angles, rows, cols } = sockShape();
  const s = along.sOf(t), row = angles[Math.round(s * rows)];
  let c = 1;
  while (c < cols / 2 && -row[c] < angle) c++;
  const span = row[c - 1] - row[c] || 1;
  return { u: (c - 1 + Math.min(Math.max((angle + row[c - 1]) / span, 0), 1)) / cols, s };
}

const SOLE_EDGE = 0.292; // how far round the sole colour reaches along the foot, as a u value
/** The front edge of the heel or sole colour, from the top down, then along the bottom to the back for the heel. */
export function patchEdge(part: "heel" | "sole"): Array<{ u: number; s: number }> {
  const N = 48, { ribEnd, meshAngle, heelEnd, toeSeam } = KNIT;
  const steps = Array.from({ length: N + 1 }, (_, i) => i / N);
  if (part === "sole") {
    const corner = wrapAt(meshAngle, heelEnd);
    return steps.map((k) => wrapAt(meshAngle, 6 + (toeSeam - 6) * k)).map(({ u, s }) => (s < corner.s ? { u, s } : { u: corner.u + (SOLE_EDGE - corner.u) * ease(corner.s, corner.s + 0.2, s), s }));
  }
  return [
    ...steps.map((k) => wrapAt(meshAngle, ribEnd + (heelEnd - ribEnd) * k)),
    ...steps.map((k) => meshAngle + (Math.PI - meshAngle) * k).map((a) => wrapAt(a, heelEnd - (a - meshAngle) * 0.2)),
  ];
}

/** Which part of the sock a spot is on. */
export function partAt(u: number, s: number, cuff = sockShape().marks.cuff): "body" | "cuff" | "heel" | "toe" | "sole" {
  const { toe } = sockShape().marks, x = Math.min(u, 1 - u);
  if (s < cuff) return "cuff";
  if (s >= toe) return "toe";
  for (const part of ["heel", "sole"] as const) {
    const edge = patchEdge(part);
    const shape = [...edge, { u: 0.51, s: edge[edge.length - 1].s }, { u: 0.51, s: edge[0].s }];
    let inside = false;
    shape.forEach((a, i) => {
      const b = shape[(i + 1) % shape.length];
      if (a.s > s !== b.s > s && x < a.u + ((s - a.s) / (b.s - a.s)) * (b.u - a.u)) inside = !inside;
    });
    if (inside) return part;
  }
  return "body";
}

/** How many cm one full unit of u and of s cover at a spot, so artwork is not stretched there. */
export function scaleAt(u: number, s: number): { cmPerU: number; cmPerS: number } {
  const { points, s: ss, girth, rows, cols } = sockShape();
  const r = Math.min(Math.max(Math.ceil(s * rows), 3), rows - 3);
  const c = Math.round((((u % 1) + 1) % 1) * cols);
  return { cmPerU: girth[r], cmPerS: dist(points[r + 3][c], points[r - 3][c]) / (ss[r + 3] - ss[r - 3]) };
}
