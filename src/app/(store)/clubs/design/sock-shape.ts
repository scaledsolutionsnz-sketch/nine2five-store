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

const TOE_START = { x: 21.9, top: 3.45, bottom: 0.12, w: 4.35, r: 3.4 };

function toeCap(): Section[] {
  // Rounds the toe off like the end of a capsule.
  const out: Section[] = [];
  const midEnd = 1.35;
  for (const deg of [18, 36, 52, 66, 78, 86, 90]) {
    const a = (deg * Math.PI) / 180;
    const k = Math.max(Math.cos(a), 0.002);
    const x = TOE_START.x + TOE_START.r * Math.sin(a);
    const mid0 = (TOE_START.top + TOE_START.bottom) / 2;
    const mid = mid0 + (midEnd - mid0) * Math.pow(Math.sin(a), 1.3);
    const h = ((TOE_START.top - TOE_START.bottom) / 2) * Math.pow(k, 0.92);
    out.push({ f: [x - 0.3 * k, mid + h], b: [x + 0.15 * k, mid - h], w: TOE_START.w * Math.pow(k, 0.56), nf: 2.2, nb: 2.4, taper: 0.1 });
  }
  return out;
}

/* Measured off photos of our own socks being worn: ribbed leg, slim ankle, low toe. */
const KEYS: Section[] = [
  { f: [9.2, 18.8], b: [-0.3, 18.8], w: 4.36, nf: 2, nb: 2, taper: 0 },
  { f: [9.16, 17.5], b: [-0.24, 17.4], w: 4.33, nf: 2, nb: 2, taper: 0 },
  { f: [8.98, 16.0], b: [0.02, 15.6], w: 4.16, nf: 2, nb: 2, taper: 0 },
  { f: [8.72, 14.5], b: [0.38, 13.6], w: 3.9, nf: 2, nb: 2, taper: 0 },
  { f: [8.5, 13.1], b: [0.7, 11.7], w: 3.64, nf: 2, nb: 2, taper: 0 },
  { f: [8.4, 11.95], b: [0.86, 10.0], w: 3.44, nf: 2, nb: 2, taper: 0.02 },
  { f: [8.52, 10.95], b: [0.76, 8.2], w: 3.32, nf: 2, nb: 2, taper: 0.05 },
  { f: [8.95, 9.95], b: [0.35, 6.2], w: 3.26, nf: 2, nb: 2.05, taper: 0.1 },
  { f: [9.6, 9.05], b: [-0.2, 4.0], w: 3.24, nf: 2, nb: 2.1, taper: 0.17 },
  { f: [10.35, 8.3], b: [-0.1, 1.9], w: 3.26, nf: 2, nb: 2.2, taper: 0.24 },
  { f: [11.15, 7.65], b: [1.2, 0.42], w: 3.32, nf: 2, nb: 2.35, taper: 0.3 },
  { f: [12.1, 7.0], b: [3.7, 0.0], w: 3.42, nf: 2, nb: 2.5, taper: 0.33 },
  { f: [13.3, 6.3], b: [7.0, 0.14], w: 3.62, nf: 2, nb: 2.6, taper: 0.33 },
  { f: [14.9, 5.55], b: [10.6, 0.42], w: 3.95, nf: 2, nb: 2.6, taper: 0.3 },
  { f: [16.8, 4.85], b: [14.1, 0.3], w: 4.42, nf: 2, nb: 2.7, taper: 0.25 },
  { f: [18.7, 4.25], b: [17.3, 0.0], w: 4.78, nf: 2, nb: 2.7, taper: 0.2 },
  { f: [20.5, 3.75], b: [20.1, 0.0], w: 4.68, nf: 2.05, nb: 2.6, taper: 0.15 },
  { f: [21.65, TOE_START.top], b: [TOE_START.x + 0.15, TOE_START.bottom], w: TOE_START.w, nf: 2.1, nb: 2.4, taper: 0.1 },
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
  const FINE = Math.max(360, cols * 2);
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

const bell = (d: number, w: number) => Math.exp(-(d * d) / (2 * w * w));
const ease = (a: number, b: number, x: number) => {
  const t = Math.min(Math.max((x - a) / (b - a), 0), 1);
  return t * t * (3 - 2 * t);
};

/**
  Turns the even tube into a left foot: the toes lean in to the big toe, the arch
  lifts on the inside, the ankle bones show and the fabric creases at the ankle.
  The inside of the foot is +z.
*/
function sculpt([x, y, z]: V3, u: number, s: number, w: number, p: number): V3 {
  const foot = ease(9, 0.5, y);
  const lean = ease(15.5, 25.4, x);
  const front = 0.5 + 0.5 * Math.cos(u * Math.PI * 2);
  let nz = z + foot * (0.8 * lean * lean + 0.12 * bell(x - 18, 2.4) - 0.3 * bell(x - 11.5, 3.4));
  // the outside edge rounds off towards the little toe
  if (z < 0) nz += foot * 1.15 * ease(19.4, 24.6, x) * (-z / Math.max(w, 1)) * ease(0, 0.4, w);
  const inner = Math.max(z / w, 0);
  const ny = y + 0.75 * inner * inner * bell(x - 11, 3) * ease(4.5, 0, y);
  // ankle bones
  const side = Math.pow(Math.abs(z) / Math.max(w, 0.5), 2);
  nz += Math.sign(z) * side * (z > 0 ? 0.42 * bell(x - 5.9, 1.35) * bell(y - 8.3, 1.4) : 0.38 * bell(x - 4.9, 1.3) * bell(y - 7.3, 1.35));
  // folds where the ankle bends, a little slack in the leg, and a cuff that is not quite level
  const d = Math.min(u, 1 - u); // 0 at the front, 0.5 at the back
  const side1 = u < 0.5 ? 1 : -1;
  let k = 0;
  for (const [at, slope, size, wide, reach, lean1] of FOLDS)
    k += size * bell(p - at - slope * d - lean1 * side1 * d - 0.05 * Math.sin(u * 23 + at * 9), wide) * ease(reach, reach * 0.35, d);
  k += 0.075 * Math.sin(u * 6.283 * 2 + s * 24) * Math.sin(s * 19 + 1) * ease(0.02, 0.12, s) * ease(0.62, 0.4, s);
  k += 0.05 * Math.sin(u * 6.283 * 3 + 1.1 + s * 9) * ease(0.5, 0.05, s);
  const rim = ease(1.6, 0, p) * (0.13 * Math.cos(u * 6.283 - 0.5) + 0.06 * Math.sin(u * 6.283 * 3 + 0.9));
  return [x + k * front, ny + k * front * 0.45 + rim, nz + (k * z) / Math.max(w, 1)];
}

/* Folds across the front of the ankle: where, how much they drop towards the back, height in cm, width, how far round, lean. */
const FOLDS = [
  [6.35, 1.2, 0.055, 0.2, 0.3, 0.5],
  [6.85, 1.8, -0.065, 0.19, 0.32, 0.3],
  [7.35, 2.6, 0.085, 0.21, 0.34, -0.4],
  [7.9, 3, -0.06, 0.2, 0.3, 0.2],
  [8.5, 2.6, 0.05, 0.24, 0.28, 0.5],
] as const;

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
  marks: { cuff: number; ribEnd: number; heelMid: number; heelEnd: number; toe: number };
}

function build(cols: number, PER_KEY: number): SockShape {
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
  for (let r = 0; r <= rows; r++) {
    const w = sectionAt(r / PER_KEY).w;
    points[r] = points[r].map((at, c) => sculpt(at, c / cols, s[r], w, r / PER_KEY));
  }
  const atKey = (k: number) => s[Math.round(k * PER_KEY)];
  const heelLow = back[Math.round(9.6 * PER_KEY)];
  return {
    rows, cols, points, s, length, girth,
    sole: back.map((v) => v - heelLow),
    soleEnd: back[rows] - heelLow,
    marks: { cuff: atKey(1.22), ribEnd: atKey(6.75), heelMid: atKey(8.7), heelEnd: atKey(11.2), toe: atKey(16.2) },
  };
}

let cached: SockShape | null = null;
/** The light version, for measuring and for finding where the pointer is. */
export function sockShape(): SockShape {
  return (cached ??= build(144, 9));
}
/** The fine version that gets drawn. The columns line up with the ribs. */
export const fineShape = (cols: number) => build(cols, 12);

export const RIBS = 44;
/** How far round from the back the sole colour and the heel patch reach. */
export const SOLE_REACH = 0.21;
export const HEEL_REACH = 0.262;

/** How many cm one full unit of u and of s cover at a spot, so artwork is not stretched there. */
export function scaleAt(u: number, s: number): { cmPerU: number; cmPerS: number } {
  const { points, s: ss, girth, rows, cols } = sockShape();
  let r = ss.findIndex((v) => v >= s);
  r = Math.min(Math.max(r, 3), rows - 3);
  const c = Math.round((((u % 1) + 1) % 1) * cols);
  return { cmPerU: girth[r], cmPerS: dist(points[r + 3][c], points[r - 3][c]) / (ss[r + 3] - ss[r - 3]) };
}
