import { createClient } from "@/lib/supabase/server";
import type { Product, ProductVariant } from "@/types/database";
import { BundleBuilder, type BundleEntry } from "./bundle-builder";
import { boxingDayOn } from "@/lib/shipping-notice";

export const revalidate = 0;

export function generateMetadata() {
  return {
    title: boxingDayOn() ? "Boxing Day: any 3 pairs for $50" : "Build your bundle",
    description: "Pick your pairs. 1 pair for $25, any 3 for $50, any 9 for $135.",
  };
}

export default async function BundlePage() {
  const entries: BundleEntry[] = [];
  try {
    const supabase = await createClient();
    const { data: prods } = await supabase
      .from("products")
      .select("*")
      .eq("active", true)
      .order("created_at", { ascending: true });
    const products = (prods ?? []) as Product[];
    const { data: vs } = await supabase
      .from("product_variants")
      .select("*")
      .in("product_id", products.map((p) => p.id));
    const variants = (vs ?? []) as ProductVariant[];

    for (const p of products) {
      const vv = variants
        .filter((v) => v.product_id === p.id)
        .sort((a, b) => (a.size === "6-9" ? -1 : b.size === "6-9" ? 1 : 0))
        .map((v) => ({ id: v.id, size: v.size, stock: Math.max(0, v.stock_quantity ?? 0) }));
      if (p.slug === "basic") {
        // The Basic sock is one product in the database with a Black / White choice in the cart name.
        for (const colour of ["Black", "White"] as const) {
          entries.push({
            key: `basic-${colour.toLowerCase()}`,
            productId: p.id,
            name: `Basic ${colour}`,
            cartName: `Basic Grip Sock (${colour})`,
            price: p.price,
            image: `/products/basic-${colour.toLowerCase()}/2.webp`,
            variants: vv,
          });
        }
      } else {
        entries.push({
          key: p.id,
          productId: p.id,
          name: p.name,
          cartName: p.name,
          price: p.price,
          image: p.image_urls?.[0] ?? null,
          variants: vv,
        });
      }
    }
  } catch {
    /* show an empty builder rather than crash */
  }

  // Sold out designs go last.
  const soldOut = (e: BundleEntry) => e.variants.every((v) => v.stock <= 0);
  const sorted = [...entries.filter((e) => !soldOut(e)), ...entries.filter(soldOut)];

  return <BundleBuilder entries={sorted} boxingDay={boxingDayOn()} />;
}
