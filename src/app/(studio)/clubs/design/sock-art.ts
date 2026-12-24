/*
  All the 2D artwork: the wrap that goes round the sock, the grip mould for the
  sole, and the flat template sheet for the factory.
*/
import type { Order, Packaging, SizeId } from "./order";
import { patchEdge, scaleAt, sockShape } from "./sock-shape";

/* ───────────────────────── design data ───────────────────────── */

export type PatternId =
  | "nine2five" | "dots" | "rings" | "koru" | "hexagons" | "diamonds" | "triangles" | "stars" | "crosses" | "bars" | "chevrons" | "waves" | "lines" | "none";
export const PATTERNS: Array<{ id: PatternId; label: string }> = [
  { id: "nine2five", label: "Nine2Five" },
  { id: "dots", label: "Dots" },
  { id: "rings", label: "Rings" },
  { id: "koru", label: "Koru" },
  { id: "hexagons", label: "Hexagons" },
  { id: "diamonds", label: "Diamonds" },
  { id: "triangles", label: "Triangles" },
  { id: "stars", label: "Stars" },
  { id: "crosses", label: "Crosses" },
  { id: "bars", label: "Bars" },
  { id: "chevrons", label: "Chevrons" },
  { id: "waves", label: "Waves" },
  { id: "lines", label: "Lines" },
  { id: "none", label: "No grip" },
];

export const PARTS = [
  { key: "body", label: "Leg and foot" },
  { key: "cuff", label: "Cuff" },
  { key: "heel", label: "Heel" },
  { key: "toe", label: "Toe" },
  { key: "sole", label: "Sole" },
] as const;
export type PartKey = (typeof PARTS)[number]["key"];

/** How far down the cuff colour goes on a deep cuff, in cm. */
const DEEP_CUFF = 3.4;
export const cuffEnd = (deep: boolean) => (deep ? DEEP_CUFF / sockShape().length : sockShape().marks.cuff);

/** The ways artwork can go on a sock. */
export const LAYOUTS = [
  { id: "spot", label: "One spot", note: "A crest, sponsor or name, placed where you want it." },
  { id: "band", label: "Around the leg", note: "Repeats in a band all the way round." },
  { id: "repeat", label: "All over", note: "Repeats as a pattern over the sock." },
  { id: "full", label: "Full design", note: "One big artwork wrapped round the whole sock." },
] as const;
export type Layout = (typeof LAYOUTS)[number]["id"];

export const COVERS = [
  { id: "full", label: "Whole sole" },
  { id: "pads", label: "Heel and ball" },
  { id: "ball", label: "Ball only" },
] as const;
export const ART_LAYOUTS = [
  { id: "centre", label: "In the middle" },
  { id: "repeat", label: "Repeated" },
  { id: "fill", label: "One big design" },
] as const;

/** A team's own grip artwork, turned into a one colour shape. */
export interface GripArt {
  file: File;
  img: HTMLImageElement;
  mask: HTMLCanvasElement; // white shape on clear, trimmed to its edges
  invert: boolean;
  layout: (typeof ART_LAYOUTS)[number]["id"];
  size: number; // percent
  rotate: number; // degrees
}

export interface Grip {
  pattern: PatternId;
  size: number; // percent, and the same for the next two
  spacing: number;
  weight: number;
  angle: number; // degrees
  cover: (typeof COVERS)[number]["id"];
  colour: string;
  text: [string, string];
  textSize: number; // percent
  gap: number; // room round the middle, percent
  textColour: string | null; // null means the same as the grip
  art: GripArt | null;
}

export const PATCH_SHAPES = [
  { id: "cut", label: "Cut to logo" },
  { id: "square", label: "Square" },
  { id: "circle", label: "Circle" },
  { id: "shield", label: "Shield" },
] as const;
export const METHODS = [
  { id: "stitched", label: "Stitched in", note: "Knitted into the sock itself. Best for bold shapes, because fine detail softens in the knit." },
  { id: "patch", label: "Embroidered patch", note: "Sewn on top of the sock, slightly raised. Best for crests and small detail." },
] as const;

/** One thing on the sock: a customer's own image, a piece of our artwork, or words. */
export interface Picture {
  id: string;
  name: string;
  file: File | null; // the customer's own file
  source: string | null; // or a piece of our artwork
  text: string | null; // or words they typed
  img: HTMLImageElement | null; // null for words
  art: HTMLCanvasElement; // a working copy, never huge
  cleared: boolean | null; // has the plain background been taken out? null when there is none
  ink: string | null; // one colour artwork can be any colour
  ratio: number; // height / width
  u: number; // round the sock, 0 to 1
  s: number; // down the sock, 0 to 1
  width: number; // cm
  rotate: number; // degrees
  both: boolean; // repeat it on the other side
  flip: boolean; // the one on the other side is a mirror image
  layout: Layout;
  gap: number; // cm between copies, when it repeats
  stagger: boolean; // every second row moves across by half
  over: boolean; // covers the heel, toe and sole too
  method: (typeof METHODS)[number]["id"];
  patch: { shape: (typeof PATCH_SHAPES)[number]["id"]; fill: string; edge: string };
}

export interface Design {
  colours: Record<PartKey, string>;
  deepCuff: boolean; // the cuff colour goes further down
  grip: Grip;
  pictures: Picture[];
  club: { main: string; second: string }; // the club's two colours
  style: string | null; // the quick style it started from
  base: string | null; // or the sock of ours it started from
  packaging: Packaging;
  size: { id: SizeId; show: boolean; colour: string | null }; // null picks black or white to suit
}

/** Black or white, whichever shows up on this colour. */
export function inkOn(hex: string): string {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  return r * 0.299 + g * 0.587 + b * 0.114 > 140 ? "#111111" : "#ffffff";
}
export const sizeInk = (d: Design) => d.size.colour ?? inkOn(d.colours.body);

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(w));
  c.height = Math.max(1, Math.round(h));
  const ctx = c.getContext("2d", { willReadFrequently: c.width * c.height < 40000 })!;
  ctx.imageSmoothingQuality = "high";
  return [c, ctx];
}

/** A copy of an image no bigger than this, so sliders stay quick with huge files. */
export function workingCopy(img: HTMLImageElement, max = 1100): HTMLCanvasElement {
  const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
  const [c, ctx] = makeCanvas(img.naturalWidth * k, img.naturalHeight * k);
  ctx.drawImage(img, 0, 0, c.width, c.height);
  return c;
}

/**
  Takes out a plain background, working in from the edges so the same colour inside the
  logo stays. Gives null when the picture has no plain background.
*/
export function clearBackground(src: HTMLCanvasElement): HTMLCanvasElement | null {
  const w = src.width, h = src.height;
  const [c, ctx] = makeCanvas(w, h);
  ctx.drawImage(src, 0, 0);
  const px = ctx.getImageData(0, 0, w, h), d = px.data;
  const corners = [0, w - 1, (h - 1) * w, h * w - 1];
  const [r, g, b] = [0, 1, 2].map((k) => corners.reduce((sum, i) => sum + d[i * 4 + k], 0) / 4);
  const off = (i: number) => Math.hypot(d[i * 4] - r, d[i * 4 + 1] - g, d[i * 4 + 2] - b);
  if (corners.some((i) => d[i * 4 + 3] < 250 || off(i) > 24)) return null;
  const NEAR = 40, FAR = 110;
  const seen = new Uint8Array(w * h);
  const todo: number[] = [];
  const visit = (i: number) => { if (!seen[i]) { seen[i] = 1; todo.push(i); } };
  for (let x = 0; x < w; x++) { visit(x); visit((h - 1) * w + x); }
  for (let y = 0; y < h; y++) { visit(y * w); visit(y * w + w - 1); }
  while (todo.length) {
    const i = todo.pop()!, far = off(i);
    if (far > FAR) continue;
    d[i * 4 + 3] = far <= NEAR ? 0 : ((far - NEAR) / (FAR - NEAR)) * 255; // soft edges fade out
    if (far > NEAR) continue;
    const x = i % w;
    if (x) visit(i - 1);
    if (x < w - 1) visit(i + 1);
    if (i >= w) visit(i - w);
    if (i < w * (h - 1)) visit(i + w);
  }
  let left = 0;
  for (let i = 3; i < d.length; i += 4) if (d[i] > 128) left++;
  if (left < w * h * 0.004) return null; // nothing would be left to see
  ctx.putImageData(px, 0, 0);
  return c;
}

/** An image ready for the sock. A full design keeps more detail because it covers so much. */
export function readyArt(img: HTMLImageElement, layout: Layout, cleared: boolean | null): HTMLCanvasElement {
  const art = workingCopy(img, layout === "full" ? 2200 : 1100);
  return (cleared && clearBackground(art)) || art;
}

/** Words as a picture, trimmed to the letters. */
export function textArt(text: string, font: string): HTMLCanvasElement {
  const SIZE = 170, face = `800 ${SIZE}px ${font}`;
  const [, probe] = makeCanvas(1, 1);
  probe.font = face;
  const m = probe.measureText(text.trim() || " ");
  const [c, ctx] = makeCanvas(m.actualBoundingBoxLeft + m.actualBoundingBoxRight + 4, m.actualBoundingBoxAscent + m.actualBoundingBoxDescent + 4);
  ctx.font = face;
  ctx.fillText(text.trim(), m.actualBoundingBoxLeft + 2, m.actualBoundingBoxAscent + 2);
  return c;
}

/** Fills the shape of a picture with one colour. */
function tint(shape: CanvasImageSource & { width: number; height: number }, colour: string): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(shape.width, shape.height);
  ctx.drawImage(shape, 0, 0);
  ctx.globalCompositeOperation = "source-in";
  ctx.fillStyle = colour;
  ctx.fillRect(0, 0, c.width, c.height);
  return c;
}

/**
  Turns any picture into the one colour shape a rubber grip needs. A picture with a
  clear background keeps its shape. Otherwise whatever differs from the background is kept.
  Gives null when there is nothing to see.
*/
export function gripMask(img: HTMLImageElement, invert: boolean): HTMLCanvasElement | null {
  const src = workingCopy(img, 700);
  const w = src.width, h = src.height;
  const px = src.getContext("2d")!.getImageData(0, 0, w, h);
  const d = px.data;
  let clear = 0, white = 0;
  const isWhite = (i: number) => Math.min(d[i], d[i + 1], d[i + 2]) > 205;
  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] < 60) clear++;
    else if (isWhite(i)) white++;
  }
  const solid = w * h - clear;
  const hasClear = clear > w * h * 0.02;
  // white lettering inside a coloured crest becomes a gap, but an all white logo stays solid
  const cutWhite = hasClear && white > solid * 0.01 && white < solid * 0.75;
  const corners = [0, w - 1, (h - 1) * w, h * w - 1].map((i) => [d[i * 4], d[i * 4 + 1], d[i * 4 + 2]]);
  const bg = [0, 1, 2].map((k) => corners.reduce((sum, c) => sum + c[k], 0) / 4);
  let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let i = 0, p = 0; i < d.length; i += 4, p++) {
    let a = hasClear ? (cutWhite && isWhite(i) ? 0 : d[i + 3]) : Math.min(Math.max((Math.hypot(d[i] - bg[0], d[i + 1] - bg[1], d[i + 2] - bg[2]) - 45) * 4, 0), 255);
    if (invert) a = 255 - a;
    d[i] = d[i + 1] = d[i + 2] = 255;
    d[i + 3] = a;
    if (a > 110) {
      const x = p % w, y = (p / w) | 0;
      if (x < x0) x0 = x;
      if (x > x1) x1 = x;
      if (y < y0) y0 = y;
      if (y > y1) y1 = y;
    }
  }
  if (x1 - x0 < 2 || y1 - y0 < 2) return null;
  const [all, ctx] = makeCanvas(w, h);
  ctx.putImageData(px, 0, 0);
  const [out, octx] = makeCanvas(x1 - x0 + 1, y1 - y0 + 1);
  octx.drawImage(all, -x0, -y0);
  return out;
}

/* ───────────────────────── the grip mould ───────────────────────── */

/*
  One koru, traced from the Nine2Five mould artwork (the average of 79 copies of
  it). Centred on 0,0, about 52 x 46 template units.
*/
const KORU =
  "M-4.1 -23.05c-8.9 1.5 -13.3 4 -17.5 9.9c-8.9 12.4 -3.3 30.8 10.7 35.1c3 1 8 1.4 10.5 1c11.5 -2.2 17 -15.5 8.7 -21c-1 -0.7 -1.4 -0.4 -1.6 1.5c-0.7 4.7 -3.6 7 -8 6.6c-7.9 -0.8 -11.5 -7.9 -7.8 -15.3c1.9 -3.7 6 -6 10.1 -5.7c7.5 0.7 14.9 4.6 18.1 9.6c2.8 4.3 3.3 10.8 1.3 17.5c-0.8 2.7 -0.6 3.3 0.7 1.7c5.3 -7.3 6.2 -18.4 2.1 -27.1c-2 -4.1 -6.3 -8.7 -9.8 -10.5c-3.5 -1.8 -5.7 -2.3 -12.9 -3.2c-1.3 -0.2 -3.7 -0.2 -4.6 -0.1Z";

/*
  Where each koru sits on the mould, measured off the same artwork: [x, y, scale].
  Toe at the left. Origin is the middle of the mould.
*/
const MID = { x: 554.5, y: 861 };
const PITCH = { x: 51.8, y: 45.8 };
type Stamp = { x: number; y: number; k: number };
const MOULD: Stamp[] = (() => {
  const out: Stamp[] = [];
  const add = (x: number, y: number, k = 0.985) => out.push({ x: x - MID.x, y: y - MID.y, k });
  for (let c = 0; c < 11; c++)
    for (let r = 0; r < 8; r++) add(295.5 + c * PITCH.x, 700.5 + r * PITCH.y);
  for (let r = 0; r < 7; r++) {
    add(244, 726.5 + r * PITCH.y);
    add(865.5, 729.5 + r * PITCH.y);
  }
  for (let r = 0; r < 5; r++) {
    add(191.5, 772.5 + r * PITCH.y);
    add(917.5, 777.5 + r * PITCH.y);
  }
  // the smaller ones that round off the toe and heel ends
  add(200, 730, 0.61); add(152, 800, 0.61); add(148, 843, 0.83); add(148, 888, 0.83); add(153, 928, 0.61); add(202, 992, 0.61);
  add(912, 737, 0.61); add(955, 805, 0.63); add(961, 848, 0.83); add(961, 892, 0.83); add(952, 931, 0.61); add(905, 995, 0.61);
  return out;
})();

/** Mould artwork size in template units, with a clear margin round it. */
export const GRIP_UNITS = { w: 920, h: 431.25 };
const PILL = { w: 884, h: 392 };
const TEXT_BOX = { w: 246, h: 84 };

function pill(ctx: CanvasRenderingContext2D, grow = 0) {
  const w = PILL.w + grow, h = PILL.h + grow, r = h / 2;
  ctx.moveTo(-w / 2 + r, -h / 2);
  ctx.arcTo(w / 2, -h / 2, w / 2, h / 2, r);
  ctx.arcTo(w / 2, h / 2, -w / 2, h / 2, r);
  ctx.arcTo(-w / 2, h / 2, -w / 2, -h / 2, r);
  ctx.arcTo(-w / 2, -h / 2, w / 2, -h / 2, r);
  ctx.closePath();
}
function inPill(x: number, y: number, pad: number) {
  const r = PILL.h / 2;
  const dx = Math.max(Math.abs(x) - (PILL.w / 2 - r), 0);
  return Math.hypot(dx, y) <= r - pad;
}
/** The stretches of the sole that get grip, toe at the left. */
const COVER_SPANS: Record<Grip["cover"], Array<[number, number]>> = {
  full: [[-PILL.w, PILL.w]],
  pads: [[-PILL.w, -92], [186, PILL.w]],
  ball: [[-PILL.w, -62]],
};

const polygon = (ctx: CanvasRenderingContext2D, n: number, r: number, turn = 0, inner = 1) => {
  const m = inner === 1 ? n : n * 2;
  ctx.beginPath();
  for (let i = 0; i < m; i++) {
    const a = (i / m) * Math.PI * 2 + turn, k = i % 2 && inner !== 1 ? r * inner : r;
    ctx.lineTo(Math.cos(a) * k, Math.sin(a) * k);
  }
  ctx.closePath();
  ctx.fill();
};
const bar = (ctx: CanvasRenderingContext2D, w: number, h: number) => {
  ctx.lineCap = "round";
  ctx.lineWidth = Math.min(w, h);
  const x = Math.max(w - h, 0) / 2, y = Math.max(h - w, 0) / 2;
  ctx.beginPath();
  ctx.moveTo(-x, -y);
  ctx.lineTo(x, y);
  ctx.stroke();
};

/* Room round the text or centre art at 100 percent, the same as the gap between two hexagons. */
const GAP = 8;
/** How much of a shape has to be left for it to be worth cutting. Less than this is a sliver that would peel off. */
const WORTH_KEEPING = 0.42;

/** The area the pattern stays out of. Drawn at two dots to a template unit. */
class KeepOut {
  readonly canvas: HTMLCanvasElement;
  private small: Uint8ClampedArray;
  private w: number;
  private h: number;
  constructor(paint: (ctx: CanvasRenderingContext2D) => void) {
    const [c, ctx] = makeCanvas(GRIP_UNITS.w * 2, GRIP_UNITS.h * 2);
    ctx.setTransform(2, 0, 0, 2, c.width / 2, c.height / 2);
    paint(ctx);
    const [s, sctx] = makeCanvas(GRIP_UNITS.w / 3, GRIP_UNITS.h / 3); // a small copy is plenty for measuring
    sctx.drawImage(c, 0, 0, s.width, s.height);
    this.canvas = c;
    this.w = s.width;
    this.h = s.height;
    this.small = sctx.getImageData(0, 0, s.width, s.height).data;
  }
  /** How much of a round spot is clear, 0 to 1. */
  clear(x: number, y: number, r: number): number {
    let free = 0, all = 0;
    for (const [ring, n] of [[0, 1], [0.5, 6], [0.9, 12]])
      for (let i = 0; i < n; i++, all++) {
        const a = (i / n) * Math.PI * 2;
        const px = Math.round((x + Math.cos(a) * r * ring) / 3 + this.w / 2), py = Math.round((y + Math.sin(a) * r * ring) / 3 + this.h / 2);
        if (px < 0 || py < 0 || px >= this.w || py >= this.h || this.small[(py * this.w + px) * 4 + 3] < 128) free++;
      }
    return free / all;
  }
}

/** Draws the mould centred on 0,0 in template units, toe at the left. */
function drawMould(ctx: CanvasRenderingContext2D, g: Grip, colour: string, textColour: string, font: string) {
  const { art } = g;

  /* one big design has the sole to itself */
  if (art?.layout === "fill") {
    const { width: w, height: h } = art.mask;
    const a = (art.rotate * Math.PI) / 180;
    const bw = Math.abs(w * Math.cos(a)) + Math.abs(h * Math.sin(a)), bh = Math.abs(w * Math.sin(a)) + Math.abs(h * Math.cos(a));
    const k = Math.min((PILL.w * 0.9) / bw, (PILL.h * 0.86) / bh) * (art.size / 100);
    ctx.save();
    ctx.beginPath();
    pill(ctx);
    ctx.clip();
    ctx.rotate(a);
    ctx.drawImage(tint(art.mask, colour), (-w * k) / 2, (-h * k) / 2, w * k, h * k);
    ctx.restore();
    return;
  }

  /* the middle first, so the pattern knows how much room to leave */
  let box = { w: 0, h: 0 };
  let keepOut: KeepOut | null = null;
  const room = (GAP * g.gap) / 100;
  const bare = g.pattern === "none";
  const lines = bare ? [] : g.text.map((t) => t.trim()).filter(Boolean);
  if (art?.layout === "centre") {
    const { width: w, height: h } = art.mask;
    const a = (art.rotate * Math.PI) / 180;
    const bw = Math.abs(w * Math.cos(a)) + Math.abs(h * Math.sin(a)), bh = Math.abs(w * Math.sin(a)) + Math.abs(h * Math.cos(a));
    const k = Math.min(300 / bw, 170 / bh) * (art.size / 100);
    ctx.save();
    ctx.rotate(a);
    ctx.drawImage(tint(art.mask, textColour), (-w * k) / 2, (-h * k) / 2, w * k, h * k);
    ctx.restore();
    box = { w: bw * k + 28, h: bh * k + 28 };
    keepOut = new KeepOut((c) => {
      c.rotate(a);
      for (const by of [0, room / 2, room])
        for (let i = 0; i < (by ? 24 : 1); i++) c.drawImage(art.mask, (-w * k) / 2 + Math.cos((i / 12) * Math.PI) * by, (-h * k) / 2 + Math.sin((i / 12) * Math.PI) * by, w * k, h * k);
    });
  } else if (lines.length) {
    const grow = g.textSize / 100;
    const max = Math.min(TEXT_BOX.w * grow, PILL.w * 0.82);
    const lineH = (lines.length === 2 ? TEXT_BOX.h / 2 : 60) * grow;
    let size = (lines.length === 2 ? 47 : 62) * grow;
    ctx.font = `700 ${size}px ${font}`;
    const widest = Math.max(...lines.map((l) => ctx.measureText(l).width));
    if (widest > max) size *= max / widest;
    ctx.font = `700 ${size}px ${font}`;
    ctx.fillStyle = textColour;
    ctx.textAlign = "center";
    ctx.textBaseline = "alphabetic";
    const cap = size * 0.7, step = Math.min(lineH, size * 1.12);
    lines.forEach((l, i) => ctx.fillText(l, 0, (i - (lines.length - 1) / 2) * step + cap / 2));
    box = { w: Math.min(widest, max) + 26, h: (lines.length - 1) * step + cap + 24 };
    const sizes = lines.map((l) => ctx.measureText(l));
    keepOut = new KeepOut((c) => {
      sizes.forEach((m, i) => {
        const base = (i - (lines.length - 1) / 2) * step + cap / 2;
        const up = Math.max(m.actualBoundingBoxAscent, cap), down = Math.max(m.actualBoundingBoxDescent, 0);
        c.beginPath();
        c.roundRect(-m.width / 2 - room, base - up - room, m.width + room * 2, up + down + room * 2, Math.min(room, 14));
        c.fill();
      });
    });
  }
  if (bare && art?.layout !== "repeat") return;
  const inBox = (x: number, y: number, pad: number) => box.w > 0 && Math.abs(x) < box.w / 2 + pad && Math.abs(y) < box.h / 2 + pad;

  ctx.fillStyle = colour;
  ctx.strokeStyle = colour;
  const spans = COVER_SPANS[art || g.pattern !== "nine2five" ? g.cover : "full"];
  const covered = (x: number, pad: number) => spans.some(([a, b]) => x - pad >= a && x + pad <= b);

  if (g.pattern === "nine2five" && art?.layout !== "repeat") {
    const koru = new Path2D(KORU);
    for (const m of MOULD) {
      if (inBox(m.x, m.y, 17)) continue;
      ctx.save();
      ctx.translate(m.x, m.y);
      // On the finished socks the korus sit half a turn round from the text.
      ctx.rotate(Math.PI);
      ctx.scale(m.k * 0.88, m.k * 0.88);
      ctx.fill(koru);
      ctx.restore();
    }
    return;
  }

  const p = 46 * (g.size / 100), gap = g.spacing / 100, k = g.weight / 100;
  const turn = ((art?.layout === "repeat" ? 0 : g.angle) * Math.PI) / 180;
  const cos = Math.cos(turn), sin = Math.sin(turn);
  /* the pattern goes on its own layer, so the middle can be cut out of it cleanly */
  const out = ctx;
  if (keepOut) {
    const lctx = makeCanvas(out.canvas.width, out.canvas.height)[1];
    lctx.setTransform(out.getTransform());
    lctx.fillStyle = lctx.strokeStyle = colour;
    ctx = lctx;
  }
  const finish = () => {
    if (!keepOut) return;
    ctx.globalCompositeOperation = "destination-out";
    ctx.drawImage(keepOut.canvas, -GRIP_UNITS.w / 2, -GRIP_UNITS.h / 2, GRIP_UNITS.w, GRIP_UNITS.h);
    out.save();
    out.resetTransform();
    out.drawImage(ctx.canvas, 0, 0);
    out.restore();
  };
  /* the same shape over and over, in offset rows. Whole ones are never cut, so they stay out completely */
  const stamp = (draw: () => void, dx: number, dy: number, r: number, whole = false) => {
    const X = dx * gap, Y = dy * gap, reach = Math.hypot(PILL.w, PILL.h) / 2;
    const ny = Math.ceil(reach / Y), nx = Math.ceil(reach / X) + 1;
    for (let j = -ny; j <= ny; j++)
      for (let i = -nx; i <= nx; i++) {
        const x0 = (i + (j % 2 ? 0.5 : 0)) * X, y0 = j * Y;
        const x = x0 * cos - y0 * sin, y = x0 * sin + y0 * cos;
        if (!inPill(x, y, r) || !covered(x, r)) continue;
        if (keepOut && keepOut.clear(x, y, r) < (whole ? 1 : WORTH_KEEPING)) continue;
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(turn);
        draw();
        ctx.restore();
      }
  };
  /* lines that run right across */
  const lineFill = (draw: (reach: number) => void) => {
    for (const [a, b] of spans) {
      ctx.save();
      ctx.beginPath();
      pill(ctx);
      ctx.clip();
      ctx.beginPath();
      ctx.rect(a, -PILL.h, b - a, PILL.h * 2);
      ctx.clip();
      ctx.rotate(turn);
      draw(Math.hypot(PILL.w, PILL.h) / 2 + p);
      ctx.restore();
    }
  };

  if (art?.layout === "repeat") {
    const { width: w, height: h } = art.mask;
    const a = (art.rotate * Math.PI) / 180;
    const s = (74 * (art.size / 100)) / Math.max(w, h);
    const shape = tint(art.mask, colour);
    const bw = (Math.abs(w * Math.cos(a)) + Math.abs(h * Math.sin(a))) * s, bh = (Math.abs(w * Math.sin(a)) + Math.abs(h * Math.cos(a))) * s;
    stamp(() => { ctx.rotate(a); ctx.drawImage(shape, (-w * s) / 2, (-h * s) / 2, w * s, h * s); }, bw * 1.18, bh * 1.14, Math.min(bw, bh) / 2, true);
    finish();
    return;
  }

  switch (g.pattern) {
    case "dots":
      stamp(() => { ctx.beginPath(); ctx.arc(0, 0, p * 0.27 * k, 0, 7); ctx.fill(); }, p * 0.92, p * 0.8, p * 0.27);
      break;
    case "rings":
      ctx.lineWidth = p * 0.15 * k;
      stamp(() => {
        ctx.beginPath(); ctx.arc(0, 0, p * 0.33, 0, 7); ctx.stroke();
        ctx.beginPath(); ctx.arc(0, 0, p * 0.1, 0, 7); ctx.fill();
      }, p, p * 0.87, p * 0.42);
      break;
    case "koru":
      ctx.lineWidth = p * 0.13 * k;
      ctx.lineCap = "round";
      stamp(() => {
        ctx.beginPath();
        for (let i = 0; i <= 44; i++) {
          const a = (i / 44) * Math.PI * 3.3, r = p * (0.05 + 0.36 * (i / 44));
          ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
        }
        ctx.stroke();
      }, p * 1.08, p * 0.95, p * 0.45);
      break;
    case "hexagons":
      stamp(() => polygon(ctx, 6, p * 0.44 * k, Math.PI / 6), p * 0.94, p * 0.81, p * 0.44);
      break;
    case "diamonds":
      stamp(() => polygon(ctx, 4, p * 0.4 * k), p, p * 0.5, p * 0.4);
      break;
    case "triangles":
      stamp(() => polygon(ctx, 3, p * 0.42 * k, -Math.PI / 2), p * 0.9, p * 0.78, p * 0.42);
      break;
    case "stars":
      stamp(() => polygon(ctx, 5, p * 0.46 * k, -Math.PI / 2, 0.45), p * 1.02, p * 0.9, p * 0.44);
      break;
    case "crosses":
      stamp(() => { bar(ctx, p * 0.72, p * 0.2 * k); bar(ctx, p * 0.2 * k, p * 0.72); }, p, p * 0.87, p * 0.4);
      break;
    case "bars":
      stamp(() => bar(ctx, p * 0.92, p * 0.27 * k), p * 1.2, p * 0.5, p * 0.4);
      break;
    case "chevrons":
      lineFill((R) => {
        ctx.lineWidth = p * 0.26 * k;
        for (let x = -R; x < R; x += p * 0.72 * gap) {
          ctx.beginPath();
          for (let y = -R, i = 0; y <= R; y += p * 0.6, i++) ctx.lineTo(x + (i % 2 ? p * 0.45 : 0), y);
          ctx.stroke();
        }
      });
      break;
    case "waves":
      lineFill((R) => {
        ctx.lineWidth = p * 0.24 * k;
        for (let y = -R; y < R; y += p * 0.62 * gap) {
          ctx.beginPath();
          for (let x = -R; x <= R; x += 4) ctx.lineTo(x, y + Math.sin((x / p) * Math.PI) * p * 0.2);
          ctx.stroke();
        }
      });
      break;
    case "lines":
      lineFill((R) => {
        ctx.lineWidth = p * 0.26 * k;
        for (let x = -R; x < R; x += p * 0.62 * gap) {
          ctx.beginPath(); ctx.moveTo(x, -R); ctx.lineTo(x, R); ctx.stroke();
        }
      });
      break;
  }
  finish();
}

/** The mould as a mask for the 3D sole: the pattern in red, the text or centre art in green. */
export function drawGrip(canvas: HTMLCanvasElement, g: Grip, font: string) {
  const ctx = canvas.getContext("2d")!;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = "#000";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  const k = canvas.width / GRIP_UNITS.w;
  ctx.setTransform(k, 0, 0, k, canvas.width / 2, canvas.height / 2);
  drawMould(ctx, g, "#f00", "#0f0", font);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
}

/** Softens the mould into a height map, so the grip looks like raised rubber. */
export function gripHeight(grip: HTMLCanvasElement, w: number): { data: Uint8Array<ArrayBuffer>; w: number; h: number } {
  const h = Math.round((w * grip.height) / grip.width);
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d", { willReadFrequently: true })!;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(grip, 0, 0, w, h);
  const px = ctx.getImageData(0, 0, w, h).data;
  let a = new Float32Array(w * h);
  for (let i = 0; i < a.length; i++) a[i] = Math.max(px[i * 4], px[i * 4 + 1]);
  const R = Math.max(2, Math.round(w / 300));
  // three box blurs each way come out close to a gaussian
  const blur = (src: Float32Array<ArrayBuffer>, n: number, lines: number, step: number, next: number) => {
    const out = new Float32Array(src.length);
    for (let l = 0; l < lines; l++) {
      const o = l * next;
      let sum = 0;
      for (let i = 0; i <= R && i < n; i++) sum += src[o + i * step];
      for (let i = 0; i < n; i++) {
        out[o + i * step] = sum / (2 * R + 1);
        if (i + R + 1 < n) sum += src[o + (i + R + 1) * step];
        if (i - R >= 0) sum -= src[o + (i - R) * step];
      }
    }
    return out;
  };
  for (let k = 0; k < 3; k++) a = blur(blur(a, w, h, 1, w), h, w, w, 1);
  const data = new Uint8Array(w * h);
  for (let i = 0; i < a.length; i++) data[i] = a[i] + 0.5;
  return { data, w, h };
}

export const PLAIN_GRIP: Grip = {
  pattern: "nine2five", size: 100, spacing: 100, weight: 100, angle: 0, cover: "full", colour: "#111111", text: ["", ""], textSize: 100, gap: 100, textColour: null, art: null,
};

/** A close crop of a pattern for the picker buttons. */
export function drawSwatch(canvas: HTMLCanvasElement, pattern: PatternId, sole: string, colour: string) {
  const ctx = canvas.getContext("2d")!;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = sole;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  const k = canvas.width / 205;
  ctx.setTransform(k, 0, 0, k, canvas.width / 2, canvas.height / 2);
  if (pattern === "nine2five") ctx.translate(0, -PITCH.y / 2);
  drawMould(ctx, { ...PLAIN_GRIP, pattern }, colour, colour, "sans-serif");
  ctx.setTransform(1, 0, 0, 1, 0, 0);
}

/* ───────────────────────── pictures ───────────────────────── */

const STITCH = { w: 0.088, h: 0.08 }; // cm, one knitted stitch
const PX = 88; // patch artwork, pixels per cm

/** The size of a picture with its patch, in cm. */
function pictureBox(l: Picture): { w: number; h: number } {
  const w = l.width, h = l.width * l.ratio;
  if (l.method === "stitched") return { w, h };
  switch (l.patch.shape) {
    case "cut": return { w: w + 0.6, h: h + 0.6 };
    case "square": return { w: w + 1, h: h + 1 };
    case "circle": { const d = Math.hypot(w, h) * 0.94 + 0.6; return { w: d, h: d }; }
    case "shield": return { w: Math.max(w * 1.16, h * 0.92) + 0.8, h: Math.max(h * 1.34, w * 0.92) + 0.9 };
  }
}

/** A picture as knitted stitches: blocky at the edges, lined up with the sock. */
function stitched(l: Picture, art: HTMLCanvasElement): { canvas: HTMLCanvasElement; w: number; h: number } {
  const a = (l.rotate * Math.PI) / 180, w = l.width, h = l.width * l.ratio;
  const bw = Math.abs(w * Math.cos(a)) + Math.abs(h * Math.sin(a)), bh = Math.abs(w * Math.sin(a)) + Math.abs(h * Math.cos(a));
  const cols = Math.max(2, Math.ceil(bw / STITCH.w)), rows = Math.max(2, Math.ceil(bh / STITCH.h));
  // draw it larger first, then average down, so thin strokes are not lost
  const [big, bctx] = makeCanvas(cols * 4, rows * 4);
  bctx.translate(big.width / 2, big.height / 2);
  bctx.scale(4 / STITCH.w, 4 / STITCH.h);
  bctx.rotate(a);
  bctx.drawImage(art, -w / 2, -h / 2, w, h);
  const [small, ctx] = makeCanvas(cols, rows);
  ctx.drawImage(big, 0, 0, cols, rows);
  const px = ctx.getImageData(0, 0, cols, rows);
  for (let i = 3; i < px.data.length; i += 4) px.data[i] = px.data[i] > 105 ? 255 : 0;
  ctx.putImageData(px, 0, 0);
  return { canvas: small, w: cols * STITCH.w, h: rows * STITCH.h };
}

function threadTile(ctx: CanvasRenderingContext2D, dark: string, light: string, slope: 1 | -1): CanvasPattern {
  const n = 8;
  const [c, t] = makeCanvas(n, n);
  for (const [shift, col] of [[0, dark], [n / 2, light]] as const) {
    t.strokeStyle = col;
    t.lineWidth = 2;
    for (const k of [-n, 0, n]) {
      t.beginPath();
      t.moveTo(k + shift - 2, slope > 0 ? -2 : n + 2);
      t.lineTo(k + shift + n + 2, slope > 0 ? n + 2 : -2);
      t.stroke();
    }
  }
  return ctx.createPattern(c, "repeat")!;
}

/** An embroidered patch: the colours, and how high each bit stands off the sock. */
function patchArt(l: Picture, art: HTMLCanvasElement): { colour: HTMLCanvasElement; relief: HTMLCanvasElement } {
  const box = pictureBox(l), W = box.w * PX, H = box.h * PX, w = l.width * PX, h = w * l.ratio;
  const { shape, fill, edge } = l.patch;
  const RIM = 0.26 * PX;
  const layer = (paint: (ctx: CanvasRenderingContext2D) => void) => {
    const [c, ctx] = makeCanvas(W, H);
    ctx.translate(c.width / 2, c.height / 2);
    paint(ctx);
    return c;
  };
  const outline = (ctx: CanvasRenderingContext2D, inset: number) => {
    const x = W / 2 - inset, y = H / 2 - inset;
    ctx.beginPath();
    if (shape === "circle") ctx.arc(0, 0, x, 0, Math.PI * 2);
    else if (shape === "shield") {
      const r = 0.25 * PX;
      ctx.moveTo(-x + r, -y);
      ctx.lineTo(x - r, -y);
      ctx.quadraticCurveTo(x, -y, x, -y + r);
      ctx.lineTo(x, y * 0.12);
      ctx.bezierCurveTo(x, y * 0.62, x * 0.42, y * 0.86, 0, y);
      ctx.bezierCurveTo(-x * 0.42, y * 0.86, -x, y * 0.62, -x, y * 0.12);
      ctx.lineTo(-x, -y + r);
      ctx.quadraticCurveTo(-x, -y, -x + r, -y);
    } else {
      const r = Math.max(0.45 * PX - inset, 4);
      ctx.moveTo(-x + r, -y);
      ctx.arcTo(x, -y, x, y, r);
      ctx.arcTo(x, y, -x, y, r);
      ctx.arcTo(-x, y, -x, -y, r);
      ctx.arcTo(-x, -y, x, -y, r);
    }
    ctx.closePath();
  };
  /* the picture's own outline, grown by this much */
  const grown = (ctx: CanvasRenderingContext2D, by: number, colour: string) => {
    const flat = tint(art, colour);
    for (let i = 0; i < 28; i++) {
      const a = (i / 28) * Math.PI * 2;
      ctx.drawImage(flat, -w / 2 + Math.cos(a) * by, -h / 2 + Math.sin(a) * by, w, h);
    }
    ctx.drawImage(flat, -w / 2, -h / 2, w, h);
  };
  const lift = shape === "shield" ? -H * 0.07 : 0; // sits in the wide part
  const base = (ctx: CanvasRenderingContext2D, rim: string, inside: string) => {
    if (shape === "cut") {
      grown(ctx, 0.28 * PX, rim);
      grown(ctx, 0.11 * PX, inside);
    } else {
      outline(ctx, 1);
      ctx.fillStyle = rim;
      ctx.fill();
      outline(ctx, RIM);
      ctx.fillStyle = inside;
      ctx.fill();
    }
  };
  const threads = (ctx: CanvasRenderingContext2D, dark: string, light: string, slope: 1 | -1) => {
    ctx.save();
    ctx.globalCompositeOperation = "source-atop";
    ctx.fillStyle = threadTile(ctx, dark, light, slope);
    ctx.fillRect(-W, -H, W * 2, H * 2);
    ctx.restore();
  };
  const logo = layer((ctx) => {
    ctx.drawImage(art, -w / 2, -h / 2 + lift, w, h);
    threads(ctx, "rgba(0,0,0,0.17)", "rgba(255,255,255,0.13)", 1);
  });
  const colour = layer((ctx) => {
    base(ctx, edge, fill);
    threads(ctx, "rgba(0,0,0,0.12)", "rgba(255,255,255,0.08)", -1);
    ctx.drawImage(logo, -logo.width / 2, -logo.height / 2);
  });
  const relief = layer((ctx) => {
    base(ctx, "#c8c8c8", "#8c8c8c");
    threads(ctx, "rgba(0,0,0,0.1)", "rgba(255,255,255,0.1)", -1);
    const raised = tint(logo, "#b4b4b4");
    ctx.drawImage(raised, -raised.width / 2, -raised.height / 2);
  });
  return { colour, relief };
}

/** A picture turned by some degrees, on a canvas just big enough for it. Sizes are in cm. */
function turned(img: HTMLCanvasElement, w: number, h: number, degrees: number): { canvas: HTMLCanvasElement; w: number; h: number } {
  if (!degrees) return { canvas: img, w, h };
  const a = (degrees * Math.PI) / 180;
  const bw = Math.abs(w * Math.cos(a)) + Math.abs(h * Math.sin(a)), bh = Math.abs(w * Math.sin(a)) + Math.abs(h * Math.cos(a));
  const [canvas, ctx] = makeCanvas(bw * PX, bh * PX);
  ctx.translate(canvas.width / 2, canvas.height / 2);
  ctx.rotate(a);
  ctx.drawImage(img, (-w * PX) / 2, (-h * PX) / 2, w * PX, h * PX);
  return { canvas, w: bw, h: bh };
}

/**
  Lays artwork on the wrap in strips. The sock gets narrower towards the ankle, so each
  strip is stretched to suit. That way a circle still looks round on the sock.
*/
function lay(ctx: CanvasRenderingContext2D, W: number, H: number, l: Picture, img: HTMLCanvasElement, w: number, h: number, strips: number, smooth: boolean) {
  const cm = h / strips;
  const half = strips / 2;
  /* step out from the middle both ways, so the centre stays where it was put */
  const edges: number[] = new Array(strips + 1);
  const mid = Math.floor(half);
  edges[mid] = l.s - ((half - mid) * cm) / scaleAt(l.u, l.s).cmPerS;
  for (let i = mid; i < strips; i++) edges[i + 1] = edges[i] + cm / scaleAt(l.u, edges[i]).cmPerS;
  for (let i = mid; i > 0; i--) edges[i - 1] = edges[i] - cm / scaleAt(l.u, edges[i]).cmPerS;
  ctx.save();
  ctx.imageSmoothingEnabled = smooth;
  const sh = img.height / strips;
  for (let i = 0; i < strips; i++) {
    const wide = w / scaleAt(l.u, (edges[i] + edges[i + 1]) / 2).cmPerU;
    // whole pixels, so there are no hairlines between the strips
    const y0 = Math.round(edges[i] * H), y1 = Math.round(edges[i + 1] * H);
    if (y1 <= y0) continue;
    for (const turn of [-1, 0, 1]) ctx.drawImage(img, 0, i * sh, img.width, sh, (l.u + turn - wide / 2) * W, y0, wide * W, y1 - y0);
  }
  ctx.restore();
}

type Copy = Picture & { flipped?: boolean };

/** The picture, plus its twin on the other side unless the two would run into each other. */
function copies(p: Picture): Copy[] {
  if (!p.both) return [p];
  const box = pictureBox(p), a = (p.rotate * Math.PI) / 180;
  const wide = Math.abs(box.w * Math.cos(a)) + Math.abs(box.h * Math.sin(a));
  const apart = Math.abs(((2 * p.u + 0.5) % 1) - 0.5) * scaleAt(p.u, p.s).cmPerU;
  return apart < wide ? [p] : [p, { ...p, u: 1 - p.u, rotate: -p.rotate, flipped: p.flip }];
}

/** Knitted pictures are part of the sock, so patches always sit on top of them. */
const stacked = (list: Picture[]) => {
  const spots = list.filter((p) => p.layout === "spot");
  return [...spots.filter((p) => p.method === "stitched"), ...spots.filter((p) => p.method === "patch")];
};

/* ───────────────────────── artwork that covers the sock ───────────────────────── */

/** The sock opened out flat, in cm. The width is once round the leg. */
export const flatSize = () => ({ w: scaleAt(0, 0.2).cmPerU, h: sockShape().length });

/** Whole copies only, so the pattern meets itself with no join. The size moves a little to suit. */
export function repeats(p: Picture): { count: number; width: number; gap: number } {
  const a = (p.rotate * Math.PI) / 180, h = p.width * p.ratio;
  const wide = Math.abs(p.width * Math.cos(a)) + Math.abs(h * Math.sin(a));
  const count = Math.max(1, Math.round(flatSize().w / (wide + p.gap)));
  const k = flatSize().w / count / (wide + p.gap);
  return { count, width: p.width * k, gap: p.gap * k };
}

const covers = new WeakMap<HTMLCanvasElement, Map<string, HTMLCanvasElement>>();

/** The whole flat sock with this artwork knitted over it. The front is at the edges, the same as the wrap. */
function coverArt(p: Picture): HTMLCanvasElement {
  const key = JSON.stringify([p.layout, p.width, p.ratio, p.rotate, p.ink, p.gap, p.stagger, p.u, p.s]);
  let kept = covers.get(p.art);
  if (!kept) covers.set(p.art, (kept = new Map()));
  const old = kept.get(key);
  if (old) return old;
  const { w: W, h: H } = flatSize(), FINE = 3;
  const cols = Math.round(W / STITCH.w), rows = Math.round(H / STITCH.h);
  const art = p.ink ? tint(p.art, p.ink) : p.art;
  // draw it larger first, then average down, so thin strokes are not lost
  const [big, ctx] = makeCanvas(cols * FINE, rows * FINE);
  ctx.scale(big.width / W, big.height / H);
  if (p.layout === "full") {
    /* the middle of the artwork goes down the front, and the join is at the back */
    const k = Math.max(W / art.width, H / art.height), sw = W / k, sh = H / k;
    for (const x of [W / 2, -W / 2]) ctx.drawImage(art, (art.width - sw) / 2, (art.height - sh) / 2, sw, sh, x, 0, W, H);
  } else {
    const { count, width: w, gap } = repeats(p), h = w * p.ratio, a = (p.rotate * Math.PI) / 180;
    const across = W / count, down = Math.abs(w * Math.sin(a)) + Math.abs(h * Math.cos(a)) + gap;
    const y0 = p.s * H, first = p.layout === "band" ? 0 : -Math.ceil(y0 / down) - 1, last = p.layout === "band" ? 0 : Math.ceil((H - y0) / down) + 1;
    for (let r = first; r <= last; r++)
      for (let c = -2; c <= count + 1; c++) {
        ctx.save();
        ctx.translate((p.u % (1 / count)) * W + (c + (p.stagger && r % 2 ? 0.5 : 0)) * across, y0 + r * down);
        ctx.rotate(a);
        ctx.drawImage(art, -w / 2, -h / 2, w, h);
        ctx.restore();
      }
  }
  const [small, sctx] = makeCanvas(cols, rows);
  sctx.drawImage(big, 0, 0, cols, rows);
  const px = sctx.getImageData(0, 0, cols, rows);
  for (let i = 3; i < px.data.length; i += 4) px.data[i] = px.data[i] > 105 ? 255 : 0;
  sctx.putImageData(px, 0, 0);
  if (kept.size > 5) kept.clear();
  kept.set(key, small);
  return small;
}

/** A blank sock to draw on. It lines up exactly when it comes back as a full design. */
export function drawTemplate(font: string): HTMLCanvasElement {
  const { w, h } = flatSize(), { marks } = sockShape();
  const [c, ctx] = makeCanvas(2400, (2400 * h) / w);
  const W = c.width, H = c.height;
  ctx.strokeStyle = ctx.fillStyle = "#7d8a83";
  ctx.lineWidth = 5;
  ctx.strokeRect(2.5, 2.5, W - 5, H - 5);
  for (const x of [W / 2, -W / 2]) {
    ctx.save();
    ctx.translate(x, 0);
    for (const part of ["heel", "sole"] as const) { partPath(ctx, W, H, part); ctx.stroke(); }
    ctx.restore();
  }
  ctx.beginPath();
  for (const s of [marks.cuff, marks.ribEnd, marks.toe]) { ctx.moveTo(0, s * H); ctx.lineTo(W, s * H); }
  ctx.stroke();
  ctx.textAlign = "center";
  const text = (t: string, x: number, s: number, size = 58) => { ctx.font = `700 ${size}px ${font}`; ctx.fillText(t, x * W, s * H); };
  text("FRONT OF LEG", 0.5, 0.17, 70);
  text("RIGHT", 0.25, 0.17);
  text("LEFT", 0.75, 0.17);
  for (const x of [0.07, 0.93]) { text("BACK", x, 0.17); text("HEEL", x, 0.42); text("SOLE", x, 0.72); }
  text("TOP OF FOOT", 0.5, 0.6, 70);
  text("TOE", 0.5, 0.965);
  text("Put your artwork on a layer under this one.", 0.5, 0.24, 44);
  text("Hide this layer, then save the same size and upload it.", 0.5, 0.262, 44);
  return c;
}

interface Print { colour: HTMLCanvasElement; relief: HTMLCanvasElement | null; w: number; h: number; strips: number }
const prints = new WeakMap<HTMLCanvasElement, Map<string, Print>>();

/** A picture made ready for the sock. The last few are kept, so moving one does not redo them all. */
function print(l: Copy): Print {
  const key = JSON.stringify([l.width, l.ratio, l.rotate, l.ink, l.method, l.method === "patch" && l.patch, !!l.flipped]);
  let kept = prints.get(l.art);
  if (!kept) prints.set(l.art, (kept = new Map()));
  const old = kept.get(key);
  if (old) return old;
  let art = l.ink ? tint(l.art, l.ink) : l.art;
  if (l.flipped) {
    const [c, ctx] = makeCanvas(art.width, art.height);
    ctx.scale(-1, 1);
    ctx.drawImage(art, -art.width, 0);
    art = c;
  }
  let made: Print;
  if (l.method === "patch") {
    const box = pictureBox(l), { colour, relief } = patchArt(l, art);
    const at = turned(colour, box.w, box.h, l.rotate);
    made = { colour: at.canvas, relief: turned(relief, box.w, box.h, l.rotate).canvas, w: at.w, h: at.h, strips: 72 };
  } else {
    const knit = stitched(l, art);
    made = { colour: knit.canvas, relief: null, w: knit.w, h: knit.h, strips: knit.canvas.height };
  }
  if (kept.size > 5) kept.clear();
  kept.set(key, made);
  return made;
}

/** A small picture of the artwork for the list. */
export function drawThumb(canvas: HTMLCanvasElement, p: Pick<Picture, "art" | "ink">, back: string) {
  const ctx = canvas.getContext("2d")!, { width: W, height: H } = canvas;
  const art = p.ink ? tint(p.art, p.ink) : p.art;
  const k = Math.min((W * 0.84) / art.width, (H * 0.8) / art.height);
  ctx.fillStyle = back;
  ctx.fillRect(0, 0, W, H);
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(art, (W - art.width * k) / 2, (H - art.height * k) / 2, art.width * k, art.height * k);
}

/* ───────────────────────── the wrap ───────────────────────── */

/* The same chunky knitted numbers that are on our socks. */
const DIGITS: Record<string, string> = {
  "0": "01110 11011 11011 11011 11011 11011 11011 01110",
  "1": "0110 1110 0110 0110 0110 0110 0110 1111",
  "3": "01110 11011 00011 00110 00011 00011 11011 01110",
  "6": "01110 11011 11000 11110 11011 11011 11011 01110",
  "9": "01110 11011 11011 11011 01111 00011 11011 01110",
  "-": "000 000 000 111 111 000 000 000",
};

function drawSizeMark(ctx: CanvasRenderingContext2D, W: number, H: number, d: Design) {
  const { marks } = sockShape();
  const s = marks.toe - 0.052;
  const { cmPerU, cmPerS } = scaleAt(0, s);
  const px = 0.094, py = 0.108;
  const glyphs = [...d.size.id].map((c) => DIGITS[c].split(" "));
  const wide = glyphs.reduce((n, g) => n + g[0].length + 1, -1);
  ctx.fillStyle = sizeInk(d);
  for (const turn of [0, 1]) {
    ctx.save();
    ctx.translate(turn * W, s * H);
    ctx.scale(W / cmPerU, H / cmPerS);
    let x = (-wide * px) / 2;
    for (const g of glyphs) {
      g.forEach((row, j) => [...row].forEach((on, i) => { if (on === "1") ctx.fillRect(x + i * px, (j - 4) * py, px * 1.04, py * 1.04); }));
      x += (g[0].length + 1) * px;
    }
    ctx.restore();
  }
}

/** The outline of the heel or the sole, the same on both sides of the back. */
function partPath(ctx: CanvasRenderingContext2D, W: number, H: number, part: "heel" | "sole") {
  const edge = patchEdge(part);
  ctx.beginPath();
  for (const p of edge) ctx.lineTo(p.u * W, p.s * H);
  for (const p of [...edge].reverse()) ctx.lineTo((1 - p.u) * W, p.s * H);
  ctx.closePath();
}

/**
  The knitted colours and pictures, laid flat. Left to right is once round the sock, with
  the back in the middle. Pass a relief canvas to get the height of any patch too. Seams
  draws the heel and toe lines, for the flat sheet where there is no knit to show them.
*/
export function drawWrap(ctx: CanvasRenderingContext2D, W: number, H: number, d: Design, relief?: CanvasRenderingContext2D, seams = false) {
  const { marks, length } = sockShape();
  const cm = H / length;
  const c = d.colours;
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, W, H);
  ctx.clip();
  ctx.fillStyle = c.body;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = c.sole;
  partPath(ctx, W, H, "sole");
  ctx.fill();
  ctx.fillStyle = c.cuff;
  ctx.fillRect(0, 0, W, cuffEnd(d.deepCuff) * H);
  ctx.fillStyle = c.toe;
  ctx.fillRect(0, marks.toe * H, W, H);
  partPath(ctx, W, H, "heel");
  ctx.fillStyle = c.heel;
  ctx.fill();

  /* a full design goes on first, then patterns, then bands, so nothing gets hidden */
  for (const layout of ["full", "repeat", "band"] as const)
    for (const p of d.pictures.filter((x) => x.layout === layout)) {
      ctx.save();
      if (layout !== "band" && !p.over) {
        const top = cuffEnd(d.deepCuff) * H;
        ctx.beginPath();
        ctx.rect(0, top, W, marks.toe * H - top);
        ctx.clip();
        for (const part of ["heel", "sole"] as const) {
          partPath(ctx, W, H, part);
          ctx.rect(0, 0, W, H);
          ctx.clip("evenodd"); // everywhere but this part
        }
      }
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(coverArt(p), 0, 0, W, H);
      ctx.restore();
    }

  if (seams) {
    partPath(ctx, W, H, "heel");
    ctx.strokeStyle = "rgba(0,0,0,0.16)";
    ctx.lineWidth = Math.max(0.07 * cm, 1);
    ctx.stroke();
    ctx.beginPath();
    for (const s of [cuffEnd(d.deepCuff), marks.ribEnd, marks.toe]) { ctx.moveTo(0, s * H); ctx.lineTo(W, s * H); }
    ctx.stroke();
  }

  if (d.size.show) drawSizeMark(ctx, W, H, d);
  if (relief) {
    relief.fillStyle = "#000";
    relief.fillRect(0, 0, W, H);
  }

  for (const p of stacked(d.pictures))
    for (const l of copies(p)) {
      const { colour, relief: high, w, h, strips } = print(l);
      lay(ctx, W, H, l, colour, w, h, strips, !!high);
      if (relief && high) lay(relief, W, H, l, high, w, h, strips, true);
    }
  ctx.restore();
}

/** The picture at a spot on the sock, the top one if they overlap. Mirror means its twin on the other side. */
export function hitPicture(list: Picture[], u: number, s: number): { picture: Picture; mirror: boolean } | null {
  for (const picture of stacked(list).reverse()) {
    const box = pictureBox(picture);
    const i = copies(picture).findIndex((l) => {
      const { cmPerU, cmPerS } = scaleAt(l.u, l.s);
      const du = ((((u - l.u) % 1) + 1.5) % 1) - 0.5;
      const x = du * cmPerU, y = (s - l.s) * cmPerS;
      const a = (-l.rotate * Math.PI) / 180;
      const pad = 0.35;
      return Math.abs(x * Math.cos(a) - y * Math.sin(a)) < box.w / 2 + pad && Math.abs(x * Math.sin(a) + y * Math.cos(a)) < box.h / 2 + pad;
    });
    if (i >= 0) return { picture, mirror: i === 1 };
  }
  return null;
}

/* ───────────────────────── words ───────────────────────── */

/** Every colour in the design, with the name we give it on the factory sheet. */
export function swatches(d: Design): Array<[string, string]> {
  const { grip } = d;
  const bare = grip.pattern === "none" && !grip.art;
  const hasCentre = grip.art ? grip.art.layout === "centre" : !bare && grip.text.some((t) => t.trim());
  return [
    ...PARTS.map((p): [string, string] => [p.label, d.colours[p.key]]),
    ...(bare ? [] : [["Grip", grip.colour] as [string, string]]),
    ...(hasCentre && grip.textColour && grip.textColour !== grip.colour ? [["Grip middle", grip.textColour] as [string, string]] : []),
    ...(d.size.show ? [["Size mark", sizeInk(d)] as [string, string]] : []),
  ];
}

/** Everything about the design that is not a colour. */
export function details(d: Design): string[] {
  const { grip } = d;
  const label = <T extends { id: string; label: string }>(list: readonly T[], id: string) => list.find((x) => x.id === id)!.label;
  const out: string[] = [];
  if (d.base) out.push(`Started from: ${d.base}`);
  if (d.deepCuff) out.push(`Cuff: deep, the cuff colour goes about ${DEEP_CUFF} cm down`);
  const { art } = grip;
  const text = grip.text.map((t) => t.trim()).filter(Boolean).join(" / ");
  if (art) out.push(`Custom grip: ${art.file.name}, ${label(ART_LAYOUTS, art.layout).toLowerCase()}, size ${art.size}%${art.rotate ? `, turned ${art.rotate} degrees` : ""}`);
  if (art?.layout !== "fill" && art?.layout !== "repeat")
    out.push(
      grip.pattern === "none"
        ? `Grip pattern: ${art ? "none, only their own design" : "no grip on this sock"}`
        : grip.pattern === "nine2five"
        ? "Grip pattern: Nine2Five (our current mould)"
        : `Grip pattern: ${label(PATTERNS, grip.pattern)}, size ${grip.size}%, spacing ${grip.spacing}%, thickness ${grip.weight}%, angle ${grip.angle} degrees`,
    );
  if (art?.layout !== "fill" && (art?.layout === "repeat" || !["nine2five", "none"].includes(grip.pattern)) && grip.cover !== "full") out.push(`Grip covers: ${label(COVERS, grip.cover).toLowerCase()}`);
  if (art ? art.layout === "repeat" : grip.pattern !== "none") out.push(`Sole text: ${text || "none"}${text && grip.textSize !== 100 ? `, size ${grip.textSize}%` : ""}${text && grip.pattern !== "nine2five" && grip.gap !== 100 ? `, gap round it ${grip.gap}%` : ""}`);
  if (!d.pictures.length) out.push("Artwork: none");
  d.pictures.forEach((p, i) => {
    const what = p.text !== null ? `the words "${p.text.trim()}"` : p.file ? p.file.name : `our ${p.name} artwork`;
    const start = `${p.text !== null ? "Text" : "Artwork"} ${i + 1}: ${what}${p.ink ? ` in ${p.ink.toUpperCase()}` : ""}, `;
    const over = p.over ? "including the heel, toe and sole" : "but not the heel, toe or sole";
    if (p.layout === "full") return out.push(`${start}one design wrapped round the whole sock, ${over}`);
    const turn = p.rotate ? `, turned ${p.rotate} degrees` : "";
    if (p.layout !== "spot") {
      const { count, width } = repeats(p);
      return out.push(`${start}${p.layout === "band" ? `repeated ${count} times round the leg` : `repeated all over, ${over}, ${count} times round`}, each about ${width.toFixed(1)} cm wide on the preview${turn}`);
    }
    const how = p.method === "patch" ? `embroidered patch, ${label(PATCH_SHAPES, p.patch.shape).toLowerCase()}, ${p.patch.fill.toUpperCase()} with ${p.patch.edge.toUpperCase()} edge` : "stitched in";
    out.push(`${start}${how}, about ${p.width.toFixed(1)} cm wide on the preview${turn}${copies(p).length > 1 ? (p.flip ? ", mirrored on the other side" : ", on both sides") : ""}`);
  });
  out.push(d.size.show ? "Size on the foot: yes, above the toe, each size with its own number" : "Size on the foot: no");
  out.push(d.packaging === "custom" ? "Packaging: custom, with the team's own design" : "Packaging: Nine2Five");
  return out;
}

export const describe = (d: Design): string[] => [...swatches(d).map(([k, v]) => `${k}: ${v.toUpperCase()}`), ...details(d)];

/* ───────────────────────── factory template sheet ───────────────────────── */

export interface SheetViews { left: HTMLCanvasElement; right: HTMLCanvasElement; back: HTMLCanvasElement; top: HTMLCanvasElement }

/** Same layout as our own factory sheets: expanded view, the sock from each side, then the grip mould. */
export function drawSheet(d: Design, views: SheetViews | null, team: string, order: Order, font: string): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = 3300;
  canvas.height = 2330;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  const INK = "#111111", GREY = "#6b7280";
  const text = (t: string, x: number, y: number, size: number, weight = 600, colour = INK, align: CanvasTextAlign = "left") => {
    ctx.font = `${weight} ${size}px ${font}`;
    ctx.fillStyle = colour;
    ctx.textAlign = align;
    ctx.textBaseline = "alphabetic";
    ctx.fillText(t, x, y);
  };

  text("NINE2FIVE", 110, 150, 64, 800);
  text(team ? `Custom crew sock for ${team}` : "Custom crew sock design", 110, 215, 40, 500, GREY);
  if (order.lines.length) {
    text(order.lines.map((l) => `Size ${l.size}: ${l.pairs} pairs`).join("     "), 3190, 150, 44, 800, INK, "right");
    text(`${order.total} pairs in total`, 3190, 215, 40, 500, GREY, "right");
  }

  /* expanded view, back in the middle like the heel insert on our sheets */
  const ex = { x: 110, y: 330, w: 640, h: 1190 };
  ctx.save();
  ctx.translate(ex.x, ex.y);
  drawWrap(ctx, ex.w, ex.h, d, undefined, true);
  ctx.restore();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  ctx.strokeRect(ex.x, ex.y, ex.w, ex.h);
  [["FRONT", 0], ["LEFT", 0.25], ["BACK / SOLE", 0.5], ["RIGHT", 0.75], ["FRONT", 1]].forEach(([t, u]) =>
    text(String(t), ex.x + ex.w * Number(u), ex.y - 18, 22, 600, GREY, u === 0 ? "left" : u === 1 ? "right" : "center"),
  );
  text("EXPANDED VIEW", ex.x + ex.w / 2, ex.y + ex.h + 62, 34, 700, INK, "center");

  /* pictures */
  const pw = 590;
  (views ? ([["LEFT", views.left], ["RIGHT", views.right], ["BACK", views.back], ["TOP OF FOOT", views.top]] as const) : []).forEach(([t, v], i) => {
    const x = 800 + i * (pw + 10);
    const h = (pw * v.height) / v.width;
    ctx.drawImage(v, x, ex.y + (ex.h - h) / 2, pw, h);
    text(t, x + pw / 2, ex.y + ex.h + 62, 34, 700, INK, "center");
  });

  /* mould */
  const gw = 1330, gh = (gw * GRIP_UNITS.h) / GRIP_UNITS.w, gx = 90, gy = 1640;
  ctx.save();
  ctx.translate(gx + gw / 2, gy + gh / 2);
  ctx.scale(gw / GRIP_UNITS.w, gw / GRIP_UNITS.w);
  ctx.beginPath();
  pill(ctx, 14);
  ctx.fillStyle = d.colours.sole;
  ctx.fill();
  ctx.strokeStyle = "#6b7280";
  ctx.lineWidth = 3;
  ctx.stroke();
  drawMould(ctx, d.grip, d.grip.colour, d.grip.textColour ?? d.grip.colour, font);
  ctx.restore();
  text("SOLE GRIP (toe at the left)", gx + gw / 2, gy + gh + 28, 34, 700, INK, "center");

  /* colours */
  const cx = 1510;
  text("COLOURS", cx, 1690, 34, 700);
  swatches(d).forEach(([name, hex], i) => {
    const x = cx + Math.floor(i / 6) * 285, y = 1722 + (i % 6) * 88;
    ctx.fillStyle = hex;
    ctx.fillRect(x, y, 68, 68);
    ctx.strokeStyle = "#9ca3af";
    ctx.lineWidth = 2;
    ctx.strokeRect(x, y, 68, 68);
    text(name, x + 84, y + 29, 27, 700);
    text(hex.toUpperCase(), x + 84, y + 61, 25, 500, GREY);
  });

  /* details */
  const dx = 2390;
  text("DETAILS", dx, 1690, 34, 700);
  /* a busy design gets smaller writing, so it always fits */
  for (let size = 28; size >= 13; size--) {
    ctx.font = `500 ${size}px ${font}`;
    const rows: Array<{ t: string; y: number }> = [];
    let y = 1746;
    for (const line of details(d)) {
      let row = "";
      for (const word of line.split(" ")) {
        const next = row ? `${row} ${word}` : word;
        if (row && ctx.measureText(next).width > 800) { rows.push({ t: row, y }); y += size * 1.32; row = word; } else row = next;
      }
      rows.push({ t: row, y });
      y += size * 1.78;
    }
    if (y > 2265 && size > 13) continue;
    rows.forEach((r) => text(r.t, dx, r.y, size, 500));
    break;
  }
  text("Preview only. Final colours, sizes and grip are confirmed with you before anything is made.   nine2five.nz", 3190, 2290, 26, 500, GREY, "right");
  return canvas;
}
