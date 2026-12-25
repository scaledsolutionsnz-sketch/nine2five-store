import { NextRequest, NextResponse } from "next/server";
import { createClient, createServiceClient } from "@/lib/supabase/server";
import { Resend } from "resend";
import { campaignHtml, campaignText } from "@/lib/emails/campaign";
import { loyalCustomerRecipients, pastCustomerRecipients } from "@/lib/campaign-segments";
import { CAMPAIGN_FROM, REPLY_TO } from "@/lib/email";

const BATCH_SIZE = 100;

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  // Auth check — must be signed-in admin
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const serviceClient = await createServiceClient();

  const { data: campaign } = await serviceClient
    .from("email_campaigns")
    .select("*")
    .eq("id", id)
    .single();

  if (!campaign) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (campaign.status === "sent") return NextResponse.json({ error: "Already sent" }, { status: 400 });

  // Build customer query based on segment
  let query = serviceClient.from("customers").select("email, first_name");
  const segment: string = campaign.segment ?? "all";

  if (segment === "subscribed") {
    query = query.eq("accepts_marketing", true);
  } else if (segment === "high_value") {
    query = query.gte("lifetime_value_cents", 10000);
  }
  // 'all' — no filter

  const customers = segment === "loyal"
    ? await loyalCustomerRecipients(serviceClient)
    : segment === "past_customers"
    ? await pastCustomerRecipients(serviceClient)
    : (await query).data;
  if (!customers?.length) return NextResponse.json({ error: "No customers in segment" }, { status: 400 });

  const resend = new Resend(process.env.RESEND_API_KEY!);
  let totalSent = 0;
  let lastError = "";

  // Send in batches of BATCH_SIZE
  for (let i = 0; i < customers.length; i += BATCH_SIZE) {
    const batch = customers.slice(i, i + BATCH_SIZE);

    const emails = batch.map((c) => ({
      from: CAMPAIGN_FROM,
      replyTo: REPLY_TO,
      to: c.email,
      subject: campaign.subject,
      html: campaignHtml({
        campaignId: id,
        email: c.email,
        firstName: c.first_name,
        subject: campaign.subject,
        body: campaign.body_html,
      }),
      text: campaignText({
        email: c.email,
        firstName: c.first_name,
        body: campaign.body_html,
      }),
    }));

    try {
      // Resend hands failures back as `error`, it does not throw them.
      const { error } = await resend.batch.send(emails);
      if (error) throw new Error(error.message);
      totalSent += batch.length;
    } catch (err) {
      lastError = err instanceof Error ? err.message : "Unknown error";
      console.error("Resend batch error:", err);
    }
  }

  // Nothing went out: keep it as a draft and say why.
  if (totalSent === 0) return NextResponse.json({ error: `Nothing was sent. ${lastError}` }, { status: 502 });

  await serviceClient
    .from("email_campaigns")
    .update({
      status: "sent",
      sent_at: new Date().toISOString(),
      recipient_count: totalSent,
    })
    .eq("id", id);

  return NextResponse.json({ ok: true, count: totalSent });
}
