import Link from "next/link";
import { ArrowRight, Gift, Snowflake, Sparkles, Tag, TreePine } from "lucide-react";

/**
 * Banner shown under the nav while the seasonal notice is active. Boxing Day swaps
 * the tree and snowflakes for a tag and sends people to the bundle builder.
 * Icons are inline SVGs (lucide), not emoji, so they render the same everywhere.
 */
export function SeasonalBanner({ text, boxingDay = false }: { text: string; boxingDay?: boolean }) {
  return (
    <div
      role="status"
      className={boxingDay ? "xmas-banner boxing" : "xmas-banner"}
      style={{
        position: "relative",
        overflow: "hidden",
        background: "linear-gradient(90deg, #1f6b1f 0%, #2E8B28 50%, #1f6b1f 100%)",
        color: "#ffffff",
        borderBottom: "1px solid rgba(255,255,255,0.18)",
      }}
    >
      <style>{`
        .xmas-banner .xmas-inner { max-width: 1280px; margin: 0 auto; padding: 10px 48px; display: flex; align-items: center; justify-content: center; gap: 14px; }
        .xmas-banner .xmas-text { font-size: 13px; font-weight: 600; line-height: 1.5; letter-spacing: 0.01em; text-align: center; }
        .xmas-banner .xmas-cta { flex-shrink: 0; display: inline-flex; align-items: center; gap: 6px; padding: 6px 12px; border-radius: 999px; background: rgba(255,255,255,0.14); border: 1px solid rgba(255,255,255,0.28); color: #fff; font-size: 11px; font-weight: 800; letter-spacing: 0.12em; text-transform: uppercase; text-decoration: none; white-space: nowrap; transition: background 0.2s; }
        .xmas-banner .xmas-cta:hover { background: rgba(255,255,255,0.24); }
        .xmas-banner .xmas-flake { position: absolute; top: 50%; transform: translateY(-50%); color: rgba(255,255,255,0.28); pointer-events: none; }
        .xmas-banner .xmas-icon { flex-shrink: 0; color: #fff; }
        @media (max-width: 640px) {
          .xmas-banner .xmas-inner { padding: 10px 16px; flex-direction: column; gap: 8px; }
          .xmas-banner .xmas-text { font-size: 12px; }
          .xmas-banner .xmas-flake { display: none; }
          .xmas-banner.boxing .xmas-icon { display: none; }
        }
      `}</style>
      {/* Soft dot pattern so the strip reads as wrapping paper, not a plain bar */}
      <div
        aria-hidden
        style={{
          position: "absolute", inset: 0, pointerEvents: "none",
          backgroundImage: "radial-gradient(rgba(255,255,255,0.14) 1px, transparent 1.4px)",
          backgroundSize: "14px 14px",
          opacity: 0.6,
        }}
      />
      {!boxingDay && <Snowflake className="xmas-flake" style={{ left: 18, width: 18, height: 18 }} />}
      <Sparkles className="xmas-flake" style={{ left: 56, width: 14, height: 14, color: "rgba(255,255,255,0.2)" }} />
      {!boxingDay && <Snowflake className="xmas-flake" style={{ right: 18, width: 18, height: 18 }} />}
      <Sparkles className="xmas-flake" style={{ right: 56, width: 14, height: 14, color: "rgba(255,255,255,0.2)" }} />

      <div className="xmas-inner" style={{ position: "relative" }}>
        {boxingDay
          ? <Tag className="xmas-icon" style={{ width: 18, height: 18 }} />
          : <TreePine className="xmas-icon" style={{ width: 18, height: 18 }} />}
        <p className="xmas-text">{text}</p>
        {boxingDay ? (
          <Link href="/bundle" className="xmas-cta">
            Pick 3 pairs <ArrowRight style={{ width: 12, height: 12 }} />
          </Link>
        ) : (
          <Link href="/shop" className="xmas-cta">
            <Gift style={{ width: 12, height: 12 }} /> Shop gifts
          </Link>
        )}
      </div>
    </div>
  );
}
