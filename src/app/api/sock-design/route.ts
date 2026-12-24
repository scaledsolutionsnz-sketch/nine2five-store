import { NextRequest, NextResponse } from "next/server";
import { CUSTOM_GRIP_EXTRA, CUSTOM_PACK_EXTRA, money, readOrder, SIZES } from "@/app/(studio)/clubs/design/order";
import { clubPrice } from "@/lib/club-pricing";
import { FROM_EMAIL, getResend, REPLY_TO } from "@/lib/email";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";

/* Takes a design from /clubs/design and emails it to us with the pictures and artwork attached. */

const PICTURES = [
  { field: "left", name: "sock-left", cid: "sock-left" },
  { field: "right", name: "sock-right" },
  { field: "grip", name: "sock-grip", cid: "sock-grip" },
  { field: "template", name: "factory-template" },
] as const;
const PICTURE_TYPES: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png" };
const IMAGE_TYPES: Record<string, string> = { ...PICTURE_TYPES, "image/webp": "webp", "image/gif": "gif", "image/svg+xml": "svg" };
const MAX_IMAGES = 6;
const MAX_TOTAL = 4.4 * 1024 * 1024; // Vercel turns away anything over 4.5 MB

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

export async function POST(req: NextRequest) {
  const { allowed } = checkRateLimit(`sockdesign_${getClientIp(req)}`, 5, 60_000);
  if (!allowed) return NextResponse.json({ error: "Too many requests" }, { status: 429 });

  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return NextResponse.json({ error: "Bad request" }, { status: 400 });
  }
  const text = (key: string, max: number) => {
    const v = form.get(key);
    return typeof v === "string" ? v.trim().slice(0, max) : "";
  };

  // People never see this field, so anything in it came from a bot.
  if (text("website", 200)) return NextResponse.json({ ok: true });

  const oneLine = (s: string) => s.replace(/[\r\n]+/g, " ");
  const name = oneLine(text("name", 120));
  const email = text("email", 200);
  const team = oneLine(text("team", 120));
  const order = readOrder(Object.fromEntries(SIZES.map((s) => [s, text(`pairs_${s}`, 10)])));
  const customGrip = text("customgrip", 1) === "1" || form.has("gripart");
  const customPack = text("packaging", 10) === "custom";
  const eachPair = clubPrice(order.total) + (customGrip ? CUSTOM_GRIP_EXTRA : 0) + (customPack ? CUSTOM_PACK_EXTRA : 0);
  const details = text("details", 8000);
  const note = text("note", 3000);
  if (!name || !team || !details) return NextResponse.json({ error: "Missing fields" }, { status: 400 });
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return NextResponse.json({ error: "Invalid email" }, { status: 400 });
  if (order.problem) return NextResponse.json({ error: order.problem }, { status: 400 });

  const attachments: Array<{ filename: string; content: Buffer; contentType: string; contentId?: string }> = [];
  let total = 0;
  const attach = async (file: FormDataEntryValue | null, types: Record<string, string>, filename: (ext: string) => string, contentId?: string) => {
    if (!(file instanceof File) || !file.size) return true;
    const ext = types[file.type];
    total += file.size;
    if (!ext || total > MAX_TOTAL) return false;
    attachments.push({ filename: filename(ext), content: Buffer.from(await file.arrayBuffer()), contentType: file.type, ...(contentId ? { contentId } : {}) });
    return true;
  };
  for (const p of PICTURES) {
    if (!(await attach(form.get(p.field), PICTURE_TYPES, (ext) => `${p.name}.${ext}`, "cid" in p ? p.cid : undefined)))
      return NextResponse.json({ error: "Files not accepted" }, { status: 413 });
  }
  const artwork = [
    ...form.getAll("image").slice(0, MAX_IMAGES).map((file, i) => ({ file, tag: `IMAGE ${i + 1}` })),
    { file: form.get("gripart"), tag: "GRIP DESIGN" },
  ];
  for (const { file, tag } of artwork) {
    const stem = (file instanceof File && file.name.replace(/\.[^.]*$/, "").replace(/[^\w .-]+/g, "").slice(0, 60)) || "file";
    if (!(await attach(file, IMAGE_TYPES, (ext) => `${tag} ${stem}.${ext}`)))
      return NextResponse.json({ error: "Files not accepted" }, { status: 413 });
  }

  const has = (cid: string) => attachments.some((a) => a.contentId === cid);
  const row = (k: string, v: string) =>
    `<tr><td style="padding:7px 0;font-size:12px;color:#888;font-weight:600;width:110px;vertical-align:top">${k}</td><td style="padding:7px 0;font-size:14px;color:#1a1a1a">${v}</td></tr>`;
  const detailRows = details
    .split("\n")
    .map((line) => {
      const [k, ...rest] = line.split(": ");
      const v = rest.join(": ");
      const chip = /^#[0-9A-F]{6}$/i.test(v) ? `<span style="display:inline-block;width:14px;height:14px;border:1px solid #bbb;border-radius:3px;vertical-align:-2px;margin-right:8px;background:${v}"></span>` : "";
      return row(esc(k), chip + esc(v));
    })
    .join("");

  try {
    const { error } = await getResend().emails.send({
      from: FROM_EMAIL,
      to: REPLY_TO,
      replyTo: email,
      subject: `[Sock designer] ${team}, ${order.total} pairs`,
      attachments,
      html: `
        <div style="font-family:sans-serif;max-width:600px;margin:0 auto;color:#1a1a1a">
          <div style="background:#06150C;padding:22px 28px;border-radius:8px 8px 0 0">
            <p style="margin:0;font-size:20px;font-weight:900;color:#fff">NINE<span style="color:#2E8B28">2</span>FIVE</p>
          </div>
          <div style="padding:24px 28px;border:1px solid #e5e5e5;border-top:none;border-radius:0 0 8px 8px">
            <h2 style="margin:0 0 14px;font-size:18px">New sock design from ${esc(team)}</h2>
            <table style="width:100%;border-collapse:collapse">
              ${row("Name", esc(name))}
              ${row("Email", `<a href="mailto:${esc(email)}" style="color:#2E8B28">${esc(email)}</a>`)}
              ${row("Team or club", esc(team))}
              ${order.lines.map((l) => row(`Size ${l.size}`, `${l.pairs} pairs`)).join("")}
              ${row("Total", `<strong>${order.total} pairs</strong>`)}
              ${customGrip ? row("Custom grip", `<strong>+${money(CUSTOM_GRIP_EXTRA)} a pair, ${money(CUSTOM_GRIP_EXTRA * order.total)} on this order</strong>`) : ""}
              ${row("Packaging", customPack ? `<strong>Custom, +${money(CUSTOM_PACK_EXTRA)} a pair, ${money(CUSTOM_PACK_EXTRA * order.total)} on this order</strong>` : "Nine2Five, free")}
              ${row("Price shown", `<strong>${money(eachPair)} a pair, ${money(eachPair * order.total)} in total, GST included, before delivery</strong>`)}
            </table>
            ${has("sock-left") ? `<img src="cid:sock-left" alt="Sock from the left" width="540" style="width:100%;border-radius:8px;margin:16px 0 8px">` : ""}
            ${has("sock-grip") ? `<img src="cid:sock-grip" alt="Sole and grip" width="540" style="width:100%;border-radius:8px;margin:0 0 16px">` : ""}
            <table style="width:100%;border-collapse:collapse">${detailRows}</table>
            ${note ? `<p style="margin:14px 0 0;padding:12px 14px;background:#fff7e0;border-radius:6px;font-size:13px">${esc(note)}</p>` : ""}
            <p style="margin:18px 0 0;font-size:12px;color:#999">The factory template${attachments.some((a) => /^(IMAGE \d|GRIP DESIGN) /.test(a.filename)) ? " and their artwork are" : " is"} attached. Hit reply to answer ${esc(name)}.</p>
          </div>
        </div>`,
    });
    if (error) throw new Error(error.message);
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("Sock design email failed:", err);
    return NextResponse.json({ error: "Send failed" }, { status: 500 });
  }
}
