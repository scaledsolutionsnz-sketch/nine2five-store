import Link from "next/link";
import { ArrowRight, Tag } from "lucide-react";
import { boxingDayOn } from "@/lib/shipping-notice";

/** Boxing Day deal line under the price on a product page. Shows nothing outside the dates. */
export function BoxingDayLine() {
  if (!boxingDayOn()) return null;
  return (
    <Link
      href="/bundle"
      style={{
        display: "inline-flex", alignItems: "center", gap: 10, marginBottom: 24, padding: "11px 16px",
        borderRadius: 12, border: "1px solid rgba(255,211,90,0.45)", background: "rgba(255,211,90,0.08)",
        color: "#ffd35a", fontSize: 14, fontWeight: 700, lineHeight: 1.4, textDecoration: "none",
      }}
    >
      <Tag style={{ width: 16, height: 16, flexShrink: 0 }} />
      Boxing Day: any 3 pairs for $50
      <ArrowRight style={{ width: 14, height: 14, flexShrink: 0 }} />
    </Link>
  );
}
