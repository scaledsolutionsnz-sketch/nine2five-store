"use client";

import { PageTop } from "@/components/wave/waves";
import { useState } from "react";
import { ArrowUpRight, MapPin, Mail } from "lucide-react";

export default function ContactPage() {
  const [submitted, setSubmitted] = useState(false);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    const form = e.currentTarget;
    const data = new FormData(form);
    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: data.get("name"),
          email: data.get("email"),
          subject: data.get("subject"),
          message: data.get("message"),
        }),
      });
      if (res.ok) {
        setSubmitted(true);
      } else {
        setLoading(false);
      }
    } catch {
      setLoading(false);
    }
  }

  const input: React.CSSProperties = {
    width: "100%", height: 48, padding: "0 16px",
    borderRadius: 12, background: "#fbfdf8",
    border: "1px solid rgba(10,42,21,0.13)",
    color: "#0a2a15", fontSize: 15, outline: "none",
    transition: "border-color 0.2s",
    fontFamily: "inherit",
  };

  return (
    <div style={{ backgroundColor: "#edf3e6", minHeight: "100vh" }}>

      <PageTop title="Say kia ora" look="blue">Questions about an order, team socks or stocking our range? Send us a message.</PageTop>

      {/* ── Content ── */}
      <div style={{
        maxWidth: 1280, margin: "0 auto",
        padding: "clamp(16px,3vw,40px) clamp(20px,4vw,48px) clamp(120px,14vw,210px)",
        display: "grid",
        gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 340px), 1fr))",
        gap: "clamp(40px, 6vw, 80px)",
        alignItems: "start",
      }}>

        {/* Left — info */}
        <div>
          <h2 className="font-display font-black text-[#0a2a15]"
            style={{ fontSize: "clamp(1.6rem,3vw,2.4rem)", lineHeight: 1.05, marginBottom: 16 }}>
            Get in touch
          </h2>
          <p style={{ color: "rgba(10,42,21,0.72)", fontSize: 15, lineHeight: 1.7, marginBottom: 40, maxWidth: 420 }}>
            Whether you&apos;re after teamwear, custom orders, a stockist inquiry, or just want to say kia ora, we&apos;d love to hear from you.
          </p>

          <div style={{ display: "flex", flexDirection: "column", gap: 20, marginBottom: 40 }}>
            {[
              { icon: <MapPin style={{ width: 16, height: 16, color: "#1f6b2a" }} />, label: "Location", value: "Masterton, New Zealand", href: null },
              { icon: <Mail style={{ width: 16, height: 16, color: "#1f6b2a" }} />, label: "Email", value: "nine2five.co.nz@gmail.com", href: "mailto:nine2five.co.nz@gmail.com" },
              { icon: <span style={{ fontSize: 14, fontWeight: 700, color: "#1f6b2a" }}>IG</span>, label: "Instagram", value: "@nine2five.nz", href: "https://instagram.com/nine2five.nz" },
            ].map(({ icon, label, value, href }) => (
              <div key={label} style={{ display: "flex", alignItems: "flex-start", gap: 16 }}>
                <div style={{
                  width: 44, height: 44, borderRadius: 12,
                  background: "#fbfdf8", border: "1px solid rgba(10,42,21,0.13)",
                  display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0,
                }}>
                  {icon}
                </div>
                <div>
                  <p style={{ fontSize: 14, fontWeight: 700, color: "rgba(10,42,21,0.72)", marginBottom: 4 }}>
                    {label}
                  </p>
                  {href ? (
                    <a href={href} target={href.startsWith("http") ? "_blank" : undefined} rel="noopener noreferrer"
                      style={{ color: "#0a2a15", fontSize: 15, fontWeight: 500, textDecoration: "none", display: "flex", alignItems: "center", gap: 4 }}
                      className="hover:text-[#1f6b2a] transition-colors">
                      {value} {href.startsWith("http") && <ArrowUpRight style={{ width: 12, height: 12 }} />}
                    </a>
                  ) : (
                    <p style={{ color: "#0a2a15", fontSize: 15, fontWeight: 500 }}>{value}</p>
                  )}
                </div>
              </div>
            ))}
          </div>

          {/* Club CTA */}
          <div style={{ padding: "24px 28px", borderRadius: 16, background: "rgba(31,107,42,0.1)", border: "1px solid rgba(31,107,42,0.18)", marginBottom: 16 }}>
            <h3 style={{ fontSize: 22, marginBottom: 8 }}>Club and team orders</h3>
            <p style={{ color: "rgba(10,42,21,0.72)", fontSize: 15, lineHeight: 1.6, marginBottom: 16 }}>
              Your logo and colours, from $15 a pair including GST. Minimum 50 pairs in each size. We send a free mockup before you commit.
            </p>
            <a href="/clubs" style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 14, fontWeight: 700, color: "#1f6b2a", textDecoration: "none", }}>
              See the Club Offer
            </a>
          </div>
          {/* Ambassador */}
          <div style={{ padding: "24px 28px", borderRadius: 16, background: "rgba(31,107,42,0.1)", border: "1px solid rgba(10,42,21,0.13)" }}>
            <h3 style={{ fontSize: 22, marginBottom: 8 }}>Ambassador programme</h3>
            <p style={{ color: "rgba(10,42,21,0.72)", fontSize: 15, lineHeight: 1.6, marginBottom: 16 }}>
              Earn $5 per sale, get free socks, and rep a brand you actually believe in.
            </p>
            <a href="/join" style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 14, fontWeight: 700, color: "#1f6b2a", textDecoration: "none", }}>
              Apply to Join
            </a>
          </div>
        </div>

        {/* Right — form */}
        <div style={{
          background: "#fbfdf8", border: "1px solid rgba(10,42,21,0.13)",
          borderRadius: 34, padding: "clamp(24px,4vw,40px)",
        }}>
          {submitted ? (
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", textAlign: "center", padding: "48px 24px" }}>
              <div style={{
                width: 72, height: 72, borderRadius: "50%",
                background: "rgba(31,107,42,0.1)", border: "1px solid rgba(31,107,42,0.3)",
                display: "flex", alignItems: "center", justifyContent: "center", marginBottom: 24,
              }}>
                <span style={{ color: "#1f6b2a", fontSize: 28, fontWeight: 700 }}>✓</span>
              </div>
              <h3 className="font-display font-black text-[#0a2a15]" style={{ fontSize: "1.75rem", marginBottom: 12 }}>Message Sent</h3>
              <p style={{ color: "rgba(10,42,21,0.72)", fontSize: 15, lineHeight: 1.6, maxWidth: 280 }}>
                Ngā mihi! We&apos;ll get back to you as soon as we can.
              </p>
            </div>
          ) : (
            <>
              <h3 className="font-display font-black text-[#0a2a15]" style={{ fontSize: "1.25rem", marginBottom: 28 }}>
                Send a Message
              </h3>
              <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: 20 }}>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
                  <div>
                    <label style={{ fontSize: 14, fontWeight: 700, color: "rgba(10,42,21,0.72)", display: "block", marginBottom: 8 }}>Name</label>
                    <input name="name" type="text" required placeholder="Your name" style={input}
                      onFocus={e => e.currentTarget.style.borderColor = "rgba(31,107,42,0.5)"}
                      onBlur={e => e.currentTarget.style.borderColor = "rgba(10,42,21,0.13)"} />
                  </div>
                  <div>
                    <label style={{ fontSize: 14, fontWeight: 700, color: "rgba(10,42,21,0.72)", display: "block", marginBottom: 8 }}>Email</label>
                    <input name="email" type="email" required placeholder="your@email.com" style={input}
                      onFocus={e => e.currentTarget.style.borderColor = "rgba(31,107,42,0.5)"}
                      onBlur={e => e.currentTarget.style.borderColor = "rgba(10,42,21,0.13)"} />
                  </div>
                </div>

                <div>
                  <label style={{ fontSize: 14, fontWeight: 700, color: "rgba(10,42,21,0.72)", display: "block", marginBottom: 8 }}>Subject</label>
                  <select name="subject" required style={{ ...input, cursor: "pointer" }}>
                    <option value="" disabled>Select a topic</option>
                    <option value="Club / Team Order">Club / Team Order (50+ pairs)</option>
                    <option value="Ambassador Enquiry">Ambassador Enquiry</option>
                    <option value="General Enquiry">General Enquiry</option>
                    <option value="Order Support">Order Support</option>
                    <option value="Stockist Inquiry">Stockist Inquiry</option>
                    <option value="Collaboration">Collaboration</option>
                    <option value="Other">Other</option>
                  </select>
                </div>

                <div>
                  <label style={{ fontSize: 14, fontWeight: 700, color: "rgba(10,42,21,0.72)", display: "block", marginBottom: 8 }}>Message</label>
                  <textarea name="message" required rows={6} placeholder="Tell us what you need..."
                    style={{ ...input, height: "auto", padding: "14px 16px", resize: "none" }}
                    onFocus={e => e.currentTarget.style.borderColor = "rgba(31,107,42,0.5)"}
                    onBlur={e => e.currentTarget.style.borderColor = "rgba(10,42,21,0.13)"} />
                </div>

                <button type="submit" disabled={loading} style={{
                  width: "100%", height: 56,
                  background: loading ? "rgba(31,107,42,0.5)" : "#1f6b2a",
                  color: "#fff", border: "none", borderRadius: 999,
                  fontSize: 15, fontWeight: 700,
                  cursor: loading ? "not-allowed" : "pointer",
                  transition: "background 0.2s",
                }}
                  onMouseEnter={e => { if (!loading) e.currentTarget.style.background = "#12401f"; }}
                  onMouseLeave={e => { if (!loading) e.currentTarget.style.background = "#1f6b2a"; }}
                >
                  {loading ? "Sending..." : "Send Message"}
                </button>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
