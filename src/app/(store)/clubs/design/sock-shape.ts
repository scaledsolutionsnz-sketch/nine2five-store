/*
  The shape of the crew sock, in centimetres. No three.js in here, so the canvas
  artwork and the 3D scene can both use it.

  X points to the toe, Y points up, Z is across the foot. The sock is a stack of
  cross sections. Each one joins a point on the front (shin, instep, top of foot)
  to a point on the back (calf, heel, sole).

  Wrap coordinates: u goes round the sock (0 front, 0.25 left view, 0.5 back and
  sole, 0.75 right view), s goes along it (0 cuff, 1 toe).
*/

type Pt = [number, number];
interface Section {
  f: Pt; // front point
  b: Pt; // back point
  w: number; // half width across Z
  nf: number; // squareness of the front half (2 is an ellipse)
  nb: number; // squareness of the back half
  taper: number; // how much narrower the front is than the back
}

const TOE_START = { x: 22.1, top: 4.12, bottom: 0.1, w: 4.3, r: 3.15 };

function toeCap(): Section[] {
  // Rounds the toe off like the end of a capsule.
  const out: Section[] = [];
  const midEnd = 1.45;
  for (const deg of [18, 36, 52, 66, 78, 86, 90]) {
    const a = (deg * Math.PI) / 180;
    const k = Math.max(Math.cos(a), 0.002);
    const x = TOE_START.x + TOE_START.r * Math.sin(a);
    const mid0 = (TOE_START.top + TOE_START.bottom) / 2;
    const mid = mid0 + (midEnd - mid0) * Math.pow(Math.sin(a), 1.3);
    const h = ((TOE_START.top - TOE_START.bottom) / 2) * k;
    out.push({ f: [x - 0.25 * k, mid + h], b: [x + 0.15 * k, mid - h], w: TOE_START.w * Math.pow(k, 0.86), nf: 2.1, nb: 2.3, taper: 0.1 });
  }
  return out;
}

const KEYS: Section[] = [
  { f: [9.6, 25.6], b: [-0.9, 25.6], w: 4.75, nf: 2, nb: 2, taper: 0 },
  { f: [9.55, 23.6], b: [-0.85, 23.6], w: 4.75, nf: 2, nb: 2, taper: 0 },
  { f: [9.35, 20.6], b: [-0.6, 20.6], w: 4.55, nf: 2, nb: 2, taper: 0 },
  { f: [9.0, 17.6], b: [-0.1, 17.4], w: 4.2, nf: 2, nb: 2, taper: 0 },
  { f: [8.65, 14.9], b: [0.45, 14.2], w: 3.8, nf: 2, nb: 2, taper: 0 },
  { f: [8.55, 12.9], b: [0.75, 11.2], w: 3.5, nf: 2, nb: 2, taper: 0.02 },
  { f: [8.75, 11.5], b: [0.6, 8.6], w: 3.35, nf: 2, nb: 2, taper: 0.05 },
  { f: [9.15, 10.45], b: [0.1, 6.2], w: 3.3, nf: 2, nb: 2.05, taper: 0.1 },
  { f: [9.7, 9.65], b: [-0.32, 4.0], w: 3.3, nf: 2, nb: 2.1, taper: 0.16 },
  { f: [10.35, 8.95], b: [-0.12, 1.85], w: 3.32, nf: 2, nb: 2.2, taper: 0.22 },
  { f: [11.1, 8.35], b: [1.25, 0.4], w: 3.38, nf: 2, nb: 2.35, taper: 0.27 },
  { f: [12.0, 7.75], b: [3.7, 0.0], w: 3.48, nf: 2, nb: 2.5, taper: 0.3 },
  { f: [13.2, 7.1], b: [7.0, 0.12], w: 3.65, nf: 2, nb: 2.6, taper: 0.3 },
  { f: [14.8, 6.4], b: [10.6, 0.38], w: 3.95, nf: 2, nb: 2.6, taper: 0.28 },
  { f: [16.7, 5.7], b: [14.1, 0.28], w: 4.4, nf: 2, nb: 2.7, taper: 0.24 },
  { f: [18.6, 5.05], b: [17.3, 0.0], w: 4.72, nf: 2, nb: 2.7, taper: 0.2 },
  { f: [20.5, 4.5], b: [20.1, 0.0], w: 4.62, nf: 2.05, nb: 2.6, taper: 0.15 },
  { f: [21.85, TOE_START.top], b: [TOE_START.x + 0.15, TOE_START.bottom], w: TOE_START.w, nf: 2.1, nb: 2.4, taper: 0.1 },
  ...toeCap(),
];

/* Smooth curves through the keys, allowing for the uneven gaps between them. */
const KNOTS: number[] = [0];
for (let i = 1; i < KEYS.length; i++) {
  const p = KEYS[i - 1], q = KEYS[i];
  KNOTS.push(KNOTS[i - 1] + (Math.hypot(q.f[0] - p.f[0], q.f[1] - p.f[1]) + Math.hypot(q.b[0] - p.b[0], q.b[1] - p.b[1])) / 2 + Math.abs(q.w - p.w) * 0.5);
}

function sectionAt(p: number): Section {
  const last = KEYS.length - 1;
  const i = Math.min(Math.floor(p), last - 1);
  const t = p - i;
  const h = KNOTS[i + 1] - KNOTS[i];
  const t2 = t * t, t3 = t2 * t;
  const mix = (get: (s: Section) => number) => {
    const slope = (k: number) => {
      const lo = Math.max(k - 1, 0), hi = Math.min(k + 1, last);
      if (lo === k || hi === k) return (get(KEYS[hi]) - get(KEYS[lo])) / (KNOTS[hi] - KNOTS[lo]);
      const d0 = KNOTS[k] - KNOTS[lo], d1 = KNOTS[hi] - KNOTS[k];
      const m0 = (get(KEYS[k]) - get(KEYS[lo])) / d0, m1 = (get(KEYS[hi]) - get(KEYS[k])) / d1;
      return (m0 * d1 + m1 * d0) / (d0 + d1);
    };
    return (2 * t3 - 3 * t2 + 1) * get(KEYS[i]) + (t3 - 2 * t2 + t) * h * slope(i) + (3 * t2 - 2 * t3) * get(KEYS[i + 1]) + (t3 - t2) * h * slope(i + 1);
  };
  return {
    f: [mix((s) => s.f[0]), mix((s) => s.f[1])],
    b: [mix((s) => s.b[0]), mix((s) => s.b[1])],
    w: Math.max(mix((s) => s.w), 0.004),
    nf: mix((s) => s.nf),
    nb: mix((s) => s.nb),
    taper: mix((s) => s.taper),
  };
}

type V3 = [number, number, number];
const dist = (a: V3, b: V3) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

/** One ring of points, evenly spaced round the sock from the front. */
function ring(sec: Section, cols: number): { pts: V3[]; girth: number } {
  const cx = (sec.f[0] + sec.b[0]) / 2;
  const cy = (sec.f[1] + sec.b[1]) / 2;
  const hx = (sec.f[0] - sec.b[0]) / 2;
  const hy = (sec.f[1] - sec.b[1]) / 2;
  const at = (th: number): V3 => {
    const c = Math.cos(th);
    const n = c >= 0 ? sec.nf : sec.nb;
    const a = Math.sign(c) * Math.pow(Math.abs(c), 2 / n);
    const z = Math.pow(Math.abs(Math.sin(th)), 2 / n) * sec.w * (1 - sec.taper * Math.pow((a + 1) / 2, 1.4));
    return [cx + hx * a, cy + hy * a, -z];
  };
  // Walk half the ring finely, then pick evenly spaced points and mirror them.
  const FINE = 360;
  const fine: V3[] = [];
  const len: number[] = [0];
  for (let i = 0; i <= FINE; i++) {
    fine.push(at((i / FINE) * Math.PI));
    if (i) len.push(len[i - 1] + dist(fine[i], fine[i - 1]));
  }
  const half = len[FINE];
  const n = cols / 2;
  const side: V3[] = [];
  let k = 0;
  for (let j = 0; j <= n; j++) {
    const want = (j / n) * half;
    while (k < FINE - 1 && len[k + 1] < want) k++;
    const span = len[k + 1] - len[k] || 1;
    const t = Math.min(Math.max((want - len[k]) / span, 0), 1);
    side.push([0, 1, 2].map((q) => fine[k][q] + (fine[k + 1][q] - fine[k][q]) * t) as V3);
  }
  const pts: V3[] = [...side];
  for (let j = n - 1; j >= 0; j--) pts.push([side[j][0], side[j][1], -side[j][2]]);
  return { pts, girth: half * 2 };
}

export interface SockShape {
  rows: number;
  cols: number;
  points: V3[][]; // [row][col], cols + 1 per row
  s: number[]; // 0 to 1 along the sock, per row
  length: number; // cm along the sock
  girth: number[]; // cm round the sock, per row
  sole: number[]; // cm along the heel and sole, per row, 0 at the bottom of the heel
  soleEnd: number; // cm from the heel to the tip of the toe
  /** Landmarks along the sock, as s values. */
  marks: { cuff: number; ribEnd: number; heelTop: number; heelMid: number; heelEnd: number; toe: number };
}

const PER_KEY = 9;

function build(cols: number): SockShape {
  const last = KEYS.length - 1;
  const rows = last * PER_KEY;
  const points: V3[][] = [];
  const girth: number[] = [];
  const along: number[] = [0];
  const back: number[] = [0];
  for (let r = 0; r <= rows; r++) {
    const { pts, girth: g } = ring(sectionAt(r / PER_KEY), cols);
    points.push(pts);
    girth.push(g);
    if (r) {
      const step = [0, 0.25, 0.5, 0.75].reduce((sum, u) => sum + dist(points[r][u * cols], points[r - 1][u * cols]), 0) / 4;
      along.push(along[r - 1] + step);
      back.push(back[r - 1] + dist(points[r][cols / 2], points[r - 1][cols / 2]));
    }
  }
  const length = along[rows];
  const s = along.map((v) => v / length);
  const atKey = (k: number) => s[Math.round(k * PER_KEY)];
  const heelLow = back[Math.round(9.6 * PER_KEY)];
  return {
    rows, cols, points, s, length, girth,
    sole: back.map((v) => v - heelLow),
    soleEnd: back[rows] - heelLow,
    marks: { cuff: atKey(1.22), ribEnd: atKey(5.4), heelTop: atKey(6.1), heelMid: atKey(8.7), heelEnd: atKey(11.2), toe: atKey(16.2) },
  };
}

let cached: SockShape | null = null;
export function sockShape(): SockShape {
  return (cached ??= build(144));
}

/** How many cm one full unit of u and of s cover at a spot, so artwork is not stretched there. */
export function scaleAt(u: number, s: number): { cmPerU: number; cmPerS: number } {
  const { points, s: ss, girth, rows, cols } = sockShape();
  let r = ss.findIndex((v) => v >= s);
  r = Math.min(Math.max(r, 3), rows - 3);
  const c = Math.round((((u % 1) + 1) % 1) * cols);
  return { cmPerU: girth[r], cmPerS: dist(points[r + 3][c], points[r - 3][c]) / (ss[r + 3] - ss[r - 3]) };
}
