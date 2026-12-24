"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { ImagePlus, Download, RotateCcw, Send, Trash2 } from "lucide-react";

/* ───────────────────────── data ───────────────────────── */

const GREEN = "#2E8B28";
const SWATCHES = ["#ffffff", "#111111", "#6b7280", "#06150C", "#2E8B28", "#1e3a8a", "#2563eb", "#dc2626", "#f97316", "#facc15", "#ec4899", "#7c3aed"];

type PatternId = "dots" | "rings" | "koru" | "diamonds" | "chevrons" | "waves" | "lines";
const PATTERNS: Array<{ id: PatternId; label: string }> = [
  { id: "dots", label: "Dots" },
  { id: "rings", label: "Rings" },
  { id: "koru", label: "Koru" },
  { id: "diamonds", label: "Diamonds" },
  { id: "chevrons", label: "Chevrons" },
  { id: "waves", label: "Waves" },
  { id: "lines", label: "Lines" },
];

const COLOUR_ROLES = [
  { key: "body", label: "Main colour" },
  { key: "cuff", label: "Cuff" },
  { key: "heel", label: "Heel" },
  { key: "toe", label: "Toe" },
  { key: "stripe", label: "Stripes" },
  { key: "sole", label: "Sole" },
  { key: "grip", label: "Grip pattern" },
] as const;
type RoleKey = (typeof COLOUR_ROLES)[number]["key"];

const DEFAULTS: Record<RoleKey, string> = {
  body: "#111111",
  cuff: "#2E8B28",
  heel: "#2E8B28",
  toe: "#2E8B28",
  stripe: "#ffffff",
  sole: "#111111",
  grip: "#ffffff",
};

interface Logo {
  src: string;
  ratio: number; // height / width
  x: number;
  y: number;
  scale: number; // percent of 100 units
  rotate: number;
}

/* geometry, all in SVG units (viewBox 420 x 560) */
const SOCK =
  "M120 20 L252 20 L256 290 C258 330 285 352 330 362 C380 372 405 392 402 440 C400 478 372 492 330 492 L190 492 C150 492 118 476 112 440 C100 400 112 340 118 290 Z";
const HEEL = "M90 350 C140 346 196 384 208 444 L208 510 L90 510 Z";
const TOE = "M332 346 C352 398 352 458 330 510 L430 510 L430 340 Z";
const SOLE_OUTLINE =
  "M210 30 C275 30 305 95 305 195 C305 290 292 350 288 410 C284 470 255 530 210 530 C165 530 136 470 132 410 C128 350 115 290 115 195 C115 95 145 30 210 30 Z";

/* ───────────────────────── grip pattern defs ───────────────────────── */

function PatternDef({ id, kind, size, colour }: { id: string; kind: PatternId; size: number; colour: string }) {
  const s = size;
  let body: React.ReactNode = null;
  switch (kind) {
    case "dots":
      body = <circle cx={s / 2} cy={s / 2} r={s * 0.2} fill={colour} />;
      break;
    case "rings":
      body = (
        <>
          <circle cx={s / 2} cy={s / 2} r={s * 0.32} fill="none" stroke={colour} strokeWidth={s * 0.1} />
          <circle cx={s / 2} cy={s / 2} r={s * 0.07} fill={colour} />
        </>
      );
      break;
    case "koru": {
      // A simple unfurling spiral, scaled to the tile.
      const u = s / 10;
      body = (
        <path
          d={`M${5 * u} ${5 * u} m0 0 a${1 * u} ${1 * u} 0 0 1 ${2 * u} 0 a${2 * u} ${2 * u} 0 0 1 ${-4 * u} 0 a${3 * u} ${3 * u} 0 0 1 ${6 * u} 0`}
          fill="none"
          stroke={colour}
          strokeWidth={u * 0.9}
          strokeLinecap="round"
        />
      );
      break;
    }
    case "diamonds":
      body = <path d={`M${s / 2} ${s * 0.12} L${s * 0.88} ${s / 2} L${s / 2} ${s * 0.88} L${s * 0.12} ${s / 2} Z`} fill={colour} />;
      break;
    case "chevrons":
      body = <path d={`M0 ${s * 0.72} L${s / 2} ${s * 0.28} L${s} ${s * 0.72}`} fill="none" stroke={colour} strokeWidth={s * 0.14} strokeLinejoin="miter" />;
      break;
    case "waves":
      body = <path d={`M0 ${s / 2} Q${s / 4} ${s * 0.1} ${s / 2} ${s / 2} T${s} ${s / 2}`} fill="none" stroke={colour} strokeWidth={s * 0.13} />;
      break;
    case "lines":
      body = <path d={`M${-s * 0.1} ${s * 1.1} L${s * 1.1} ${-s * 0.1}`} stroke={colour} strokeWidth={s * 0.18} />;
      break;
  }
  return (
    <pattern id={id} width={s} height={s} patternUnits="userSpaceOnUse">
      {body}
    </pattern>
  );
}

/* ───────────────────────── component ───────────────────────── */

export function SockDesigner() {
  const svgRef = useRef<SVGSVGElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const [colours, setColours] = useState<Record<RoleKey, string>>(DEFAULTS);
  const [stripes, setStripes] = useState(true);
  const [pattern, setPattern] = useState<PatternId>("koru");
  const [patternSize, setPatternSize] = useState(16);
  const [view, setView] = useState<"side" | "sole">("side");
  const [logo, setLogo] = useState<Logo | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const [fileError, setFileError] = useState("");
  const [sendOpen, setSendOpen] = useState(false);
  const [sent, setSent] = useState<"" | "sending" | "done" | "error">("");
  const [copied, setCopied] = useState(false);
  const drag = useRef<{ px: number; py: number; lx: number; ly: number } | null>(null);

  const setColour = (k: RoleKey, v: string) => setColours((c) => ({ ...c, [k]: v }));

  /* ── image drop ── */
  function loadFile(file: File | undefined | null) {
    setFileError("");
    if (!file) return;
    if (!/^image\/(png|jpe?g|webp|svg\+xml|gif)$/.test(file.type)) {
      setFileError("Please use a PNG, JPG, SVG or WebP image.");
      return;
    }
    if (file.size > 6 * 1024 * 1024) {
      setFileError("That image is over 6 MB. Try a smaller file.");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const src = String(reader.result);
      const img = new window.Image();
      img.onload = () => {
        const ratio = (img.naturalHeight || 1) / (img.naturalWidth || 1);
        setLogo({ src, ratio, x: 188, y: 185, scale: 100, rotate: 0 });
        setView("side");
      };
      img.onerror = () => setFileError("We could not read that image.");
      img.src = src;
    };
    reader.readAsDataURL(file);
  }

  /* ── drag the logo around on the sock ── */
  function svgPoint(e: React.PointerEvent) {
    const svg = svgRef.current!;
    const pt = svg.createSVGPoint();
    pt.x = e.clientX;
    pt.y = e.clientY;
    const m = svg.getScreenCTM();
    return m ? pt.matrixTransform(m.inverse()) : { x: e.clientX, y: e.clientY };
  }
  function onLogoDown(e: React.PointerEvent) {
    if (!logo) return;
    (e.target as Element).setPointerCapture(e.pointerId);
    const p = svgPoint(e);
    drag.current = { px: p.x, py: p.y, lx: logo.x, ly: logo.y };
  }
  function onLogoMove(e: React.PointerEvent) {
    if (!drag.current || !logo) return;
    const p = svgPoint(e);
    const d = drag.current;
    setLogo({ ...logo, x: Math.round(d.lx + p.x - d.px), y: Math.round(d.ly + p.y - d.py) });
  }
  function onLogoUp() {
    drag.current = null;
  }

  /* ── export ── */
  function downloadPng() {
    const svg = svgRef.current;
    if (!svg) return;
    const xml = new XMLSerializer().serializeToString(svg);
    const blob = new Blob([xml], { type: "image/svg+xml;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const img = new window.Image();
    img.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = 420 * 3;
      canvas.height = 560 * 3;
      const ctx = canvas.getContext("2d")!;
      ctx.fillStyle = "#0a1f12";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(url);
      const a = document.createElement("a");
      a.download = `nine2five-sock-design-${view}.png`;
      a.href = canvas.toDataURL("image/png");
      a.click();
    };
    img.src = url;
  }

  const patternName = PATTERNS.find((p) => p.id === pattern)?.label ?? pattern;
  const summary = [
    "Custom crew sock design",
    ...COLOUR_ROLES.map((r) => `${r.label}: ${colours[r.key]}`),
    `Stripes: ${stripes ? "yes" : "no"}`,
    `Grip pattern: ${patternName}, size ${patternSize}`,
    logo ? `Logo: yes (size ${logo.scale}%, rotation ${logo.rotate} degrees)` : "Logo: none",
  ].join("\n");

  async function copySummary() {
    try {
      await navigator.clipboard.writeText(summary);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* ignore */
    }
  }

  async function sendToUs(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSent("sending");
    const fd = new FormData(e.currentTarget);
    const name = String(fd.get("name") || "");
    const email = String(fd.get("email") || "");
    const team = String(fd.get("team") || "");
    const qty = String(fd.get("qty") || "");
    const message = [
      `Team / Club: ${team}`,
      qty ? `Estimated pairs: ${qty}` : null,
      "",
      summary,
      "",
      logo ? "They dropped a logo into the designer. Ask them to reply with the original file." : null,
    ]
      .filter((l) => l !== null)
      .join("\n");
    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, subject: `Sock designer: ${team}`, message }),
      });
      setSent(res.ok ? "done" : "error");
    } catch {
      setSent("error");
    }
  }

  /* ── render helpers ── */
  const gripId = "grip";
  const card: React.CSSProperties = { background: "#0a1f12", border: "1px solid rgba(255,255,255,0.08)", borderRadius: 16, padding: 18 };
  const label: React.CSSProperties = { fontSize: 11, fontWeight: 800, letterSpacing: "0.2em", textTransform: "uppercase", color: "rgba(255,255,255,0.45)", margin: "0 0 12px" };

  return (
    <div style={{ background: "#06150c", minHeight: "100vh", paddingBottom: 80 }}>
      <div style={{ maxWidth: 1180, margin: "0 auto", padding: "48px 20px 0" }}>
        <p style={{ color: GREEN, fontSize: 12, fontWeight: 700, letterSpacing: "0.35em", textTransform: "uppercase", margin: 0 }}>Teams and clubs</p>
        <h1 style={{ color: "#fff", fontFamily: "Outfit, sans-serif", fontWeight: 800, fontSize: "clamp(38px, 7vw, 66px)", lineHeight: 0.98, margin: "10px 0 12px" }}>
          Design your own socks
        </h1>
        <p style={{ color: "rgba(255,255,255,0.65)", fontSize: 17, margin: "0 0 28px", maxWidth: 640 }}>
          Pick your colours, drop in your logo and choose a grip pattern. Download the design or send it to us and we will turn it into a real pair.
        </p>

        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))", gap: 24, alignItems: "start" }}>
          {/* ───── preview ───── */}
          <div style={{ ...card, position: "sticky", top: 16 }}>
            <div style={{ display: "flex", gap: 8, marginBottom: 12 }}>
              {(["side", "sole"] as const).map((v) => (
                <button
                  key={v}
                  onClick={() => setView(v)}
                  style={{ flex: 1, height: 40, borderRadius: 10, cursor: "pointer", fontWeight: 800, fontSize: 12, letterSpacing: "0.12em", textTransform: "uppercase", border: `2px solid ${view === v ? GREEN : "rgba(255,255,255,0.14)"}`, background: view === v ? "rgba(46,139,40,0.16)" : "transparent", color: "#fff" }}
                >
                  {v === "side" ? "Side view" : "Sole and grip"}
                </button>
              ))}
            </div>

            <div
              onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
              onDragLeave={() => setDragOver(false)}
              onDrop={(e) => { e.preventDefault(); setDragOver(false); loadFile(e.dataTransfer.files?.[0]); }}
              style={{ borderRadius: 12, background: "#0e2314", outline: dragOver ? `3px dashed ${GREEN}` : "none", touchAction: "none" }}
            >
              <svg ref={svgRef} xmlns="http://www.w3.org/2000/svg" viewBox="0 0 420 560" style={{ width: "100%", height: "auto", display: "block" }}>
                <defs>
                  <clipPath id="sockClip"><path d={SOCK} /></clipPath>
                  <clipPath id="soleClip"><path d={SOLE_OUTLINE} /></clipPath>
                  <PatternDef id={gripId} kind={pattern} size={patternSize} colour={colours.grip} />
                  <linearGradient id="shade" x1="0" x2="1" y1="0" y2="0">
                    <stop offset="0" stopColor="#000" stopOpacity="0.28" />
                    <stop offset="0.35" stopColor="#fff" stopOpacity="0.08" />
                    <stop offset="1" stopColor="#000" stopOpacity="0.22" />
                  </linearGradient>
                </defs>

                {view === "side" ? (
                  <g>
                    <g clipPath="url(#sockClip)">
                      <rect x="0" y="0" width="420" height="560" fill={colours.body} />
                      {/* cuff with ribbing */}
                      <rect x="0" y="0" width="420" height="82" fill={colours.cuff} />
                      {Array.from({ length: 14 }).map((_, i) => (
                        <line key={i} x1={124 + i * 9.5} x2={124 + i * 9.5} y1="20" y2="82" stroke="#000" strokeOpacity="0.14" strokeWidth="1.5" />
                      ))}
                      {stripes && (
                        <>
                          <rect x="0" y="98" width="420" height="12" fill={colours.stripe} />
                          <rect x="0" y="120" width="420" height="6" fill={colours.stripe} />
                        </>
                      )}
                      <path d={HEEL} fill={colours.heel} />
                      <path d={TOE} fill={colours.toe} />
                      {logo && (
                        <g transform={`translate(${logo.x} ${logo.y}) rotate(${logo.rotate})`}>
                          <image
                            href={logo.src}
                            x={-(logo.scale / 2)}
                            y={-(logo.scale * logo.ratio) / 2}
                            width={logo.scale}
                            height={logo.scale * logo.ratio}
                            preserveAspectRatio="xMidYMid meet"
                            style={{ cursor: "grab" }}
                            onPointerDown={onLogoDown}
                            onPointerMove={onLogoMove}
                            onPointerUp={onLogoUp}
                          />
                        </g>
                      )}
                      {/* grip along the sole edge */}
                      <rect x="100" y="468" width="320" height="30" fill={colours.sole} />
                      <rect x="100" y="468" width="320" height="30" fill={`url(#${gripId})`} />
                      <rect x="0" y="0" width="420" height="560" fill="url(#shade)" />
                    </g>
                    <path d={SOCK} fill="none" stroke="#000" strokeOpacity="0.35" strokeWidth="2" />
                  </g>
                ) : (
                  <g>
                    <g clipPath="url(#soleClip)">
                      <rect x="0" y="0" width="420" height="560" fill={colours.sole} />
                      <rect x="0" y="0" width="420" height="560" fill={`url(#${gripId})`} />
                      <path d="M100 440 L320 440 L320 560 L100 560 Z" fill={colours.heel} fillOpacity="0.0" />
                    </g>
                    <path d={SOLE_OUTLINE} fill="none" stroke={colours.heel} strokeWidth="10" />
                    <path d={SOLE_OUTLINE} fill="none" stroke="#000" strokeOpacity="0.3" strokeWidth="1.5" />
                    <text x="210" y="552" textAnchor="middle" fontSize="14" fill="#9fd29f" fontFamily="Arial" opacity="0.7">Underside of the sock</text>
                  </g>
                )}
              </svg>
            </div>
            {logo && view === "side" && <p style={{ color: "rgba(255,255,255,0.45)", fontSize: 12, margin: "10px 0 0", textAlign: "center" }}>Drag your logo to move it.</p>}
            <div style={{ display: "flex", gap: 10, marginTop: 14, flexWrap: "wrap" }}>
              <button onClick={downloadPng} style={{ flex: "1 1 160px", height: 46, borderRadius: 10, border: "none", cursor: "pointer", background: GREEN, color: "#fff", fontWeight: 800, fontSize: 13, letterSpacing: "0.08em", textTransform: "uppercase", display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 8 }}>
                <Download size={16} /> Download image
              </button>
              <button onClick={() => { setColours(DEFAULTS); setStripes(true); setPattern("koru"); setPatternSize(16); setLogo(null); }} style={{ flex: "0 0 auto", height: 46, padding: "0 16px", borderRadius: 10, cursor: "pointer", background: "transparent", color: "#fff", border: "2px solid rgba(255,255,255,0.16)", fontWeight: 700, fontSize: 13, display: "inline-flex", alignItems: "center", gap: 8 }}>
                <RotateCcw size={15} /> Reset
              </button>
            </div>
          </div>

          {/* ───── controls ───── */}
          <div style={{ display: "grid", gap: 18 }}>
            {/* colours */}
            <div style={card}>
              <p style={label}>Colours</p>
              {COLOUR_ROLES.map((r) => (
                <div key={r.key} style={{ display: "flex", alignItems: "center", gap: 10, padding: "8px 0", borderTop: "1px solid rgba(255,255,255,0.06)" }}>
                  <span style={{ width: 96, color: "#fff", fontWeight: 700, fontSize: 14 }}>{r.label}</span>
                  <div style={{ display: "flex", flexWrap: "wrap", gap: 6, flex: 1 }}>
                    {SWATCHES.map((c) => (
                      <button
                        key={c}
                        aria-label={`${r.label} ${c}`}
                        onClick={() => setColour(r.key, c)}
                        style={{ width: 22, height: 22, borderRadius: "50%", cursor: "pointer", background: c, border: colours[r.key].toLowerCase() === c ? `3px solid ${GREEN}` : "1px solid rgba(255,255,255,0.3)", padding: 0 }}
                      />
                    ))}
                  </div>
                  <input
                    type="color"
                    aria-label={`Custom ${r.label} colour`}
                    value={colours[r.key]}
                    onChange={(e) => setColour(r.key, e.target.value)}
                    style={{ width: 34, height: 28, border: "none", background: "transparent", cursor: "pointer", padding: 0 }}
                  />
                </div>
              ))}
              <label style={{ display: "flex", alignItems: "center", gap: 10, color: "#fff", fontWeight: 700, fontSize: 14, paddingTop: 12, borderTop: "1px solid rgba(255,255,255,0.06)", cursor: "pointer" }}>
                <input type="checkbox" checked={stripes} onChange={(e) => setStripes(e.target.checked)} /> Show ankle stripes
              </label>
            </div>

            {/* image */}
            <div style={card}>
              <p style={label}>Your logo or image</p>
              {!logo ? (
                <div
                  onClick={() => fileRef.current?.click()}
                  onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
                  onDragLeave={() => setDragOver(false)}
                  onDrop={(e) => { e.preventDefault(); setDragOver(false); loadFile(e.dataTransfer.files?.[0]); }}
                  style={{ border: `2px dashed ${dragOver ? GREEN : "rgba(255,255,255,0.22)"}`, borderRadius: 14, padding: "28px 16px", textAlign: "center", cursor: "pointer", color: "rgba(255,255,255,0.7)" }}
                >
                  <ImagePlus size={30} style={{ color: GREEN }} />
                  <p style={{ margin: "10px 0 2px", color: "#fff", fontWeight: 800 }}>Drop your image here</p>
                  <p style={{ margin: 0, fontSize: 13 }}>or click to choose a file. PNG with a clear background works best.</p>
                </div>
              ) : (
                <div style={{ display: "grid", gap: 12 }}>
                  <Slider label="Size" min={20} max={220} value={logo.scale} onChange={(v) => setLogo({ ...logo, scale: v })} />
                  <Slider label="Left / right" min={110} max={300} value={logo.x} onChange={(v) => setLogo({ ...logo, x: v })} />
                  <Slider label="Up / down" min={40} max={450} value={logo.y} onChange={(v) => setLogo({ ...logo, y: v })} />
                  <Slider label="Rotate" min={-180} max={180} value={logo.rotate} onChange={(v) => setLogo({ ...logo, rotate: v })} />
                  <div style={{ display: "flex", gap: 10 }}>
                    <button onClick={() => fileRef.current?.click()} style={smallBtn}>Change image</button>
                    <button onClick={() => setLogo(null)} style={{ ...smallBtn, color: "#f87171", display: "inline-flex", alignItems: "center", gap: 6 }}><Trash2 size={14} /> Remove</button>
                  </div>
                </div>
              )}
              <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml,image/gif" style={{ display: "none" }} onChange={(e) => { loadFile(e.target.files?.[0]); e.target.value = ""; }} />
              {fileError && <p style={{ color: "#f87171", fontSize: 13, margin: "10px 0 0" }}>{fileError}</p>}
              <p style={{ color: "rgba(255,255,255,0.35)", fontSize: 12, margin: "12px 0 0" }}>Your image stays in your browser. It is not uploaded anywhere.</p>
            </div>

            {/* grip */}
            <div style={card}>
              <p style={label}>Grip pattern</p>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(84px, 1fr))", gap: 8 }}>
                {PATTERNS.map((p) => (
                  <button
                    key={p.id}
                    onClick={() => { setPattern(p.id); setView("sole"); }}
                    style={{ cursor: "pointer", borderRadius: 12, padding: 6, border: `2px solid ${pattern === p.id ? GREEN : "rgba(255,255,255,0.12)"}`, background: pattern === p.id ? "rgba(46,139,40,0.16)" : "transparent", color: "#fff" }}
                  >
                    <svg viewBox="0 0 60 40" style={{ width: "100%", height: 40, display: "block", borderRadius: 6, background: colours.sole }}>
                      <defs><PatternDef id={`sw-${p.id}`} kind={p.id} size={12} colour={colours.grip} /></defs>
                      <rect width="60" height="40" fill={`url(#sw-${p.id})`} />
                    </svg>
                    <span style={{ display: "block", fontSize: 12, fontWeight: 700, marginTop: 5 }}>{p.label}</span>
                  </button>
                ))}
              </div>
              <div style={{ marginTop: 14 }}>
                <Slider label="Pattern size" min={8} max={34} value={patternSize} onChange={setPatternSize} />
              </div>
            </div>

            {/* send */}
            <div style={card}>
              <p style={label}>Love it?</p>
              <p style={{ color: "rgba(255,255,255,0.7)", fontSize: 14, lineHeight: 1.55, margin: "0 0 14px" }}>
                Team orders start at 50 pairs and we help with the design for free. Send us what you have made and we will come back with a proper mockup.
              </p>
              {!sendOpen ? (
                <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                  <button onClick={() => setSendOpen(true)} style={{ ...smallBtn, background: GREEN, borderColor: GREEN, color: "#fff", display: "inline-flex", alignItems: "center", gap: 8 }}><Send size={14} /> Send this design to us</button>
                  <button onClick={copySummary} style={smallBtn}>{copied ? "Copied" : "Copy design details"}</button>
                  <Link href="/clubs" style={{ ...smallBtn, textDecoration: "none", display: "inline-flex", alignItems: "center" }}>How team orders work</Link>
                </div>
              ) : sent === "done" ? (
                <p style={{ color: "#6fdc6a", fontWeight: 800, margin: 0 }}>Sent. We will reply by email. If you used a logo, we will ask for the original file.</p>
              ) : (
                <form onSubmit={sendToUs} style={{ display: "grid", gap: 10 }}>
                  <input name="name" required placeholder="Your name" style={input} />
                  <input name="email" type="email" required placeholder="Email" style={input} />
                  <input name="team" required placeholder="Team or club name" style={input} />
                  <input name="qty" placeholder="Roughly how many pairs? (optional)" style={input} />
                  <button disabled={sent === "sending"} type="submit" style={{ ...smallBtn, background: GREEN, borderColor: GREEN, color: "#fff" }}>{sent === "sending" ? "Sending..." : "Send design"}</button>
                  {sent === "error" && <p style={{ color: "#f87171", fontSize: 13, margin: 0 }}>That did not send. Please try again or email us.</p>}
                </form>
              )}
              <p style={{ color: "rgba(255,255,255,0.35)", fontSize: 12, margin: "12px 0 0" }}>This is a preview. Final colours and grip detail are confirmed with you before anything is made.</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ───────────────────────── small pieces ───────────────────────── */

const smallBtn: React.CSSProperties = {
  height: 40, padding: "0 16px", borderRadius: 10, cursor: "pointer", background: "transparent",
  color: "#fff", border: "2px solid rgba(255,255,255,0.16)", fontWeight: 700, fontSize: 13,
};
const input: React.CSSProperties = {
  height: 42, borderRadius: 10, border: "1px solid rgba(255,255,255,0.16)", background: "#06150c",
  color: "#fff", padding: "0 12px", fontSize: 14, outline: "none",
};

function Slider({ label, min, max, value, onChange }: { label: string; min: number; max: number; value: number; onChange: (v: number) => void }) {
  return (
    <label style={{ display: "flex", alignItems: "center", gap: 12, color: "#fff", fontSize: 13, fontWeight: 700 }}>
      <span style={{ width: 92 }}>{label}</span>
      <input type="range" min={min} max={max} value={value} onChange={(e) => onChange(Number(e.target.value))} style={{ flex: 1, accentColor: GREEN }} />
    </label>
  );
}
