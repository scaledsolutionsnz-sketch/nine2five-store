import { NextRequest, NextResponse } from "next/server";
import { Resend } from "resend";
import { createServiceClient } from "@/lib/supabase/server";
import { campaignHtml, campaignText } from "@/lib/emails/campaign";
import { CAMPAIGN_FROM, REPLY_TO } from "@/lib/email";

/**
 * Sends one test copy of a campaign to one address. The campaign stays a draft.
 * Admin only: the middleware checks admin_users for everything under /api/admin.
 */
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { to } = await req.json().catch(() => ({ to: "" }));
  if (typeof to !== "string" || !/^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/.test(to)) {
    return NextResponse.json({ error: "Enter one email address" }, { status: 400 });
  }

  const supabase = await createServiceClient();
  const { data: campaign } = await supabase.from("email_campaigns").select("*").eq("id", id).single();
  if (!campaign) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const { data: customer } = await supabase
    .from("customers").select("first_name").eq("email", to).limit(1).maybeSingle();
  const firstName = customer?.first_name ?? null;

  const resend = new Resend(process.env.RESEND_API_KEY!);
  const { error } = await resend.emails.send({
    from: CAMPAIGN_FROM,
    replyTo: REPLY_TO,
    to,
    subject: `Test: ${campaign.subject}`,
    html: campaignHtml({ campaignId: id, email: to, firstName, subject: campaign.subject, body: campaign.body_html }),
    text: campaignText({ email: to, firstName, body: campaign.body_html }),
  });
  if (error) return NextResponse.json({ error: error.message }, { status: 502 });

  return NextResponse.json({ ok: true, to });
}
