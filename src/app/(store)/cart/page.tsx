"use client";

import { SockTile } from "@/components/wave/sock-tile";
import Link from "next/link";
import { Trash2, Minus, Plus, ShoppingBag, Gift } from "lucide-react";
import { useCart } from "@/lib/cart-context";
import { calculateShippingByPairs } from "@/lib/shipping";
import { GIFT_WRAP_MIN_PAIRS, boxingDayOn, giftWrapAvailable } from "@/lib/shipping-notice";

export default function CartPage() {
  const { items, removeItem, updateQuantity, total, count, bundleDiscount } = useCart();
  const { cost: shipping, isBulk, delivery } = calculateShippingByPairs(count, "NZ");

  if (count === 0) {
    return (
      <div style={{ background: "#edf3e6", minHeight: "100vh", paddingTop: 72, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: "72px 20px 80px", textAlign: "center" }}>
        <div style={{ width: 72, height: 72, borderRadius: 20, background: "rgba(31,107,42,0.1)", border: "1px solid rgba(31,107,42,0.18)", display: "flex", alignItems: "center", justifyContent: "center", marginBottom: 28 }}>
          <ShoppingBag style={{ width: 30, height: 30, color: "rgba(31,107,42,1)" }} />
        </div>
        <h1 className="font-display font-black text-[#0a2a15]" style={{ fontSize: "clamp(1.8rem, 4vw, 2.4rem)", letterSpacing: "-0.02em", marginBottom: 10 }}>Your cart is empty</h1>
        <p style={{ color: "rgba(10,42,21,0.72)", fontSize: 15, marginBottom: 36, maxWidth: 280 }}>Looks like you haven't added any grip socks yet.</p>
        <Link href="/shop" style={{ background: "#1f6b2a", color: "#fff", fontWeight: 700, fontSize: 15, padding: "15px 36px", borderRadius: 999, textDecoration: "none", display: "inline-block" }}>
          Shop the socks
        </Link>
        <Link href="/" style={{ marginTop: 16, color: "rgba(10,42,21,0.72)", fontSize: 15, textDecoration: "none", display: "block" }} className="hover:text-[#0a2a15] transition-colors">
          Back to home
        </Link>
      </div>
    );
  }

  return (
    <div style={{ background: "#edf3e6", minHeight: "100vh" }}>
      <style>{`
        .cart-container { max-width: 1280px; margin: 0 auto; padding: 48px 48px 110px; }
        .cart-layout { display: grid; grid-template-columns: minmax(0, 1fr) 380px; gap: 42px; align-items: start; }
        .cart-item { display: grid; grid-template-columns: 96px 1fr auto; grid-template-rows: auto auto; grid-template-areas: "img meta actions" "img footer footer"; gap: 4px 18px; align-items: start; padding: 18px; border-radius: 18px; background: rgba(251,253,248,0.92); border: 1px solid rgba(10,42,21,0.13); margin-bottom: 14px; }
        .ci-img { grid-area: img; }
        .ci-meta { grid-area: meta; padding-top: 2px; min-width: 0; }
        .ci-actions { grid-area: actions; display: flex; flex-direction: column; align-items: flex-end; gap: 12px; padding-top: 2px; }
        .ci-footer { grid-area: footer; display: flex; align-items: center; gap: 8px; padding-bottom: 2px; }
        .ci-price-mobile { display: none; font-weight: 700; font-size: 15px; color: #0a2a15; }
        .ci-delete-mobile { display: none; background: none; border: none; cursor: pointer; color: rgba(10,42,21,0.72); padding: 0; }
        .ci-delete-mobile:hover { color: #b3261e; }
        .order-summary-card { padding: 30px; border-radius: 20px; background: rgba(251,253,248,0.94); border: 1px solid rgba(10,42,21,0.13); position: sticky; top: 96px; }
        @media (max-width: 900px) { .cart-layout { grid-template-columns: 1fr; } .cart-container { padding: 40px 32px 90px; } }
        @media (max-width: 640px) { .cart-container { padding: 32px 20px 90px; } }
        @media (max-width: 560px) {
          .cart-item { grid-template-columns: 76px 1fr; grid-template-areas: "img meta" "img footer"; gap: 6px 14px; padding: 14px; }
          .ci-img { width: 76px !important; height: 76px !important; }
          .ci-actions { display: none; }
          .ci-price-mobile { display: block; margin-left: auto; margin-right: 14px; }
          .ci-delete-mobile { display: flex; align-items: center; }
          .ci-footer { justify-content: flex-start; gap: 0; }
        }
      `}</style>
      <div className="cart-container">
        <h1 className="font-display font-black text-[#0a2a15]" style={{ fontSize: "clamp(2.4rem, 5vw, 4rem)", lineHeight: 1.05, marginBottom: 28 }}>Your cart</h1>

        <div className="cart-layout">
          {/* Items */}
          <div>
            {items.map((item) => (
              <div key={`${item.variantId}-${item.productName}`} className="cart-item">
                {/* Image */}
                <div className="ci-img" style={{ position: "relative", width: 96, height: 96, borderRadius: 12, overflow: "hidden", background: "#fbfdf8" }}>
                  <SockTile name={item.productName} photo={item.imageUrl} sizes="96px" />
                </div>

                {/* Name + size */}
                <div className="ci-meta">
                  <p style={{ fontWeight: 700, fontSize: 15, color: "#0a2a15", marginBottom: 4, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{item.productName}</p>
                  <p style={{ fontSize: 15, color: "rgba(10,42,21,0.72)" }}>Size {item.size}</p>
                </div>

                {/* Price + delete — desktop only */}
                <div className="ci-actions">
                  <span style={{ fontWeight: 700, fontSize: 15, color: "#0a2a15" }}>${((item.price * item.quantity) / 100).toFixed(2)}</span>
                  <button onClick={() => removeItem(item.variantId, item.productName)} style={{ background: "none", border: "none", cursor: "pointer", color: "rgba(10,42,21,0.72)", padding: 0 }} className="hover:text-red-400 transition-colors">
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>

                {/* Qty + mobile price/delete */}
                <div className="ci-footer">
                  <button onClick={() => updateQuantity(item.variantId, item.productName, item.quantity - 1)} style={{ width: 30, height: 30, borderRadius: 8, background: "rgba(255,255,255,0.6)", border: "1px solid rgba(10,42,21,0.13)", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", color: "#0a2a15" }}>
                    <Minus className="h-3 w-3" />
                  </button>
                  <span style={{ fontWeight: 700, fontSize: 15, color: "#0a2a15", width: 24, textAlign: "center" }}>{item.quantity}</span>
                  <button onClick={() => updateQuantity(item.variantId, item.productName, item.quantity + 1)} style={{ width: 30, height: 30, borderRadius: 8, background: "rgba(255,255,255,0.6)", border: "1px solid rgba(10,42,21,0.13)", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", color: "#0a2a15" }}>
                    <Plus className="h-3 w-3" />
                  </button>
                  <span className="ci-price-mobile">${((item.price * item.quantity) / 100).toFixed(2)}</span>
                  <button className="ci-delete-mobile" onClick={() => removeItem(item.variantId, item.productName)}>
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}

          </div>

          {/* Summary */}
          <div className="order-summary-card">
            <h2 style={{ fontSize: 24, marginBottom: 20 }}>Your order</h2>
            <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 14 }}>
              <span style={{ fontSize: 15, color: "rgba(10,42,21,0.72)" }}>Subtotal ({count} {count === 1 ? "item" : "items"})</span>
              <span style={{ fontSize: 15, color: "#0a2a15", fontWeight: 600 }}>${(total / 100).toFixed(2)}</span>
            </div>
            {bundleDiscount > 0 && (
              <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 14 }}>
                <span style={{ fontSize: 15, color: "#1f6b2a" }}>{boxingDayOn() ? "Boxing Day: 3 for $50" : "3 for $50 deal"}</span>
                <span style={{ fontSize: 15, color: "#1f6b2a", fontWeight: 700 }}>−${(bundleDiscount / 100).toFixed(2)}</span>
              </div>
            )}
            <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 6 }}>
              <span style={{ fontSize: 15, color: "rgba(10,42,21,0.72)" }}>Shipping (NZ)</span>
              <span style={{ fontSize: 15, color: "#0a2a15", fontWeight: 600 }}>
                {isBulk ? <span style={{ color: "#b3261e", fontSize: 14 }}>Contact us</span> : `$${(shipping / 100).toFixed(2)}`}
              </span>
            </div>
            {!isBulk && delivery && <p style={{ fontSize: 14, color: "rgba(10,42,21,0.72)", marginBottom: 16 }}>{delivery}</p>}
            {isBulk && <p style={{ fontSize: 14, color: "#b3261e", marginBottom: 16 }}>Please contact us directly for bulk shipping rates.</p>}
            {!isBulk && (
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", paddingTop: 20, marginTop: 20, borderTop: "1px solid rgba(10,42,21,0.13)", fontSize: 24, fontWeight: 700, color: "#0a2a15" }}>
                <span>Total</span>
                <span>${((total + shipping - bundleDiscount) / 100).toFixed(2)} <span style={{ fontSize: 15, fontWeight: 600, color: "rgba(10,42,21,0.72)" }}>NZD</span></span>
              </div>
            )}
            {!isBulk && giftWrapAvailable() && (
              <div style={{ display: "flex", alignItems: "center", gap: 10, marginTop: 18, padding: "12px 14px", borderRadius: 12, background: count >= GIFT_WRAP_MIN_PAIRS ? "rgba(31,107,42,0.1)" : "rgba(255,255,255,0.59)", border: `1px solid ${count >= GIFT_WRAP_MIN_PAIRS ? "rgba(31,107,42,0.4)" : "rgba(10,42,21,0.13)"}` }}>
                <Gift style={{ width: 16, height: 16, color: count >= GIFT_WRAP_MIN_PAIRS ? "#1f6b2a" : "rgba(10,42,21,0.72)", flexShrink: 0 }} />
                <p style={{ fontSize: 14, color: "rgba(10,42,21,0.8)", lineHeight: 1.5, margin: 0 }}>
                  {count >= GIFT_WRAP_MIN_PAIRS
                    ? <><strong style={{ color: "#0a2a15" }}>Free Christmas gift wrap</strong> is available for this order. Choose it at checkout.</>
                    : <>Add {GIFT_WRAP_MIN_PAIRS - count} more pair{GIFT_WRAP_MIN_PAIRS - count === 1 ? "" : "s"} to unlock <strong style={{ color: "#0a2a15" }}>free Christmas gift wrap</strong>.</>}
                </p>
              </div>
            )}
            {isBulk ? (
              <a href="mailto:nine2five.co.nz@gmail.com" style={{ display: "block", width: "100%", marginTop: 18, padding: "14px 0", borderRadius: 999, background: "#1f6b2a", color: "#fff", fontWeight: 700, fontSize: 15, textAlign: "center", textDecoration: "none" }}>
                Contact Us for Bulk Rates
              </a>
            ) : (
              <Link href="/checkout" style={{ display: "block", width: "100%", marginTop: 24, padding: "16px 0", borderRadius: 999, background: "#1f6b2a", color: "#fff", fontWeight: 700, fontSize: 15, textAlign: "center", textDecoration: "none" }}>
                Checkout
              </Link>
            )}
            <Link href="/shop" style={{ display: "block", textAlign: "center", fontSize: 15, color: "rgba(10,42,21,0.72)", textDecoration: "none", marginTop: 16 }} className="hover:text-[#0a2a15] transition-colors">
              Continue shopping →
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
