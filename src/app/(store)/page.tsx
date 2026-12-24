import Link from "next/link";
import Image from "next/image";
import { Star } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import type { Product } from "@/types/database";
import { soldOutIds } from "@/lib/sold-out";
import { getStaticProducts } from "@/lib/products";
import { StoryVideo } from "@/components/storefront/hero-video";
import { Edge, Waves } from "@/components/wave/waves";
import { CLUB_TIERS } from "@/lib/club-pricing";
import { boxingDayOn } from "@/lib/shipping-notice";
import { ShopGrid } from "./shop/shop-grid";

export const revalidate = 0;

/* ─── Testimonials ──────────────────────────────────────────── */
const TESTIMONIALS = [
  { quote: "Ordered a pair for myself, ended up buying three more for the boys. Grip is unreal and the design actually means something. Proud to wear these.", name: "James T.", sport: "Rugby, Wellington" },
  { quote: "Finally a brand that gets it. Wore them to my first senior club match and got asked about them three times. Quality is legit.", name: "Aroha W.", sport: "Touch Rugby, Auckland" },
  { quote: "I train six days a week and these are the only grip socks I've stuck with. No slipping, no bunching. Worth every cent.", name: "Marcus P.", sport: "CrossFit, Hamilton" },
  { quote: "Got matching sets for the whole squad. Coach actually commented on them. Looks fire and the grip held up through a full tournament.", name: "Tama K.", sport: "Club Rugby, Palmerston North" },
  { quote: "Best pilates socks I've ever worn, no joke. The grip panel placement is spot on and they don't lose shape after washing.", name: "Sarah M.", sport: "Pilates, Christchurch" },
  { quote: "My son plays for his school team and absolutely loves them. Fast delivery too, arrived next day. Will be back for more.", name: "Lisa H.", sport: "School Sport, Tauranga" },
  { quote: "Wore them at regionals. People kept asking where I got them. The design is sick and they actually perform, not just a fashion thing.", name: "Daniel R.", sport: "Football, Dunedin" },
  { quote: "Third pair now. Gifted one to a mate and he's already ordered his own. The Kahotea design is genuinely beautiful. Stoked to support a local brand.", name: "Wiremu B.", sport: "Rugby League, Masterton" },
];

/* ─── Athletes ──────────────────────────────────────────────── */
const ATHLETES = [
  { img: "/athletes/ruben-love.webp", name: "Ruben Love", role: "Fullback / First-Five", team: "Hurricanes & All Blacks" },
  { img: "/athletes/asafo-aumua.webp", name: "Asafo Aumua", role: "Hooker", team: "Hurricanes & All Blacks" },
  { img: "/athletes/haze-dunster.webp", name: "Haze Dunster", role: "Wing", team: "Parramatta Eels" },
  { img: "/athletes/dre-pakeho.webp", name: "Dre Pakeho", role: "Centre", team: "Queensland Reds" },
  { img: "/athletes/ben-odonovan.webp", name: "Ben O'Donovan", role: "Scrum-half", team: "Munster Rugby" },
  { img: "/athletes/flora-devonshire.webp", name: "Flora Devonshire", role: "Allrounder", team: "White Ferns & Central Hinds" },
  { img: "/athletes/leon-tuiloma.webp", name: "Leon Tuiloma", role: "Flanker / Hooker", team: "Hurricanes Development" },
  { img: "/athletes/ocean-bartlett.webp", name: "Ocean Bartlett", role: "Leg-spinner / Batter", team: "White Ferns & Central Hinds" },
  { img: "/athletes/rossana-perales.webp", name: "Rossana Perales", role: "Fitness Coach", team: "New Zealand" },
  { img: "/athletes/reuben-cherrington.webp",name: "Reuben Cherrington", role: "Rugby League", team: "Māori Ferns / NRL" },
  { img: "/athletes/tiaki-freeman.webp", name: "Tiaki Freeman", role: "Powerlifter", team: "NZ National Team" },
  { img: "/athletes/will-cole.webp", name: "Will Cole", role: "Fly-half", team: "Hurricanes WTG" },
];

const PROMISES = [
  { title: "Sent within 24 hours", text: "Order before 2pm and we pack it the same business day. NZ delivery takes 2 to 4 days." },
  { title: "Easy returns", text: "Wrong size or changed your mind? Send back unworn, unwashed pairs and we'll sort it." },
  { title: "Māori owned", text: "A Māori business from Masterton, New Zealand. Every order backs a local brand." },
];

/* ─── Data fetch ────────────────────────────────────────────── */
async function getFeaturedProducts(): Promise<Product[]> {
  let products: Product[] = [];
  try {
    const supabase = await createClient();
    const { data } = await supabase
      .from("products")
      .select("*")
      .eq("active", true)
      .order("created_at", { ascending: true });
    if (data?.length) {
      products = data as Product[];
      // Only show socks people can buy.
      const gone = await soldOutIds(supabase, products.map((p) => p.id));
      if (gone.length < products.length) products = products.filter((p) => !gone.includes(p.id));
    }
  } catch { /* ignore */ }
  if (!products.length) products = getStaticProducts();

  // Merge basic-black + basic-white into a single card
  const blackProduct = products.find((p) => p.slug === "basic-black");
  const whiteProduct = products.find((p) => p.slug === "basic-white");
  const hasBlack = !!blackProduct;
  const hasWhite = !!whiteProduct;
  if (hasBlack || hasWhite) {
    const merged: Product = {
      id: "basic",
      name: "Basic Grip Sock",
      slug: "basic",
      description: "No frills. Pure performance. Available in Black and White.",
      price: (blackProduct ?? whiteProduct)!.price,
      compare_at_price: null,
      image_urls: ["/products/basic-black/2.webp"],
      active: true,
      created_at: new Date().toISOString(),
    };
    products = [
      merged,
      ...products.filter((p) => p.slug !== "basic-black" && p.slug !== "basic-white"),
    ];
  }

  return products.slice(0, 6);
}

const css = `
.hero { position: relative; isolation: isolate; overflow: hidden; color: #0a2a15; }
.hero .wrap { position: relative; z-index: 3; display: grid; grid-template-columns: minmax(0, 0.92fr) minmax(0, 1.08fr); align-items: center; gap: 12px; min-height: clamp(600px, calc(100svh - 116px), 860px); padding-bottom: clamp(70px, 9vw, 130px); }
.hero-text { display: grid; justify-items: start; gap: 22px; padding-left: clamp(0px, 3vw, 44px); }
.hero h1 { font-size: clamp(3.1rem, 6.9vw, 6.7rem); line-height: 0.98; }
.hero-text p { max-width: 25em; font-size: clamp(1.1rem, 1.45vw, 1.3rem); line-height: 1.5; }
.hero-btns { display: flex; flex-wrap: wrap; gap: 12px; }
.hero-rate { display: flex; align-items: center; gap: 8px; font-size: 16px; font-weight: 500; }
.trio { position: relative; display: block; width: 100%; max-width: 720px; aspect-ratio: 1 / 0.94; justify-self: center; }
.trio .ghost { left: -4%; right: -4%; top: 4%; text-align: center; font-size: clamp(6rem, 17.5vw, 17rem); opacity: 0.5; z-index: 0; }
.trio .ghost span { display: block; }
.trio img { position: absolute; height: auto; filter: drop-shadow(-20px 30px 24px rgba(6,38,16,0.5)); }
.trio .s-white { width: 33%; left: 3%; top: 17%; transform: rotate(-17deg); }
.trio .s-pink { width: 28%; right: 5%; top: 18%; transform: rotate(23deg); }
.trio .s-black { width: 35%; left: 32%; top: 9%; transform: rotate(3deg); z-index: 2; }
.trio .fern-a { width: 52%; left: -14%; bottom: -12%; transform: rotate(-24deg); z-index: 3; filter: drop-shadow(-10px 16px 12px rgba(6,38,16,0.45)); }
.trio .fern-b { width: 46%; right: -14%; bottom: -8%; transform: rotate(-20deg) scaleX(-1); z-index: 3; filter: drop-shadow(-10px 16px 12px rgba(6,38,16,0.45)); }

.sec { position: relative; padding: clamp(72px, 8.5vw, 132px) 0; }
.sec-head { display: flex; flex-wrap: wrap; align-items: end; justify-content: space-between; gap: 14px 28px; margin-bottom: clamp(28px, 3.6vw, 52px); }
.sec h2 { font-size: clamp(2.3rem, 5vw, 4.5rem); line-height: 1.02; }
.sec-head a { color: inherit; text-decoration: underline; font-size: 17px; font-weight: 600; text-underline-offset: 6px; }
.lead { font-size: clamp(1.08rem, 1.35vw, 1.24rem); line-height: 1.62; max-width: 32em; }

.story { background: #ece7d6; color: #2b2615; padding-bottom: clamp(120px, 15vw, 230px); }
.story .wrap { display: grid; grid-template-columns: minmax(0, 1.08fr) minmax(0, 0.92fr); align-items: center; gap: clamp(32px, 6vw, 96px); }
.story-pic { position: relative; }
.story-video { display: block; width: 100%; aspect-ratio: 1 / 0.86; object-fit: cover; object-position: 28% 50%; border-radius: 46% 54% 38% 62% / 52% 40% 60% 48%; filter: none; box-shadow: -18px 30px 50px rgba(60,48,18,0.35); }
.story-sole { position: absolute; width: 31%; height: auto; right: -7%; bottom: -19%; transform: rotate(6deg); filter: drop-shadow(-16px 24px 18px rgba(52,42,16,0.5)); }
.sec .story-text h2 { font-size: clamp(2.3rem, 4.5vw, 4rem); }
.story-text { display: grid; gap: 22px; justify-items: start; }

.clubs { isolation: isolate; color: #0b2532; padding-top: clamp(60px, 7vw, 110px); padding-bottom: clamp(130px, 16vw, 240px); }
.clubs .wrap { position: relative; z-index: 2; display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 0.86fr); align-items: center; gap: clamp(32px, 6vw, 96px); }
.clubs-text { display: grid; gap: 22px; justify-items: start; }
.tiers { display: block; padding: clamp(24px, 3vw, 42px); border-radius: 34px; background: rgba(251,253,248,0.94); color: #0b2532; text-decoration: none; box-shadow: -14px 28px 48px rgba(7,32,44,0.34); }
.tiers strong { display: block; font-family: var(--font-marcellus), serif; font-weight: 400; font-size: 1.8rem; margin-bottom: 10px; }
.tiers span { display: flex; align-items: baseline; justify-content: space-between; gap: 14px; padding: 12px 0; border-top: 1px solid rgba(11,37,50,0.17); font-size: 17px; }
.tiers b { font-family: var(--font-marcellus), serif; font-weight: 400; font-size: 2.5rem; line-height: 1; }
.tiers small { display: block; padding-top: 12px; border-top: 1px solid rgba(11,37,50,0.17); font-size: 15px; }
.mates { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 18px; margin-bottom: clamp(72px, 8vw, 120px); }
.mate { display: flex; align-items: center; gap: 20px; padding: 20px; border-radius: 26px; background: var(--card); }
.mate img { width: 92px; height: 92px; flex-shrink: 0; object-fit: contain; border-radius: 18px; background: #fff; }
.mate strong { font-family: var(--font-marcellus), serif; font-weight: 400; font-size: 1.35rem; line-height: 1.2; }
.mate p { margin-top: 5px; font-size: 16px; line-height: 1.45; color: var(--soft); }

.people { display: grid; grid-template-columns: repeat(6, minmax(0, 1fr)); gap: clamp(28px, 3.4vw, 48px) clamp(14px, 2vw, 28px); }
.person { display: grid; align-content: start; gap: 3px; }
.person > span { position: relative; aspect-ratio: 1; margin-bottom: 10px; overflow: hidden; border-radius: 47% 53% 42% 58% / 54% 44% 56% 46%; background: #c6dab9; }
.person:nth-child(even) > span { border-radius: 56% 44% 55% 45% / 45% 56% 44% 55%; }
.person strong { font-family: var(--font-marcellus), serif; font-weight: 400; font-size: 1.24rem; line-height: 1.15; }
.person p { font-size: 15px; line-height: 1.4; color: var(--soft); }

.shots { display: grid; grid-auto-flow: dense; grid-template-columns: repeat(4, minmax(0, 1fr)); grid-auto-rows: clamp(130px, 16vw, 230px); gap: clamp(8px, 1vw, 14px); }
.shots a { position: relative; overflow: hidden; border-radius: 22px; background: #c6dab9; }
.shots a:nth-child(6n + 1) { grid-row: span 2; }
.shots a:nth-child(6n + 4) { grid-column: span 2; }

.words { background: #d3e2ce; color: #0c2c1c; padding-bottom: clamp(120px, 15vw, 230px); }
.words-grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 16px; }
.word { display: flex; flex-direction: column; justify-content: space-between; margin: 0; padding: 26px; border-radius: 26px; background: rgba(251,253,248,0.86); }
.word blockquote { font-size: 17px; line-height: 1.55; }
.word figcaption { margin-top: 16px; font-size: 15px; color: var(--soft); }
.word figcaption b { display: block; color: var(--ink); font-size: 16px; font-weight: 600; }
.vows { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 28px clamp(24px, 4vw, 60px); margin-top: clamp(48px, 6vw, 88px); }
.vows h3 { font-size: 1.6rem; line-height: 1.15; margin-bottom: 8px; }
.vows p { font-size: 17px; line-height: 1.55; color: var(--soft); }

@media (max-width: 1080px) { .people { grid-template-columns: repeat(4, minmax(0, 1fr)); } .words-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
@media (max-width: 860px) {
  .hero .wrap, .story .wrap, .clubs .wrap { grid-template-columns: minmax(0, 1fr); }
  .hero .wrap { align-items: start; align-content: start; gap: 0; min-height: 0; padding-top: 30px; padding-bottom: 150px; }
  .hero-text { display: contents; }
  .hero h1 { order: 1; font-size: clamp(3rem, 14.5vw, 5rem); max-width: 7em; }
  .trio { order: 2; width: min(100%, 46svh, 430px); margin: 4px auto 12px; }
  .hero-btns { position: relative; z-index: 4; width: 100%; }
  .hero .hero-btns { order: 3; }
  .trio .fern-a { left: -9%; bottom: -3%; width: 44%; }
  .trio .fern-b { right: -10%; bottom: 0; width: 40%; }
  .hero-btns .wbtn { flex: 1 1 150px; padding: 0 14px; }
  .hero-text p { order: 4; margin-top: 22px; }
  .hero-rate { order: 5; margin-top: 14px; }
  .story-sole { right: 0; bottom: -7%; width: 27%; }
  .mates, .vows { grid-template-columns: minmax(0, 1fr); }
}
@media (max-width: 720px) {
  .people { grid-template-columns: repeat(3, minmax(0, 1fr)); }
  .person strong { font-size: 1.05rem; }
  .person p { font-size: 14px; }
  .shots { grid-template-columns: repeat(2, minmax(0, 1fr)); grid-auto-rows: 40vw; }
  .shots a:nth-child(n + 7) { display: none; }
  .words-grid { display: flex; gap: 14px; overflow-x: auto; scroll-snap-type: x mandatory; margin: 0 -20px; padding: 0 20px 12px; }
  .word { flex: 0 0 84%; margin: 0; scroll-snap-align: center; }
}
`;

/* ─── Page ──────────────────────────────────────────────────── */
export default async function HomePage() {
  const featured = await getFeaturedProducts();
  const boxingDay = boxingDayOn();

  return (
    <>
      <style>{css}</style>

      <section className="hero">
        <Waves look="green" shape="hero" />
        <div className="wrap">
          <div className="hero-text">
            <h1>{boxingDay ? "Any 3 pairs for $50" : "Grip up. Stand proud."}</h1>
            <p>{boxingDay
              ? "Māori grip socks for rugby, pilates, the gym and everyday. Mix designs and sizes however you like."
              : "Māori grip socks for rugby, pilates, the gym and everyday. Stop slipping and wear your identity."}</p>
            <div className="hero-btns">
              <Link href={boxingDay ? "/bundle" : "/shop"} className="wbtn">{boxingDay ? "Pick your 3 pairs" : "Shop the socks"}</Link>
              <Link href={boxingDay ? "/shop" : "/bundle"} className="wbtn wbtn-light">{boxingDay ? "See every sock" : "3 pairs for $50"}</Link>
            </div>
            <div className="hero-rate"><Star size={18} fill="currentColor" aria-hidden="true" /> 4.9 from our community</div>
          </div>
          <Link href="/bundle" className="trio" aria-label="Pick 3 pairs for $50">
            <span className="ghost" aria-hidden="true"><span>GRIP</span><span>UP</span></span>
            <Image quality={90} className="s-white" src="/cut/white-kahotea.webp" alt="White Kahotea grip socks" width={790} height={1500} priority sizes="(max-width: 860px) 34vw, 240px" />
            <Image quality={90} className="s-pink" src="/cut/pink-kahotea.webp" alt="Pink Kahotea grip socks" width={650} height={1500} priority sizes="(max-width: 860px) 30vw, 210px" />
            <Image quality={90} className="s-black" src="/cut/black-kahotea.webp" alt="Black Kahotea grip socks" width={753} height={1500} priority sizes="(max-width: 860px) 36vw, 250px" />
            <Image quality={90} className="fern-a" src="/cut/fern.webp" alt="" width={1062} height={834} sizes="(max-width: 860px) 52vw, 380px" />
            <Image quality={90} className="fern-b" src="/cut/fern.webp" alt="" width={1062} height={834} sizes="(max-width: 860px) 46vw, 330px" />
          </Link>
        </div>
      </section>

      <section className="sec" style={{ background: "var(--paper)" }}>
        <Edge fill="#edf3e6" />
        <div className="wrap">
          <div className="sec-head">
            <h2>Pick your pair</h2>
            <Link href="/shop">See every sock</Link>
          </div>
          <ShopGrid products={featured} cols={3} />
        </div>
      </section>

      <section id="vision" className="sec story">
        <Edge fill="#ece7d6" shape={1} />
        <div className="wrap">
          <div className="story-pic">
            <StoryVideo />
            <Image quality={90} className="story-sole" src="/cut/sole.webp" alt="The grip on the bottom of the sock" width={707} height={1234} sizes="(max-width: 860px) 30vw, 200px" />
          </div>
          <div className="story-text">
            <h2>Unapologetically Māori</h2>
            <p className="lead">Nine2Five was built in Masterton by a Māori founder who was tired of sportswear that ignored where we come from. Every design is drawn from whakapapa, tikanga, and the movements our tūpuna made.</p>
            <p className="lead">We&rsquo;re not adding Māori identity to sportswear. We are sportswear.</p>
            <Link href="/shop" className="wbtn" style={{ background: "#2b2615" }}>Shop the socks</Link>
          </div>
        </div>
      </section>

      <section className="sec clubs">
        <Edge fill="#b3cbd6" />
        <Waves look="blue" shape="right" />
        <div className="wrap">
          <div className="clubs-text">
            <h2>Your club on a sock</h2>
            <p className="lead">Your logo and your colours. We design it for free, you sell them, and your club keeps the margin.</p>
            <div className="hero-btns">
              <Link href="/clubs#design" className="wbtn" style={{ background: "#0b2532" }}>Design your socks</Link>
              <Link href="/clubs" className="wbtn wbtn-light">How it works</Link>
            </div>
          </div>
          <Link href="/clubs#prices" className="tiers">
            <strong>Club prices</strong>
            {CLUB_TIERS.map((t) => (
              <span key={t.from}>{t.to ? `${t.from} to ${t.to} pairs` : `${t.from} pairs or more`}<em style={{ fontStyle: "normal", whiteSpace: "nowrap" }}><b>${t.price}</b> a pair</em></span>
            ))}
            <small>GST included. Minimum 50 pairs in each size.</small>
          </Link>
        </div>
      </section>

      <section className="sec" style={{ background: "var(--paper)" }}>
        <Edge fill="#edf3e6" shape={1} />
        <div className="wrap">
          <div className="mates">
            <div className="mate">
              <Image quality={90} src="/partners/lincoln-rugby.jpg" alt="Lincoln University Rugby logo" width={184} height={184} />
              <div><strong>Lincoln University Rugby</strong><p>Official grip sock for the Rams and Wethers squads in 2025.</p></div>
            </div>
            <div className="mate">
              <Image quality={90} src="/partners/global-youth-sevens.png" alt="Global Youth Sevens logo" width={184} height={184} />
              <div><strong>Global Youth Sevens</strong><p>Custom socks made just for the tournament.</p></div>
            </div>
          </div>
          <div className="sec-head"><h2>Who wears our socks?</h2></div>
          <div className="people">
            {ATHLETES.map((a) => (
              <div key={a.name} className="person">
                <span><Image quality={90} src={a.img} alt={a.name} fill sizes="(max-width: 720px) 30vw, 200px" style={{ objectFit: "cover", objectPosition: "top" }} /></span>
                <strong>{a.name}</strong>
                <p>{a.role}</p>
                <p>{a.team}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="sec" style={{ background: "var(--paper)", paddingTop: 0 }}>
        <div className="wrap">
          <div className="sec-head">
            <h2>Out in the wild</h2>
            <Link href="/gallery">See the gallery</Link>
          </div>
          <div className="shots">
            {[2, 4, 6, 8, 10, 13, 16, 19, 21, 23, 25, 27].map((n) => (
              <Link key={n} href="/gallery" aria-label="Open the gallery">
                <Image quality={90} src={`/gallery/${n}.webp`} alt="" fill sizes="(max-width: 720px) 50vw, 33vw" style={{ objectFit: "cover" }} />
              </Link>
            ))}
          </div>
        </div>
      </section>

      <section className="sec words">
        <Edge fill="#d3e2ce" />
        <div className="wrap">
          <div className="sec-head">
            <h2>What people say</h2>
            <span className="hero-rate" style={{ margin: 0, color: "inherit" }}><Star size={18} fill="currentColor" aria-hidden="true" /> 4.9 from our community</span>
          </div>
          <div className="words-grid">
            {TESTIMONIALS.map((t) => (
              <figure key={t.name} className="word">
                <blockquote>{t.quote}</blockquote>
                <figcaption><b>{t.name}</b>{t.sport}</figcaption>
              </figure>
            ))}
          </div>
          <div className="vows">
            {PROMISES.map((p) => <div key={p.title}><h3>{p.title}</h3><p>{p.text}</p></div>)}
          </div>
        </div>
      </section>
    </>
  );
}
