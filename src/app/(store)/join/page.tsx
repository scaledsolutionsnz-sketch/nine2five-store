"use client";

import { PageTop } from "@/components/wave/waves";
import { useState } from "react";
import Link from "next/link";
import { Loader2, Eye, EyeOff, CheckCircle2 } from "lucide-react";

const BG = "#edf3e6";
const ACCENT = "#1f6b2a";
const BORDER = "rgba(10,42,21,0.13)";
const MUTED = "#3d5645";

const inputStyle: React.CSSProperties = {
  width: "100%", height: 52, padding: "0 18px",
  borderRadius: 14, fontSize: 15,
  backgroundColor: "rgba(255,255,255,0.59)",
  border: "1px solid rgba(10,42,21,0.13)",
  color: "#0a2a15", outline: "none",
  transition: "border-color 0.2s",
  boxSizing: "border-box",
};

const textareaStyle: React.CSSProperties = {
  ...inputStyle,
  height: "auto",
  padding: "14px 18px",
  resize: "vertical",
  minHeight: 88,
  fontFamily: "inherit",
};

export default function JoinPage() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [referralCode, setReferralCode] = useState("");
  const [howPromote, setHowPromote] = useState("");
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (password.length < 8) {
      setError("Password must be at least 8 characters");
      return;
    }
    setLoading(true);
    try {
      const res = await fetch("/api/affiliates/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          email: email.trim().toLowerCase(),
          password,
          referral_code: referralCode.trim() || undefined,
          how_promote: howPromote.trim() || undefined,
          terms_accepted: termsAccepted,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Something went wrong, please try again");
      } else {
        setDone(true);
      }
    } catch {
      setError("Network error, please try again");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div style={{ backgroundColor: BG, minHeight: "100vh", color: "#0a2a15" }}>

      <PageTop title="Wear it, share it, get paid" look="pink">Earn 20% on every order you refer. Paid monthly, no lock-in. Already an ambassador? <Link href="/affiliate/login" style={{ color: "inherit", textDecoration: "underline" }}>Sign in</Link></PageTop>

      <main style={{ maxWidth: 600, margin: "0 auto", padding: "24px 20px clamp(120px, 14vw, 200px)", position: "relative" }}>

        {done ? (
          /* Success state */
          <div style={{ textAlign: "center", padding: "40px 0" }}>
            <div style={{ width: 64, height: 64, borderRadius: "50%", background: "rgba(31,107,42,0.12)", border: "1px solid rgba(31,107,42,0.3)", display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 24px" }}>
              <CheckCircle2 style={{ width: 28, height: 28, color: ACCENT }} />
            </div>
            <h1 className="font-display font-black" style={{ fontSize: 28, letterSpacing: "-0.03em", color: "#0a2a15", marginBottom: 12 }}>
              Application received!
            </h1>
            <p style={{ fontSize: 15, color: MUTED, lineHeight: 1.7, marginBottom: 32, maxWidth: 380, margin: "0 auto 32px" }}>
              Your application is now pending approval. We&apos;ll review it within 24 hours and email you as soon as you&apos;re approved, then you can sign in to access your dashboard and ambassador link.
            </p>
            <Link
              href="/affiliate/login"
              style={{ display: "inline-flex", alignItems: "center", gap: 8, background: ACCENT, color: "#fff", fontWeight: 700, fontSize: 15, padding: "16px 36px", borderRadius: 999, textDecoration: "none" }}
            >
              Go to Sign In
            </Link>
          </div>
        ) : (
          <>
            {/* Form card */}
            <form onSubmit={handleSubmit} style={{ padding: 28, borderRadius: 22, backgroundColor: "rgba(251,253,248,0.9)", border: `1px solid ${BORDER}`, backdropFilter: "blur(12px)", display: "flex", flexDirection: "column", gap: 14 }}>

              <div>
                <label style={{ display: "block", fontSize: 14, fontWeight: 700, color: MUTED, marginBottom: 8 }}>Full Name</label>
                <input
                  type="text"
                  placeholder="Your name"
                  value={name}
                  onChange={e => setName(e.target.value)}
                  required
                  autoComplete="name"
                  style={inputStyle}
                  onFocus={e => (e.target.style.borderColor = "rgba(31,107,42,0.6)")}
                  onBlur={e => (e.target.style.borderColor = "rgba(10,42,21,0.13)")}
                />
              </div>

              <div>
                <label style={{ display: "block", fontSize: 14, fontWeight: 700, color: MUTED, marginBottom: 8 }}>Email Address</label>
                <input
                  type="email"
                  placeholder="you@example.com"
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                  required
                  autoComplete="email"
                  style={inputStyle}
                  onFocus={e => (e.target.style.borderColor = "rgba(31,107,42,0.6)")}
                  onBlur={e => (e.target.style.borderColor = "rgba(10,42,21,0.13)")}
                />
              </div>

              <div>
                <label style={{ display: "block", fontSize: 14, fontWeight: 700, color: MUTED, marginBottom: 8 }}>Password</label>
                <div style={{ position: "relative" }}>
                  <input
                    type={showPw ? "text" : "password"}
                    placeholder="Min. 8 characters"
                    value={password}
                    onChange={e => setPassword(e.target.value)}
                    required
                    autoComplete="new-password"
                    style={{ ...inputStyle, paddingRight: 48 }}
                    onFocus={e => (e.target.style.borderColor = "rgba(31,107,42,0.6)")}
                    onBlur={e => (e.target.style.borderColor = "rgba(10,42,21,0.13)")}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPw(v => !v)}
                    style={{ position: "absolute", right: 14, top: "50%", transform: "translateY(-50%)", background: "none", border: "none", cursor: "pointer", color: "rgba(10,42,21,0.72)", padding: 0, display: "flex" }}
                  >
                    {showPw ? <EyeOff style={{ width: 16, height: 16 }} /> : <Eye style={{ width: 16, height: 16 }} />}
                  </button>
                </div>
              </div>

              <div>
                <label style={{ display: "block", fontSize: 14, fontWeight: 700, color: MUTED, marginBottom: 8 }}>
                  Referral Code <span style={{ color: "rgba(10,42,21,0.72)", fontWeight: 400, textTransform: "none", letterSpacing: 0 }}>(optional)</span>
                </label>
                <input
                  type="text"
                  placeholder={name ? name.toLowerCase().replace(/\s+/g, "").replace(/[^a-z0-9_-]/g, "").slice(0, 20) || "your-code" : "e.g. yourname"}
                  value={referralCode}
                  onChange={e => setReferralCode(e.target.value.toLowerCase().replace(/[^a-z0-9_-]/g, "").slice(0, 20))}
                  autoComplete="off"
                  style={inputStyle}
                  onFocus={e => (e.target.style.borderColor = "rgba(31,107,42,0.6)")}
                  onBlur={e => (e.target.style.borderColor = "rgba(10,42,21,0.13)")}
                />
                <p style={{ fontSize: 14, color: "rgba(10,42,21,0.72)", marginTop: 6 }}>
                  Your link will be: nine2five.nz?ref=<span style={{ color: MUTED }}>{referralCode || (name ? name.toLowerCase().replace(/\s+/g, "").replace(/[^a-z0-9_-]/g, "").slice(0, 20) : "yourcode")}</span>
                </p>
              </div>

              <div>
                <label style={{ display: "block", fontSize: 14, fontWeight: 700, color: MUTED, marginBottom: 8 }}>
                  How will you promote? <span style={{ color: "rgba(10,42,21,0.72)", fontWeight: 400, textTransform: "none", letterSpacing: 0 }}>(optional)</span>
                </label>
                <textarea
                  placeholder="e.g. TikTok fitness content, YouTube vlogs, Instagram lifestyle..."
                  value={howPromote}
                  onChange={e => setHowPromote(e.target.value)}
                  rows={3}
                  style={textareaStyle}
                  onFocus={e => (e.target.style.borderColor = "rgba(31,107,42,0.6)")}
                  onBlur={e => (e.target.style.borderColor = "rgba(10,42,21,0.13)")}
                />
              </div>

              {/* T&C checkbox */}
              <label style={{ display: "flex", alignItems: "flex-start", gap: 12, cursor: "pointer", marginTop: 4 }}>
                <div
                  onClick={() => setTermsAccepted(v => !v)}
                  style={{
                    flexShrink: 0, width: 20, height: 20, borderRadius: 6, marginTop: 1,
                    border: termsAccepted ? "2px solid " + ACCENT : "2px solid rgba(10,42,21,0.2)",
                    background: termsAccepted ? "rgba(31,107,42,0.2)" : "transparent",
                    display: "flex", alignItems: "center", justifyContent: "center",
                    transition: "all 0.15s", cursor: "pointer",
                  }}
                >
                  {termsAccepted && (
                    <svg width="10" height="8" viewBox="0 0 10 8" fill="none">
                      <path d="M1 4L3.5 6.5L9 1" stroke="#1f6b2a" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  )}
                </div>
                <span style={{ fontSize: 15, color: "rgba(10,42,21,0.72)", lineHeight: 1.5 }}>
                  I agree to the{" "}
                  <a href="/affiliate-terms" target="_blank" rel="noopener noreferrer" style={{ color: MUTED, textDecoration: "underline" }}>
                    Ambassador Terms & Conditions
                  </a>
                  , including disclosing paid partnerships when promoting Nine2Five.
                </span>
              </label>

              {error && (
                <p style={{ fontSize: 15, color: "#b3261e", paddingLeft: 4 }}>{error}</p>
              )}

              <button
                type="submit"
                disabled={loading || !termsAccepted}
                style={{
                  width: "100%", height: 54, borderRadius: 999, border: "none",
                  fontSize: 15, fontWeight: 700,
                  backgroundColor: loading ? "rgba(31,107,42,0.4)" : ACCENT,
                  color: "#fff", cursor: loading ? "not-allowed" : "pointer",
                  display: "flex", alignItems: "center", justifyContent: "center", gap: 8,
                  transition: "background 0.2s", marginTop: 4,
                }}
              >
                {loading ? <Loader2 style={{ width: 16, height: 16 }} className="animate-spin" /> : "Apply now"}
              </button>

              <p style={{ textAlign: "center", fontSize: 14, color: "rgba(10,42,21,0.72)", lineHeight: 1.6, marginTop: -2 }}>
                Applications are reviewed before approval. We&apos;ll email you once you&apos;re approved.
              </p>

              <p style={{ textAlign: "center", fontSize: 14, color: "rgba(10,42,21,0.72)", marginTop: -2 }}>
                Already have an account?{" "}
                <Link href="/affiliate/login" style={{ color: MUTED, textDecoration: "underline" }}>
                  Sign in
                </Link>
              </p>
            </form>
          </>
        )}
      </main>
    </div>
  );
}
