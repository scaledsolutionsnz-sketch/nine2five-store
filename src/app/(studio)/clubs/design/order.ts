/* The rules for a team order. The page and the email endpoint both read these. */
import { SIZES } from "@/lib/products";

export { SIZES };
export type SizeId = (typeof SIZES)[number];

/** Fewest pairs we can make in any one size. */
export const MIN_PAIRS = 50;
/** Added to every pair when a team uses its own artwork as the grip. */
export const CUSTOM_GRIP_EXTRA = 1.5;
/** Added to every pair for a team's own packaging. Ours is free. */
export const CUSTOM_PACK_EXTRA = 1;
export type Packaging = "ours" | "custom";

export type Quantities = Record<SizeId, string>;
export const NO_PAIRS = Object.fromEntries(SIZES.map((s) => [s, ""])) as Quantities;

export interface Order {
  lines: Array<{ size: SizeId; pairs: number }>;
  total: number;
  /** What still needs fixing, in words the customer can read. Empty when it is fine. */
  problem: string;
}

export function readOrder(q: Record<string, unknown>): Order {
  const lines: Order["lines"] = [];
  let problem = "";
  for (const size of SIZES) {
    const raw = String(q[size] ?? "").trim();
    if (!raw || /^0+$/.test(raw)) continue;
    const pairs = /^\d{1,5}$/.test(raw) ? Number(raw) : NaN;
    if (!Number.isFinite(pairs)) problem ||= `Please use a whole number for size ${size}.`;
    else if (pairs < MIN_PAIRS) problem ||= `Size ${size} needs at least ${MIN_PAIRS} pairs. You have ${pairs}.`;
    else lines.push({ size, pairs });
  }
  if (!problem && !lines.length) problem = `Tell us how many pairs you want. The minimum is ${MIN_PAIRS} pairs in each size you order.`;
  return { lines, total: lines.reduce((sum, l) => sum + l.pairs, 0), problem };
}

export const money = (n: number) => `$${n.toLocaleString("en-NZ", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
