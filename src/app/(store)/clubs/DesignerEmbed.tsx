"use client";

import { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";

const SockDesigner = dynamic(() => import("@/app/(studio)/clubs/design/sock-designer").then((m) => m.SockDesigner), {
  ssr: false,
  loading: () => <p className="cd-wait">Loading the designer...</p>,
});

/**
 * The sock designer inside the club page. It is a big download, so it only starts when
 * someone scrolls near it. Phones get a button to the full screen version instead.
 */
export default function DesignerEmbed() {
  const box = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const near = new IntersectionObserver(
      (seen) => {
        if (!seen.some((s) => s.isIntersecting) || !window.matchMedia("(min-width: 861px)").matches) return;
        setOpen(true);
        near.disconnect();
      },
      { rootMargin: "500px" },
    );
    near.observe(el);
    return () => near.disconnect();
  }, []);

  return (
    <>
      <div ref={box} className="cd-wide">{open && <SockDesigner embedded />}</div>
      <Link href="/clubs/design" className="cd-phone">
        <Image src="/gallery/4.webp" alt="White Nine2Five grip socks with black Māori patterns" fill sizes="100vw" style={{ objectFit: "cover", objectPosition: "50% 60%" }} />
        <span className="club-btn">Open the sock designer <ArrowUpRight size={18} aria-hidden="true" /></span>
      </Link>
    </>
  );
}
