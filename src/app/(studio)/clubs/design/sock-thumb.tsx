/* A small flat drawing of the sock from the side, cut from the same shape as the 3D one. */
import type { Design } from "./sock-art";
import { ringSpans } from "./sock-art";
import { patchEdge, sockShape } from "./sock-shape";

type P = [number, number];
const W = 28, H = 26;

const drawn = (() => {
  let made: ReturnType<typeof make> | null = null;
  return () => (made ??= make());
})();

function make() {
  const { points, rows, cols, marks } = sockShape();
  const spot = (u: number, s: number): P => {
    const [x, y] = points[Math.round(s * rows)][Math.round(u * cols)];
    return [W - 1.2 - x, H - 0.7 - y];
  };
  const path = (list: P[]) => "M" + list.map(([x, y]) => `${x.toFixed(2)} ${y.toFixed(2)}`).join("L") + "Z";
  /** A slice of the sock between two places along it. */
  const slice = (from: number, to: number) => {
    const a = Math.max(from, 0), b = Math.min(to, 1), n = Math.max(2, Math.ceil((b - a) * 70));
    const steps = Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n);
    return b <= a ? "" : path([...steps.map((s) => spot(0, s)), ...steps.reverse().map((s) => spot(0.5, s))]);
  };
  /* the heel and sole run from their front edge round to the back of the sock */
  const part = (id: "heel" | "sole") => {
    const edge = patchEdge(id).filter((_, i, all) => i % 3 === 0 || i === all.length - 1), first = edge[0].s, last = edge[edge.length - 1].s;
    return path([...edge.map((p) => spot(p.u, p.s)), ...Array.from({ length: 25 }, (_, i) => spot(0.5, last + ((first - last) * i) / 24))]);
  };
  const ribs = [0.07, 0.13, 0.19, 0.25, 0.31, 0.37, 0.43].map((u) => "M" + Array.from({ length: 9 }, (_, i) => spot(u, marks.cuff + ((marks.ribEnd - marks.cuff) * i) / 8).map((v) => v.toFixed(2)).join(" ")).join("L"));
  return { slice, all: slice(0, 1), cuff: slice(0, marks.cuff), toe: slice(marks.toe, 1), leg: slice(0, marks.ribEnd), heel: part("heel"), sole: part("sole"), ribs: ribs.join("") };
}

export default function SockThumb({ colours, rings }: Pick<Design, "colours" | "rings">) {
  const d = drawn();
  return (
    <svg viewBox={`0 0 ${W} ${H}`} aria-hidden="true" style={{ display: "block", width: "100%", height: "auto" }}>
      <path d={d.all} fill={colours.body} />
      <path d={d.sole} fill={colours.sole} />
      <path d={d.cuff} fill={colours.cuff} />
      {ringSpans(rings).map((r, i) => <path key={i} d={d.slice(r.from, r.to)} fill={r.colour} />)}
      <path d={d.toe} fill={colours.toe} />
      <path d={d.heel} fill={colours.heel} />
      <path d={d.ribs} fill="none" stroke="#000" strokeOpacity={0.13} strokeWidth={0.16} />
      <path d={d.heel} fill="none" stroke="#000" strokeOpacity={0.12} strokeWidth={0.14} />
      <path d={d.all} fill="none" stroke="#8fa398" strokeOpacity={0.55} strokeWidth={0.22} strokeLinejoin="round" />
    </svg>
  );
}
