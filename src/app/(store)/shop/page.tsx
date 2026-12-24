import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import type { Product } from "@/types/database";
import { getStaticProducts } from "@/lib/products";
import { ShopGrid } from "./shop-grid";
import { Edge, Waves } from "@/components/wave/waves";
import { boxingDayOn } from "@/lib/shipping-notice";

export const revalidate = 0;

export default async function ShopPage() {
  let products: Product[] = [];
  try {
    const supabase = await createClient();
    const { data } = await supabase
      .from("products")
      .select("*")
      .eq("active", true)
      .order("created_at", { ascending: true });
    products = ((data ?? []) as Product[]);
  } catch { /* ignore */ }
  if (!products.length) products = getStaticProducts();

  // Merge basic-black and basic-white into a single "Basic" card
  const hasBasicBlack = products.some((p) => p.slug === "basic-black");
  const hasBasicWhite = products.some((p) => p.slug === "basic-white");
  if (hasBasicBlack || hasBasicWhite) {
    const blackProduct = products.find((p) => p.slug === "basic-black");
    const whiteProduct = products.find((p) => p.slug === "basic-white");
    const mergedBasic: Product = {
      id: "basic",
      name: "Basic Grip Sock",
      slug: "basic",
      description: "No frills. Pure performance. Available in Black and White.",
      price: (blackProduct ?? whiteProduct)!.price,
      compare_at_price: (blackProduct ?? whiteProduct)!.compare_at_price,
      image_urls: ["/products/basic-black/2.webp"],
      active: true,
      created_at: (blackProduct ?? whiteProduct)!.created_at,
    };
    products = [
      mergedBasic,
      ...products.filter((p) => p.slug !== "basic-black" && p.slug !== "basic-white"),
    ];
  }

  // Work out which products are completely sold out (every size at 0) and list them last.
  let soldOutIds: string[] = [];
  try {
    const supabase = await createClient();
    const { data: vs } = await supabase
      .from("product_variants")
      .select("product_id, stock_quantity")
      .in("product_id", products.map((x) => x.id));
    const rows = (vs ?? []) as Array<{ product_id: string; stock_quantity: number }>;
    soldOutIds = products
      .filter((x) => {
        const mine = rows.filter((r) => r.product_id === x.id);
        return mine.length > 0 && mine.every((r) => r.stock_quantity <= 0);
      })
      .map((x) => x.id);
  } catch { /* ignore */ }
  products = [
    ...products.filter((x) => !soldOutIds.includes(x.id)),
    ...products.filter((x) => soldOutIds.includes(x.id)),
  ];

  const boxingDay = boxingDayOn();

  return (
    <>
      <section className="ptop" style={{ color: "#0c2c1c", paddingBottom: "clamp(100px, 13vw, 190px)" }}>
        <Waves look="sage" shape="right" />
        <span className="ghost" aria-hidden="true">GRIP</span>
        <div className="wrap">
          <h1>Every sock we make</h1>
          <p>One pair is $25. Any 3 pairs are $50. Any 9 pairs are $135. Mix designs and sizes how you like.</p>
          <Link href="/bundle" className="wbtn" style={{ marginTop: 28 }}>{boxingDay ? "Boxing Day: pick 3 pairs for $50" : "Pick 3 pairs for $50"}</Link>
        </div>
      </section>

      <section className="pbody">
        <Edge fill="#edf3e6" />
        <div className="wrap">
          <ShopGrid products={products} soldOutIds={soldOutIds} />
          <div className="shop-club">
            <style>{`
              .shop-club { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 24px; margin-top: clamp(64px, 8vw, 110px); padding: clamp(28px, 4vw, 56px); border-radius: 34px; background: linear-gradient(150deg, #b3cbd6, #7ba2b5); color: #0b2532; }
              .shop-club h2 { font-size: clamp(1.9rem, 3.4vw, 3rem); line-height: 1.05; }
              .shop-club p { margin-top: 10px; font-size: 17px; line-height: 1.55; max-width: 34em; }
            `}</style>
            <div>
              <h2>Ordering for a team or club?</h2>
              <p>We design it for free and send a mockup first. Minimum 50 pairs in each size, and your club keeps the margin.</p>
            </div>
            <Link href="/clubs" className="wbtn">Get a free mockup</Link>
          </div>
        </div>
      </section>
    </>
  );
}
