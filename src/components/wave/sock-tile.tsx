import Image from "next/image";
import { useId } from "react";
import { LOOKS, sockLook } from "@/lib/sock-look";

const SHAPES = [
  ["M440,-20 L250,-20 C262,60 330,72 352,140 C372,205 400,230 440,232 Z", "M-20,330 C70,296 150,352 230,346 C310,340 360,292 440,304 L440,480 L-20,480 Z"],
  ["M-20,-20 L170,-20 C160,56 96,76 70,146 C46,210 16,226 -20,226 Z", "M440,318 C350,300 300,350 210,352 C130,354 80,304 -20,322 L-20,480 L440,480 Z"],
];

/** A real sock floating over paper shapes in its own colours. Falls back to the product photo. */
export function SockTile({ name, photo, alt = "", sizes, priority, shape = 0, className = "" }: {
  name: string; photo?: string | null; alt?: string; sizes: string; priority?: boolean; shape?: number; className?: string;
}) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, "");
  const sock = sockLook(name);
  if (!sock) {
    return (
      <span className={`tile ${className}`} style={{ background: LOOKS.sage.base[0] }}>
        {photo && <Image quality={90} src={photo} alt={alt} fill sizes={sizes} priority={priority} style={{ objectFit: "cover" }} />}
      </span>
    );
  }
  const { base, deep } = LOOKS[sock.look];
  return (
    <span className={`tile ${className}`} style={{ background: `linear-gradient(160deg, ${base[0]}, ${base[1]})` }}>
      <svg viewBox="0 0 420 460" preserveAspectRatio="none" aria-hidden="true">
        <defs>
          <linearGradient id={`t${id}`} x1=".2" y1="0" x2=".7" y2="1"><stop offset="0" stopColor={deep[0]} /><stop offset="1" stopColor={deep[1]} /></linearGradient>
          <radialGradient id={`l${id}`} cx=".45" cy=".4" r=".6"><stop offset="0" stopColor="#fff" stopOpacity=".6" /><stop offset="1" stopColor="#fff" stopOpacity="0" /></radialGradient>
          <filter id={`s${id}`} x="-20%" y="-30%" width="140%" height="160%"><feDropShadow dx="-3" dy="7" stdDeviation="10" floodColor={deep[1]} floodOpacity=".45" /></filter>
        </defs>
        <rect width="420" height="460" fill={`url(#l${id})`} />
        {SHAPES[shape % 2].map((d) => <path key={d} d={d} fill={`url(#t${id})`} filter={`url(#s${id})`} />)}
      </svg>
      <Image quality={90} className={sock.w > sock.h * 0.8 ? "tile-sock tile-wide" : "tile-sock"} src={sock.cut} alt={alt} width={sock.w} height={sock.h} sizes={sizes} priority={priority} style={{ filter: `drop-shadow(-10px 18px 16px ${deep[1]}99)` }} />
    </span>
  );
}
