"use client";

import { useEffect, useState } from "react";
import { X } from "lucide-react";

export function EmailCapture() {
  const [visible, setVisible] = useState(false);
  const [email, setEmail] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (typeof window !== "undefined" && localStorage.getItem("n25_email_seen")) return;
    const t = setTimeout(() => setVisible(true), 40000);
    return () => clearTimeout(t);
  }, []);

  const dismiss = () => {
    setVisible(false);
    localStorage.setItem("n25_email_seen", "1");
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email) return;
    setLoading(true);
    try {
      await fetch("/api/email/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
    } catch {}
    setLoading(false);
    setSubmitted(true);
    localStorage.setItem("n25_email_seen", "1");
    setTimeout(() => setVisible(false), 3000);
  };

  if (!visible) return null;

  return (
    <div style={{
      position: "fixed", bottom: 24, left: 24, zIndex: 9000,
      background: "#fbfdf8", border: "1px solid rgba(31,107,42,0.35)",
      borderRadius: 16, padding: "22px 22px 20px", width: 296,
      boxShadow: "0 12px 40px rgba(10,42,21,0.19)",
    }}>
      <button
        onClick={dismiss}
        style={{
          position: "absolute", top: 12, right: 12,
          background: "none", border: "none", cursor: "pointer",
          color: "rgba(10,42,21,0.72)", padding: 4, lineHeight: 1,
        }}
      >
        <X style={{ width: 14, height: 14 }} />
      </button>

      {submitted ? (
        <div style={{ textAlign: "center", padding: "10px 0" }}>
          <p style={{ fontSize: 18, marginBottom: 6 }}>✦</p>
          <p style={{ fontSize: 15, fontWeight: 700, color: "#1f6b2a", marginBottom: 4 }}>You&apos;re in.</p>
          <p style={{ fontSize: 14, color: "rgba(10,42,21,0.72)", lineHeight: 1.5 }}>First to hear about new drops.</p>
        </div>
      ) : (
        <>
          <p style={{ fontSize: 14, fontWeight: 700, color: "#1f6b2a", marginBottom: 10 }}>
            Nine2Five Club
          </p>
          <p style={{ fontSize: 15, fontWeight: 700, color: "#0a2a15", lineHeight: 1.35, marginBottom: 6 }}>
            New drops. Team collabs. First.
          </p>
          <p style={{ fontSize: 14, color: "rgba(10,42,21,0.72)", marginBottom: 16, lineHeight: 1.5 }}>
            No spam. Unsubscribe any time.
          </p>
          <form onSubmit={submit} style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="your@email.com"
              style={{
                background: "rgba(255,255,255,0.6)",
                border: "1px solid rgba(10,42,21,0.13)",
                borderRadius: 8, padding: "10px 12px",
                fontSize: 15, color: "#0a2a15", outline: "none",
                width: "100%", boxSizing: "border-box",
              }}
            />
            <button
              type="submit"
              disabled={loading}
              style={{
                background: "#1f6b2a", color: "#fff", border: "none",
                borderRadius: 8, padding: "11px 0",
                fontSize: 14, fontWeight: 700, cursor: loading ? "default" : "pointer",
                opacity: loading ? 0.7 : 1, transition: "opacity 0.2s",
              }}
            >
              {loading ? "..." : "Count Me In"}
            </button>
          </form>
        </>
      )}
    </div>
  );
}
