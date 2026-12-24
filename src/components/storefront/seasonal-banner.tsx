import Link from "next/link";

/** Strip under the menu while a seasonal notice is on. Boxing Day links to the bundle builder. */
export function SeasonalBanner({ text, boxingDay = false }: { text: string; boxingDay?: boolean }) {
  return (
    <div role="status" className="season">
      <style>{`
        .season { position: relative; z-index: 3; background: #12401f; color: #fff; }
        .season .wrap { display: flex; align-items: center; justify-content: center; gap: 6px 18px; min-height: 48px; padding-top: 9px; padding-bottom: 9px; text-align: center; font-size: 15px; line-height: 1.4; }
        .season a { flex-shrink: 0; color: #fff; font-weight: 600; text-underline-offset: 4px; }
        @media (max-width: 720px) { .season .wrap { flex-direction: column; font-size: 14px; } }
      `}</style>
      <div className="wrap">
        <p>{text}</p>
        <Link href={boxingDay ? "/bundle" : "/shop"}>{boxingDay ? "Pick 3 pairs" : "Shop gifts"}</Link>
      </div>
    </div>
  );
}
