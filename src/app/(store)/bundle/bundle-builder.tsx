"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Minus, Plus, X } from "lucide-react";
import { useCart, dealTotalCents, DEAL_SINGLE_CENTS, DEAL_TRIPLE_CENTS, DEAL_NINE_CENTS } from "@/lib/cart-context";

export interface BundleEntry {
  key: string;
  productId: string;
  name: string;
  cartName: string;
  price: number;
  image: string | null;
  variants: Array<{ id: string; size: string; stock: number }>;
}

const GREEN = "#2E8B28";
const SIZES = [1, 3, 9] as const;
const money = (c: number) => `$${(c / 100).toFixed(2).replace(/\.00$/, "")}`;

export function BundleBuilder({ entries, boxingDay = false }: { entries: BundleEntry[]; boxingDay?: boolean }) {
  const router = useRouter();
  const { addItem } = useCart();
  const [target, setTarget] = useState<number>(3);
  // selection key = `${entry.key}|${variant.id}`
  const [sel, setSel] = useState<Record<string, number>>({});

  const picks = useMemo(() => {
    const out: Array<{ entry: BundleEntry; variant: BundleEntry["variants"][number]; qty: number }> = [];
    for (const e of entries) {
      for (const v of e.variants) {
        const qty = sel[`${e.key}|${v.id}`] ?? 0;
        if (qty > 0) out.push({ entry: e, variant: v, qty });
      }
    }
    return out;
  }, [sel, entries]);

  const picked = picks.reduce((n, p) => n + p.qty, 0);
  const remaining = target - picked;
  const list = picks.reduce((n, p) => n + p.qty * p.entry.price, 0);
  const dealTotal = dealTotalCents(target);
  const pay = Math.min(list, dealTotal);
  const saving = list - pay;
  const full = picked === target;

  // Stock is shared between entries that use the same variant (Basic Black / Basic White).
  const usedOf = (variantId: string) =>
    Object.entries(sel).reduce((n, [k, q]) => (k.endsWith(`|${variantId}`) ? n + q : n), 0);

  function change(e: BundleEntry, v: BundleEntry["variants"][number], delta: number) {
    const k = `${e.key}|${v.id}`;
    setSel((prev) => {
      const cur = prev[k] ?? 0;
      let next = cur + delta;
      if (delta > 0) {
        const totalNow = Object.values(prev).reduce((a, b) => a + b, 0);
        if (totalNow >= target) return prev;
        const used = Object.entries(prev).reduce((n, [kk, q]) => (kk.endsWith(`|${v.id}`) ? n + q : n), 0);
        if (used >= v.stock) return prev;
      }
      next = Math.max(0, next);
      const copy = { ...prev };
      if (next === 0) delete copy[k];
      else copy[k] = next;
      return copy;
    });
  }

  function chooseTarget(n: number) {
    setTarget(n);
    // Trim the selection if the new bundle is smaller than what is picked.
    setSel((prev) => {
      let total = Object.values(prev).reduce((a, b) => a + b, 0);
      if (total <= n) return prev;
      const copy = { ...prev };
      for (const k of Object.keys(copy).reverse()) {
        while (copy[k] > 0 && total > n) {
          copy[k] -= 1;
          total -= 1;
        }
        if (copy[k] === 0) delete copy[k];
        if (total <= n) break;
      }
      return copy;
    });
  }

  function addBundle() {
    if (!full) return;
    for (const p of picks) {
      addItem({
        productId: p.entry.productId,
        variantId: p.variant.id,
        productName: p.entry.cartName,
        size: p.variant.size,
        price: p.entry.price,
        compareAtPrice: null,
        imageUrl: p.entry.image,
        quantity: p.qty,
      });
    }
    router.push("/cart");
  }

  const slotThumbs: Array<string | null | undefined> = [];
  for (const p of picks) for (let i = 0; i < p.qty; i++) slotThumbs.push(p.entry.image ?? "");

  return (
    <div style={{ background: "#06150c", minHeight: "100vh", paddingBottom: 210 }}>
      <div style={{ maxWidth: 1100, margin: "0 auto", padding: "48px 20px 0" }}>
        <p style={{ color: GREEN, fontSize: 12, fontWeight: 700, letterSpacing: "0.35em", textTransform: "uppercase", margin: 0 }}>{boxingDay ? "Boxing Day" : "Bundle"}</p>
        <h1 style={{ color: "#fff", fontFamily: "Outfit, sans-serif", fontWeight: 800, fontSize: "clamp(38px, 7vw, 68px)", lineHeight: 0.98, margin: "10px 0 12px" }}>
          {boxingDay ? <>Any 3 pairs for {money(DEAL_TRIPLE_CENTS)}</> : "Build your bundle"}
        </h1>
        <p style={{ color: "rgba(255,255,255,0.65)", fontSize: 17, margin: "0 0 28px" }}>
          1 pair {money(DEAL_SINGLE_CENTS)}. Any 3 pairs {money(DEAL_TRIPLE_CENTS)}. Any 9 pairs {money(DEAL_NINE_CENTS)}. Mix designs and sizes however you like.
        </p>

        {/* Bundle size */}
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginBottom: 34 }}>
          {SIZES.map((n) => {
            const active = target === n;
            return (
              <button
                key={n}
                onClick={() => chooseTarget(n)}
                style={{
                  flex: "1 1 150px", textAlign: "left", cursor: "pointer", padding: "14px 18px", borderRadius: 14,
                  border: `2px solid ${active ? GREEN : "rgba(255,255,255,0.14)"}`,
                  background: active ? "rgba(46,139,40,0.16)" : "transparent", color: "#fff",
                }}
              >
                <span style={{ display: "block", fontSize: 12, fontWeight: 800, letterSpacing: "0.14em", color: active ? "#6fdc6a" : "rgba(255,255,255,0.45)" }}>{n === 1 ? "SINGLE PAIR" : `BUNDLE OF ${n}`}</span>
                <span style={{ display: "block", fontFamily: "Outfit, sans-serif", fontWeight: 900, fontSize: 28, marginTop: 2 }}>{money(dealTotalCents(n))}</span>
                <span style={{ display: "block", fontSize: 12, color: "rgba(255,255,255,0.5)" }}>{money(dealTotalCents(n) / n)} a pair</span>
              </button>
            );
          })}
        </div>

        {/* Designs */}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(250px, 1fr))", gap: 20 }}>
          {entries.map((e) => {
            const allOut = e.variants.every((v) => v.stock <= 0);
            return (
              <div key={e.key} style={{ background: "#0a1f12", border: "1px solid rgba(255,255,255,0.08)", borderRadius: 16, overflow: "hidden", opacity: allOut ? 0.85 : 1 }}>
                <div style={{ position: "relative", height: 210, background: "#0e2314" }}>
                  {e.image && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={e.image} alt={e.name} style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />
                  )}
                  {allOut && (
                    <div style={{ position: "absolute", inset: 0, background: "rgba(6,21,12,0.62)", display: "flex", alignItems: "center", justifyContent: "center" }}>
                      <span style={{ background: "#fff", color: "#06150C", fontWeight: 900, fontSize: 15, letterSpacing: "0.18em", padding: "9px 18px", borderRadius: 8 }}>SOLD OUT</span>
                    </div>
                  )}
                </div>
                <div style={{ padding: "14px 16px 16px" }}>
                  <p style={{ color: "#fff", fontWeight: 700, fontSize: 16, margin: "0 0 12px" }}>{e.name}</p>
                  {e.variants.map((v) => {
                    const qty = sel[`${e.key}|${v.id}`] ?? 0;
                    const out = v.stock <= 0;
                    const canAdd = !out && remaining > 0 && usedOf(v.id) < v.stock;
                    return (
                      <div key={v.id} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "8px 0", borderTop: "1px solid rgba(255,255,255,0.07)" }}>
                        <div>
                          <span style={{ color: out ? "rgba(255,255,255,0.4)" : "#fff", fontWeight: 700, fontSize: 14 }}>Size {v.size}</span>
                          {out ? (
                            <span style={{ display: "block", color: "#fff", fontWeight: 900, fontSize: 11, letterSpacing: "0.14em" }}>SOLD OUT</span>
                          ) : v.stock <= 5 ? (
                            <span style={{ display: "block", color: "#f6c453", fontSize: 11, fontWeight: 700 }}>Only {v.stock} left</span>
                          ) : null}
                        </div>
                        {!out && (
                          <div style={{ display: "flex", alignItems: "center", border: "1px solid rgba(255,255,255,0.16)", borderRadius: 10 }}>
                            <button aria-label="Remove one" onClick={() => change(e, v, -1)} disabled={qty === 0} style={stepBtn(qty > 0)}><Minus size={14} /></button>
                            <span style={{ width: 28, textAlign: "center", color: "#fff", fontWeight: 800, fontSize: 14 }}>{qty}</span>
                            <button aria-label="Add one" onClick={() => change(e, v, 1)} disabled={!canAdd} style={stepBtn(canAdd)}><Plus size={14} /></button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Your bundle */}
      <div style={{ position: "fixed", left: 0, right: 0, bottom: 0, zIndex: 40, background: "rgba(6,21,12,0.97)", borderTop: "1px solid rgba(255,255,255,0.12)", backdropFilter: "blur(10px)" }}>
        <div style={{ maxWidth: 1100, margin: "0 auto", padding: "14px 20px 16px" }}>
          <div style={{ display: "flex", gap: 8, marginBottom: 12, flexWrap: "wrap" }}>
            {Array.from({ length: target }).map((_, i) => {
              const img = slotThumbs[i];
              return (
                <div key={i} style={{ width: 46, height: 46, borderRadius: 10, overflow: "hidden", border: `2px ${img !== undefined ? "solid" : "dashed"} ${img !== undefined ? GREEN : "rgba(255,255,255,0.22)"}`, background: "#0e2314", display: "flex", alignItems: "center", justifyContent: "center", color: "rgba(255,255,255,0.3)", fontWeight: 800, fontSize: 13 }}>
                  {img ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={img} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                  ) : img === undefined ? (
                    i + 1
                  ) : null}
                </div>
              );
            })}
            {picks.length > 0 && (
              <button onClick={() => setSel({})} style={{ marginLeft: "auto", background: "transparent", border: "none", color: "rgba(255,255,255,0.55)", fontSize: 12, cursor: "pointer", display: "inline-flex", alignItems: "center", gap: 4 }}>
                <X size={12} /> Clear
              </button>
            )}
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 16, flexWrap: "wrap" }}>
            <div style={{ flex: "1 1 200px" }}>
              <p style={{ color: "#fff", fontWeight: 800, fontSize: 16, margin: 0 }}>
                {full ? (target === 1 ? "Your pair is ready" : `Your bundle of ${target} is ready`) : `${picked} of ${target} pair${target === 1 ? "" : "s"} picked`}
              </p>
              <p style={{ color: "rgba(255,255,255,0.55)", fontSize: 13, margin: "2px 0 0" }}>
                {full
                  ? saving > 0 ? `You save ${money(saving)}` : "Added at your normal price"
                  : `Pick ${remaining} more pair${remaining === 1 ? "" : "s"} to complete it`}
              </p>
            </div>
            <div style={{ textAlign: "right" }}>
              {full && saving > 0 && <span style={{ color: "rgba(255,255,255,0.4)", textDecoration: "line-through", fontSize: 14, marginRight: 8 }}>{money(list)}</span>}
              <span style={{ color: "#fff", fontFamily: "Outfit, sans-serif", fontWeight: 900, fontSize: 28 }}>{full ? money(pay) : money(dealTotal)}</span>
            </div>
            <button
              onClick={addBundle}
              disabled={!full}
              style={{ flex: "1 1 180px", height: 52, borderRadius: 12, border: "none", cursor: full ? "pointer" : "not-allowed", background: full ? GREEN : "rgba(255,255,255,0.08)", color: full ? "#fff" : "rgba(255,255,255,0.4)", fontWeight: 800, fontSize: 14, letterSpacing: "0.08em", textTransform: "uppercase" }}
            >
              {full ? (target === 1 ? "Add to cart" : "Add bundle to cart") : `Pick ${remaining} more`}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function stepBtn(enabled: boolean): React.CSSProperties {
  return {
    width: 34, height: 34, display: "flex", alignItems: "center", justifyContent: "center",
    background: "transparent", border: "none", cursor: enabled ? "pointer" : "not-allowed",
    color: enabled ? "#fff" : "rgba(255,255,255,0.2)",
  };
}
