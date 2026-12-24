"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Minus, Plus } from "lucide-react";
import { Edge, Waves } from "@/components/wave/waves";
import { SockTile } from "@/components/wave/sock-tile";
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

  const slots = picks.flatMap((p) => Array.from({ length: p.qty }, () => p.entry));

  return (
    <div className="bun">
      <style>{css}</style>
      <section className="ptop">
        <Waves look="green" shape="right" />
        <span className="ghost" aria-hidden="true">{target}</span>
        <div className="wrap">
          <h1>{boxingDay ? `Any 3 pairs for ${money(DEAL_TRIPLE_CENTS)}` : "Build your bundle"}</h1>
          <p>Mix designs and sizes however you like.</p>
          <div className="bun-size" role="group" aria-label="How many pairs">
            {SIZES.map((n) => (
              <button key={n} type="button" aria-pressed={target === n} onClick={() => chooseTarget(n)}>
                <span>{n === 1 ? "1 pair" : `${n} pairs`}</span>
                <strong>{money(dealTotalCents(n))}</strong>
                {n > 1 && <small>{money(dealTotalCents(n) / n)} each</small>}
              </button>
            ))}
          </div>
        </div>
      </section>

      <section className="pbody" style={{ paddingBottom: "clamp(120px, 14vw, 210px)" }}>
        <Edge fill="#edf3e6" />
        <div className="wrap">
          <div className="socks">
            {entries.map((e, i) => {
              const allOut = e.variants.every((v) => v.stock <= 0);
              const mine = e.variants.reduce((n, v) => n + (sel[`${e.key}|${v.id}`] ?? 0), 0);
              return (
                <article key={e.key} className="sock">
                  <div className="sock-pic" data-on={mine > 0}>
                    <SockTile name={e.name} photo={e.image} alt={e.name} shape={i} priority={i < 4} sizes="(max-width: 720px) 40vw, 22vw" />
                    {(allOut || mine > 0) && <span className="sock-tag">{allOut ? "Sold out" : `${mine} picked`}</span>}
                  </div>
                  <h2>{e.name}</h2>
                  {!allOut && e.variants.map((v) => {
                    const qty = sel[`${e.key}|${v.id}`] ?? 0;
                    const out = v.stock <= 0;
                    const canAdd = !out && remaining > 0 && usedOf(v.id) < v.stock;
                    return (
                      <div key={v.id} className="bun-row">
                        <div><i>Size </i>{v.size}{out ? <small>Sold out</small> : v.stock <= 5 && <small>Only {v.stock} left</small>}</div>
                        {!out && (qty === 0 ? (
                          <button type="button" className="bun-add" disabled={!canAdd} aria-label={`Add ${e.name}, size ${v.size}`} onClick={() => change(e, v, 1)}>Add</button>
                        ) : (
                          <div className="step">
                            <button type="button" aria-label={`Remove one ${e.name}, size ${v.size}`} onClick={() => change(e, v, -1)}><Minus size={15} /></button>
                            <span>{qty}</span>
                            <button type="button" aria-label={`Add one ${e.name}, size ${v.size}`} onClick={() => change(e, v, 1)} disabled={!canAdd}><Plus size={15} /></button>
                          </div>
                        ))}
                      </div>
                    );
                  })}
                </article>
              );
            })}
          </div>
        </div>
      </section>

      <div className="bun-bar">
        <div className="wrap">
          <div className="bun-slots" aria-hidden="true">
            {Array.from({ length: target }).map((_, i) => (
              <span key={i}>{slots[i] ? <SockTile name={slots[i].name} photo={slots[i].image} shape={i} sizes="60px" /> : i + 1}</span>
            ))}
          </div>
          <div className="bun-say" aria-live="polite">
            <strong>{full ? (target === 1 ? "Your pair is ready" : `Your ${target} pairs are ready`) : `${picked} of ${target} picked`}</strong>
            <span>
              {full ? (saving > 0 ? `You save ${money(saving)}` : "At the normal price") : `Pick ${remaining} more`}
              {picks.length > 0 && <button type="button" onClick={() => setSel({})}>Clear</button>}
            </span>
          </div>
          <p className="bun-pay">{full && saving > 0 && <s>{money(list)}</s>}{full ? money(pay) : money(dealTotal)}</p>
          <button type="button" className="wbtn" onClick={addBundle} disabled={!full}>{full ? "Add to cart" : `Pick ${remaining} more`}</button>
        </div>
      </div>
    </div>
  );
}

const css = `
.bun .ptop { padding-top: clamp(32px, 4.4vw, 68px); padding-bottom: clamp(74px, 9.5vw, 150px); }
.bun .ptop h1 { font-size: clamp(2.7rem, 6vw, 5.6rem); }
.bun .ptop p { margin-top: 12px; }
.bun .ghost { right: 7vw; bottom: 0; font-size: clamp(13rem, 34vw, 34rem); }
.bun-size { display: flex; gap: 10px; margin-top: 26px; max-width: 620px; }
.bun-size button { flex: 1; min-width: 0; display: grid; gap: 1px; align-content: start; padding: 14px 16px; border: 0; border-radius: 22px; text-align: left; cursor: pointer; color: var(--ink); background: rgba(251,253,248,0.72); font: 500 16px/1.3 var(--font-outfit), sans-serif; transition: background-color 0.2s; }
.bun-size button:hover { background: rgba(251,253,248,0.94); }
.bun-size button[aria-pressed="true"] { background: var(--ink); color: #fff; }
.bun-size strong { font-family: var(--font-marcellus), serif; font-weight: 400; font-size: clamp(1.7rem, 3vw, 2.3rem); line-height: 1.1; }
.bun-size small { font-size: 15px; }
.bun .sock h2 { font-size: clamp(1.15rem, 1.6vw, 1.45rem); line-height: 1.2; margin: 14px 4px 8px; }
.bun .sock-pic[data-on="true"] { outline: 4px solid var(--leaf); outline-offset: 3px; }
.bun-row { display: flex; align-items: center; justify-content: space-between; gap: 8px; min-height: 56px; padding: 4px; border-top: 1px solid var(--line); font-size: 16px; font-weight: 500; }
.bun-row i { font-style: normal; }
.bun-row small { display: block; font-size: 14px; color: #8a4a00; }
.bun-add { min-width: 74px; min-height: 44px; padding: 0 16px; border: 0; border-radius: 99px; background: #cfe2c3; color: var(--ink); font: 600 16px/1 var(--font-outfit), sans-serif; cursor: pointer; }
.bun-add:hover:not(:disabled) { background: var(--ink); color: #fff; }
.bun-add:disabled { opacity: 0.5; cursor: not-allowed; }
.bun-bar { position: sticky; bottom: 0; z-index: 40; background: rgba(251,253,248,0.97); box-shadow: 0 -12px 34px rgba(10,42,21,0.2); }
.bun-bar .wrap { display: grid; grid-template-columns: auto minmax(0, 1fr) auto auto; align-items: center; gap: 12px 24px; padding-top: 14px; padding-bottom: calc(14px + env(safe-area-inset-bottom)); }
.bun-slots { display: flex; flex-wrap: wrap; gap: 7px; }
.bun-slots > span { width: 52px; height: 58px; display: grid; place-items: center; overflow: hidden; border-radius: 14px; background: #dfead6; color: var(--soft); font-weight: 600; }
.bun-say strong { display: block; font-size: 17px; font-weight: 600; }
.bun-say span { font-size: 16px; color: var(--soft); }
.bun-say button { margin-left: 12px; padding: 4px 0; border: 0; background: none; color: inherit; font: inherit; text-decoration: underline; text-underline-offset: 4px; cursor: pointer; }
.bun-pay { font-family: var(--font-marcellus), serif; font-size: 2.2rem; line-height: 1; white-space: nowrap; }
.bun-pay s { margin-right: 10px; font-size: 1.2rem; color: var(--soft); }
@media (max-width: 720px) {
  .bun-size { gap: 8px; }
  .bun-size button { padding: 11px 12px; border-radius: 18px; font-size: 15px; }
  .bun-size small { font-size: 14px; }
  .bun-row { min-height: 54px; }
  .bun-row i { display: none; }
  .bun-add { min-width: 62px; padding: 0 12px; }
  .bun-row .step button { width: 32px; height: 44px; }
  .bun-row .step span { min-width: 20px; }
  .bun-bar .wrap { grid-template-columns: minmax(0, 1fr) auto; gap: 8px 14px; padding-top: 10px; padding-bottom: calc(10px + env(safe-area-inset-bottom)); }
  .bun-slots { flex-wrap: nowrap; gap: 5px; }
  .bun-slots > span { flex: 0 1 44px; min-width: 0; height: 46px; border-radius: 11px; font-size: 14px; }
  .bun-pay { text-align: right; font-size: 1.9rem; }
  .bun-bar .wbtn { min-height: 50px; padding: 0 22px; }
}
`;
