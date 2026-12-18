import Link from "next/link";
import { createClient } from "@supabase/supabase-js";
import { STORE_CLOSED, STORE_CLOSED_MESSAGE } from "@/lib/shipping-notice";
import DiscountCard from "./discount-card";

export const metadata = {
  title: "Player parents discount code — Nine2Five",
  description: "Player parents discount code for Nine2Five grip socks.",
};

// Re-check the code every minute so the page stops showing it once it expires.
export const revalidate = 60;

const CODE = "PARENTS";

async function codeIsLive() {
  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  );
  const { data } = await supabase
    .from("discount_codes")
    .select("expires_at, max_uses, uses")
    .eq("active", true)
    .ilike("code", CODE)
    .maybeSingle();
  if (!data) return false;
  if (data.expires_at && new Date(data.expires_at) < new Date()) return false;
  if (data.max_uses !== null && data.uses >= data.max_uses) return false;
  return true;
}

export default async function DiscountPage() {
  const live = await codeIsLive();

  return (
    <div className="bg-[#06150C] min-h-screen">
      <div className="text-center" style={{ maxWidth: 440, margin: "0 auto", padding: "48px 24px 64px" }}>
        <Link
          href="/"
          className="text-xs text-white/40 hover:text-white/70 transition-colors uppercase tracking-widest"
          style={{ display: "block" }}
        >
          ← Back to Nine2Five
        </Link>

        <span className="inline-block bg-[#2f9b2f] text-[#06150C] font-display font-extrabold text-xs tracking-[0.2em] rounded-full" style={{ marginTop: 32, padding: "6px 14px" }}>
          GLOBAL YOUTH SEVENS
        </span>

        <h1 className="font-display font-black text-4xl uppercase leading-none text-white" style={{ marginTop: 20 }}>
          Player parents
          <br />
          <span className="text-[#4fd04f]">discount code</span>
        </h1>

        {live ? (
          <>
            <p className="text-[#b9e5b9] text-[15px] leading-relaxed" style={{ margin: "16px 0 24px" }}>
              Thanks for supporting the team. Use this code at checkout on nine2five.nz.
            </p>
            <DiscountCard code={CODE} />
            {STORE_CLOSED && (
              <p className="text-sm text-white/70 bg-white/5 rounded-xl" style={{ marginTop: 20, padding: "12px 16px" }}>
                {STORE_CLOSED_MESSAGE}
              </p>
            )}
            <div className="text-left bg-white/5 rounded-2xl text-sm leading-7 text-white/70" style={{ marginTop: 24, padding: "16px 20px" }}>
              <p className="text-white font-bold">How to use it</p>
              <p>1. Add your socks to the cart.</p>
              <p>2. Enter the code at checkout.</p>
              <p>3. The discount comes off your total.</p>
            </div>
            <Link href="/shop" className="inline-block text-[#4fd04f] font-display font-extrabold" style={{ marginTop: 24 }}>
              Shop socks →
            </Link>
          </>
        ) : (
          <>
            <p className="text-[#b9e5b9] text-[15px] leading-relaxed" style={{ margin: "16px 0 24px" }}>
              This discount has ended. Thanks for supporting the team.
            </p>
            <Link href="/shop" className="inline-block text-[#4fd04f] font-display font-extrabold">
              Shop socks →
            </Link>
          </>
        )}
      </div>
    </div>
  );
}
