import { NextRequest, NextResponse } from "next/server";
import { stripe } from "@/lib/stripe";
import type { CartItem } from "@/types/database";
import { calculateShippingByPairs } from "@/lib/shipping";
import { STORE_CLOSED, STORE_CLOSED_MESSAGE } from "@/lib/shipping-notice";

// Read the affiliate referral cookie server-side, so attribution does not depend
// on the client PATCH running (express/Stripe Link can confirm without it).
function readRefCookie(req: NextRequest): string {
  const raw = req.cookies.get("n2f_ref")?.value ?? "";
  return raw.toLowerCase().replace(/[^a-z0-9_-]/g, "").slice(0, 50);
}

// Pull a Black/White colour choice out of a product name (e.g. "Basic — Black" or
// "Basic Grip Sock (White)"). Only matches the explicit colour markers the Basic
// picker uses, so product names like "Black Kahotea" don't false-match. Carried in
// items_min as `c` so the webhook can label the order line (the "Basic" product in
// the DB has no colour variant, so this is the only signal).
function colourTag(name?: string): "black" | "white" | undefined {
  const m = /\((black|white)\)|—\s*(black|white)\b/i.exec(name ?? "");
  if (!m) return undefined;
  return (m[1] || m[2]).toLowerCase() as "black" | "white";
}

export async function POST(req: NextRequest) {
  // Store is closed: never create a PaymentIntent, so nothing can be paid for.
  if (STORE_CLOSED) return NextResponse.json({ closed: true, error: STORE_CLOSED_MESSAGE }, { status: 503 });
  try {
    const { items, country } = await req.json() as { items: CartItem[]; country: string };
    if (!items?.length) return NextResponse.json({ error: "No items" }, { status: 400 });

    const totalPairs = items.reduce((sum, i) => sum + i.quantity, 0);
    const { cost: shipping, isBulk } = calculateShippingByPairs(totalPairs, country || "NZ");

    if (isBulk) {
      return NextResponse.json({ isBulk: true });
    }

    const subtotal = items.reduce((sum, i) => sum + i.price * i.quantity, 0);
    const total = subtotal + shipping;

    const metadata: Record<string, string> = {
      subtotal: String(subtotal),
      shipping: String(shipping),
      country,
      // Attach affiliate attribution + a compact item list at creation, so they
      // survive even if the client PATCH never runs (Stripe Link / express checkout).
      affiliate_code: readRefCookie(req),
    };
    // Compact items [{v:variantId,q,p}] — the webhook rebuilds line items from this
    // when the client metadata is missing. Stripe caps a metadata value at 500 chars,
    // so only attach when it fits (normal carts do; the full PATCH covers the rest).
    const itemsMin = JSON.stringify(items.map((i) => {
      const c = colourTag(i.productName);
      return c ? { v: i.variantId, q: i.quantity, p: i.price, c } : { v: i.variantId, q: i.quantity, p: i.price };
    }));
    if (itemsMin.length <= 480) metadata.items_min = itemsMin;

    const paymentIntent = await stripe.paymentIntents.create({
      amount: total,
      currency: "nzd",
      automatic_payment_methods: { enabled: true },
      metadata,
    });

    return NextResponse.json({
      clientSecret: paymentIntent.client_secret,
      total,
      shipping,
      subtotal,
    });
  } catch (err) {
    console.error(err);
    return NextResponse.json({ error: "Failed" }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const body = await req.json() as {
      clientSecret: string;
      amount_only?: boolean;
      subtotal?: number;
      email?: string;
      shippingAddress?: Record<string, string>;
      items?: Array<{ variantId?: string; price: number; quantity: number; productName?: string }>;
      shipping?: number;
      discount_code?: string | null;
      discount_amount?: number;
      affiliate_code?: string | null;
      session_id?: string | null;
      accepts_marketing?: boolean;
      gift_wrap?: boolean;
    };

    const piId = body.clientSecret.split("_secret_")[0];
    const discountAmt = body.discount_amount ?? 0;
    const shipping = body.shipping ?? 0;

    // Lightweight amount-only update (called when discount codes change)
    if (body.amount_only) {
      const subtotal = body.subtotal ?? 0;
      const newTotal = Math.max(subtotal + shipping - discountAmt, 50);
      await stripe.paymentIntents.update(piId, { amount: newTotal });
      return NextResponse.json({ ok: true, total: newTotal });
    }

    // Full update at submit time (includes metadata for webhook)
    const items = body.items ?? [];
    const subtotal = items.reduce((s, i) => s + i.price * i.quantity, 0);
    const newTotal = Math.max(subtotal + shipping - discountAmt, 50);

    const addr = body.shippingAddress ?? {};

    const metadata: Record<string, string> = {
      email: body.email || "",
      shippingAddress: JSON.stringify(addr),
      shipping: String(shipping),
      subtotal: String(subtotal),
      discount_code: body.discount_code || "",
      discount_amount: String(discountAmt),
      // Prefer the server-read cookie (set at PI creation); fall back to the
      // client value. Avoids clobbering the creation-time code with an empty one.
      affiliate_code: readRefCookie(req) || (body.affiliate_code ?? ""),
      session_id: body.session_id || "",
      accepts_marketing: body.accepts_marketing ? "1" : "0",
      // Christmas gift wrap (free, 4+ pairs). The webhook writes it onto the order
      // so it shows in admin and in the confirmation email.
      gift_wrap: body.gift_wrap ? "1" : "0",
    };
    // Compact line items (variant/qty/price). Stripe caps EACH metadata value at 500
    // chars — a verbose items list overflowed it and made this whole update FAIL, which
    // both blocked checkout ("check your connection") and left orders with no address.
    // The webhook rebuilds full line items from this compact list (items_min). `c`
    // carries a Basic Black/White colour choice (the DB "Basic" product has no colour).
    const itemsMin = JSON.stringify(items.map((i) => {
      const c = colourTag(i.productName);
      return c ? { v: i.variantId, q: i.quantity, p: i.price, c } : { v: i.variantId, q: i.quantity, p: i.price };
    }));
    if (itemsMin.length <= 480) metadata.items_min = itemsMin;

    // We deliberately do NOT set the PI's `shipping` field. Setting it with the secret
    // key makes Stripe reject the client's publishable-key confirmation ("shipping was
    // last set with a restricted key"), which breaks checkout (incl. Link). The address
    // rides in metadata.shippingAddress, which the webhook reads as its primary source.
    await stripe.paymentIntents.update(piId, {
      amount: newTotal,
      metadata,
    });

    return NextResponse.json({ ok: true, total: newTotal });
  } catch (err) {
    console.error(err);
    return NextResponse.json({ error: "Failed" }, { status: 500 });
  }
}
