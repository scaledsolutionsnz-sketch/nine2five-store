"use client";

import Link from "next/link";
import { ShoppingBag, Menu, X } from "lucide-react";
import { useState, useEffect } from "react";
import { usePathname } from "next/navigation";
import { useCart } from "@/lib/cart-context";

const NAV_LINKS = [
  { label: "Shop", href: "/shop" },
  { label: "Bundle", href: "/bundle" },
  { label: "Clubs", href: "/clubs" },
  { label: "Gallery", href: "/gallery" },
  { label: "Contact", href: "/contact" },
];

const css = `
.nav { position: fixed; inset: 0 0 auto; z-index: 50; height: 68px; background: rgba(237,243,230,0.94); backdrop-filter: blur(12px); -webkit-backdrop-filter: blur(12px); transition: box-shadow 0.3s; }
.nav-down { box-shadow: 0 10px 26px rgba(10,42,21,0.13); }
.nav .wrap { height: 100%; display: grid; grid-template-columns: 1fr auto 1fr; align-items: center; gap: 20px; }
.nav-logo { justify-self: start; font: 800 24px/1 var(--font-outfit), sans-serif; letter-spacing: -0.04em; color: var(--ink); text-decoration: none; }
.nav-logo b { color: #2e8b28; font-weight: 800; }
.nav-links { display: flex; gap: clamp(22px, 3vw, 40px); }
.nav-links a { padding: 10px 0; color: var(--ink); font-size: 16px; font-weight: 500; text-decoration: none; border-bottom: 2px solid transparent; }
.nav-links a:hover, .nav-links a[aria-current] { border-color: var(--leaf); }
.nav-end { justify-self: end; display: flex; gap: 6px; }
.nav-icon { position: relative; width: 46px; height: 46px; border-radius: 50%; display: grid; place-items: center; border: 0; background: transparent; color: var(--ink); cursor: pointer; }
.nav-icon:hover { background: rgba(10,42,21,0.08); }
.nav-count { position: absolute; top: 3px; right: 1px; min-width: 20px; height: 20px; padding: 0 5px; border-radius: 99px; background: var(--leaf); color: #fff; font-size: 12px; font-weight: 700; display: grid; place-items: center; }
.nav-burger { display: none; }
.nav-sheet { position: fixed; inset: 68px 0 0; z-index: 49; display: none; overflow: hidden; background: linear-gradient(160deg, #b9da9b, #71ae5a); visibility: hidden; transform: translateY(-103%); transition: transform 0.5s cubic-bezier(0.16,1,0.3,1), visibility 0s 0.5s; }
.nav-sheet[data-open="true"] { visibility: visible; transform: none; transition: transform 0.5s cubic-bezier(0.16,1,0.3,1); }
.nav-sheet svg { position: absolute; inset: auto 0 0; width: 100%; height: 34%; filter: drop-shadow(0 -10px 18px rgba(8,40,18,0.4)); }
.nav-sheet nav { position: relative; display: grid; gap: 4px; padding: 36px 24px; }
.nav-sheet a { padding: 9px 0; font-family: var(--font-marcellus), serif; font-size: clamp(2.3rem, 11vw, 3.2rem); line-height: 1.12; color: var(--ink); text-decoration: none; }
@media (max-width: 800px) {
  .nav .wrap { grid-template-columns: 1fr auto; }
  .nav-links { display: none; }
  .nav-burger { display: grid; }
  .nav-sheet { display: block; }
}
`;

export function Nav() {
  const { count } = useCart();
  const path = usePathname();
  const [down, setDown] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setDown(window.scrollY > 12);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    return () => { document.body.style.overflow = ""; };
  }, [open]);

  const links = (onClick?: () => void) => NAV_LINKS.map(({ label, href }) => (
    <Link key={href} href={href} onClick={onClick} aria-current={path.startsWith(href) ? "page" : undefined}>{label}</Link>
  ));

  return (
    <>
      <style>{css}</style>
      <header className={down && !open ? "nav nav-down" : "nav"}>
        <div className="wrap">
          <Link href="/" className="nav-logo" aria-label="Nine2Five home" onClick={() => setOpen(false)}>NINE<b>2</b>FIVE</Link>
          <nav className="nav-links" aria-label="Main">{links()}</nav>
          <div className="nav-end">
            <Link href="/cart" className="nav-icon" aria-label={`Cart, ${count} ${count === 1 ? "pair" : "pairs"}`} onClick={() => setOpen(false)}>
              <ShoppingBag size={21} aria-hidden="true" />
              {count > 0 && <span className="nav-count">{count > 99 ? "99+" : count}</span>}
            </Link>
            <button type="button" className="nav-icon nav-burger" aria-label={open ? "Close menu" : "Open menu"} aria-expanded={open} onClick={() => setOpen(!open)}>
              {open ? <X size={24} aria-hidden="true" /> : <Menu size={24} aria-hidden="true" />}
            </button>
          </div>
        </div>
      </header>
      <div className="nav-sheet" data-open={open}>
        <svg viewBox="0 0 410 260" preserveAspectRatio="none" aria-hidden="true"><path d="M0,70 C90,20 170,96 260,84 C330,74 370,26 410,40 L410,260 L0,260 Z" fill="#1d5a2a" /><path d="M0,140 C100,96 190,160 280,146 C340,136 380,104 410,112 L410,260 L0,260 Z" fill="#0d2c15" /></svg>
        <nav aria-label="Menu">{links(() => setOpen(false))}</nav>
      </div>
    </>
  );
}
