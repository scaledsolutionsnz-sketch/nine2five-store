import { notFound } from "next/navigation";
import Link from "next/link";
import { Edge, Waves } from "@/components/wave/waves";
import { LOOKS, sockLook } from "@/lib/sock-look";
import { SockTile } from "@/components/wave/sock-tile";
import Image from "next/image";
import { createClient } from "@/lib/supabase/server";
import { AddToCart } from "@/components/storefront/add-to-cart";
import { WishlistButton } from "@/components/storefront/wishlist-button";
import { ProductGallery } from "@/components/storefront/product-gallery";
import type { Product, ProductVariant } from "@/types/database";
import type { Metadata } from "next";
import { Shield, Truck, RotateCcw } from "lucide-react";
import { getStaticProducts, getProductExtras, SIZES } from "@/lib/products";
import { CollapsibleDescription } from "@/components/storefront/collapsible-description";
import { ProductReviews } from "@/components/storefront/product-reviews";
import { BoxingDayLine } from "@/components/storefront/boxing-day-line";

export const dynamic = "force-dynamic";

async function getProduct(slug: string): Promise<{ product: Product; variants: ProductVariant[] } | null> {
  try {
    const supabase = await createClient();
    const { data: product } = await supabase
      .from("products")
      .select("*")
      .eq("slug", slug)
      .eq("active", true)
      .single();
    if (product) {
      const { data: variants } = await supabase
        .from("product_variants")
        .select("*")
        .eq("product_id", product.id);
      return { product: product as Product, variants: (variants ?? []) as ProductVariant[] };
    }
  } catch { /* ignore */ }

  const staticProduct = getStaticProducts().find((p) => p.slug === slug);
  if (!staticProduct) return null;
  const staticVariants: ProductVariant[] = SIZES.map((size) => ({
    id: `${slug}-${size}`,
    product_id: slug,
    size,
    stock_quantity: 30,
    sku: null,
  }));
  return { product: staticProduct, variants: staticVariants };
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const result = await getProduct(slug);
  if (!result) return { title: "Product not found" };
  const { product } = result;
  const price = `$${(product.price / 100).toFixed(2)} NZD`;
  const img = product.image_urls?.[0];
  return {
    title: product.name,
    description: product.description ?? `${product.name}, Māori inspired grip sock. ${price}.`,
    openGraph: {
      title: `${product.name} | Nine2Five`,
      description: product.description ?? `Māori inspired grip sock. ${price}.`,
      images: img ? [{ url: img, width: 800, height: 800, alt: product.name }] : [],
    },
  };
}

export default async function ProductPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const result = await getProduct(slug);
  if (!result) notFound();
  const { product: p, variants: v } = result;
  const isOnSale = p.compare_at_price && p.compare_at_price > p.price;
  const extras = getProductExtras(slug);

  // Other designs — static list excluding current product
  const otherDesigns = getStaticProducts()
    .filter((op) => op.slug !== slug && op.image_urls && op.image_urls[0])
    .slice(0, 6);

  const look = sockLook(slug)?.look ?? "sage";
  const ink = LOOKS[look].ink;

  return (
    <div className="pdp" style={{ color: ink }}>
      <div className="pdp-bg"><Waves look={look} shape="page" /><span className="ghost" aria-hidden="true">GRIP</span><Edge fill="#edf3e6" /></div>
      <div
        style={{
          maxWidth: 1280,
          margin: "0 auto",
          padding: "clamp(24px, 3vw, 44px) clamp(20px, 4vw, 48px) clamp(120px, 14vw, 210px)",
        }}
      >
        <Link
          href="/shop"
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: 6,
            fontSize: 15,
            color: "rgba(10,42,21,0.72)",
            textDecoration: "underline",
            textUnderlineOffset: 5,
            marginBottom: 26,
            transition: "color 0.2s",
          }}
          className="hover:text-[#0a2a15]"
        >
          Back to all socks
        </Link>

        <style>{`
          .product-page-grid { display: grid; grid-template-columns: minmax(0, 1.04fr) minmax(400px, 0.96fr); gap: 64px; align-items: start; }
          @media (max-width: 900px) { .product-page-grid { grid-template-columns: 1fr; gap: 36px; } }
          .other-designs-grid { display: grid; grid-template-columns: repeat(6, minmax(0, 1fr)); gap: 12px; }
          @media (max-width: 900px)  { .other-designs-grid { grid-template-columns: repeat(3, minmax(0, 1fr)); } }
          @media (max-width: 640px)  { .other-designs-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
        `}</style>
        <div className="product-page-grid">
          {/* ── Left: Image Gallery ── */}
          <div className="pdp-pics">
            <ProductGallery
              images={p.image_urls ?? []}
              name={p.name}
              isOnSale={!!isOnSale}
            />

          </div>

          {/* ── Right: Details ── */}
          <div className="pdp-card">
            {/* Title */}
            <h1
              className="font-display font-black text-[#0a2a15]"
              style={{ fontSize: "clamp(2.25rem, 4vw, 3.5rem)", lineHeight: 1, marginBottom: 14 }}
            >
              {p.name}
            </h1>

            {/* Badges + scarcity */}
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center", marginBottom: 16 }}>
              {extras.badges.map((badge) => (
                <span key={badge} style={{
                  fontSize: 14, fontWeight: 700, padding: "4px 10px", borderRadius: 999,
                  background: badge === "Best Seller" ? "rgba(31,107,42,0.15)" : "rgba(10,42,21,0.13)",
                  color: badge === "Best Seller" ? "#1f6b2a" : badge === "Limited Edition" ? "#8a4a00" : "rgba(10,42,21,0.5)",
                  border: `1px solid ${badge === "Best Seller" ? "rgba(31,107,42,0.3)" : badge === "Limited Edition" ? "rgba(245,158,11,0.3)" : "rgba(10,42,21,0.13)"}`,
                }}>
                  {badge}
                </span>
              ))}
              {extras.limitedStock && (
                <span style={{ fontSize: 14, fontWeight: 700, padding: "4px 10px", borderRadius: 999, background: "rgba(245,158,11,0.1)", color: "#8a4a00", border: "1px solid rgba(245,158,11,0.25)", display: "flex", alignItems: "center", gap: 5 }}>
                  <span style={{ width: 6, height: 6, borderRadius: "50%", background: "#8a4a00", display: "inline-block" }} />
                  Low Stock
                </span>
              )}
              {extras.soldCount && (
                <span style={{ fontSize: 14, color: "rgba(10,42,21,0.72)", fontWeight: 600 }}>
                  {extras.soldCount} sold
                </span>
              )}
            </div>

            {/* Price */}
            <div style={{ display: "flex", alignItems: "baseline", gap: 12, marginBottom: 20 }}>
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

            {/* Add to cart + wishlist */}
            <div style={{ display: "flex", gap: 12, alignItems: "flex-start" }}>
              <div style={{ flex: 1 }}>
                <AddToCart product={p} variants={v} />
              </div>
              <WishlistButton productId={p.id} />
            </div>

            <div style={{ height: 30 }} />

            {/* Description */}
            <CollapsibleDescription text={p.description} />

            {/* Size guide */}
            <details style={{ marginBottom: 20, maxWidth: 600 }}>
              <summary style={{
                listStyle: "none", display: "flex", justifyContent: "space-between",
                alignItems: "center", padding: "10px 0", cursor: "pointer",
                borderBottom: "1px solid rgba(10,42,21,0.13)",
                fontSize: 14, fontWeight: 700, color: "rgba(10,42,21,0.72)",
              }}>
                <span>Size Guide</span>
                <span style={{ fontSize: 16, fontWeight: 400, color: "rgba(10,42,21,0.72)" }}>+</span>
              </summary>
              <div style={{ paddingTop: 14, display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
                {[
                  { size: "6–9", nz: "NZ/AU 6–9", eu: "EU 39–43", us: "US M 6–9 / W 7–10" },
                  { size: "10–13", nz: "NZ/AU 10–13", eu: "EU 44–48", us: "US M 10–13" },
                ].map(({ size, nz, eu, us }) => (
                  <div key={size} style={{ background: "rgba(255,255,255,0.58)", border: "1px solid rgba(10,42,21,0.13)", borderRadius: 10, padding: "12px 14px" }}>
                    <p style={{ fontSize: 15, fontWeight: 700, color: "#0a2a15", marginBottom: 6 }}>{size}</p>
                    <p style={{ fontSize: 14, color: "rgba(10,42,21,0.72)", lineHeight: 1.7, margin: 0 }}>{nz}<br />{eu}<br />{us}</p>
                  </div>
                ))}
              </div>
              <p style={{ fontSize: 14, color: "rgba(10,42,21,0.72)", marginTop: 10, lineHeight: 1.6 }}>
                Between sizes? Go up. The compression fit adjusts to your foot.
              </p>
            </details>

            {/* Specs & Care */}
            <div style={{ marginBottom: 28 }}>
              <div style={{
                display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px 24px",
                padding: "16px 0", borderTop: "1px solid rgba(10,42,21,0.13)",
                borderBottom: "1px solid rgba(10,42,21,0.13)", marginBottom: 14,
              }}>
                {extras.specs.map(({ label, value }) => (
                  <div key={label}>
                    <p style={{ fontSize: 14, fontWeight: 700, color: "rgba(10,42,21,0.72)", marginBottom: 3 }}>{label}</p>
                    <p style={{ fontSize: 14, color: "rgba(10,42,21,0.8)", lineHeight: 1.4 }}>{value}</p>
                  </div>
                ))}
              </div>
              <p style={{ fontSize: 14, color: "rgba(10,42,21,0.72)", lineHeight: 1.7 }}>
                Care: {extras.care.join(" · ")}
              </p>
            </div>

            {/* Trust badges */}
            <div
              style={{
                marginTop: 32, paddingTop: 28,
                borderTop: "1px solid rgba(10,42,21,0.13)",
                display: "grid", gridTemplateColumns: "repeat(3, 1fr)",
                gap: 16,
              }}
            >
              {[
                { icon: Truck, label: "Ships in 24 hrs", sub: "NZ 2–4 business days" },
                { icon: Shield, label: "Returns accepted", sub: "Unworn & unwashed only" },
                { icon: RotateCcw, label: "Size exchanges", sub: "Unworn & unwashed only" },
              ].map(({ icon: Icon, label, sub }) => (
                <div key={label} style={{ textAlign: "center" }}>
                  <Icon style={{ width: 20, height: 20, color: "#1f6b2a", margin: "0 auto 8px" }} />
                  <p style={{ fontSize: 14, fontWeight: 600, color: "#0a2a15", marginBottom: 3 }}>{label}</p>
                  <p style={{ fontSize: 14, color: "rgba(10,42,21,0.72)" }}>{sub}</p>
                </div>
              ))}
            </div>

            {/* Shipping + payment */}
            <div style={{ marginTop: 20, display: "flex", flexDirection: "column", gap: 12 }}>
              <p style={{ fontSize: 14, color: "rgba(10,42,21,0.72)", lineHeight: 1.6, margin: 0 }}>
                NZ shipping from <strong style={{ color: "rgba(10,42,21,0.72)" }}>$6.68</strong> · Australia from <strong style={{ color: "rgba(10,42,21,0.72)" }}>$15.00</strong>
              </p>
              <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
                {["VISA", "MC", "AMEX", "Apple Pay", "Google Pay"].map((method) => (
                  <span key={method} style={{
                    fontSize: 14, fontWeight: 700,
                    color: "rgba(10,42,21,0.72)",
                    background: "rgba(255,255,255,0.6)",
                    border: "1px solid rgba(10,42,21,0.13)",
                    borderRadius: 5, padding: "3px 8px",
                  }}>
                    {method}
                  </span>
                ))}
              </div>
            </div>

            {/* FAQ */}
            <div style={{ marginTop: 32 }}>
              <p style={{ fontSize: 14, fontWeight: 700, color: "rgba(10,42,21,0.72)", marginBottom: 14 }}>
                Common Questions
              </p>
              <style>{`
                .pdp-faq summary { list-style: none; display: flex; justify-content: space-between; align-items: center; padding: 14px 0; cursor: pointer; border-top: 1px solid rgba(10,42,21,0.13); font-size: 15px; font-weight: 600; color: rgba(10,42,21,0.9); }
                .pdp-faq summary::-webkit-details-marker { display: none; }
                .pdp-faq summary::after { content: "+"; font-size: 18px; font-weight: 400; color: rgba(10,42,21,0.72); flex-shrink: 0; margin-left: 12px; }
                .pdp-faq details[open] summary::after { content: "−"; }
                .pdp-faq details[open] summary { color: #0a2a15; }
                .pdp-faq .faq-answer { padding: 0 0 14px; font-size: 15px; color: rgba(10,42,21,0.72); line-height: 1.7; }
              `}</style>
              <div className="pdp-faq">
                {[
                  { q: "Will the grip last after washing?", a: "Machine wash cold, tumble dry low, the silicone grip sole holds up well with proper care." },
                  { q: "How do I choose the right size?", a: "We offer two sizes: 6–9 and 10–13. If you're between sizes, go up. The compression fit adjusts to your foot." },
                  { q: "Are they machine washable?", a: "Yes, machine wash cold, tumble dry low. Don't iron the grip sole and avoid bleach. That's it." },
                  { q: "Do they work on turf, gym, and mats?", a: "Yes. The grip pattern is tested on all three, astro turf, rubber gym floors, and pilates/yoga mats." },
                  { q: "What's the compression like?", a: "Moderate compression around the arch with a relaxed fit through the toe box. Snug enough to stay put, comfortable enough for long sessions." },
                  { q: "Can I return or exchange them?", a: "Yes, as long as they haven't been washed. Once washed, we can't accept returns. If you ordered the wrong size and they're unworn and unwashed, contact us and we'll sort it." },
                ].map(({ q, a }) => (
                  <details key={q}>
                    <summary>{q}</summary>
                    <p className="faq-answer">{a}</p>
                  </details>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Reviews — full width below both columns */}
        <ProductReviews slug={slug} />

        {/* Other designs — below both columns */}
        {otherDesigns.length > 0 && (
          <div style={{ marginTop: 64 }}>
            <h2 style={{ fontSize: "clamp(1.9rem, 3.4vw, 3rem)", lineHeight: 1.05, marginBottom: 24 }}>More designs</h2>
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
    </div>
  );
}
