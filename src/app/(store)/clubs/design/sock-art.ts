/*
  All the 2D artwork: the wrap that goes round the sock, the grip mould for the
  sole, and the flat template sheet for the factory.
*/
import { scaleAt, sockShape } from "./sock-shape";

/* ───────────────────────── design data ───────────────────────── */

export type PatternId = "nine2five" | "dots" | "rings" | "koru" | "diamonds" | "chevrons" | "waves" | "lines";
export const PATTERNS: Array<{ id: PatternId; label: string }> = [
  { id: "nine2five", label: "Nine2Five" },
  { id: "dots", label: "Dots" },
  { id: "rings", label: "Rings" },
  { id: "koru", label: "Koru" },
  { id: "diamonds", label: "Diamonds" },
  { id: "chevrons", label: "Chevrons" },
  { id: "waves", label: "Waves" },
  { id: "lines", label: "Lines" },
];

export const COLOUR_ROLES = [
  { key: "body", label: "Main colour" },
  { key: "cuff", label: "Cuff" },
  { key: "heel", label: "Heel" },
  { key: "toe", label: "Toe" },
  { key: "stripe", label: "Stripes" },
  { key: "sole", label: "Sole" },
  { key: "grip", label: "Grip" },
] as const;
export type RoleKey = (typeof COLOUR_ROLES)[number]["key"];

export interface Logo {
  img: HTMLImageElement;
  file: File;
  ratio: number; // height / width
  u: number; // round the sock, 0 to 1
  s: number; // down the sock, 0 to 1
  width: number; // cm
  rotate: number; // degrees
  both: boolean; // repeat it on the other side
}

export interface Design {
  colours: Record<RoleKey, string>;
  stripes: boolean;
  pattern: PatternId;
  patternSize: number; // percent
  soleText: [string, string];
  logo: Logo | null;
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
type Stamp = { x: number; y: number; k: number; inText: boolean };
const MOULD: Stamp[] = (() => {
  const out: Stamp[] = [];
  const add = (x: number, y: number, k = 0.985, inText = false) => out.push({ x: x - MID.x, y: y - MID.y, k, inText });
  for (let c = 0; c < 11; c++)
    for (let r = 0; r < 8; r++) add(295.5 + c * PITCH.x, 700.5 + r * PITCH.y, 0.985, c >= 3 && c <= 7 && (r === 3 || r === 4));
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

type GripSpec = Pick<Design, "pattern" | "patternSize" | "soleText">;

/** Draws the mould centred on 0,0 in template units, toe at the left. */
function drawMould(ctx: CanvasRenderingContext2D, spec: GripSpec, colour: string, font: string) {
  const lines = spec.soleText.map((t) => t.trim()).filter(Boolean);
  ctx.fillStyle = colour;
  ctx.strokeStyle = colour;

  /* text first, so the pattern knows how much room to leave */
  let box = { w: 0, h: 0 };
  if (lines.length) {
    const lineH = lines.length === 2 ? TEXT_BOX.h / 2 : 60;
    let size = lines.length === 2 ? 47 : 62;
    ctx.font = `700 ${size}px ${font}`;
    const widest = Math.max(...lines.map((l) => ctx.measureText(l).width));
    if (widest > TEXT_BOX.w) size *= TEXT_BOX.w / widest;
    ctx.font = `700 ${size}px ${font}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "alphabetic";
    const cap = size * 0.7;
    lines.forEach((l, i) => ctx.fillText(l, 0, (i - (lines.length - 1) / 2) * lineH + cap / 2));
    box = { w: Math.min(widest, TEXT_BOX.w) + 26, h: (lines.length - 1) * lineH + cap + 24 };
  }
  const inBox = (x: number, y: number, pad: number) => box.w > 0 && Math.abs(x) < box.w / 2 + pad && Math.abs(y) < box.h / 2 + pad;

  if (spec.pattern === "nine2five") {
    const koru = new Path2D(KORU);
    for (const m of MOULD) {
      if (m.inText && lines.length) continue;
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

  const p = 46 * (spec.patternSize / 100);
  const stamp = (draw: (x: number, y: number) => void, dx: number, dy: number, r: number) => {
    const ny = Math.ceil(PILL.h / 2 / dy), nx = Math.ceil(PILL.w / 2 / dx) + 1;
    for (let j = -ny; j <= ny; j++)
      for (let i = -nx; i <= nx; i++) {
        const x = (i + (j % 2 ? 0.5 : 0)) * dx, y = j * dy;
        if (inPill(x, y, r) && !inBox(x, y, r)) draw(x, y);
      }
  };
  const lineFill = (draw: () => void) => {
    ctx.save();
    ctx.beginPath();
    pill(ctx);
    if (box.w) ctx.rect(-box.w / 2, -box.h / 2, box.w, box.h);
    ctx.clip("evenodd");
    draw();
    ctx.restore();
  };
  const X = PILL.w / 2 + p, Y = PILL.h / 2 + p;

  switch (spec.pattern) {
    case "dots":
      stamp((x, y) => { ctx.beginPath(); ctx.arc(x, y, p * 0.27, 0, 7); ctx.fill(); }, p * 0.92, p * 0.8, p * 0.27);
      break;
    case "rings":
      ctx.lineWidth = p * 0.15;
      stamp((x, y) => {
        ctx.beginPath(); ctx.arc(x, y, p * 0.33, 0, 7); ctx.stroke();
        ctx.beginPath(); ctx.arc(x, y, p * 0.1, 0, 7); ctx.fill();
      }, p, p * 0.87, p * 0.42);
      break;
    case "koru":
      ctx.lineWidth = p * 0.13;
      ctx.lineCap = "round";
      stamp((x, y) => {
        ctx.beginPath();
        for (let i = 0; i <= 44; i++) {
          const a = (i / 44) * Math.PI * 3.3, r = p * (0.05 + 0.36 * (i / 44));
          ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
        }
        ctx.stroke();
      }, p * 1.08, p * 0.95, p * 0.45);
      break;
    case "diamonds":
      stamp((x, y) => {
        const r = p * 0.4;
        ctx.beginPath(); ctx.moveTo(x, y - r); ctx.lineTo(x + r, y); ctx.lineTo(x, y + r); ctx.lineTo(x - r, y); ctx.fill();
      }, p, p * 0.5, p * 0.4);
      break;
    case "chevrons":
      lineFill(() => {
        ctx.lineWidth = p * 0.26;
        for (let x = -X; x < X + p; x += p * 0.72) {
          ctx.beginPath();
          for (let y = -Y, i = 0; y <= Y; y += p * 0.6, i++) ctx.lineTo(x + (i % 2 ? p * 0.45 : 0), y);
          ctx.stroke();
        }
      });
      break;
    case "waves":
      lineFill(() => {
        ctx.lineWidth = p * 0.24;
        for (let y = -Y; y < Y; y += p * 0.62) {
          ctx.beginPath();
          for (let x = -X; x <= X; x += 4) ctx.lineTo(x, y + Math.sin((x / p) * Math.PI) * p * 0.2);
          ctx.stroke();
        }
      });
      break;
    case "lines":
      lineFill(() => {
        ctx.lineWidth = p * 0.26;
        for (let x = -X - Y; x < X + Y; x += p * 0.72) {
          ctx.beginPath(); ctx.moveTo(x - Y, Y); ctx.lineTo(x + Y, -Y); ctx.stroke();
        }
      });
      break;
  }
}

/** The mould in one colour on a clear canvas. The 3D sole uses this in white and tints it. */
export function drawGrip(canvas: HTMLCanvasElement, spec: GripSpec, colour: string, font: string) {
  const ctx = canvas.getContext("2d")!;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  const k = canvas.width / GRIP_UNITS.w;
  ctx.setTransform(k, 0, 0, k, canvas.width / 2, canvas.height / 2);
  drawMould(ctx, spec, colour, font);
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
  for (let i = 0; i < a.length; i++) a[i] = px[i * 4 + 3];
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

/** A close crop of a pattern for the picker buttons. */
export function drawSwatch(canvas: HTMLCanvasElement, pattern: PatternId, sole: string, grip: string) {
  const ctx = canvas.getContext("2d")!;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = sole;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  const k = canvas.width / 205;
  ctx.setTransform(k, 0, 0, k, canvas.width / 2, canvas.height / 2);
  if (pattern === "nine2five") ctx.translate(0, -PITCH.y / 2);
  drawMould(ctx, { pattern, patternSize: 100, soleText: ["", ""] }, grip, "sans-serif");
  ctx.setTransform(1, 0, 0, 1, 0, 0);
}

/* ───────────────────────── the wrap ───────────────────────── */

const HEEL_REACH = 0.262; // how far the heel patch comes round each side

function heelPath(ctx: CanvasRenderingContext2D, W: number, H: number) {
  const { heelTop, heelMid, heelEnd } = sockShape().marks;
  const N = 40;
  ctx.beginPath();
  for (let i = -N; i <= N; i++) {
    const d = Math.abs(i / N);
    ctx.lineTo((0.5 + (i / N) * HEEL_REACH) * W, (heelMid - (heelMid - heelTop) * (1 - Math.pow(d, 1.5))) * H);
  }
  for (let i = N; i >= -N; i--) {
    const d = Math.abs(i / N);
    ctx.lineTo((0.5 + (i / N) * HEEL_REACH) * W, (heelMid + (heelEnd - heelMid) * (1 - Math.pow(d, 1.5))) * H);
  }
  ctx.closePath();
}

function mirroredLogo(logo: Logo): Logo {
  return { ...logo, u: 1 - logo.u, rotate: -logo.rotate };
}

/** The logo, plus its twin on the other side unless the two would run into each other. */
function logoCopies(logo: Logo): Logo[] {
  if (!logo.both) return [logo];
  const apart = Math.abs(((2 * logo.u + 0.5) % 1) - 0.5) * scaleAt(logo.u, logo.s).cmPerU;
  return apart < Math.max(logo.width, logo.width * logo.ratio) ? [logo] : [logo, mirroredLogo(logo)];
}

/** The knitted colours and logo, laid flat. Left to right is once round the sock, with the back in the middle. */
export function drawWrap(ctx: CanvasRenderingContext2D, W: number, H: number, d: Design) {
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
  ctx.fillRect(W * 0.29, marks.heelMid * H, W * 0.42, (1 - marks.heelMid) * H);

  ctx.fillStyle = c.cuff;
  ctx.fillRect(0, 0, W, marks.cuff * H);
  if (d.stripes) {
    ctx.fillStyle = c.stripe;
    ctx.fillRect(0, marks.cuff * H + 1.1 * cm, W, 1.15 * cm);
    ctx.fillRect(0, marks.cuff * H + 2.95 * cm, W, 0.55 * cm);
  }

  ctx.fillStyle = c.toe;
  ctx.fillRect(0, marks.toe * H, W, H);
  heelPath(ctx, W, H);
  ctx.fillStyle = c.heel;
  ctx.fill();

  // Seams, so the heel and toe still read on a one colour sock.
  ctx.strokeStyle = "rgba(0,0,0,0.13)";
  ctx.lineWidth = Math.max(0.07 * cm, 1);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(0, marks.toe * H);
  ctx.lineTo(W, marks.toe * H);
  ctx.stroke();

  if (d.logo) {
    for (const l of logoCopies(d.logo)) {
      const { cmPerU, cmPerS } = scaleAt(l.u, l.s);
      for (const turn of [-1, 0, 1]) {
        ctx.save();
        ctx.translate((l.u + turn) * W, l.s * H);
        ctx.scale(W / cmPerU, H / cmPerS);
        ctx.rotate((l.rotate * Math.PI) / 180);
        ctx.drawImage(l.img, -l.width / 2, (-l.width * l.ratio) / 2, l.width, l.width * l.ratio);
        ctx.restore();
      }
    }
  }
  ctx.restore();
}

/** True when a spot on the sock is on the logo. Returns which copy was hit. */
export function hitLogo(logo: Logo | null, u: number, s: number): "main" | "mirror" | null {
  if (!logo) return null;
  const test = (l: Logo) => {
    const { cmPerU, cmPerS } = scaleAt(l.u, l.s);
    const du = ((((u - l.u) % 1) + 1.5) % 1) - 0.5;
    const x = du * cmPerU, y = (s - l.s) * cmPerS;
    const a = (-l.rotate * Math.PI) / 180;
    const pad = 0.35;
    return Math.abs(x * Math.cos(a) - y * Math.sin(a)) < l.width / 2 + pad && Math.abs(x * Math.sin(a) + y * Math.cos(a)) < (l.width * l.ratio) / 2 + pad;
  };
  const i = logoCopies(logo).findIndex(test);
  return i === 0 ? "main" : i === 1 ? "mirror" : null;
}

/* ───────────────────────── words ───────────────────────── */

export function describe(d: Design): string[] {
  const text = d.soleText.map((t) => t.trim()).filter(Boolean).join(" / ");
  const p = PATTERNS.find((x) => x.id === d.pattern)!;
  return [
    ...COLOUR_ROLES.filter((r) => r.key !== "stripe" || d.stripes).map((r) => `${r.label}: ${d.colours[r.key].toUpperCase()}`),
    ...(d.stripes ? [] : ["Stripes: none"]),
    d.pattern === "nine2five" ? "Grip pattern: Nine2Five (our current mould)" : `Grip pattern: ${p.label}, size ${d.patternSize}%`,
    `Sole text: ${text || "none"}`,
    d.logo
      ? `Logo: ${d.logo.file.name}, about ${d.logo.width.toFixed(1)} cm wide on the preview${d.logo.rotate ? `, turned ${d.logo.rotate} degrees` : ""}${d.logo.both ? ", on both sides" : ""}`
      : "Logo: none",
  ];
}

/* ───────────────────────── factory template sheet ───────────────────────── */

export interface SheetViews { left: HTMLCanvasElement; right: HTMLCanvasElement; back: HTMLCanvasElement }

/** Same layout as our own factory sheets: expanded view, left, right, back, then the grip mould. */
export function drawSheet(d: Design, views: SheetViews | null, team: string, font: string): HTMLCanvasElement {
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

  /* expanded view, back in the middle like the heel insert on our sheets */
  const ex = { x: 110, y: 330, w: 700, h: 1210 };
  ctx.save();
  ctx.translate(ex.x, ex.y);
  drawWrap(ctx, ex.w, ex.h, d);
  ctx.restore();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  ctx.strokeRect(ex.x, ex.y, ex.w, ex.h);
  [["FRONT", 0], ["LEFT", 0.25], ["BACK / SOLE", 0.5], ["RIGHT", 0.75], ["FRONT", 1]].forEach(([t, u]) =>
    text(String(t), ex.x + ex.w * Number(u), ex.y - 18, 22, 600, GREY, u === 0 ? "left" : u === 1 ? "right" : "center"),
  );
  text("EXPANDED VIEW", ex.x + ex.w / 2, ex.y + ex.h + 62, 34, 700, INK, "center");

  /* pictures */
  const pw = 760;
  (views ? ([["LEFT", views.left], ["RIGHT", views.right], ["BACK", views.back]] as const) : []).forEach(([t, v], i) => {
    const x = 880 + i * (pw + 20);
    const h = (pw * v.height) / v.width;
    ctx.drawImage(v, x, ex.y + (ex.h - h) / 2, pw, h);
    text(t, x + pw / 2, ex.y + ex.h + 62, 34, 700, INK, "center");
  });

  /* mould */
  const gw = 1330, gh = (gw * GRIP_UNITS.h) / GRIP_UNITS.w, gx = 90, gy = 1650;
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
  drawMould(ctx, d, d.colours.grip, font);
  ctx.restore();
  text("SOLE GRIP (toe at the left)", gx + gw / 2, gy + gh + 28, 34, 700, INK, "center");

  /* colours */
  const cx = 1560;
  text("COLOURS", cx, 1700, 34, 700);
  COLOUR_ROLES.filter((r) => r.key !== "stripe" || d.stripes).forEach((r, i) => {
    const x = cx + (i % 2) * 420, y = 1735 + Math.floor(i / 2) * 118;
    ctx.fillStyle = d.colours[r.key];
    ctx.fillRect(x, y, 92, 92);
    ctx.strokeStyle = "#9ca3af";
    ctx.lineWidth = 2;
    ctx.strokeRect(x, y, 92, 92);
    text(r.label, x + 114, y + 40, 32, 700);
    text(d.colours[r.key].toUpperCase(), x + 114, y + 80, 30, 500, GREY);
  });

  /* details */
  const dx = 2440;
  text("DETAILS", dx, 1700, 34, 700);
  ctx.font = `500 30px ${font}`;
  let y = 1765;
  for (const line of describe(d).slice(-3)) {
    let row = "";
    for (const word of line.split(" ")) {
      const next = row ? `${row} ${word}` : word;
      ctx.font = `500 30px ${font}`;
      if (row && ctx.measureText(next).width > 740) { text(row, dx, y, 30, 500); y += 42; row = word; } else row = next;
    }
    text(row, dx, y, 30, 500);
    y += 62;
  }
  text("Preview only. Final colours, sizes and grip are confirmed with you before anything is made.   nine2five.nz", 3190, 2290, 26, 500, GREY, "right");
  return canvas;
}
