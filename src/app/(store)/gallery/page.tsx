import { PageTop } from "@/components/wave/waves";
import Link from "next/link";
import type { Metadata } from "next";
import { GalleryGrid } from "./gallery-grid";

export const metadata: Metadata = {
  title: "Gallery",
  description: "Māori grip socks in action. Rugby, gym, pilates, touch, and everyday movement.",
};

const GALLERY = [
  { src: "/gallery/1.webp",  alt: "Nine2Five socks lifestyle",    tag: "Lifestyle",   ratio: "3/4"  },
  { src: "/gallery/2.webp",  alt: "Nine2Five socks in action",    tag: "Sport",       ratio: "4/3"  },
  { src: "/gallery/3.webp",  alt: "Nine2Five grip socks",         tag: "Training",    ratio: "3/4"  },
  { src: "/gallery/4.webp",  alt: "Nine2Five product shot",       tag: "Product",     ratio: "1/1"  },
  { src: "/gallery/5.webp",  alt: "Nine2Five socks worn",         tag: "Lifestyle",   ratio: "4/3"  },
  { src: "/gallery/6.webp",  alt: "Nine2Five on the field",       tag: "Sport",       ratio: "3/4"  },
  { src: "/gallery/7.webp",  alt: "Nine2Five team socks",         tag: "Team",        ratio: "4/3"  },
  { src: "/gallery/8.webp",  alt: "Nine2Five close up",           tag: "Product",     ratio: "3/4"  },
  { src: "/gallery/9.webp",  alt: "Nine2Five lifestyle shot",     tag: "Lifestyle",   ratio: "1/1"  },
  { src: "/gallery/10.webp", alt: "Nine2Five performance",        tag: "Performance", ratio: "4/3"  },
  { src: "/gallery/11.webp", alt: "Nine2Five gym training",       tag: "Training",    ratio: "3/4"  },
  { src: "/gallery/12.webp", alt: "Nine2Five movement",           tag: "Sport",       ratio: "4/3"  },
  { src: "/gallery/13.webp", alt: "Nine2Five culture",            tag: "Culture",     ratio: "3/4"  },
  { src: "/gallery/14.webp", alt: "Nine2Five field session",      tag: "Sport",       ratio: "1/1"  },
  { src: "/gallery/15.webp", alt: "Nine2Five gym socks",          tag: "Gym",         ratio: "4/3"  },
  { src: "/gallery/16.webp", alt: "Nine2Five product display",    tag: "Product",     ratio: "3/4"  },
  { src: "/gallery/17.webp", alt: "Nine2Five outdoor action",     tag: "Lifestyle",   ratio: "4/3"  },
  { src: "/gallery/18.webp", alt: "Nine2Five Māori design",       tag: "Culture",     ratio: "3/4"  },
  { src: "/gallery/19.webp", alt: "Nine2Five athlete socks",      tag: "Performance", ratio: "1/1"  },
  { src: "/gallery/20.webp", alt: "Nine2Five on grass",           tag: "Sport",       ratio: "4/3"  },
  { src: "/gallery/21.webp", alt: "Nine2Five grip pattern",       tag: "Product",     ratio: "3/4"  },
  { src: "/gallery/22.webp", alt: "Nine2Five workout",            tag: "Training",    ratio: "4/3"  },
  { src: "/gallery/23.webp", alt: "Nine2Five lifestyle",          tag: "Lifestyle",   ratio: "3/4"  },
  { src: "/gallery/24.webp", alt: "Nine2Five team shot",          tag: "Team",        ratio: "1/1"  },
  { src: "/gallery/25.webp", alt: "Nine2Five active wear",        tag: "Performance", ratio: "4/3"  },
  { src: "/gallery/26.webp", alt: "Nine2Five street style",       tag: "Lifestyle",   ratio: "3/4"  },
  { src: "/gallery/27.webp", alt: "Nine2Five identity",           tag: "Culture",     ratio: "4/3"  },
];

export default function GalleryPage() {
  return (
    <div style={{ backgroundColor: "#edf3e6", minHeight: "100vh" }}>

      <PageTop title="Out in the wild" look="green">Worn on fields, in gyms and on tracks around the country.</PageTop>

      {/* ── Gallery grid (client) ── */}
      <div style={{ paddingTop: 20 }}>
        <GalleryGrid items={GALLERY} />
      </div>

      <div style={{ padding: "clamp(64px, 8vw, 110px) 20px clamp(120px, 15vw, 220px)", textAlign: "center" }}>
        <h2 style={{ fontSize: "clamp(2.3rem, 5vw, 4.2rem)", lineHeight: 1.02, marginBottom: 28 }}>Wear your identity</h2>
        <Link href="/shop" className="wbtn">Shop the socks</Link>
      </div>
    </div>
  );
}
