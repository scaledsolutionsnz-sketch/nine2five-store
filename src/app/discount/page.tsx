import { createClient } from "@supabase/supabase-js";
import DiscountCard from "./discount-card";

export const metadata = {
  title: { absolute: "Player parents discount code" },
  description: "Player parents discount code for grip socks.",
  robots: { index: false, follow: false },
};

// Re-check the code every minute so the page stops showing it once it expires.
export const revalidate = 60;

const CODE = "PARENTS";

async function codeIsLive() {
  // Preview copies are built without the database keys.
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) return false;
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
    <div className="bg-[#edf3e6] min-h-screen">
      <div className="text-center" style={{ maxWidth: 440, margin: "0 auto", padding: "40px 24px 64px" }}>

        <span className="inline-block bg-[#1f6b2a] text-[#fff] font-display font-extrabold text-sm  rounded-full" style={{ marginTop: 0, padding: "6px 14px" }}>
          GLOBAL YOUTH SEVENS
        </span>

        <h1 className="font-display font-black text-4xl  leading-none text-[#0a2a15]" style={{ marginTop: 20 }}>
          <span className="text-[#1f6b2a]" style={{ fontSize: 64, display: "block", lineHeight: 0.95 }}>15% off</span>
          grip socks
        </h1>

        {live ? (
          <>
            <p className="text-[#1f6b2a] text-[15px] leading-relaxed" style={{ margin: "16px 0 24px" }}>
              Player parents discount code. Show this code at the Nine2Five stall to get your discount.
            </p>
            <DiscountCard code={CODE} />
            <div className="text-left bg-white/70 rounded-2xl text-sm leading-7 text-[#3d5645]" style={{ marginTop: 24, padding: "16px 20px" }}>
              <p className="text-[#0a2a15] font-bold">How to use it at our stall</p>
              <p>1. Pick your socks at the Nine2Five stall.</p>
              <p>2. Show us this code on your phone.</p>
              <p>3. The discount comes off your total.</p>
            </div>
          </>
        ) : (
          <>
            <p className="text-[#1f6b2a] text-[15px] leading-relaxed" style={{ margin: "16px 0 24px" }}>
              This discount has ended. Thanks for supporting the team.
            </p>
            <span className="text-[#3d5645] text-sm">See you at the next tournament.</span>
          </>
        )}
      </div>
    </div>
  );
}
