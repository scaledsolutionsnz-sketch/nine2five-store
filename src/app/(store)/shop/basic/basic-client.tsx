"use client";

import { useState } from "react";
import Link from "next/link";
import { Edge, Waves } from "@/components/wave/waves";
import { LOOKS, sockLook } from "@/lib/sock-look";
import { SockTile } from "@/components/wave/sock-tile";
import { Shield, Truck, RotateCcw } from "lucide-react";
import { ProductGallery } from "@/components/storefront/product-gallery";
import { AddToCart } from "@/components/storefront/add-to-cart";
import { WishlistButton } from "@/components/storefront/wishlist-button";
import type { Product, ProductVariant } from "@/types/database";
import { getStaticProducts } from "@/lib/products";
import { BoxingDayLine } from "@/components/storefront/boxing-day-line";

type ColourOption = "black" | "white";

interface Props {
  black: { product: Product; variants: ProductVariant[] };
  white: { product: Product; variants: ProductVariant[] };
}

export function BasicProductClient({ black, white }: Props) {
  const [colour, setColour] = useState<ColourOption>("black");

  const active = colour === "black" ? black : white;
  const { product: p, variants: v } = active;
  const isOnSale = p.compare_at_price && p.compare_at_price > p.price;

  const otherDesigns = getStaticProducts()
    .filter((op) => op.slug !== "basic-black" && op.slug !== "basic-white" && op.image_urls?.[0])
    .slice(0, 6);

  const look = sockLook("basic")?.look ?? "sage";
  const ink = LOOKS[look].ink;

  return (
    <div className="pdp" style={{ color: ink }}>
      <div className="pdp-bg"><Waves look={look} shape="page" /><span className="ghost" aria-hidden="true">GRIP</span><Edge fill="#edf3e6" /></div>
      <div style={{ maxWidth: 1280, margin: "0 auto", padding: "clamp(24px, 3vw, 44px) clamp(20px, 4vw, 48px) clamp(120px, 14vw, 210px)" }}>
        <Link
          href="/shop"
          style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 15, color: "inherit", textDecoration: "none", marginBottom: 26 }}
        >
          Back to all socks
        </Link>

        <style>{`
          .product-page-grid { display: grid; grid-template-columns: minmax(0, 1.04fr) minmax(400px, 0.96fr); gap: 64px; align-items: start; }
          @media (max-width: 900px) { .product-page-grid { grid-template-columns: 1fr; gap: 36px; } }
          .other-designs-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 12px; }
          @media (max-width: 900px) { .other-designs-grid { grid-template-columns: repeat(3, minmax(0, 1fr)); } }
          @media (max-width: 640px) { .other-designs-grid { grid-template-columns: repeat(3, minmax(0, 1fr)); } }
          .colour-swatch { width: 36px; height: 36px; border-radius: 50%; cursor: pointer; transition: transform 0.15s, box-shadow 0.15s; border: 2px solid transparent; }
          .colour-swatch:hover { transform: scale(1.1); }
        `}</style>

        <div className="product-page-grid">
          {/* Left: Gallery */}
          <div>
            <ProductGallery
              key={colour}
              images={p.image_urls ?? []}
              name={`Basic ${colour}`}
              isOnSale={!!isOnSale}
            />

            {otherDesigns.length > 0 && (
              <div style={{ marginTop: 28 }}>
                <h2 style={{ fontSize: 28, lineHeight: 1.1, margin: "28px 0 16px" }}>More designs</h2>
                <div className="other-designs-grid">
                  {otherDesigns.map((od, i) => (
                    <Link key={od.slug} href={`/shop/${od.slug}`} className="other-design-card">
                  <span><SockTile name={od.slug} photo={od.image_urls?.[0]} shape={i} sizes="(max-width: 640px) 40vw, 180px" /></span>
                  <strong>{od.name}</strong>
                  <em>${(od.price / 100).toFixed(2)}</em>
                </Link>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Right: Details */}
          <div className="pdp-card">
            <h1 className="font-display font-black text-[#0a2a15]" style={{ fontSize: "clamp(2.25rem, 4vw, 3.5rem)", lineHeight: 1, marginBottom: 16 }}>
              Basic Grip Sock
            </h1>

            <div style={{ display: "flex", alignItems: "baseline", gap: 12, marginBottom: 28 }}>
              <span style={{ fontSize: 28, fontWeight: 700, color: "#0a2a15" }}>
                ${(p.price / 100).toFixed(2)} <span style={{ fontSize: 16, fontWeight: 600, color: "rgba(10,42,21,0.72)" }}>NZD</span>
              </span>
              {isOnSale && (
                <span style={{ fontSize: 18, color: "rgba(10,42,21,0.72)", textDecoration: "line-through" }}>
                  ${(p.compare_at_price! / 100).toFixed(2)}
                </span>
              )}
            </div>

            <BoxingDayLine />

            <div style={{ marginBottom: 32, maxWidth: 600 }}>
              <p style={{ color: "rgba(10,42,21,0.82)", fontSize: 17, lineHeight: 1.7 }}>
                No frills. Pure performance. Reliable traction, compression fit, and built to last.
              </p>
            </div>

            {/* Colour picker */}
            <div style={{ marginBottom: 28 }}>
              <p style={{ fontSize: 14, fontWeight: 700, color: "rgba(10,42,21,0.72)", marginBottom: 14 }}>
                Colour: <span style={{ color: "#0a2a15", textTransform: "capitalize" }}>{colour === "black" ? "Black" : "White"}</span>
              </p>
              <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
                {/* Black swatch */}
                <button
                  onClick={() => setColour("black")}
                  className="colour-swatch"
                  style={{
                    background: "#111",
                    boxShadow: colour === "black" ? "0 0 0 3px #1f6b2a" : "0 0 0 2px rgba(10,42,21,0.18)",
                  }}
                  aria-label="Black"
                  title="Black"
                />
                {/* White swatch */}
                <button
                  onClick={() => setColour("white")}
                  className="colour-swatch"
                  style={{
                    background: "#f0f0f0",
                    boxShadow: colour === "white" ? "0 0 0 3px #1f6b2a" : "0 0 0 2px rgba(10,42,21,0.18)",
                  }}
                  aria-label="White"
                  title="White"
                />
              </div>
            </div>

            <div style={{ display: "flex", gap: 12, alignItems: "flex-start" }}>
              <div style={{ flex: 1 }}>
                {/* Bake the chosen colour into the name so the order records Black vs
                    White (the underlying product can just be named "Basic"). */}
                <AddToCart product={{ ...p, name: `Basic (${colour === "black" ? "Black" : "White"})` }} variants={v} />
              </div>
              <WishlistButton productId={p.id} />
            </div>

            <div style={{ marginTop: 32, paddingTop: 28, borderTop: "1px solid rgba(10,42,21,0.13)", display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 16 }}>
              {[
                { icon: Truck, label: "NZ shipping", sub: "Fast delivery" },
                { icon: Shield, label: "Secure checkout", sub: "Stripe payments" },
                { icon: RotateCcw, label: "Easy returns", sub: "7-day policy" },
              ].map(({ icon: Icon, label, sub }) => (
                <div key={label} style={{ textAlign: "center" }}>
                  <Icon style={{ width: 20, height: 20, color: "#1f6b2a", margin: "0 auto 8px" }} />
                  <p style={{ fontSize: 14, fontWeight: 600, color: "#0a2a15", marginBottom: 3 }}>{label}</p>
                  <p style={{ fontSize: 14, color: "rgba(10,42,21,0.72)" }}>{sub}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
