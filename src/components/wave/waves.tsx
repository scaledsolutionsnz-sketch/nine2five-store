import { useId } from "react";
import { LOOKS, type LookName } from "@/lib/sock-look";

type Shape = [path: string, dark?: boolean];

/* Paper shapes, drawn for a wide screen and again for a phone so neither gets cropped. */
const WIDE: Record<string, Shape[]> = {
  hero: [
    ["M1520,-80 L980,-80 C1000,70 1150,90 1215,210 C1275,325 1340,400 1520,400 Z"],
    ["M-80,250 C40,262 78,360 82,470 C86,585 20,680 -80,690 Z"],
    ["M-80,700 C180,620 390,745 660,740 C960,734 1140,600 1520,660 L1520,980 L-80,980 Z"],
    ["M-80,800 C190,735 420,830 700,815 C1010,798 1200,715 1520,750 L1520,980 L-80,980 Z", true],
  ],
  page: [
    ["M1520,-80 L900,-80 C930,120 1090,170 1180,330 C1250,460 1330,560 1520,570 Z"],
    ["M-80,520 C70,520 150,630 220,740 C290,850 400,880 460,980 L-80,980 Z"],
    ["M1520,700 C1350,700 1290,800 1150,830 C1010,862 940,900 930,980 L1520,980 Z", true],
  ],
  right: [
    ["M1520,-80 L900,-80 C925,60 1070,90 1145,220 C1215,342 1310,430 1520,440 Z"],
    ["M-80,830 C200,760 420,850 720,838 C1010,826 1210,730 1520,760 L1520,980 L-80,980 Z", true],
  ],
  flow: [
    ["M-80,-80 L470,-80 C450,90 300,130 240,280 C180,430 60,480 -80,480 Z"],
    ["M1520,420 C1340,450 1330,610 1230,720 C1110,850 930,800 850,980 L1520,980 Z"],
  ],
};
const TALL: Record<string, Shape[]> = {
  hero: [
    ["M470,-60 L245,-60 C255,40 320,60 345,130 C370,200 400,240 470,240 Z"],
    ["M-60,330 C-5,335 10,390 12,440 C14,500 -10,550 -60,555 Z"],
    ["M-60,745 C50,712 140,768 230,764 C320,760 370,705 470,725 L470,900 L-60,900 Z"],
    ["M-60,790 C60,760 150,805 240,798 C330,790 380,755 470,770 L470,900 L-60,900 Z", true],
  ],
  page: [
    ["M470,-60 L290,-60 C300,10 345,40 362,90 C380,140 415,165 470,168 Z"],
    ["M-60,560 C10,560 40,630 60,690 C85,770 130,790 145,900 L-60,900 Z"],
    ["M470,720 C400,725 380,770 330,790 C280,810 255,850 255,900 L470,900 Z", true],
  ],
  right: [
    ["M470,-60 L290,-60 C300,20 340,50 360,110 C380,170 410,200 470,205 Z"],
    ["M-60,790 C60,755 150,800 240,794 C330,788 380,745 470,762 L470,900 L-60,900 Z", true],
  ],
  flow: [
    ["M-60,-60 L170,-60 C160,50 100,80 75,170 C50,270 0,300 -60,300 Z"],
    ["M470,540 C390,555 385,640 345,700 C300,770 240,770 215,900 L470,900 Z"],
  ],
};

/** Soft, cut-paper shapes behind a section, all in one colour family. */
export function Waves({ look, shape = "hero" }: { look: LookName; shape?: keyof typeof WIDE }) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, "");
  const { base, deep } = LOOKS[look];
  const draw = (kind: "wide" | "tall") => {
    const [w, h] = kind === "wide" ? [1440, 900] : [410, 840];
    const k = `${id}${kind}`;
    return (
      <svg className={`waves waves-${kind}`} viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" aria-hidden="true">
        <defs>
          <linearGradient id={`b${k}`} x1="0" y1="0" x2=".6" y2="1"><stop offset="0" stopColor={base[0]} /><stop offset="1" stopColor={base[1]} /></linearGradient>
          <linearGradient id={`d${k}`} x1=".2" y1="0" x2=".7" y2="1"><stop offset="0" stopColor={deep[0]} /><stop offset="1" stopColor={deep[1]} /></linearGradient>
          <linearGradient id={`e${k}`} x1=".2" y1="0" x2=".7" y2="1"><stop offset="0" stopColor={deep[1]} /><stop offset="1" stopColor={deep[1]} /></linearGradient>
          <radialGradient id={`l${k}`} cx=".42" cy=".34" r=".62"><stop offset="0" stopColor="#fff" stopOpacity=".62" /><stop offset="1" stopColor="#fff" stopOpacity="0" /></radialGradient>
          <filter id={`s${k}`} x="-20%" y="-30%" width="140%" height="160%"><feDropShadow dx={kind === "wide" ? -5 : -2} dy={kind === "wide" ? 12 : 6} stdDeviation={kind === "wide" ? 20 : 10} floodColor={deep[1]} floodOpacity=".5" /></filter>
        </defs>
        <rect width={w} height={h} fill={`url(#b${k})`} />
        <rect width={w} height={h} fill={`url(#l${k})`} />
        {(kind === "wide" ? WIDE : TALL)[shape].map(([d, dark], i) => <path key={i} d={d} fill={`url(#${dark ? "e" : "d"}${k})`} filter={`url(#s${k})`} />)}
      </svg>
    );
  };
  return <div className="waves-box" aria-hidden="true">{draw("wide")}{draw("tall")}</div>;
}

const EDGES = [
  "M0,70 C220,10 430,20 660,62 C900,106 1160,104 1440,34 L1440,140 L0,140 Z",
  "M0,40 C200,96 420,112 700,70 C980,28 1200,18 1440,78 L1440,140 L0,140 Z",
];
/** The wavy top edge of a section, laid over the one above like a sheet of paper. */
export function Edge({ fill, shape = 0 }: { fill: string; shape?: 0 | 1 }) {
  return (
    <svg className="edge" viewBox="0 0 1440 140" preserveAspectRatio="none" aria-hidden="true"><path d={EDGES[shape]} fill={fill} /></svg>
  );
}

/** The wavy band at the top of a plain page. */
export function PageTop({ title, look = "sage", children }: { title: string; look?: LookName; children?: React.ReactNode }) {
  return (
    <section className="ptop ptop-small" style={{ color: LOOKS[look].ink }}>
      <Waves look={look} shape="right" />
      <div className="wrap">
        <h1>{title}</h1>
        {children && <p>{children}</p>}
      </div>
      <Edge fill="#edf3e6" />
    </section>
  );
}
