/**
 * Site-wide seasonal notice, shown as the store banner and in the order
 * confirmation email. Driven by the date (NZ time) so it updates itself while
 * nobody is at the keyboard. Returns null when there is nothing to say.
 *
 * Christmas 2026:
 *  - until Fri 11 Dec   : gift wrap at checkout (3+ pairs); NZ and AU cut-offs
 *  - 12 Dec – 18 Dec    : same, NZ cut-off only (AU has passed)
 *  - 19 Dec – 25 Dec    : festive theme stays on, no cut-off message
 *  - after 25 Dec       : nothing
 */

/** NZ wall-clock as a comparable number: YYYYMMDDHH */
function nzKey(now: Date): number {
  const nz = new Date(now.toLocaleString("en-US", { timeZone: "Pacific/Auckland" }));
  return nz.getFullYear() * 1_000_000 + (nz.getMonth() + 1) * 10_000 + nz.getDate() * 100 + nz.getHours();
}

/** Gift-wrap rules shown across the store. */
export const GIFT_WRAP_MIN_PAIRS = 3;
/** Written to orders.notes when the customer chose gift wrap; admin looks for it. */
export const GIFT_WRAP_NOTE = "Gift wrap requested";
export function isGiftWrapOrder(notes: string | null | undefined): boolean {
  return !!notes && notes.toLowerCase().includes("gift wrap");
}

/** True while the Christmas look (icons, banner styling) should be on. */
export function christmasThemeActive(now: Date = new Date()): boolean {
  const key = nzKey(now);
  return key >= 2026112800 && key < 2026122600;
}

/** True while the gift-wrap option should be offered at checkout. */
export function giftWrapAvailable(now: Date = new Date()): boolean {
  const key = nzKey(now);
  return key >= 2026112800 && key < 2026121900;
}

export function shippingNotice(now: Date = new Date()): string | null {
  const key = nzKey(now);
  if (key < 2026112800) return null;
  if (key < 2026121200) {
    return "Christmas at Nine2Five: choose Gift Wrap at checkout on orders of 3 or more pairs and your socks arrive wrapped, ready for under the tree. Aotearoa, order by Friday 18 December. Australia, order by Friday 11 December.";
  }
  if (key < 2026121900) {
    return "Christmas at Nine2Five: choose Gift Wrap at checkout on orders of 3 or more pairs and your socks arrive wrapped, ready for under the tree. Aotearoa, order by Friday 18 December for delivery before Christmas.";
  }
  return null;
}
