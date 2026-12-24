"use client";

import { useState } from "react";
import { ArrowUpRight } from "lucide-react";
import { CLUB_TIERS } from "@/lib/club-pricing";
import { trackMeta } from "@/lib/meta-pixel";

const AMOUNTS = CLUB_TIERS.map((t) => (t.to ? `${t.from} to ${t.to} pairs` : `${t.from} pairs or more`));

export default function ClubsForm() {
  const [loading, setLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [failed, setFailed] = useState(false);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    setFailed(false);
    const fd = new FormData(e.currentTarget);
    const name = fd.get("name") as string;
    const email = fd.get("email") as string;
    const clubName = fd.get("clubName") as string;
    const phone = fd.get("phone") as string;
    const sport = fd.get("sport") as string;
    const quantity = fd.get("quantity") as string;
    const extra = fd.get("message") as string;

    const message = [
      `Club / Team: ${clubName}`,
      phone ? `Phone: ${phone}` : null,
      `Sport / Activity: ${sport}`,
      quantity ? `Estimated Quantity: ${quantity}` : null,
      extra ? `\nAdditional info:\n${extra}` : null,
    ]
      .filter(Boolean)
      .join("\n");

    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, subject: `Club/Team Enquiry: ${clubName}`, message }),
      });
      if (res.ok) {
        setSubmitted(true);
        trackMeta("Lead", { content_name: "Club enquiry" });
      } else setFailed(true);
    } catch {
      setFailed(true);
    } finally {
      setLoading(false);
    }
  }

  if (submitted) {
    return (
      <div
        className="contact-form"
        style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 16, padding: "48px 32px", textAlign: "center" }}
      >
        <div style={{ width: 56, height: 56, borderRadius: "50%", background: "rgba(46,139,40,0.15)", display: "flex", alignItems: "center", justifyContent: "center" }}>
          <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#2E8B28" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <polyline points="20 6 9 17 4 12" />
          </svg>
        </div>
        <p style={{ fontWeight: 800, fontSize: 18, color: "#ffffff", letterSpacing: "-0.02em" }}>Enquiry received.</p>
        <p style={{ fontSize: 14, color: "rgba(255,255,255,0.78)", lineHeight: 1.6, maxWidth: 320 }}>
          We&apos;ll send your free mockup within 48 hours. Check your inbox, we might reply sooner.
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="contact-form">
      <div className="form-field">
        <label className="form-label" htmlFor="club-clubName">Club or team name *</label>
        <input className="form-input" id="club-clubName" name="clubName" type="text" placeholder="e.g. Lincoln Rugby Club" required />
      </div>
      <div className="form-field">
        <label className="form-label" htmlFor="club-name">Your name *</label>
        <input className="form-input" id="club-name" name="name" type="text" placeholder="Your full name" required />
      </div>
      <div className="form-field">
        <label className="form-label" htmlFor="club-email">Email *</label>
        <input className="form-input" id="club-email" name="email" type="email" placeholder="your@email.com" required />
      </div>
      <div className="form-field">
        <label className="form-label" htmlFor="club-phone">Phone</label>
        <input className="form-input" id="club-phone" name="phone" type="tel" placeholder="+64 21 ..." />
      </div>
      <div className="form-field">
        <label className="form-label" htmlFor="club-sport">Sport or activity *</label>
        <input className="form-input" id="club-sport" name="sport" type="text" placeholder="e.g. Rugby, Touch, Gym, Netball..." required />
      </div>
      <div className="form-field">
        <label className="form-label" htmlFor="club-quantity">How many pairs?</label>
        <select className="form-input" id="club-quantity" name="quantity" style={{ cursor: "pointer" }}>
          <option value="">Choose...</option>
          {AMOUNTS.map((a) => <option key={a} value={a}>{a}</option>)}
          <option value="Not sure yet">Not sure yet</option>
        </select>
      </div>
      <div className="form-field">
        <label className="form-label" htmlFor="club-message">Anything else? Colours, logo, deadline</label>
        <textarea className="form-input" id="club-message" name="message" rows={4} placeholder="Club colours, logo link, when you need them by..." />
      </div>

      <button type="submit" disabled={loading} className="club-btn" style={{ width: "100%", border: "none", cursor: "pointer" }}>
        {loading ? "Sending..." : "Get a free mockup"} {!loading && <ArrowUpRight style={{ width: 16, height: 16 }} />}
      </button>

      {failed && <p role="alert" style={{ marginTop: 14, color: "#fca5a5", fontSize: 15 }}>That did not send. Please try again, or email nine2five.co.nz@gmail.com.</p>}
      <p style={{ marginTop: 14, textAlign: "center", fontSize: 14, color: "rgba(255,255,255,0.75)" }}>We reply within 24 hours. No obligation.</p>
    </form>
  );
}
