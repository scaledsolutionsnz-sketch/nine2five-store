import { META_PIXEL_ID } from "@/lib/meta-pixel";
import { Suspense } from "react";
import { Nav } from "@/components/layout/nav";
import { AffiliateTracker } from "@/components/storefront/affiliate-tracker";
import { VisitorTracker } from "@/components/storefront/visitor-tracker";
import { Pixels } from "@/components/analytics/pixels";
import { KoruIntro } from "@/components/storefront/koru-intro";
import { AuthHashRedirect } from "@/components/storefront/auth-hash-redirect";
import { boxingDayOn, shippingNotice } from "@/lib/shipping-notice";
import { Edge } from "@/components/wave/waves";
import "./wave.css";
import { SeasonalBanner } from "@/components/storefront/seasonal-banner";

export const dynamic = "force-dynamic";

const SOCIALS = [
  { href: "https://instagram.com/nine2five.nz", label: "Instagram" },
  { href: "https://tiktok.com/@nine2five.nz", label: "TikTok" },
  { href: "https://www.facebook.com/profile.php?id=61563357785307", label: "Facebook" },
];

const footCss = `
.foot { position: relative; background: linear-gradient(170deg, #1d5a2a, #0d2c15 62%); color: #fff; }
.foot .wrap { position: relative; z-index: 2; padding-top: clamp(44px, 5vw, 72px); padding-bottom: 34px; }
.foot-grid { display: grid; grid-template-columns: 1.5fr 1fr 1fr 1.3fr; gap: 40px 32px; }
.foot h2 { font-size: 22px; line-height: 1.2; margin-bottom: 14px; }
.foot a { display: block; width: fit-content; padding: 7px 0; color: rgba(255,255,255,0.86); font-size: 16px; text-decoration: none; overflow-wrap: anywhere; }
.foot a:hover { color: #fff; text-decoration: underline; text-underline-offset: 4px; }
.foot-say { font-family: var(--font-marcellus), serif; font-size: clamp(1.7rem, 2.6vw, 2.3rem); line-height: 1.15; max-width: 9em; }
.foot-name { overflow: hidden; height: 0.74em; margin-top: clamp(28px, 4vw, 56px); font: 800 clamp(3.6rem, 18.4vw, 16.2rem)/0.8 var(--font-outfit), sans-serif; letter-spacing: -0.06em; color: #fff; opacity: 0.13; user-select: none; white-space: nowrap; }
.foot-end { margin-top: 24px; font-size: 15px; color: rgba(255,255,255,0.8); }
@media (max-width: 860px) { .foot-grid { grid-template-columns: 1fr 1fr; } .foot-grid > :first-child, .foot-grid > :last-child { grid-column: 1 / -1; } }
`;

export default function StoreLayout({ children }: { children: React.ReactNode }) {
  const notice = shippingNotice();
  return (
    <div className="store">
      <AuthHashRedirect />
      <KoruIntro />
      <Pixels
        metaPixelId={META_PIXEL_ID}
        ga4Id={process.env.NEXT_PUBLIC_GA4_ID ?? null}
        tiktokPixelId={process.env.NEXT_PUBLIC_TIKTOK_PIXEL_ID ?? null}
      />
      <Nav />
      <Suspense>
        <AffiliateTracker />
      </Suspense>
      <VisitorTracker />
      <main style={{ paddingTop: 68, overflowX: "clip" }}>
        {notice && <SeasonalBanner text={notice} boxingDay={boxingDayOn()} />}
        {children}
      </main>

      <style>{footCss}</style>
      <footer className="foot">
        <Edge fill="#1d5a2a" />
        <div className="wrap">
          <div className="foot-grid">
            <p className="foot-say">Māori grip socks. Wear your identity.</p>
            <div>
              <h2>Shop</h2>
              <a href="/shop">All socks</a>
              <a href="/bundle">Bundles</a>
              <a href="/clubs">Clubs and teams</a>
              <a href="/gallery">Gallery</a>
            </div>
            <div>
              <h2>Help</h2>
              <a href="/shipping">Shipping</a>
              <a href="/returns">Returns</a>
              <a href="/privacy">Privacy policy</a>
              <a href="/contact">Contact us</a>
            </div>
            <div>
              <h2>Say hello</h2>
              <a href="mailto:nine2five.co.nz@gmail.com">nine2five.co.nz@gmail.com</a>
              {SOCIALS.map(({ href, label }) => <a key={label} href={href} target="_blank" rel="noopener noreferrer">{label}</a>)}
            </div>
          </div>
          <p className="foot-name" aria-hidden="true">NINE2FIVE</p>
          <p className="foot-end">© {new Date().getFullYear()} Nine2Five Limited. Masterton, New Zealand.</p>
        </div>
      </footer>
    </div>
  );
}
