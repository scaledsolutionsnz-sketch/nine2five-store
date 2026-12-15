/**
 * Site-wide seasonal notice, shown as the store banner and in the order
 * confirmation email. Driven by the date (NZ time) so it updates itself while
 * nobody is at the keyboard. Returns null when there is nothing to say.
 *
 * Christmas 2026:
 *  - until Fri 11 Dec : gift wrap at checkout (4+ pairs); NZ and AU order-by dates
 *  - 12 Dec – 15 Dec  : same, NZ order-by date only (AU has passed)
 *  - 16 Dec – 25 Dec  : festive banner stays up, orders arrive after Christmas;
 *                       gift wrap no longer offered
 *  - from 26 Dec      : nothing
 */

/**
 * Master switch: while true the store takes no new orders (checkout is blocked
 * server-side and the banner says so). Set to false and redeploy to reopen.
 */
export const STORE_CLOSED = true;
export const STORE_CLOSED_MESSAGE =
  "We've stopped taking orders for now. Thank you for all your support. Meri Kirihimete from the Nine2Five whānau.";

/** NZ wall-clock as a comparable number: YYYYMMDDHH */
function nzKey(now: Date): number {
  const nz = new Date(now.toLocaleString("en-US", { timeZone: "Pacific/Auckland" }));
  return nz.getFullYear() * 1_000_000 + (nz.getMonth() + 1) * 10_000 + nz.getDate() * 100 + nz.getHours();
}

/** Gift wrap can only be ticked at checkout once the order has this many pairs. */
export const GIFT_WRAP_MIN_PAIRS = 4;
/** Written to orders.notes when the customer chose gift wrap; admin looks for it. */
export const GIFT_WRAP_NOTE = "Gift wrap requested";
export function isGiftWrapOrder(notes: string | null | undefined): boolean {
  return !!notes && notes.toLowerCase().includes("gift wrap");
}

/** True while the gift-wrap option should be offered at checkout. */
export function giftWrapAvailable(now: Date = new Date()): boolean {
  const key = nzKey(now);
  return key >= 2026112800 && key < 2026121600;
}

export function shippingNotice(now: Date = new Date()): string | null {
  if (STORE_CLOSED) return STORE_CLOSED_MESSAGE;
  const key = nzKey(now);
  if (key < 2026112800) return null;
  if (key < 2026121200) {
    return `Christmas at Nine2Five: order ${GIFT_WRAP_MIN_PAIRS} or more pairs and choose Gift Wrap at checkout. Aotearoa, order by Tuesday 15 December. Australia, order by Friday 11 December.`;
  }
  if (key < 2026121600) {
    return `Christmas at Nine2Five: order ${GIFT_WRAP_MIN_PAIRS} or more pairs and choose Gift Wrap at checkout. Aotearoa, order by Tuesday 15 December for delivery before Christmas.`;
  }
  if (key < 2026122600) {
    return "Meri Kirihimete from the Nine2Five whānau. Orders placed now will arrive after Christmas Day.";
  }
  return null;
}
