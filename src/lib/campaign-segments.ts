import type { SupabaseClient } from "@supabase/supabase-js";

const PAID = ["processing", "shipped", "delivered"];

/** Lowercased emails of everyone with at least one paid order (guest or signed-in). */
export async function pastCustomerEmails(supabase: SupabaseClient): Promise<Set<string>> {
  const emails = new Set<string>();
  const page = 1000;
  for (let from = 0; ; from += page) {
    const { data, error } = await supabase
      .from("orders")
      .select("guest_email, customers(email)")
      .in("status", PAID)
      .range(from, from + page - 1);
    if (error) throw error;
    for (const o of data ?? []) {
      const c = o.customers as { email: string | null } | { email: string | null }[] | null;
      const email = o.guest_email ?? (Array.isArray(c) ? c[0]?.email : c?.email);
      if (email) emails.add(email.toLowerCase());
    }
    if (!data || data.length < page) break;
  }
  return emails;
}

/** Subscribed customers who have ordered before. */
export async function pastCustomerRecipients(supabase: SupabaseClient): Promise<{ email: string; first_name: string | null }[]> {
  const buyers = await pastCustomerEmails(supabase);
  const out: { email: string; first_name: string | null }[] = [];
  const page = 1000;
  for (let from = 0; ; from += page) {
    const { data, error } = await supabase
      .from("customers")
      .select("email, first_name")
      .eq("accepts_marketing", true)
      .range(from, from + page - 1);
    if (error) throw error;
    for (const c of data ?? []) if (c.email && buyers.has(c.email.toLowerCase())) out.push(c);
    if (!data || data.length < page) break;
  }
  return out;
}

const LOYAL_ORDERS = 3;
const RECENT_DAYS = 7;

/**
 * Loyal customers: subscribed, with 3 or more paid orders. Leaves out our own
 * admin and ambassador accounts, and anyone who ordered in the last week.
 */
export async function loyalCustomerRecipients(supabase: SupabaseClient): Promise<{ email: string; first_name: string | null }[]> {
  const key = (e: string) => e.trim().toLowerCase();
  const stats = new Map<string, { orders: number; last: number }>();
  const page = 1000;
  for (let from = 0; ; from += page) {
    const { data, error } = await supabase
      .from("orders")
      .select("id, created_at, guest_email, customers(email)")
      .in("status", PAID)
      .order("id")
      .range(from, from + page - 1);
    if (error) throw error;
    for (const o of data ?? []) {
      const c = o.customers as { email: string | null } | { email: string | null }[] | null;
      const email = o.guest_email ?? (Array.isArray(c) ? c[0]?.email : c?.email);
      if (!email) continue;
      const s = stats.get(key(email)) ?? { orders: 0, last: 0 };
      s.orders += 1;
      s.last = Math.max(s.last, new Date(o.created_at).getTime());
      stats.set(key(email), s);
    }
    if (!data || data.length < page) break;
  }

  const [admins, affiliates] = await Promise.all([
    supabase.from("admin_users").select("email"),
    supabase.from("affiliates").select("email"),
  ]);
  if (admins.error) throw admins.error;
  if (affiliates.error) throw affiliates.error;
  const ours = new Set([...(admins.data ?? []), ...(affiliates.data ?? [])].filter((r) => r.email).map((r) => key(r.email)));

  const cutoff = Date.now() - RECENT_DAYS * 24 * 60 * 60 * 1000;
  const loyal = [...stats].filter(([e, s]) => s.orders >= LOYAL_ORDERS && s.last < cutoff && !ours.has(e)).map(([e]) => e);
  if (!loyal.length) return [];

  const wanted = new Set(loyal);
  const out = new Map<string, { email: string; first_name: string | null }>();
  for (let from = 0; ; from += page) {
    const { data, error } = await supabase
      .from("customers")
      .select("id, email, first_name")
      .eq("accepts_marketing", true)
      .order("id")
      .range(from, from + page - 1);
    if (error) throw error;
    for (const c of data ?? []) {
      if (c.email && wanted.has(key(c.email)) && !out.has(key(c.email))) out.set(key(c.email), { email: c.email, first_name: c.first_name });
    }
    if (!data || data.length < page) break;
  }
  return [...out.values()];
}
