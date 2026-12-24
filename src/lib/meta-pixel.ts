/**
 * Meta (Facebook and Instagram) Pixel, the "Nine2Five website" dataset. The ID is public,
 * not a secret. It is off in development, and while it is null no pixel loads and every
 * helper below does nothing.
 */
export const META_PIXEL_ID: string | null =
  process.env.NEXT_PUBLIC_META_PIXEL_ID || (process.env.NODE_ENV === "production" ? "1851096132768088" : null);

type Item = { productId: string; quantity: number; price: number };

/**
 * Send a standard event. After a full page load (coming back from Stripe) the page
 * can be ready before the pixel script is, so wait for it for up to 10 seconds.
 */
export function trackMeta(event: string, data?: Record<string, unknown>, eventId?: string) {
  if (!META_PIXEL_ID || typeof window === "undefined") return;
  const send = (triesLeft: number) => {
    if (window.fbq) {
      window.fbq("track", event, data ?? {}, ...(eventId ? [{ eventID: eventId }] : []));
    } else if (triesLeft > 0) {
      setTimeout(() => send(triesLeft - 1), 250);
    }
  };
  send(40);
}

/** Event details for a list of items. Prices come in as cents. */
export function metaItems(items: Item[], valueCents?: number, currency = "NZD") {
  const cents = valueCents ?? items.reduce((s, i) => s + i.price * i.quantity, 0);
  return {
    value: cents / 100,
    currency,
    content_type: "product",
    content_ids: items.map((i) => i.productId),
    contents: items.map((i) => ({ id: i.productId, quantity: i.quantity, item_price: i.price / 100 })),
    num_items: items.reduce((s, i) => s + i.quantity, 0),
  };
}
