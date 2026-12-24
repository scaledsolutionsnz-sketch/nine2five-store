import { META_PIXEL_ID } from "@/lib/meta-pixel";
import { Suspense } from "react";
import { AffiliateTracker } from "@/components/storefront/affiliate-tracker";
import { VisitorTracker } from "@/components/storefront/visitor-tracker";
import { Pixels } from "@/components/analytics/pixels";

/* For tools that fill the whole screen, so there is no shop menu, banner or footer. */
export default function StudioLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <Pixels
        metaPixelId={META_PIXEL_ID}
        ga4Id={process.env.NEXT_PUBLIC_GA4_ID ?? null}
        tiktokPixelId={process.env.NEXT_PUBLIC_TIKTOK_PIXEL_ID ?? null}
      />
      <Suspense>
        <AffiliateTracker />
      </Suspense>
      <VisitorTracker />
      {children}
    </>
  );
}
