"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Download, FileDown, ImagePlus, Minus, Plus, Rotate3d, RotateCcw, Send, Trash2 } from "lucide-react";
import { COLOUR_ROLES, describe, drawSheet, drawSwatch, PATTERNS, type Design, type Logo, type PatternId, type RoleKey } from "./sock-art";
import type { SockScene, View } from "./sock-scene";

const GREEN = "#2E8B28";
const BACKDROP = "#0e2314";
const SWATCHES: Array<[string, string]> = [
  ["#ffffff", "White"], ["#111111", "Black"], ["#6b7280", "Grey"], ["#06150c", "Forest"], ["#2e8b28", "Green"], ["#1e3a8a", "Navy"],
  ["#2563eb", "Blue"], ["#dc2626", "Red"], ["#f97316", "Orange"], ["#facc15", "Gold"], ["#ec4899", "Pink"], ["#7c3aed", "Purple"],
];

const DEFAULT: Design = {
  colours: { body: "#ffffff", cuff: "#ffffff", heel: "#ffffff", toe: "#ffffff", stripe: "#2e8b28", sole: "#ffffff", grip: "#111111" },
  stripes: true,
  pattern: "nine2five",
  patternSize: 100,
  soleText: ["NINE2FIVE", "ETU MAORI"],
  logo: null,
};

const MAX_LOGO_MB = 10;
const SEND_LIMIT = 4.2 * 1024 * 1024; // the server takes about 4.5 MB in one go

const toBlob = (c: HTMLCanvasElement, type: string, quality?: number) =>
  new Promise<Blob>((ok, fail) => c.toBlob((b) => (b ? ok(b) : fail(new Error("Could not make the picture"))), type, quality));

function save(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

/** A logo too big to email is sent as a smaller copy instead. */
async function shrink(logo: Logo): Promise<Blob> {
  const k = Math.min(1, 1600 / Math.max(logo.img.naturalWidth, logo.img.naturalHeight));
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(logo.img.naturalWidth * k));
  c.height = Math.max(1, Math.round(logo.img.naturalHeight * k));
  c.getContext("2d")!.drawImage(logo.img, 0, 0, c.width, c.height);
  return toBlob(c, "image/png");
}

export function SockDesigner() {
  const [design, setDesign] = useState<Design>(DEFAULT);
  const [status, setStatus] = useState<"loading" | "ready" | "failed">("loading");
  const [view, setView] = useState<View>("design");
  const [spin, setSpin] = useState(false);
  const [team, setTeam] = useState("");
  const [dragOver, setDragOver] = useState(false);
  const [fileError, setFileError] = useState("");
  const [busy, setBusy] = useState("");
  const [sent, setSent] = useState<"" | "sending" | "done" | "error">("");
  const [logoLeftOut, setLogoLeftOut] = useState(false);
  const [copied, setCopied] = useState(false);

  const hostRef = useRef<HTMLDivElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const flatRef = useRef<HTMLCanvasElement>(null);
  const sceneRef = useRef<SockScene | null>(null);
  const fontRef = useRef("sans-serif");
  const designRef = useRef(design);

  const patch = useCallback((p: Partial<Design>) => setDesign((d) => ({ ...d, ...p })), []);
  const patchLogo = useCallback((p: Partial<Logo>) => setDesign((d) => (d.logo ? { ...d, logo: { ...d.logo, ...p } } : d)), []);
  const show = useCallback((v: View) => {
    setView(v);
    sceneRef.current?.setView(v);
  }, []);
  const turn = useCallback((on: boolean) => {
    setSpin(on);
    sceneRef.current?.setSpin(on);
  }, []);

  useEffect(() => {
    designRef.current = design;
    sceneRef.current?.update(design);
  }, [design]);

  /* start the 3D once, in the browser only */
  useEffect(() => {
    let gone = false;
    const family = titleRef.current ? getComputedStyle(titleRef.current).fontFamily : "sans-serif";
    fontRef.current = family;
    (async () => {
      try {
        const [{ SockScene: Scene }] = await Promise.all([
          import("./sock-scene"),
          // the sole text is drawn on a canvas, so the font has to be ready first
          Promise.all([500, 700, 800].map((w) => document.fonts.load(`${w} 40px ${family}`))).catch(() => null),
        ]);
        if (gone || !hostRef.current) return;
        const scene = new Scene(hostRef.current, designRef.current, family, {
          onLogoMove: (u, s) => patchLogo({ u, s }),
          onSpin: () => turn(false),
        });
        sceneRef.current = scene;
        setStatus("ready");
        if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) turn(true);
      } catch (err) {
        console.error("Sock preview could not start:", err);
        if (!gone) setStatus("failed");
      }
    })();
    return () => {
      gone = true;
      sceneRef.current?.dispose();
      sceneRef.current = null;
    };
  }, [patchLogo, turn]);

  /* no 3D on this device: show the flat template instead */
  useEffect(() => {
    if (status !== "failed" || !flatRef.current) return;
    const sheet = drawSheet(design, null, team, fontRef.current);
    flatRef.current.width = sheet.width;
    flatRef.current.height = sheet.height;
    flatRef.current.getContext("2d")!.drawImage(sheet, 0, 0);
  }, [status, design, team]);

  /* ── logo ── */
  function loadFile(file: File | undefined | null, at?: { x: number; y: number }) {
    setFileError("");
    if (!file) return;
    if (!/^image\/(png|jpe?g|webp|svg\+xml|gif)$/.test(file.type)) {
      setFileError("Please use a PNG, JPG, SVG or WebP image.");
      return;
    }
    if (file.size > MAX_LOGO_MB * 1024 * 1024) {
      setFileError(`That image is over ${MAX_LOGO_MB} MB. Try a smaller file.`);
      return;
    }
    const reader = new FileReader();
    reader.onerror = () => setFileError("We could not read that image.");
    reader.onload = () => {
      const img = new window.Image();
      img.onerror = () => setFileError("We could not read that image.");
      img.onload = () => {
        if (!img.naturalWidth || !img.naturalHeight) {
          setFileError("We could not read that image. Try saving it as a PNG.");
          return;
        }
        const ratio = img.naturalHeight / img.naturalWidth;
        const old = designRef.current.logo;
        const spot = at && view === "design" ? sceneRef.current?.pick(at.x, at.y) : null;
        const place = spot ?? (old ? { u: old.u, s: old.s } : { u: 0.225, s: 0.225 });
        const width = old && !at ? old.width : Math.min(5.2, 5.2 / ratio);
        patch({ logo: { img, file, ratio, ...place, width, rotate: old?.rotate ?? 0, both: old?.both ?? true } });
        turn(false);
        show("design");
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  }
  const dropZone = (onSock: boolean) => ({
    onDragOver: (e: React.DragEvent) => { e.preventDefault(); setDragOver(true); },
    onDragLeave: () => setDragOver(false),
    onDrop: (e: React.DragEvent) => {
      e.preventDefault();
      setDragOver(false);
      loadFile(e.dataTransfer.files?.[0], onSock ? { x: e.clientX, y: e.clientY } : undefined);
    },
  });

  /* ── pictures ── */
  function sheet() {
    const s = sceneRef.current;
    const views = s && { left: s.picture("left", 900, 1000), right: s.picture("right", 900, 1000), back: s.picture("back", 900, 1000) };
    return drawSheet(design, views, team.trim(), fontRef.current);
  }
  async function download(kind: "image" | "template") {
    setBusy(kind);
    try {
      if (kind === "template") save(await toBlob(sheet(), "image/png"), "nine2five-sock-template.png");
      else if (sceneRef.current) save(await toBlob(sceneRef.current.picture("current", 1800, 1800, BACKDROP), "image/png"), `nine2five-sock-${view === "grip" ? "grip" : "design"}.png`);
    } catch (err) {
      console.error(err);
    }
    setBusy("");
  }

  async function copyDetails() {
    try {
      await navigator.clipboard.writeText(["Custom crew sock design", ...describe(design)].join("\n"));
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* clipboard blocked, nothing to do */
    }
  }

  async function sendToUs(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const body = new FormData(e.currentTarget);
    setSent("sending");
    try {
      const s = sceneRef.current;
      let total = 0;
      let leftOut = false;
      const add = (key: string, blob: Blob, name: string) => {
        total += blob.size;
        body.append(key, blob, name);
      };
      if (s) {
        add("left", await toBlob(s.picture("left", 1200, 1200, BACKDROP), "image/jpeg", 0.88), "left.jpg");
        add("right", await toBlob(s.picture("right", 1200, 1200, BACKDROP), "image/jpeg", 0.88), "right.jpg");
        add("grip", await toBlob(s.picture("sole", 1400, 840, BACKDROP), "image/jpeg", 0.88), "grip.jpg");
      }
      add("template", await toBlob(sheet(), "image/jpeg", 0.92), "template.jpg");
      if (design.logo) {
        const { file } = design.logo;
        if (total + file.size < SEND_LIMIT) add("logo", file, file.name);
        else {
          const small = await shrink(design.logo);
          const mb = (file.size / 1024 / 1024).toFixed(1);
          if (total + small.size < SEND_LIMIT) {
            add("logo", small, file.name);
            body.append("note", `Their logo file (${file.name}, ${mb} MB) was too big to email, so a smaller copy is attached. Ask them for the original.`);
          } else {
            leftOut = true;
            body.append("note", `Their logo file (${file.name}, ${mb} MB) was too big to attach. Ask them to email it.`);
          }
        }
      }
      body.append("details", describe(design).join("\n"));
      const res = await fetch("/api/sock-design", { method: "POST", body });
      setLogoLeftOut(leftOut);
      setSent(res.ok ? "done" : "error");
    } catch (err) {
      console.error(err);
      setSent("error");
    }
  }

  const { colours, logo } = design;
  const changed = design !== DEFAULT;

  return (
    <div style={{ background: "#06150c", minHeight: "100vh", paddingBottom: 80 }}>
      <style>{css}</style>
      <div className="sd-wrap">
        <p style={{ color: GREEN, fontSize: 12, fontWeight: 700, letterSpacing: "0.35em", textTransform: "uppercase" }}>Teams and clubs</p>
        <h1 ref={titleRef} style={{ color: "#fff", fontWeight: 800, fontSize: "clamp(34px, 4.4vw, 52px)", lineHeight: 0.98, margin: "10px 0 12px" }}>Design your own socks</h1>
        <p style={{ color: "rgba(255,255,255,0.65)", fontSize: 17, lineHeight: 1.5, margin: "0 0 22px", maxWidth: 760 }}>
          Pick your colours, drop in your logo and choose your grip. Spin the sock to check every side, then send it to us and we will turn it into a real pair.
        </p>

        <div className="sd-grid">
          {/* ───── the sock ───── */}
          <section className="sd-card sd-preview" aria-label="Sock preview">
            <div style={{ display: "flex", gap: 8, marginBottom: 10 }}>
              {(["design", "grip"] as const).map((v) => (
                <button key={v} type="button" className="sd-tab" aria-pressed={view === v} onClick={() => show(v)}>
                  {v === "design" ? "Design view" : "Grip view"}
                </button>
              ))}
            </div>
            <div {...dropZone(true)} className="sd-stage" style={{ outline: dragOver ? `3px dashed ${GREEN}` : "none" }}>
              {status !== "failed" && <div ref={hostRef} style={{ position: "absolute", inset: 0 }} />}
              {status === "failed" && <canvas ref={flatRef} style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "contain" }} />}
              {status === "loading" && <p className="sd-hint" style={{ top: "46%" }}>Loading your sock...</p>}
              {status === "ready" && (
                <>
                  <div className="sd-tools">
                    <button type="button" aria-label="Zoom in" onClick={() => sceneRef.current?.zoom(0.85)}><Plus size={17} /></button>
                    <button type="button" aria-label="Zoom out" onClick={() => sceneRef.current?.zoom(1.18)}><Minus size={17} /></button>
                    {view === "design" && (
                      <button type="button" aria-label="Spin the sock by itself" title="Spin" aria-pressed={spin} onClick={() => turn(!spin)}><Rotate3d size={17} /></button>
                    )}
                  </div>
                  <p className="sd-hint">{logo && view === "design" ? "Drag the logo to move it. Drag the sock to spin it." : "Drag to spin"}</p>
                </>
              )}
            </div>
            {status === "failed" && <p style={{ color: "rgba(255,255,255,0.6)", fontSize: 13, marginTop: 10 }}>This browser cannot show the 3D sock, so here is the flat template. You can still design and send it.</p>}
          </section>

          {/* ───── controls ───── */}
          <div style={{ display: "grid", gap: 18, minWidth: 0 }}>
            <section className="sd-card">
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
                <h2 className="sd-label">Colours</h2>
                <button type="button" className="sd-link" disabled={!changed} onClick={() => setDesign(DEFAULT)}><RotateCcw size={13} /> Start again</button>
              </div>
              {COLOUR_ROLES.map((r) => (
                <ColourRow
                  key={r.key}
                  label={r.label}
                  value={colours[r.key]}
                  onChange={(v) => {
                    setDesign((d) => ({ ...d, colours: { ...d.colours, [r.key as RoleKey]: v }, stripes: r.key === "stripe" ? true : d.stripes }));
                    if (r.key === "sole" || r.key === "grip") show("grip");
                    else if (view === "grip") show("design");
                  }}
                />
              ))}
              <label className="sd-check" style={{ borderTop: "1px solid rgba(255,255,255,0.06)", paddingTop: 12 }}>
                <input type="checkbox" checked={design.stripes} onChange={(e) => patch({ stripes: e.target.checked })} /> Show stripes
              </label>
            </section>

            <section className="sd-card">
              <h2 className="sd-label" style={{ marginBottom: 12 }}>Your logo or image</h2>
              {!logo ? (
                <button type="button" onClick={() => fileRef.current?.click()} {...dropZone(false)} className="sd-drop" style={{ borderColor: dragOver ? GREEN : undefined }}>
                  <ImagePlus size={30} style={{ color: GREEN }} />
                  <span style={{ display: "block", margin: "8px 0 2px", color: "#fff", fontWeight: 800, fontSize: 16 }}>Drop your image here</span>
                  <span style={{ fontSize: 13 }}>or tap to choose a file. A PNG with a clear background works best.</span>
                </button>
              ) : (
                <div style={{ display: "grid", gap: 12 }}>
                  <Slider label="Size" min={1.5} max={12} step={0.1} value={logo.width} onChange={(width) => patchLogo({ width })} />
                  <Slider label="Around" min={0} max={1} step={0.005} value={logo.u} onChange={(u) => { patchLogo({ u }); turn(false); if (view === "grip") show("design"); sceneRef.current?.face(u); }} />
                  <Slider label="Up / down" min={0.03} max={0.95} step={0.005} value={logo.s} onChange={(s) => patchLogo({ s })} />
                  <Slider label="Rotate" min={-180} max={180} step={1} value={logo.rotate} onChange={(rotate) => patchLogo({ rotate })} />
                  <label className="sd-check">
                    <input type="checkbox" checked={logo.both} onChange={(e) => patchLogo({ both: e.target.checked })} /> Same logo on both sides
                  </label>
                  <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                    <button type="button" className="sd-btn" onClick={() => fileRef.current?.click()}>Change image</button>
                    <button type="button" className="sd-btn" style={{ color: "#f87171" }} onClick={() => patch({ logo: null })}><Trash2 size={14} /> Remove</button>
                  </div>
                </div>
              )}
              <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml,image/gif" aria-label="Choose a logo or image" style={{ display: "none" }} onChange={(e) => { loadFile(e.target.files?.[0]); e.target.value = ""; }} />
              {fileError && <p role="alert" style={{ color: "#f87171", fontSize: 13, marginTop: 10 }}>{fileError}</p>}
              <p className="sd-small">Your image stays in your browser until you send us the design.</p>
            </section>

            <section className="sd-card">
              <h2 className="sd-label" style={{ marginBottom: 12 }}>Grip</h2>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(88px, 1fr))", gap: 8 }}>
                {PATTERNS.map((p) => (
                  <button key={p.id} type="button" className="sd-pattern" aria-pressed={design.pattern === p.id} onClick={() => { patch({ pattern: p.id }); show("grip"); }}>
                    <Swatch pattern={p.id} sole={colours.sole} grip={colours.grip} />
                    <span>{p.label}</span>
                  </button>
                ))}
              </div>
              <div style={{ marginTop: 14 }}>
                {design.pattern === "nine2five" ? (
                  <p style={{ color: "rgba(255,255,255,0.6)", fontSize: 13, lineHeight: 1.5 }}>This is the grip on our socks right now.</p>
                ) : (
                  <Slider label="Pattern size" min={60} max={170} step={1} value={design.patternSize} onChange={(patternSize) => { patch({ patternSize }); if (view !== "grip") show("grip"); }} />
                )}
              </div>
              <p style={{ color: "#fff", fontWeight: 700, fontSize: 14, margin: "18px 0 8px" }}>Text on the sole</p>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
                {([0, 1] as const).map((i) => (
                  <input
                    key={i}
                    className="sd-input"
                    aria-label={`Sole text line ${i + 1}`}
                    placeholder={i ? "Line 2" : "Your team name"}
                    maxLength={18}
                    value={design.soleText[i]}
                    onFocus={() => { if (view !== "grip") show("grip"); }}
                    onChange={(e) => {
                      const soleText: [string, string] = [...design.soleText];
                      soleText[i] = e.target.value.toUpperCase();
                      patch({ soleText });
                    }}
                  />
                ))}
              </div>
              <p className="sd-small">Leave both blank for no text.</p>
            </section>

            <section className="sd-card">
              <h2 className="sd-label" style={{ marginBottom: 12 }}>Send it to us</h2>
              <p style={{ color: "rgba(255,255,255,0.7)", fontSize: 14, lineHeight: 1.55, marginBottom: 14 }}>
                Team orders start at 50 pairs and we help with the design for free. Send us what you have made and we will come back with a proper mockup.
              </p>
              {sent === "done" ? (
                <p role="status" style={{ color: "#6fdc6a", fontWeight: 800, lineHeight: 1.5 }}>
                  {logoLeftOut
                    ? "Sent. Your logo file was too big to come through, so please email it to nine2five.co.nz@gmail.com."
                    : `Sent. We have your design${logo ? " and your logo" : ""}, and we will reply by email.`}
                </p>
              ) : (
                <form onSubmit={sendToUs} style={{ display: "grid", gap: 10 }}>
                  <input className="sd-input" name="name" required maxLength={120} autoComplete="name" aria-label="Your name" placeholder="Your name" />
                  <input className="sd-input" name="email" type="email" required maxLength={200} autoComplete="email" aria-label="Email" placeholder="Email" />
                  <input className="sd-input" name="team" required maxLength={120} autoComplete="organization" aria-label="Team or club name" placeholder="Team or club name" value={team} onChange={(e) => setTeam(e.target.value)} />
                  <input className="sd-input" name="pairs" maxLength={60} inputMode="numeric" aria-label="Roughly how many pairs" placeholder="Roughly how many pairs? (optional)" />
                  <input name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" style={{ position: "absolute", left: -9999, width: 1, height: 1 }} />
                  <button type="submit" className="sd-btn sd-main" disabled={sent === "sending"}><Send size={15} /> {sent === "sending" ? "Sending..." : "Send this design to us"}</button>
                  {sent === "error" && <p role="alert" style={{ color: "#f87171", fontSize: 13 }}>That did not send. Please try again, or download the template and email it to nine2five.co.nz@gmail.com.</p>}
                </form>
              )}
              <div style={{ borderTop: "1px solid rgba(255,255,255,0.08)", marginTop: 18, paddingTop: 16, display: "flex", gap: 10, flexWrap: "wrap" }}>
                <button type="button" className="sd-btn" disabled={!!busy || status !== "ready"} onClick={() => download("image")}><Download size={15} /> {busy === "image" ? "Saving..." : "Download image"}</button>
                <button type="button" className="sd-btn" disabled={!!busy || status === "loading"} onClick={() => download("template")}><FileDown size={15} /> {busy === "template" ? "Saving..." : "Download template"}</button>
                <button type="button" className="sd-btn" onClick={copyDetails}>{copied ? "Copied" : "Copy details"}</button>
              </div>
              <p className="sd-small">
                This is a preview. Final colours and grip are confirmed with you before anything is made. <Link href="/clubs" style={{ color: "rgba(255,255,255,0.7)" }}>How team orders work</Link>
              </p>
            </section>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ───────────────────────── small pieces ───────────────────────── */

function ColourRow({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <div className="sd-row">
      <span style={{ width: 86, flexShrink: 0, color: "#fff", fontWeight: 700, fontSize: 14 }}>{label}</span>
      <div className="sd-dots">
        {SWATCHES.map(([c, name]) => (
          <button key={c} type="button" className="sd-dot" title={name} aria-label={`${label}: ${name}`} aria-pressed={value.toLowerCase() === c} onClick={() => onChange(c)} style={{ background: c }} />
        ))}
      </div>
      <input type="color" className="sd-pick" aria-label={`${label}: pick any colour`} title="Any colour" value={value} onChange={(e) => onChange(e.target.value)} />
    </div>
  );
}

function Swatch({ pattern, sole, grip }: { pattern: PatternId; sole: string; grip: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (ref.current) drawSwatch(ref.current, pattern, sole, grip);
  }, [pattern, sole, grip]);
  return <canvas ref={ref} width={210} height={132} aria-hidden="true" style={{ width: "100%", height: "auto", display: "block", borderRadius: 7 }} />;
}

function Slider({ label, min, max, step, value, onChange }: { label: string; min: number; max: number; step: number; value: number; onChange: (v: number) => void }) {
  return (
    <label style={{ display: "flex", alignItems: "center", gap: 12, color: "#fff", fontSize: 13, fontWeight: 700 }}>
      <span style={{ width: 92, flexShrink: 0 }}>{label}</span>
      <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} style={{ flex: 1, minWidth: 0, height: 28, accentColor: GREEN }} />
    </label>
  );
}

/* The site hides sideways overflow in a way that stops anything sticking while
   you scroll, so this page swaps it for clip, which does not. */
const css = `
body, main { overflow-x: clip !important; }
.sd-wrap { max-width: 1240px; margin: 0 auto; padding: 32px 20px 0; }
.sd-grid { display: grid; grid-template-columns: minmax(0, 1.2fr) minmax(0, 1fr); gap: 24px; align-items: start; }
.sd-card { background: #0a1f12; border: 1px solid rgba(255,255,255,0.08); border-radius: 16px; padding: 18px; }
.sd-preview { position: sticky; top: 84px; z-index: 5; }
.sd-stage { position: relative; height: min(68vh, 680px); min-height: 380px; border-radius: 12px; overflow: hidden; background: radial-gradient(ellipse at 50% 42%, #1a3d25 0%, #0e2314 68%); }
.sd-label { font-size: 12px; font-weight: 800; letter-spacing: 0.18em; text-transform: uppercase; color: rgba(255,255,255,0.6); }
.sd-small { color: rgba(255,255,255,0.5); font-size: 12px; line-height: 1.5; margin-top: 12px; }
.sd-hint { position: absolute; left: 0; right: 0; bottom: 8px; text-align: center; color: rgba(255,255,255,0.55); font-size: 12px; pointer-events: none; }
.sd-tab { flex: 1; height: 42px; border-radius: 10px; cursor: pointer; font-weight: 800; font-size: 13px; color: #fff; background: transparent; border: 2px solid rgba(255,255,255,0.14); }
.sd-tab[aria-pressed=true], .sd-pattern[aria-pressed=true] { border-color: ${GREEN}; background: rgba(46,139,40,0.2); }
.sd-tools { position: absolute; top: 10px; left: 10px; display: grid; gap: 6px; }
.sd-tools button { width: 40px; height: 40px; border-radius: 10px; display: grid; place-items: center; cursor: pointer; color: #fff; background: rgba(6,21,12,0.72); border: 1px solid rgba(255,255,255,0.16); }
.sd-tools button[aria-pressed=true] { background: ${GREEN}; border-color: ${GREEN}; }
.sd-row { display: flex; align-items: center; gap: 10px; padding: 9px 0; border-top: 1px solid rgba(255,255,255,0.06); }
.sd-dots { display: grid; grid-template-columns: repeat(auto-fill, 24px); gap: 7px 5px; flex: 1; }
.sd-dot { width: 24px; height: 24px; border-radius: 50%; cursor: pointer; border: 1px solid rgba(255,255,255,0.35); }
.sd-dot[aria-pressed=true] { box-shadow: 0 0 0 2px #0a1f12, 0 0 0 4px #fff; }
.sd-pick { width: 38px; height: 32px; flex-shrink: 0; border: none; background: transparent; cursor: pointer; }
.sd-check { display: flex; align-items: center; gap: 10px; color: #fff; font-weight: 700; font-size: 14px; cursor: pointer; }
.sd-check input { width: 18px; height: 18px; accent-color: ${GREEN}; }
.sd-drop { width: 100%; border: 2px dashed rgba(255,255,255,0.24); border-radius: 14px; padding: 26px 16px; text-align: center; cursor: pointer; background: transparent; color: rgba(255,255,255,0.7); display: grid; justify-items: center; }
.sd-pattern { cursor: pointer; border-radius: 12px; padding: 6px; border: 2px solid rgba(255,255,255,0.12); background: transparent; color: #fff; }
.sd-pattern span { display: block; font-size: 12px; font-weight: 700; margin-top: 5px; }
.sd-input { width: 100%; min-width: 0; height: 46px; border-radius: 10px; border: 1px solid rgba(255,255,255,0.18); background: #06150c; color: #fff; padding: 0 12px; font-size: 16px; }
.sd-input::placeholder { color: rgba(255,255,255,0.45); }
.sd-btn { height: 44px; padding: 0 16px; border-radius: 10px; cursor: pointer; background: transparent; color: #fff; border: 2px solid rgba(255,255,255,0.18); font-weight: 700; font-size: 14px; display: inline-flex; align-items: center; justify-content: center; gap: 8px; }
.sd-main { background: ${GREEN}; border-color: ${GREEN}; height: 48px; }
.sd-link { background: none; border: none; color: rgba(255,255,255,0.7); font-size: 13px; font-weight: 700; cursor: pointer; display: inline-flex; align-items: center; gap: 6px; padding: 6px 0; }
.sd-btn:disabled, .sd-link:disabled { opacity: 0.45; cursor: default; }
.sd-wrap button:focus-visible, .sd-wrap input:focus-visible { outline: 2px solid #6fdc6a; outline-offset: 2px; }
@media (max-width: 900px) {
  .sd-wrap { padding: 24px 14px 0; }
  .sd-grid { grid-template-columns: minmax(0, 1fr); gap: 16px; }
  .sd-preview { top: 74px; padding: 10px; box-shadow: 0 10px 24px rgba(0,0,0,0.45); }
  .sd-stage { height: 40vh; height: 40svh; min-height: 240px; }
}
`;
