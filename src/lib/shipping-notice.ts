/**
 * Site-wide seasonal notice, shown as the store banner and in the order
 * confirmation email. Driven by the date (NZ time) so it updates itself while
 * nobody is at the keyboard. Returns null when there is nothing to say.
 *
 * Christmas 2026:
 *  - until Fri 11 Dec : NZ and AU order-by dates
 *  - 12 Dec – 18 Dec  : NZ order-by date only (AU has passed)
 *  - after 18 Dec     : nothing
 */
export function shippingNotice(now: Date = new Date()): string | null {
  // NZ wall-clock as a comparable number: YYYYMMDDHH
  const nz = new Date(now.toLocaleString("en-US", { timeZone: "Pacific/Auckland" }));
  const key = nz.getFullYear() * 1_000_000 + (nz.getMonth() + 1) * 10_000 + nz.getDate() * 100 + nz.getHours();

  if (key < 2026112800) return null;
  if (key < 2026121200) {
    return "Christmas at Nine2Five: get your socks under the tree in time. Aotearoa, order by Friday 18 December. Australia, order by Friday 11 December.";
  }
  if (key < 2026121900) {
    return "Christmas at Nine2Five: get your socks under the tree in time. Aotearoa, order by Friday 18 December for delivery before Christmas.";
  }
  return null;
}
