import Image from "next/image";
import { ArrowUpRight } from "lucide-react";
import type { Metadata } from "next";
import { CUSTOM_GRIP_EXTRA, CUSTOM_PACK_EXTRA, MIN_PAIRS, money } from "@/app/(studio)/clubs/design/order";
import { CLUB_TIERS } from "@/lib/club-pricing";
import { Edge, Waves } from "@/components/wave/waves";
import ClubsForm from "./ClubsForm";
import DesignerEmbed from "./DesignerEmbed";
import FundraisingCalculator from "./FundraisingCalculator";

const LOWEST = Math.min(...CLUB_TIERS.map((t) => t.price));

export const metadata: Metadata = {
  title: "Custom Club Grip Socks",
  description: `Design grip socks for your club, school or team. Your logo and colours, a free mockup, from $${LOWEST} a pair. Minimum ${MIN_PAIRS} pairs in each size.`,
};

const STEPS = [
  { title: "Design it", text: "Pick your colours, add your logo and choose the grip. No design skills needed." },
  { title: "We send a mockup", text: "You get a free mockup within 48 hours. Ask for changes until you're happy." },
  { title: "We make them", text: "Pay a deposit and we start. Making them takes about 3 to 5 weeks." },
  { title: "Wear them or sell them", text: "Kit out the team, or sell them to raise money for your club." },
];

const FAQS = [
  { q: "What's the smallest order?", a: `${MIN_PAIRS} pairs in each size. We make two sizes, 6-9 and 10-13, so if you want both, that's at least ${MIN_PAIRS} of each.` },
  { q: "How do the prices work?", a: `The more you order, the less each pair costs. We count your whole order, so ${MIN_PAIRS} pairs in each size counts as ${MIN_PAIRS * 2}. Prices include GST. Delivery is added to your quote.` },
  { q: "Does the design cost anything?", a: "No. The design and mockup are free. You only pay when you're ready to order." },
  { q: "How long does it take?", a: "About 3 to 5 weeks after you approve the design and pay a deposit. Tell us if you have a date to hit." },
  { q: "Can we see a sample first?", a: "Yes. Email or message us and we'll send a sample pair so you can check the quality." },
  { q: "Do you ship to Australia?", a: "Yes. Delivery is 2 to 4 business days in NZ, and 5 to 10 business days to Australia." },
];

const css = `
.club { background: var(--paper); color: var(--ink); }
.club-wrap { max-width: 1360px; margin: 0 auto; padding: 0 clamp(20px, 4vw, 48px); }
.club > section { padding: clamp(64px, 8vw, 112px) 0; }
.club h1, .club h2, .calc h3 { text-wrap: balance; }
.club h1 { font-size: clamp(2.9rem, 6.2vw, 6rem); line-height: 1; }
.club > section { position: relative; }
.club-hero, .club-design { isolation: isolate; }
.club-hero > .club-wrap, .club-design > .club-wrap { position: relative; z-index: 2; }
.club-hero { color: #0b2532; }
.club h2 { font-size: clamp(2.1rem, 4.4vw, 3.75rem); line-height: 1; }
.club-lead { font-size: clamp(1.05rem, 1.4vw, 1.25rem); line-height: 1.6; max-width: 34em; }
.club-btn { display: inline-flex; align-items: center; justify-content: center; gap: 8px; min-height: 56px; padding: 0 28px; border-radius: 999px; background: var(--ink); color: #fff; font-size: 16px; font-weight: 600; text-decoration: none; transition: background-color 0.2s; }
.club-btn:hover { background: var(--leaf); }
.club-ghost { background: #fff; color: var(--ink); }
.club-ghost:hover { background: #dce9f0; }
.club :is(a, button, input, select, textarea, summary):focus-visible { outline: 3px solid var(--leaf); outline-offset: 3px; }

.club .club-hero { padding: clamp(40px, 5vw, 76px) 0 clamp(110px, 13vw, 200px); }
.club-hero .club-wrap { display: grid; grid-template-columns: minmax(0, 1.12fr) minmax(0, 0.88fr); gap: clamp(32px, 5vw, 72px); align-items: center; }
.club-hero-text { display: grid; gap: 26px; justify-items: start; }
.club-hero-btns { display: flex; flex-wrap: wrap; gap: 12px; }
.club-photo { position: relative; aspect-ratio: 1 / 0.98; border-radius: 44% 56% 41% 59% / 52% 42% 58% 48%; overflow: hidden; background: #0c2b3b; box-shadow: -18px 30px 50px rgba(7,32,44,0.45); }

.club .club-design { padding: clamp(36px, 4vw, 60px) 0 clamp(110px, 13vw, 200px); background: linear-gradient(170deg, #1d5a2a, #0d2c15 60%); color: #fff; }
.club-head { display: grid; gap: 14px; margin-bottom: clamp(28px, 3.4vw, 44px); }
.cd-wide { box-shadow: -14px 28px 54px rgba(0,0,0,0.4); overflow: hidden; height: min(840px, calc(100vh - 92px)); min-height: 580px; border-radius: 20px; background: #0e2314; }
.cd-wait { height: 100%; min-height: 580px; display: grid; place-items: center; color: rgba(255,255,255,0.75); }
.cd-phone { display: none; }

.club-tiers { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 16px; }
.club-tier { display: grid; gap: 6px; padding: clamp(24px, 2.6vw, 36px); border-radius: 34px; background: var(--card); }
.club-tier p:first-child { font-size: 18px; font-weight: 700; }
.club-tier strong { font-family: var(--font-marcellus), serif; font-weight: 400; font-size: clamp(3.6rem, 7vw, 6rem); line-height: 1; }
.club-tier p:last-child { color: var(--soft); font-size: 16px; }
.club-tier-best { background: linear-gradient(150deg, #2c7431, #12401f); color: #fff; }
.club-tier-best p:last-child { color: #fff; }
.club-small { margin-top: 22px; color: var(--soft); font-size: 16px; line-height: 1.6; }

.club-money { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: clamp(32px, 5vw, 80px); align-items: center; }
.calc { padding: clamp(24px, 3vw, 40px); border-radius: 34px; background: var(--card); box-shadow: -14px 28px 48px rgba(10,42,21,0.16); }
.calc h3 { font-size: 26px; line-height: 1.1; margin-bottom: 24px; }
.calc label { display: grid; gap: 8px; margin-bottom: 20px; }
.calc label span { display: flex; justify-content: space-between; align-items: baseline; font-size: 16px; color: var(--soft); }
.calc label strong { font-size: 24px; color: var(--ink); font-variant-numeric: tabular-nums; }
.calc input { width: 100%; height: 32px; accent-color: #1f6b2a; cursor: pointer; }
.calc dl { display: grid; gap: 12px; margin-top: 8px; padding-top: 20px; border-top: 1px solid var(--line); }
.calc dl div { display: flex; justify-content: space-between; align-items: baseline; gap: 16px; font-size: 16px; color: var(--soft); }
.calc dd { font-weight: 700; font-variant-numeric: tabular-nums; }
.calc .calc-total { color: var(--ink); font-weight: 700; font-size: 18px; }
.calc .calc-total dd { font-family: var(--font-marcellus), serif; font-size: 42px; font-weight: 400; line-height: 1; color: var(--leaf); }
.calc > p { margin-top: 14px; font-size: 15px; color: var(--soft); }

.club-steps { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 32px; list-style: none; padding: 0; margin: 0; counter-reset: step; }
.club-steps li { counter-increment: step; padding-top: 20px; border-top: 2px solid var(--leaf); }
.club-steps li::before { content: counter(step); display: block; font-family: var(--font-marcellus), serif; font-size: 48px; font-weight: 400; line-height: 1; margin-bottom: 16px; }
.club-steps strong { display: block; font-size: 20px; line-height: 1.25; margin-bottom: 8px; }
.club-steps p { color: var(--soft); font-size: 16px; line-height: 1.55; }

.club-clients { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 16px; }
.club-client { display: flex; align-items: center; gap: 24px; padding: 24px; border-radius: 28px; background: var(--card); }
.club-client img { width: 104px; height: 104px; object-fit: contain; flex-shrink: 0; border-radius: 14px; background: #fff; padding: 8px; }
.club-client strong { display: block; font-size: 20px; line-height: 1.25; margin-bottom: 6px; }
.club-client p { color: var(--soft); font-size: 16px; line-height: 1.5; }

.club-ask { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: clamp(40px, 6vw, 96px); align-items: start; }
.club-faq details { border-bottom: 1px solid var(--line); }
.club-faq summary { display: flex; justify-content: space-between; gap: 16px; padding: 20px 0; cursor: pointer; list-style: none; font-size: 18px; font-weight: 700; }
.club-faq summary::-webkit-details-marker { display: none; }
.club-faq summary::after { content: "+"; font-weight: 500; font-size: 26px; line-height: 1; color: var(--leaf); }
.club-faq details[open] summary::after { content: "\\2212"; }
.club-faq details p { padding: 0 32px 22px 0; color: var(--soft); font-size: 16px; line-height: 1.6; }

.contact-form { padding: clamp(24px, 3vw, 40px); border-radius: 34px; background: var(--card); }
.form-field { display: grid; gap: 8px; margin-bottom: 18px; }
.form-label { font-size: 15px; font-weight: 600; }
.form-input { width: 100%; min-height: 50px; padding: 12px 14px; border-radius: 10px; border: 1px solid rgba(10,42,21,0.42); background: #fff; color: var(--ink); font: inherit; font-size: 16px; }
.form-input:focus { border-color: var(--leaf); }
.form-input::placeholder { color: #5c7263; }
textarea.form-input { min-height: 110px; resize: vertical; }

@media (max-width: 1000px) {
  .club-steps { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
@media (max-width: 860px) {
  .club-hero .club-wrap, .club-money, .club-ask, .club-tiers, .club-clients { grid-template-columns: minmax(0, 1fr); }
  .club-photo { aspect-ratio: 4 / 3.6; }
  .club-tier { grid-template-columns: 1fr auto auto; align-items: baseline; column-gap: 8px; padding: 18px 22px; }
  .club-tier strong { font-size: 3.4rem; }
  .cd-wide { display: none; }
  .cd-phone { position: relative; display: grid; place-items: end center; aspect-ratio: 4 / 4.4; padding: 24px; border-radius: 20px; overflow: hidden; }
  .cd-phone .club-btn { position: relative; width: 100%; }
}
@media (max-width: 520px) {
  .club-steps { grid-template-columns: minmax(0, 1fr); gap: 24px; }
  .club-hero-btns, .club-hero-btns .club-btn { width: 100%; }
  .club-client { gap: 16px; padding: 18px; }
  .club-client img { width: 80px; height: 80px; }
}
`;

export default function ClubsPage() {
  return (
    <div className="club">
      <style>{css}</style>

      <section className="club-hero">
        <Waves look="blue" shape="page" />
        <div className="club-wrap">
          <div className="club-hero-text">
            <h1>Your club on a sock</h1>
            <p className="club-lead">Design grip socks for your club, school or team and see them in 3D. We send a free mockup. From ${LOWEST} a pair.</p>
            <div className="club-hero-btns">
              <a href="#design" className="club-btn">Design your socks</a>
              <a href="#prices" className="club-btn club-ghost">See prices</a>
            </div>
          </div>
          <div className="club-photo">
            <Image quality={90} src="/gallery/21.webp" alt="Rugby team in a huddle with arms around each other" fill priority sizes="(max-width: 860px) 92vw, 44vw" style={{ objectFit: "cover" }} />
          </div>
        </div>
      </section>

      <section id="design" className="club-design" style={{ scrollMarginTop: 60 }}>
        <Edge fill="#1d5a2a" />
        <div className="club-wrap">
          <div className="club-head">
            <h2>Design your socks</h2>
            <p className="club-lead">Add your logo, wrap a full design round the sock, and put your club name on the grip.</p>
          </div>
          <DesignerEmbed />
        </div>
      </section>

      <section id="prices" style={{ scrollMarginTop: 60, background: "var(--paper)", paddingTop: "clamp(40px, 5vw, 70px)" }}>
        <Edge fill="#edf3e6" shape={1} />
        <div className="club-wrap">
          <div className="club-head"><h2>Order more, pay less</h2></div>
          <div className="club-tiers">
            {CLUB_TIERS.map((t) => (
              <div key={t.from} className={t.price === LOWEST ? "club-tier club-tier-best" : "club-tier"}>
                <p>{t.to ? `${t.from} to ${t.to} pairs` : `${t.from} pairs or more`}</p>
                <strong>${t.price}</strong>
                <p>a pair</p>
              </div>
            ))}
          </div>
          <p className="club-small">
            NZ dollars, GST included. Minimum {MIN_PAIRS} pairs in each size. Free design and mockup. Extras: your own grip design is {money(CUSTOM_GRIP_EXTRA)} a pair, and your own packaging is {money(CUSTOM_PACK_EXTRA)} a pair.
          </p>
        </div>
      </section>

      <section style={{ paddingTop: 0 }}>
        <div className="club-wrap club-money">
          <div className="club-head" style={{ margin: 0 }}>
            <h2>Raise money for your club</h2>
            <p className="club-lead">Buy at club prices, sell to players, whānau and supporters, and keep the difference. Move the sliders to see how much.</p>
          </div>
          <FundraisingCalculator />
        </div>
      </section>

      <section style={{ background: "#d3e2ce" }}>
        <Edge fill="#d3e2ce" />
        <div className="club-wrap">
          <div className="club-head"><h2>How it works</h2></div>
          <ol className="club-steps">
            {STEPS.map((s) => <li key={s.title}><strong>{s.title}</strong><p>{s.text}</p></li>)}
          </ol>
        </div>
      </section>

      <section style={{ background: "var(--paper)" }}>
        <Edge fill="#edf3e6" shape={1} />
        <div className="club-wrap">
          <div className="club-head"><h2>Teams we&apos;ve made socks for</h2></div>
          <div className="club-clients">
            <div className="club-client">
              <Image quality={90} src="/partners/lincoln-rugby.jpg" alt="Lincoln University Rugby logo" width={208} height={208} />
              <div><strong>Lincoln University Rugby</strong><p>Official grip sock for the Rams and Wethers squads in 2025.</p></div>
            </div>
            <div className="club-client">
              <Image quality={90} src="/partners/global-youth-sevens.png" alt="Global Youth Sevens logo" width={208} height={208} />
              <div><strong>Global Youth Sevens</strong><p>Custom socks made just for the tournament.</p></div>
            </div>
          </div>
        </div>
      </section>

      <section id="enquire" style={{ background: "#ece7d6", color: "#2b2615", scrollMarginTop: 60 }}>
        <Edge fill="#ece7d6" />
        <div className="club-wrap club-ask">
          <div className="club-faq">
            <div className="club-head"><h2>Good questions</h2></div>
            {FAQS.map(({ q, a }) => <details key={q}><summary>{q}</summary><p>{a}</p></details>)}
          </div>
          <div>
            <div className="club-head">
              <h2>Want us to design it?</h2>
              <p className="club-lead">Tell us about your club and we&apos;ll send a free mockup within 48 hours. Or message <a href="https://www.instagram.com/nine2five.nz/" target="_blank" rel="noopener noreferrer" style={{ color: "inherit", textDecoration: "underline" }}>@nine2five.nz</a> on Instagram.</p>
            </div>
            <ClubsForm />
          </div>
        </div>
      </section>

      <section style={{ textAlign: "center", background: "var(--paper)", paddingBottom: "clamp(120px, 15vw, 220px)" }}>
        <Edge fill="#edf3e6" shape={1} />
        <div className="club-wrap" style={{ display: "grid", justifyItems: "center", gap: 28 }}>
          <h2>Ready to see your club on a sock?</h2>
          <a href="#design" className="club-btn">Design your socks <ArrowUpRight size={18} aria-hidden="true" /></a>
        </div>
      </section>
    </div>
  );
}
