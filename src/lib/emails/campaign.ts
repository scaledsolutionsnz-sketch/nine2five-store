import { openPixelUrl, trackedClickUrl, unsubscribeUrl } from "@/lib/email-tracking";

const SITE = "https://nine2five.nz";

/**
 * Two optional lines a campaign body can hold, each on a line of its own:
 *   [image: /email/after-christmas.jpg | Words that describe the picture]
 *   [button: Pick your 3 pairs | /bundle]
 * The picture goes across the top of the email and links where the button goes.
 */
export function parseCampaignBody(body: string) {
  let image: { src: string; alt: string } | null = null;
  let button = { label: "Shop Now", href: `${SITE}/shop` };
  const full = (u: string) => (u.startsWith("/") ? SITE + u : u);
  const text = body
    .split("\n")
    .filter((line) => {
      const m = line.trim().match(/^\[(image|button):\s*([^|\]]+?)\s*(?:\|\s*([^\]]+?)\s*)?\]$/i);
      if (!m) return true;
      if (m[1].toLowerCase() === "image") image = { src: full(m[2]), alt: m[3] ?? "" };
      else button = { label: m[2], href: full(m[3] ?? "/shop") };
      return false;
    })
    .join("\n")
    .trim();
  return { text, button, image: image as { src: string; alt: string } | null };
}

const esc = (v: string) =>
  v.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export function campaignHtml(opts: {
  campaignId: string;
  email: string;
  firstName: string | null;
  subject: string;
  body: string;
}): string {
  const { campaignId, email } = opts;
  const { text: body, image, button } = parseCampaignBody(opts.body);
  const firstName = opts.firstName?.trim();
  const greeting = firstName ? `Kia ora ${esc(firstName[0].toUpperCase() + firstName.slice(1))},` : "Kia ora,";
  const shopUrl = trackedClickUrl(campaignId, email, button.href);
  const pixel = openPixelUrl(campaignId, email);
  const unsub = unsubscribeUrl(email);

  // Linkify bare URLs in the body so they are tracked too — keep simple
  const safeBody = body
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8"/>
<meta name="viewport" content="width=device-width,initial-scale=1"/>
<title>${esc(opts.subject)}</title>
</head>
<body bgcolor="#0a0a0a" style="margin:0;padding:0;background-color:#0a0a0a;font-family:Inter,Arial,sans-serif;">
<table width="100%" cellpadding="0" cellspacing="0" bgcolor="#0a0a0a" style="background-color:#0a0a0a;padding:40px 20px;">
  <tr><td align="center">
    <table width="600" cellpadding="0" cellspacing="0" bgcolor="#111111" style="max-width:600px;width:100%;background-color:#111111;border-radius:16px;overflow:hidden;border:1px solid #1e1e1e;">

      <!-- Header -->
      <tr><td bgcolor="#0a0a0a" style="background-color:#0a0a0a;padding:28px 40px;border-bottom:1px solid #1e1e1e;">
        <span style="font-size:22px;font-weight:900;letter-spacing:-0.5px;color:#fafafa;">NINE2FIVE</span>
      </td></tr>

      ${image ? `<!-- Picture -->
      <tr><td style="padding:0;">
        <a href="${shopUrl}" style="display:block;text-decoration:none;"><img src="${esc(image.src)}" alt="${esc(image.alt)}" width="600" style="display:block;width:100%;max-width:600px;height:auto;border:0;color:#fafafa;font-size:20px;"/></a>
      </td></tr>` : ""}

      <!-- Body -->
      <tr><td bgcolor="#111111" style="background-color:#111111;padding:40px;">
        <p style="margin:0 0 24px;font-size:16px;color:#d4d4d4;line-height:1.6;">${greeting}</p>
        <div style="font-size:15px;color:#d4d4d4;line-height:1.8;white-space:pre-wrap;">${safeBody}</div>

        <!-- CTA -->
        <table cellpadding="0" cellspacing="0" style="margin-top:36px;">
          <tr><td bgcolor="#2d6b1a" style="background-color:#2d6b1a;border-radius:10px;">
            <a href="${shopUrl}" style="display:inline-block;padding:14px 32px;background-color:#2d6b1a;border-radius:10px;color:#ffffff;font-size:15px;font-weight:700;text-decoration:none;letter-spacing:-0.3px;">
              ${esc(button.label)}
            </a>
          </td></tr>
        </table>
      </td></tr>

      <!-- Footer -->
      <tr><td bgcolor="#111111" style="background-color:#111111;padding:24px 40px;border-top:1px solid #1e1e1e;">
        <p style="margin:0;font-size:12px;color:#525252;line-height:1.7;">
          You're receiving this because you've ordered from Nine2Five or opted in to marketing emails.<br/>
          Nine2Five · Christchurch, New Zealand · <a href="https://nine2five.nz" style="color:#2d6b1a;text-decoration:none;">nine2five.nz</a><br/>
          <a href="${unsub}" style="color:#525252;text-decoration:underline;">Unsubscribe</a>
        </p>
      </td></tr>

    </table>
  </td></tr>
</table>
<!-- open tracking pixel -->
<img src="${pixel}" width="1" height="1" alt="" style="display:none;"/>
</body>
</html>`;
}

export function campaignText(opts: {
  email: string;
  firstName: string | null;
  body: string;
}): string {
  const { text, button } = parseCampaignBody(opts.body);
  const greeting = opts.firstName ? `Kia ora ${opts.firstName},` : "Kia ora,";
  return `${greeting}\n\n${text}\n\n${button.label}: ${button.href}\n\nNine2Five\nhttps://nine2five.nz\n\nUnsubscribe: ${unsubscribeUrl(opts.email)}`;
}
