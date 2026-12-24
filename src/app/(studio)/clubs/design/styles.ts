/* Quick starts for clubs: pick two colours, tap a style. */
import { MAX_RINGS, type Design, type PartKey, type Rings } from "./sock-art";

export const SWATCHES: Array<[string, string]> = [
  ["#ffffff", "White"], ["#f3e9d2", "Cream"], ["#c3c7cc", "Silver"], ["#6b7280", "Grey"], ["#33383d", "Charcoal"], ["#111111", "Black"],
  ["#15224a", "Navy"], ["#1f3fae", "Royal"], ["#2563eb", "Blue"], ["#7cc4ee", "Sky"], ["#0f8f8a", "Teal"], ["#12402a", "Forest"],
  ["#2e8b28", "Green"], ["#9bd12f", "Lime"], ["#facc15", "Gold"], ["#f59e0b", "Amber"], ["#f97316", "Orange"], ["#dc2626", "Red"],
  ["#7a1630", "Maroon"], ["#ec4899", "Pink"], ["#f7b6d2", "Light pink"], ["#6d28d9", "Purple"], ["#b9a2e8", "Lilac"], ["#6b4423", "Brown"],
];
export const colourName = (hex: string) => SWATCHES.find(([c]) => c === hex.toLowerCase())?.[1] ?? hex.toUpperCase();

/** The deeper shade our plush socks use for the heel, sole and toe. */
export const deeper = (hex: string) => "#" + [1, 3, 5].map((i) => Math.round(parseInt(hex.slice(i, i + 2), 16) * 0.815).toString(16).padStart(2, "0")).join("");

type Look = { parts?: PartKey[]; rings?: Pick<Rings, "count" | "width" | "gap" | "start"> }; // parts are the ones in the second colour
export const STYLES: Array<{ id: string; name: string } & Look> = [
  { id: "twin", name: "Twin stripes", rings: { count: 2, width: 0.9, gap: 0.6, start: 0.08 } },
  { id: "plain", name: "Plain" },
  { id: "triple", name: "Three stripes", rings: { count: 3, width: 0.6, gap: 0.5, start: 0.075 } },
  { id: "hoops", name: "Hoops", rings: { count: 4, width: 1.6, gap: 1.6, start: 0.045 } },
  { id: "big", name: "Big stripe", rings: { count: 1, width: 3.2, gap: 0.6, start: 0.1 } },
  { id: "band", name: "Top band", parts: ["cuff"], rings: { count: 1, width: 3.4, gap: 0.6, start: 0 } },
  { id: "heel", name: "Heel and toe", parts: ["heel", "toe"] },
  { id: "kit", name: "Full contrast", parts: ["cuff", "heel", "toe", "sole"], rings: { count: 1, width: 3.4, gap: 0.6, start: 0 } },
];

/** The colours and rings of a style in a club's two colours. */
export function styleLook(id: string, main: string, second: string): Pick<Design, "colours" | "rings"> & { gripColour: string } {
  const { parts = [], rings } = STYLES.find((s) => s.id === id) ?? STYLES[0];
  const of = (k: PartKey) => (parts.includes(k) ? second : main);
  return {
    colours: { body: of("body"), cuff: of("cuff"), heel: of("heel"), toe: of("toe"), sole: of("sole") },
    rings: { count: 0, width: 0.9, gap: 0.6, start: 0.08, ...rings, colours: Array(MAX_RINGS).fill(second) },
    gripColour: parts.includes("sole") ? main : second,
  };
}

/** Changes a club colour everywhere it is used. Picking the other club colour swaps the two. */
export function recolour(d: Design, which: "main" | "second", to: string): Design {
  const { main, second } = d.club;
  if (to === d.club[which]) return d;
  const club = which === "main" ? { main: to, second: to === second ? main : second } : { main: to === main ? second : main, second: to };
  const swap = (c: string) => (c === main ? club.main : c === second ? club.second : c === deeper(main) ? deeper(club.main) : c);
  return {
    ...d,
    club,
    colours: { body: swap(d.colours.body), cuff: swap(d.colours.cuff), heel: swap(d.colours.heel), toe: swap(d.colours.toe), sole: swap(d.colours.sole) },
    rings: { ...d.rings, colours: d.rings.colours.map(swap) },
    grip: { ...d.grip, colour: swap(d.grip.colour), textColour: d.grip.textColour && swap(d.grip.textColour) },
    size: { ...d.size, colour: d.size.colour && swap(d.size.colour) },
    pictures: d.pictures.map((p) => (p.ink ? { ...p, ink: swap(p.ink) } : p)),
  };
}

const PAIRS = [
  ["#15224a", "#facc15"], ["#dc2626", "#ffffff"], ["#111111", "#facc15"], ["#12402a", "#ffffff"], ["#7a1630", "#7cc4ee"], ["#1f3fae", "#ffffff"], ["#111111", "#dc2626"],
  ["#ffffff", "#15224a"], ["#12402a", "#facc15"], ["#6d28d9", "#facc15"], ["#f97316", "#111111"], ["#7cc4ee", "#15224a"], ["#ffffff", "#dc2626"], ["#0f8f8a", "#ffffff"], ["#111111", "#ffffff"],
];
/** A style and colours at random, never the ones already on the sock. */
export function surprise(now: Design): { style: string; main: string; second: string } {
  const any = <T,>(list: T[]) => list[Math.floor(Math.random() * list.length)];
  const [main, second] = any(PAIRS.filter(([m, s]) => m !== now.club.main || s !== now.club.second));
  return { style: any(STYLES.filter((s) => s.id !== "plain" && s.id !== now.style)).id, main, second };
}
