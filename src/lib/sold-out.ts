import type { createClient } from "@/lib/supabase/server";

/** The ids of products where every size is at 0. */
export async function soldOutIds(supabase: Awaited<ReturnType<typeof createClient>>, ids: string[]): Promise<string[]> {
  const { data } = await supabase.from("product_variants").select("product_id, stock_quantity").in("product_id", ids);
  const rows = (data ?? []) as Array<{ product_id: string; stock_quantity: number }>;
  return ids.filter((id) => {
    const mine = rows.filter((r) => r.product_id === id);
    return mine.length > 0 && mine.every((r) => r.stock_quantity <= 0);
  });
}
