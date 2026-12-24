/**
 * Prices for custom club socks, in NZD with GST included. The club page, the sock
 * designer and the design email all read these, so change them here only.
 * The price depends on the whole order, so 50 pairs in each size counts as 100.
 */
export const CLUB_TIERS = [
  { from: 50, to: 99, price: 20 },
  { from: 100, to: 149, price: 17 },
  { from: 150, to: null, price: 15 },
] as const;

/** Price for each pair in an order of this many pairs. */
export function clubPrice(pairs: number): number {
  return [...CLUB_TIERS].reverse().find((t) => pairs >= t.from)?.price ?? CLUB_TIERS[0].price;
}
