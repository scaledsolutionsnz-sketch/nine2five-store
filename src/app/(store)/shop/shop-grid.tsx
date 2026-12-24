"use client";

import { useState, type CSSProperties } from "react";
import Link from "next/link";
import Image from "next/image";
import { Plus, Check, Loader2, Minus } from "lucide-react";
import { useCart } from "@/lib/cart-context";
import { SockTile } from "@/components/wave/sock-tile";
import type { Product, ProductVariant } from "@/types/database";

const dollars = (cents: number) => `$${(cents / 100).toFixed(2)}`;

export function ShopGrid({ products, soldOutIds = [], cols = 4 }: { products: Product[]; soldOutIds?: string[]; cols?: number }) {
  if (products.length === 0) return <p style={{ padding: "60px 0", fontSize: 18 }}>No socks here yet. Check back soon.</p>;
  return (
    <div className="socks" style={{ "--cols": cols } as CSSProperties}>
      {products.map((p, i) => <SockCard key={p.id} product={p} index={i} soldOut={soldOutIds.includes(p.id)} />)}
    </div>
  );
}

type Colour = "black" | "white";

function SockCard({ product, index, soldOut }: { product: Product; index: number; soldOut: boolean }) {
  const { addItem } = useCart();
  const isBasic = product.slug === "basic";
  const [mode, setMode] = useState<"idle" | "open" | "loading" | "done">("idle");
  const [colour, setColour] = useState<Colour | null>(null);
  const [variants, setVariants] = useState<ProductVariant[]>([]);
  const [size, setSize] = useState<string | null>(null);
  const [qty, setQty] = useState(1);

  const photo = isBasic ? "/products/basic-black/2.webp" : (product.image_urls?.[0] ?? null);
  const hover = isBasic ? "/products/basic-white/2.webp" : (product.image_urls?.[1] ?? null);
  const onSale = !!product.compare_at_price && product.compare_at_price > product.price;
  const sizes = isBasic && !colour ? null : variants;

  async function loadSizes() {
    setMode("loading");
    setSize(null);
    setQty(1);
    const res = await fetch(`/api/products/${product.id}/variants`).catch(() => null);
    setVariants(res?.ok ? ((await res.json()) as ProductVariant[]) : []);
    setMode("open");
  }

  function toggle() {
    if (mode === "open") return setMode("idle");
    if (isBasic) { setColour(null); setVariants([]); return setMode("open"); }
    void loadSizes();
  }

  function add() {
    const variant = variants.find((v) => v.size === size);
    if (!size || !variant) return;
    addItem({
      productId: product.id,
      variantId: variant.id,
      productName: isBasic && colour ? `Basic Grip Sock (${colour === "black" ? "Black" : "White"})` : product.name,
      size,
      price: product.price,
      compareAtPrice: product.compare_at_price ?? null,
      imageUrl: isBasic && colour ? `/products/basic-${colour}/2.png` : photo,
      quantity: qty,
    });
    setMode("done");
    setTimeout(() => setMode("idle"), 2000);
  }

  return (
    <article className="sock">
      <Link href={`/shop/${product.slug}`} className="sock-pic" tabIndex={-1} aria-hidden="true">
        <SockTile name={isBasic && colour ? `basic-${colour}` : product.slug} photo={photo} shape={index} priority={index < 2} sizes="(max-width: 720px) 40vw, 22vw" />
        {hover && !soldOut && <span className="sock-photo"><Image quality={90} src={hover} alt="" fill sizes="(max-width: 720px) 1px, 24vw" loading="lazy" /></span>}
        {(soldOut || onSale) && <span className="sock-tag">{soldOut ? "Sold out" : "Sale"}</span>}
      </Link>

      <div className="sock-info">
        <Link href={`/shop/${product.slug}`}>{product.name}</Link>
        <p>{dollars(product.price)}{onSale && <s>{dollars(product.compare_at_price!)}</s>}</p>
        {mode === "done" ? (
          <span className="sock-ok" role="status"><Check size={17} aria-hidden="true" /> Added</span>
        ) : !soldOut && (
          <button type="button" className="sock-add" aria-label={`${mode === "open" ? "Close sizes for" : "Choose a size for"} ${product.name}`} aria-expanded={mode === "open"} disabled={mode === "loading"} onClick={toggle}>
            {mode === "loading" ? <Loader2 size={19} className="animate-spin" aria-hidden="true" /> : <Plus size={21} aria-hidden="true" />}
          </button>
        )}
      </div>

      {mode === "open" && (
        <div className="sock-pick">
          {isBasic && (
            <div className="pick-row">
              <span>Colour</span>
              {(["black", "white"] as const).map((c) => (
                <button key={c} type="button" className="chip" aria-pressed={colour === c} onClick={() => { setColour(c); void loadSizes(); }}>{c === "black" ? "Black" : "White"}</button>
              ))}
            </div>
          )}
          {sizes && (sizes.length === 0 ? <p>No sizes to show right now.</p> : (
            <>
              <div className="pick-row">
                <span>Size</span>
                {sizes.map((v) => {
                  const out = v.stock_quantity !== null && v.stock_quantity <= 0;
                  return <button key={v.id} type="button" className="chip" aria-pressed={size === v.size} disabled={out} onClick={() => setSize(v.size)}>{v.size}{out && <small>Sold out</small>}</button>;
                })}
              </div>
              <div className="pick-row">
                <span>How many</span>
                <div className="step">
                  <button type="button" aria-label="One less" disabled={qty <= 1} onClick={() => setQty(qty - 1)}><Minus size={15} /></button>
                  <span>{qty}</span>
                  <button type="button" aria-label="One more" disabled={qty >= 10} onClick={() => setQty(qty + 1)}><Plus size={15} /></button>
                </div>
              </div>
              <button type="button" className="wbtn" style={{ minHeight: 48, padding: "0 14px" }} disabled={!size} onClick={add}>{size ? `Add ${qty > 1 ? `${qty} ` : ""}to cart` : "Pick a size"}</button>
            </>
          ))}
        </div>
      )}
    </article>
  );
}
