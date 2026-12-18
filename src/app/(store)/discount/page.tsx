import Link from "next/link";
import { createClient } from "@supabase/supabase-js";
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
              Thanks for supporting the team. Show this code at the Nine2Five stall to get your discount.
            </p>
            <DiscountCard code={CODE} />
            <div className="text-left bg-white/5 rounded-2xl text-sm leading-7 text-white/70" style={{ marginTop: 24, padding: "16px 20px" }}>
              <p className="text-white font-bold">How to use it at our stall</p>
              <p>1. Pick your socks at the Nine2Five stall.</p>
              <p>2. Show us this code on your phone.</p>
              <p>3. The discount comes off your total.</p>
            </div>
          </>
        ) : (
          <>
            <p className="text-[#b9e5b9] text-[15px] leading-relaxed" style={{ margin: "16px 0 24px" }}>
              This discount has ended. Thanks for supporting the team.
            </p>
            <span className="text-white/50 text-sm">See you at the next tournament.</span>
          </>
        )}
      </div>
    </div>
  );
}
