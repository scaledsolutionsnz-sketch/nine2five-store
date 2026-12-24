"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Download, FileDown, ImagePlus, Minus, Plus, Rotate3d, RotateCcw, Send, Trash2 } from "lucide-react";
import { CUSTOM_GRIP_EXTRA, MIN_PAIRS, money, NO_PAIRS, readOrder, SIZES, type Quantities, type SizeId } from "./order";
import {
  ART_LAYOUTS, clearBackground, COVERS, describe, drawSheet, drawSwatch, drawThumb, gripMask, inkOn, MAX_RINGS, METHODS, PARTS, PATCH_SHAPES, PATTERNS, sizeInk, workingCopy,
  type Design, type Grip, type GripArt, type PatternId, type Picture, type Rings,
} from "./sock-art";
import { MODELS, openModel } from "./models";
import type { SockScene, View } from "./sock-scene";

const GREEN = "#2E8B28";
const BACKDROP = "#0e2314";
const SWATCHES: Array<[string, string]> = [
  ["#ffffff", "White"], ["#111111", "Black"], ["#6b7280", "Grey"], ["#06150c", "Forest"], ["#2e8b28", "Green"], ["#1e3a8a", "Navy"],
  ["#2563eb", "Blue"], ["#dc2626", "Red"], ["#f97316", "Orange"], ["#facc15", "Gold"], ["#ec4899", "Pink"], ["#7c3aed", "Purple"],
];

const TABS = [
  { id: "start", label: "Start" },
  { id: "colours", label: "Colours" },
  { id: "rings", label: "Rings" },
  { id: "images", label: "Images" },
  { id: "grip", label: "Grip" },
  { id: "sizes", label: "Sizes" },
  { id: "send", label: "Send" },
] as const;
type Tab = (typeof TABS)[number]["id"];

const FITS: Record<SizeId, string> = { "6-9": "NZ/AU 6 to 9, EU 39 to 43", "10-13": "NZ/AU 10 to 13, EU 44 to 48" };

const DEFAULT: Design = {
  colours: { body: "#ffffff", cuff: "#ffffff", heel: "#ffffff", toe: "#ffffff", sole: "#ffffff" },
  rings: { count: 2, width: 0.9, gap: 0.6, start: 0.08, colours: Array(MAX_RINGS).fill("#2e8b28") },
  grip: {
    pattern: "nine2five", size: 100, spacing: 100, weight: 100, angle: 0, cover: "full", colour: "#111111",
    text: ["NINE2FIVE", "ETU MAORI"], textSize: 100, gap: 100, textColour: null, art: null,
  },
  pictures: [],
  base: null,
  size: { id: "10-13", show: true, colour: null },
};

const MAX_IMAGES = 6; // of their own
/* Where a new image goes: the first of these with nothing on it yet. The side of the foot is turned to read level. */
const SPOTS: Array<{ u: number; s: number; both: boolean; rotate?: number; size?: number }> = [
  { u: 0.235, s: 0.22, both: true }, { u: 0, s: 0.2, both: false }, { u: 0.5, s: 0.18, both: false },
  { u: 0.235, s: 0.11, both: true }, { u: 0.2, s: 0.55, both: true, rotate: -38, size: 3.4 }, { u: 0, s: 0.55, both: false, size: 3.4 },
];
const MAX_FILE_MB = 10;
const SEND_LIMIT = 4.2 * 1024 * 1024; // the server takes about 4.5 MB in one go
const IMAGE_TYPES = "image/png,image/jpeg,image/webp,image/svg+xml,image/gif";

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

/** Opens a picture the customer picked. The error message is written for them. */
async function openImage(file: File): Promise<HTMLImageElement> {
  if (!IMAGE_TYPES.split(",").includes(file.type)) throw new Error("Please use a PNG, JPG, SVG or WebP image.");
  if (file.size > MAX_FILE_MB * 1024 * 1024) throw new Error(`That image is over ${MAX_FILE_MB} MB. Try a smaller file.`);
  const src = await new Promise<string>((ok, fail) => {
    const reader = new FileReader();
    reader.onload = () => ok(String(reader.result));
    reader.onerror = () => fail(new Error("We could not read that image."));
    reader.readAsDataURL(file);
  });
  const img = new window.Image();
  img.src = src;
  await img.decode().catch(() => null);
  if (!img.naturalWidth || !img.naturalHeight) throw new Error("We could not read that image. Try saving it as a PNG.");
  return img;
}

const wording = (err: unknown) => (err instanceof Error ? err.message : "We could not read that image.");

export function SockDesigner() {
  const [design, setDesign] = useState<Design>(DEFAULT);
  const [pairs, setPairs] = useState<Quantities>(NO_PAIRS);
  const [tab, setTab] = useState<Tab>("start");
  const [status, setStatus] = useState<"loading" | "ready" | "failed">("loading");
  const [view, setView] = useState<View>("design");
  const [spin, setSpin] = useState(false);
  const [team, setTeam] = useState("");
  const [mixedRings, setMixedRings] = useState(false);
  const [imageError, setImageError] = useState("");
  const [picked, setPicked] = useState("");
  const [opening, setOpening] = useState("");
  const [gripError, setGripError] = useState("");
  const [askedForPairs, setAskedForPairs] = useState(false);
  const [busy, setBusy] = useState("");
  const [sent, setSent] = useState<"" | "sending" | "done" | "error">("");
  const [leftOut, setLeftOut] = useState(false);
  const [copied, setCopied] = useState(false);

  const hostRef = useRef<HTMLDivElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const imageInput = useRef<HTMLInputElement>(null);
  const swapping = useRef(""); // the image a newly chosen file replaces
  const wanted = useRef(""); // the last sock tapped, if a slower one loads after it
  const gripInput = useRef<HTMLInputElement>(null);
  const flatRef = useRef<HTMLCanvasElement>(null);
  const sceneRef = useRef<SockScene | null>(null);
  const fontRef = useRef("sans-serif");
  const designRef = useRef(design);

  const { colours, rings, grip, pictures, size } = design;
  const pic = pictures.find((p) => p.id === picked) ?? pictures[pictures.length - 1];
  const own = pictures.filter((p) => p.file);
  const order = useMemo(() => readOrder(pairs), [pairs]);

  const patch = useCallback((p: Partial<Design>) => setDesign((d) => ({ ...d, ...p })), []);
  const patchPicture = useCallback((id: string, p: Partial<Picture>) => setDesign((d) => ({ ...d, pictures: d.pictures.map((x) => (x.id === id ? { ...x, ...p } : x)) })), []);
  const patchRings = (p: Partial<Rings>) => setDesign((d) => ({ ...d, rings: { ...d.rings, ...p } }));
  const patchGrip = (p: Partial<Grip>) => setDesign((d) => ({ ...d, grip: { ...d.grip, ...p } }));
  const patchArt = (p: Partial<GripArt>) => setDesign((d) => (d.grip.art ? { ...d, grip: { ...d.grip, art: { ...d.grip.art, ...p } } } : d));
  const patchSize = (p: Partial<Design["size"]>) => setDesign((d) => ({ ...d, size: { ...d.size, ...p } }));

  const show = useCallback((v: View, angle?: "top") => {
    setView(v);
    sceneRef.current?.setView(v, angle);
  }, []);
  const turn = useCallback((on: boolean) => {
    setSpin(on);
    sceneRef.current?.setSpin(on);
  }, []);
  const seeGrip = () => { if (view !== "grip") show("grip"); };
  const seeSock = () => { if (view !== "design") show("design"); };

  /** Moves to a step and turns the sock to the part that step is about. */
  function go(next: Tab, stay = false) {
    if (stay) {
      // the sock is already turning to something new
    } else if (next === "sizes") {
      turn(false);
      show("design", "top");
    } else if (next === "grip") show("grip");
    else if (view === "grip" || tab === "sizes") show("design");
    setTab(next);
    // if the page is scrolled past the start of the steps, bring the new one into view
    const steps = panelRef.current;
    if (steps && steps.getBoundingClientRect().top < parseFloat(getComputedStyle(steps).scrollMarginTop) - 4) steps.scrollIntoView({ block: "start" });
  }

  useEffect(() => {
    designRef.current = design;
    sceneRef.current?.update(design);
  }, [design]);

  /* images only move by hand in their own step, so turning the sock never shifts one by mistake */
  useEffect(() => sceneRef.current?.setGrab(tab === "images"), [tab, status]);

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
          onPick: setPicked,
          onMove: (id, u, s) => patchPicture(id, { u, s }),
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
  }, [patchPicture, turn]);

  /* no 3D on this device: show the flat template instead */
  useEffect(() => {
    if (status !== "failed" || !flatRef.current) return;
    const flat = drawSheet(design, null, team, order, fontRef.current);
    flatRef.current.width = flat.width;
    flatRef.current.height = flat.height;
    flatRef.current.getContext("2d")!.drawImage(flat, 0, 0);
  }, [status, design, team, order]);

  /* ── pictures the customer adds ── */
  async function addImages(files: File[], at?: { x: number; y: number }) {
    setImageError("");
    if (!files.length) return;
    const old = designRef.current.pictures.find((p) => p.id === swapping.current);
    swapping.current = "";
    const problems: string[] = [];
    const added: Picture[] = [];
    const now = designRef.current.pictures;
    const room = MAX_IMAGES - now.filter((p) => p.file).length + (old?.file ? 1 : 0);
    if (files.length > room) problems.push(`You can add up to ${MAX_IMAGES} of your own images.`);
    for (const file of files.slice(0, Math.max(room, 0))) {
      try {
        const img = await openImage(file);
        const art = workingCopy(img), clear = clearBackground(art);
        const ratio = img.naturalHeight / img.naturalWidth;
        const placed = [...now, ...added];
        const taken = (u: number, s: number) => placed.some((p) => Math.abs(p.s - s) < 0.1 && [p.u, p.both ? 1 - p.u : p.u].some((v) => Math.abs(((v - u + 1.5) % 1) - 0.5) < 0.15));
        const hit = at && view === "design" ? sceneRef.current?.pick(at.x, at.y) : null;
        const { size = 4.6, rotate = 0, ...spot } = hit ? { ...hit, both: false } : (SPOTS.find((x) => !taken(x.u, x.s)) ?? SPOTS[0]);
        added.push({
          rotate, method: "stitched", patch: { shape: "cut", fill: "#ffffff", edge: "#ffffff" }, ...spot, width: Math.max(Math.min(size, size / ratio), 1.5),
          ...(old && { u: old.u, s: old.s, width: old.width, rotate: old.rotate, both: old.both, method: old.method, patch: old.patch }),
          id: crypto.randomUUID(), name: file.name, file, img, art: clear ?? art, cleared: clear ? true : null, ink: null, flip: false, ratio,
        });
      } catch (err) {
        problems.push(wording(err));
      }
    }
    if (added.length) {
      const last = added[added.length - 1];
      setDesign((d) => ({ ...d, pictures: old ? d.pictures.map((p) => (p.id === old.id ? last : p)) : [...d.pictures, ...added] }));
      setPicked(last.id);
      turn(false);
      setView("design");
      if (!at) sceneRef.current?.showSpot(last.u);
    }
    setImageError(problems.join(" "));
    if (tab !== "images") go("images", added.length > 0);
  }
  const chooseImage = (swap = "") => {
    swapping.current = swap;
    imageInput.current?.click();
  };
  function clearBack(p: Picture, on: boolean) {
    const art = workingCopy(p.img);
    patchPicture(p.id, { art: (on && clearBackground(art)) || art, cleared: on });
  }

  /** Starts from one of our socks. Anything the customer added themselves stays on. */
  async function startFrom(id: string) {
    wanted.current = id;
    setOpening(id);
    setImageError("");
    try {
      const model = MODELS.find((m) => m.id === id);
      const next = model ? await openModel(model, DEFAULT) : DEFAULT;
      if (wanted.current !== id) return;
      setDesign((d) => {
        const typed = d.grip.text.join() !== DEFAULT.grip.text.join() && !MODELS.some((m) => m.name === d.base && m.grip.text?.join() === d.grip.text.join());
        return {
          ...next,
          pictures: [...next.pictures, ...d.pictures.filter((p) => p.file)],
          grip: { ...next.grip, art: d.grip.art, text: typed ? d.grip.text : next.grip.text },
          size: { ...next.size, id: d.size.id },
        };
      });
      setMixedRings(false);
      setView("design");
      if (model) sceneRef.current?.showSpot(model.look);
      else show("design");
    } catch (err) {
      console.error("Could not open that sock:", err);
      setImageError("That sock did not load. Please try again.");
    }
    if (wanted.current === id) setOpening("");
  }

  async function loadGrip(file: File | undefined | null) {
    setGripError("");
    if (!file) return;
    try {
      const img = await openImage(file);
      const mask = gripMask(img, false);
      if (!mask) throw new Error("We could not see a shape in that image. Try a dark design on a plain background.");
      const old = designRef.current.grip.art;
      patchGrip({ art: { file, img, mask, invert: false, layout: old?.layout ?? "centre", size: old?.size ?? 100, rotate: old?.rotate ?? 0 } });
      show("grip");
    } catch (err) {
      setGripError(wording(err));
    }
  }
  function flipGrip(invert: boolean) {
    const art = designRef.current.grip.art;
    const mask = art && gripMask(art.img, invert);
    if (mask) patchArt({ mask, invert });
  }
  /* ── pictures of the sock ── */
  function sheet() {
    const s = sceneRef.current;
    const views = s && { left: s.picture("left", 900, 1300), right: s.picture("right", 900, 1300), back: s.picture("back", 900, 1300), top: s.picture("top", 900, 1300) };
    return drawSheet(design, views, team.trim(), order, fontRef.current);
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
      await navigator.clipboard.writeText(["Custom crew sock design", ...order.lines.map((l) => `Size ${l.size}: ${l.pairs} pairs`), ...describe(design)].join("\n"));
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* clipboard blocked, nothing to do */
    }
  }

  async function sendToUs(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (order.problem) {
      setAskedForPairs(true);
      go("sizes");
      return;
    }
    const body = new FormData(e.currentTarget);
    setSent("sending");
    try {
      const s = sceneRef.current;
      const notes: string[] = [];
      let total = 0;
      let missing = false;
      const add = (key: string, blob: Blob, name: string) => {
        total += blob.size;
        body.append(key, blob, name);
      };
      if (s) {
        add("left", await toBlob(s.picture("hero", 1200, 1200, BACKDROP), "image/jpeg", 0.88), "left.jpg");
        add("right", await toBlob(s.picture("right", 1200, 1200, BACKDROP), "image/jpeg", 0.88), "right.jpg");
        add("grip", await toBlob(s.picture("sole", 1400, 840, BACKDROP), "image/jpeg", 0.88), "grip.jpg");
      }
      add("template", await toBlob(sheet(), "image/jpeg", 0.92), "template.jpg");
      /* a file too big to email goes as a smaller copy, or as a note to ask for it */
      const attach = async (key: string, what: string, file: File, img: HTMLImageElement) => {
        if (total + file.size < SEND_LIMIT) return add(key, file, file.name);
        const small = await toBlob(workingCopy(img, 1600), "image/png");
        const mb = (file.size / 1024 / 1024).toFixed(1);
        if (total + small.size < SEND_LIMIT) {
          add(key, small, file.name);
          notes.push(`Their ${what} (${file.name}, ${mb} MB) was too big to email, so a smaller copy is attached. Ask them for the original.`);
        } else {
          missing = true;
          notes.push(`Their ${what} (${file.name}, ${mb} MB) was too big to attach. Ask them to email it.`);
        }
      };
      for (const p of own) await attach("image", "image", p.file!, p.img);
      if (grip.art) {
        await attach("gripart", "grip design file", grip.art.file, grip.art.img);
        body.append("customgrip", "1");
      }
      if (notes.length) body.append("note", notes.join(" "));
      for (const id of SIZES) body.append(`pairs_${id}`, pairs[id].trim());
      body.append("details", describe(design).join("\n"));
      const res = await fetch("/api/sock-design", { method: "POST", body });
      setLeftOut(missing);
      setSent(res.ok ? "done" : "error");
    } catch (err) {
      console.error(err);
      setSent("error");
    }
  }

  const changed = design !== DEFAULT;
  const wholeSock = PARTS.every((p) => colours[p.key] === colours.body);
  const art = grip.art;
  const noGrip = !art && grip.pattern === "none";
  const usesPattern = !art || art.layout === "centre";
  const adjustable = usesPattern && grip.pattern !== "nine2five" && grip.pattern !== "none";
  const usesText = art ? art.layout === "repeat" : !noGrip;
  const extra = art ? CUSTOM_GRIP_EXTRA : 0;
  const step = TABS.findIndex((t) => t.id === tab);
  const panel = (id: Tab) => ({ className: "sd-card sd-panel", hidden: tab !== id, "aria-label": TABS.find((t) => t.id === id)!.label });

  return (
    <div style={{ background: "#06150c", minHeight: "100vh", paddingBottom: 80 }}>
      <style>{css}</style>
      <div className="sd-wrap">
        <p style={{ color: GREEN, fontSize: 12, fontWeight: 700, letterSpacing: "0.35em", textTransform: "uppercase" }}>Teams and clubs</p>
        <h1 ref={titleRef} style={{ color: "#fff", fontWeight: 800, fontSize: "clamp(32px, 3.6vw, 44px)", lineHeight: 1, margin: "6px 0 8px" }}>Design your own socks</h1>
        <p style={{ color: "rgba(255,255,255,0.65)", fontSize: 16, lineHeight: 1.45, margin: "0 0 16px" }}>
          Start with one of our socks or a fresh one, add your own images, then send it to us and we will turn it into a real pair.{" "}
          <strong style={{ color: "#fff" }}>The minimum is {MIN_PAIRS} pairs in each size.</strong>
        </p>

        <div className="sd-grid">
          {/* ───── the sock ───── */}
          <section className="sd-card sd-preview" aria-label="Sock preview">
            <div className="sd-views">
              {(["design", "grip"] as const).map((v) => (
                <button key={v} type="button" aria-pressed={view === v} onClick={() => show(v)}>{v === "design" ? "Design view" : "Grip view"}</button>
              ))}
            </div>
            <DropArea className="sd-stage" onFiles={(files, at) => (view === "grip" ? loadGrip(files[0]) : addImages(files, at))}>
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
                  <p className="sd-hint">{pictures.length && tab === "images" && view === "design" ? "Drag an image to move it. Drag the sock to spin it." : "Drag to spin"}</p>
                </>
              )}
            </DropArea>
            {status === "failed" && <p style={{ color: "rgba(255,255,255,0.6)", fontSize: 13, marginTop: 10 }}>This browser cannot show the 3D sock, so here is the flat template. You can still design and send it.</p>}
          </section>

          {/* ───── the steps ───── */}
          <div ref={panelRef} className="sd-steps">
            <nav className="sd-tabs" aria-label="Design steps">
              {TABS.map((t) => (
                <button key={t.id} type="button" aria-current={tab === t.id ? "step" : undefined} onClick={() => go(t.id)}>{t.label}</button>
              ))}
            </nav>

            <section {...panel("start")}>
              <Heading title="Start with one of our socks" />
              <div className="sd-models">
                {[{ id: "fresh", name: "Start fresh" }, ...MODELS].map((m) => (
                  <button key={m.id} type="button" className="sd-pattern" aria-pressed={m.id === "fresh" ? !design.base : design.base === m.name} aria-busy={opening === m.id} onClick={() => startFrom(m.id)}>
                    <Image src={`/sock-designs/preview/${m.id}.webp`} alt="" width={240} height={264} unoptimized />
                    <span>{m.name}</span>
                  </button>
                ))}
              </div>
              <p className="sd-note" style={{ margin: "12px 0 16px" }}>You can change anything on them: the colours, the artwork, the grip and the text.</p>
              <DropButton title="Add your own images" note={`Logos, crests, sponsors or artwork. Up to ${MAX_IMAGES}.`} onClick={() => chooseImage()} onFiles={(files) => addImages(files)} />
              {imageError && <p role="alert" className="sd-error">{imageError}</p>}
            </section>

            <section {...panel("colours")}>
              <Heading title="Colours">
                <button type="button" className="sd-link" disabled={!changed} onClick={() => { setDesign(DEFAULT); setMixedRings(false); wanted.current = ""; }}><RotateCcw size={13} /> Start again</button>
              </Heading>
              <ColourRow
                label="Whole sock"
                value={wholeSock ? colours.body : ""}
                onChange={(v) => {
                  patch({ colours: { body: v, cuff: v, heel: v, toe: v, sole: v } });
                  seeSock();
                }}
              />
              <p className="sd-sub">Or colour each part</p>
              {PARTS.map((p) => (
                <ColourRow
                  key={p.key}
                  label={p.label}
                  value={colours[p.key]}
                  onChange={(v) => {
                    setDesign((d) => ({ ...d, colours: { ...d.colours, [p.key]: v } }));
                    if (p.key === "sole") seeGrip();
                    else seeSock();
                  }}
                />
              ))}
            </section>

            <section {...panel("rings")}>
              <Heading title="Rings around the sock" />
              <div className="sd-choices" role="group" aria-label="How many rings">
                {Array.from({ length: MAX_RINGS + 1 }, (_, n) => (
                  <button key={n} type="button" aria-pressed={rings.count === n} onClick={() => { patchRings({ count: n }); seeSock(); }}>{n || "None"}</button>
                ))}
              </div>
              {rings.count > 0 && (
                <div className="sd-stack">
                  <Slider label="Thickness" min={0.2} max={4} step={0.1} value={rings.width} show={`${rings.width.toFixed(1)} cm`} onChange={(width) => patchRings({ width })} />
                  {rings.count > 1 && <Slider label="Gap" min={0.1} max={4} step={0.1} value={rings.gap} show={`${rings.gap.toFixed(1)} cm`} onChange={(gap) => patchRings({ gap })} />}
                  <Slider label="Up / down" min={0} max={0.8} step={0.005} value={rings.start} onChange={(start) => patchRings({ start })} />
                  <div>
                    {!mixedRings && <ColourRow label="Colour" value={rings.colours[0]} onChange={(v) => patchRings({ colours: rings.colours.map(() => v) })} />}
                    {mixedRings && rings.colours.slice(0, rings.count).map((c, i) => (
                      <ColourRow key={i} label={`Ring ${i + 1}`} value={c} onChange={(v) => patchRings({ colours: rings.colours.map((old, k) => (k === i ? v : old)) })} />
                    ))}
                  </div>
                  {rings.count > 1 && (
                    <Check checked={mixedRings} onChange={(on) => { setMixedRings(on); if (!on) patchRings({ colours: rings.colours.map(() => rings.colours[0]) }); }}>A different colour for each ring</Check>
                  )}
                </div>
              )}
            </section>

            <section {...panel("images")}>
              <Heading title="Images on your sock" />
              {!pictures.length ? (
                <DropButton title="Drop your images here" note="or tap to choose files. Logos, crests, sponsors or artwork." onClick={() => chooseImage()} onFiles={(files) => addImages(files)} />
              ) : (
                <div className="sd-pics">
                  {pictures.map((p) => (
                    <button key={p.id} type="button" className="sd-pattern" aria-pressed={p.id === pic?.id} onClick={() => { setPicked(p.id); turn(false); setView("design"); sceneRef.current?.showSpot(p.u); }}>
                      <Thumb picture={p} back={colours.body} />
                      <span>{p.name}</span>
                    </button>
                  ))}
                  {own.length < MAX_IMAGES && (
                    <DropArea onFiles={(files) => addImages(files)}>
                      <button type="button" className="sd-pattern sd-add" onClick={() => chooseImage()}><ImagePlus size={22} /> <span>Add image</span></button>
                    </DropArea>
                  )}
                </div>
              )}
              {imageError && <p role="alert" className="sd-error">{imageError}</p>}
              {pic && (
                <div key={pic.id} className="sd-stack">
                  <div className="sd-cards">
                    {METHODS.map((m) => (
                      <button key={m.id} type="button" aria-pressed={pic.method === m.id} onClick={() => { patchPicture(pic.id, { method: m.id }); seeSock(); }}>
                        <strong>{m.label}</strong>
                        <span>{m.note}</span>
                      </button>
                    ))}
                  </div>
                  {pic.ink && <ColourRow label="Colour" value={pic.ink} onChange={(ink) => patchPicture(pic.id, { ink })} />}
                  {pic.method === "patch" && (
                    <div>
                      <p className="sd-sub" style={{ marginTop: 0 }}>Patch shape</p>
                      <div className="sd-choices">
                        {PATCH_SHAPES.map((s) => (
                          <button
                            key={s.id}
                            type="button"
                            aria-pressed={pic.patch.shape === s.id}
                            onClick={() => patchPicture(pic.id, { patch: { ...pic.patch, shape: s.id, edge: s.id !== "cut" && pic.patch.edge === pic.patch.fill ? inkOn(pic.patch.fill) : pic.patch.edge } })}
                          >
                            {s.label}
                          </button>
                        ))}
                      </div>
                      <div style={{ marginTop: 10 }}>
                        <ColourRow label="Patch" value={pic.patch.fill} onChange={(fill) => patchPicture(pic.id, { patch: { ...pic.patch, fill } })} />
                        <ColourRow label="Edge" value={pic.patch.edge} onChange={(edge) => patchPicture(pic.id, { patch: { ...pic.patch, edge } })} />
                      </div>
                    </div>
                  )}
                  <Slider label="Size" min={1.5} max={14} step={0.1} value={pic.width} show={`${pic.width.toFixed(1)} cm`} onChange={(width) => patchPicture(pic.id, { width })} />
                  <Slider label="Around" min={0} max={1} step={0.005} value={pic.u} onChange={(u) => { patchPicture(pic.id, { u }); turn(false); seeSock(); sceneRef.current?.face(u); }} />
                  <Slider label="Up / down" min={0.03} max={0.95} step={0.005} value={pic.s} onChange={(s) => patchPicture(pic.id, { s })} />
                  <Slider label="Rotate" min={-180} max={180} step={1} value={pic.rotate} show={`${pic.rotate}\u00b0`} onChange={(rotate) => patchPicture(pic.id, { rotate })} />
                  {pic.cleared !== null && <Check checked={pic.cleared} onChange={(on) => clearBack(pic, on)}>Clear the plain background</Check>}
                  <Check checked={pic.both} onChange={(both) => patchPicture(pic.id, { both })}>Same image on both sides</Check>
                  {pic.both && <Check checked={pic.flip} onChange={(flip) => patchPicture(pic.id, { flip })}>Mirror it on the other side</Check>}
                  <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                    <button type="button" className="sd-btn" onClick={() => chooseImage(pic.id)}>Swap for another image</button>
                    <button type="button" className="sd-btn" style={{ color: "#f87171" }} onClick={() => patch({ pictures: pictures.filter((p) => p.id !== pic.id) })}><Trash2 size={14} /> Remove</button>
                  </div>
                </div>
              )}
              <p className="sd-small">{pictures.length ? "" : "After you add one you can choose stitched in or an embroidered patch. "}Your images stay in your browser until you send us the design.</p>
            </section>
            <input ref={imageInput} type="file" multiple accept={IMAGE_TYPES} aria-label="Choose your own images" style={{ display: "none" }} onChange={(e) => { addImages([...(e.target.files ?? [])]); e.target.value = ""; }} />

            <section {...panel("grip")}>
              <Heading title="Grip on the sole" />
              {usesPattern && (
                <div className="sd-patterns">
                  {PATTERNS.map((p) => (
                    <button key={p.id} type="button" className="sd-pattern" aria-pressed={grip.pattern === p.id} onClick={() => { patchGrip({ pattern: p.id }); seeGrip(); }}>
                      <Swatch pattern={p.id} sole={colours.sole} grip={grip.colour} />
                      <span>{p.label}</span>
                    </button>
                  ))}
                </div>
              )}
              <div className="sd-stack" style={{ marginTop: 14 }}>
                {noGrip && <p className="sd-note">A plain sole with no rubber on it.</p>}
                {!noGrip && <div>
                  <ColourRow label="Grip colour" value={grip.colour} onChange={(colour) => { patchGrip({ colour }); seeGrip(); }} />
                  {grip.textColour !== null && <ColourRow label="Middle" value={grip.textColour} onChange={(textColour) => { patchGrip({ textColour }); seeGrip(); }} />}
                </div>}
                {!noGrip && art?.layout !== "fill" && (
                  <Check checked={grip.textColour !== null} onChange={(on) => { patchGrip({ textColour: on ? "#2e8b28" : null }); seeGrip(); }}>
                    {art?.layout === "centre" ? "A second colour for your design" : "A second colour for the text"}
                  </Check>
                )}
                {usesPattern && grip.pattern === "nine2five" && <p className="sd-note">This is the grip on our socks right now. Pick another pattern to change its size, spacing, thickness and angle.</p>}
                {adjustable && (
                  <>
                    <Slider label="Size" min={50} max={220} step={1} value={grip.size} show={`${grip.size}%`} onChange={(v) => { patchGrip({ size: v }); seeGrip(); }} />
                    <Slider label="Spacing" min={75} max={220} step={1} value={grip.spacing} show={`${grip.spacing}%`} onChange={(spacing) => { patchGrip({ spacing }); seeGrip(); }} />
                    <Slider label="Thickness" min={45} max={170} step={1} value={grip.weight} show={`${grip.weight}%`} onChange={(weight) => { patchGrip({ weight }); seeGrip(); }} />
                    <Slider label="Angle" min={-90} max={90} step={1} value={grip.angle} show={`${grip.angle}\u00b0`} onChange={(angle) => { patchGrip({ angle }); seeGrip(); }} />
                  </>
                )}
                {(adjustable || art?.layout === "repeat") && (
                  <div className="sd-choices" role="group" aria-label="Where the grip goes">
                    {COVERS.map((c) => <button key={c.id} type="button" aria-pressed={grip.cover === c.id} onClick={() => { patchGrip({ cover: c.id }); seeGrip(); }}>{c.label}</button>)}
                  </div>
                )}
                {usesText && (
                  <div>
                    <p className="sd-sub">Text on the sole</p>
                    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, marginBottom: 12 }}>
                      {([0, 1] as const).map((i) => (
                        <input
                          key={i}
                          className="sd-input"
                          aria-label={`Sole text line ${i + 1}`}
                          placeholder={i ? "Line 2" : "Your team name"}
                          maxLength={18}
                          value={grip.text[i]}
                          onFocus={seeGrip}
                          onChange={(e) => {
                            const text: [string, string] = [...grip.text];
                            text[i] = e.target.value.toUpperCase();
                            patchGrip({ text });
                          }}
                        />
                      ))}
                    </div>
                    {grip.text.some((t) => t.trim()) && <Slider label="Text size" min={60} max={240} step={1} value={grip.textSize} show={`${grip.textSize}%`} onChange={(textSize) => { patchGrip({ textSize }); seeGrip(); }} />}
                    {grip.pattern !== "nine2five" && grip.pattern !== "none" && (grip.art?.layout === "centre" || grip.text.some((t) => t.trim())) && <Slider label="Space around it" min={40} max={400} step={5} value={grip.gap} show={`${grip.gap}%`} onChange={(gap) => { patchGrip({ gap }); seeGrip(); }} />}
                  </div>
                )}
              </div>

              <div className="sd-own">
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, marginBottom: 6 }}>
                  <strong style={{ color: "#fff", fontSize: 15 }}>Use your own grip design</strong>
                  <span className="sd-price">+{money(CUSTOM_GRIP_EXTRA)} a pair</span>
                </div>
                {!art ? (
                  <>
                    <p className="sd-note" style={{ marginBottom: 10 }}>Add your crest, pattern or artwork and we make it into the rubber grip. It becomes one solid colour, so bold shapes work best.</p>
                    <DropButton title="Drop your grip design here" note="or tap to choose a file" onClick={() => gripInput.current?.click()} onFiles={(files) => loadGrip(files[0])} />
                  </>
                ) : (
                  <div className="sd-stack" style={{ marginTop: 10 }}>
                    <div className="sd-choices">
                      {ART_LAYOUTS.map((l) => <button key={l.id} type="button" aria-pressed={art.layout === l.id} onClick={() => { patchArt({ layout: l.id }); seeGrip(); }}>{l.label}</button>)}
                    </div>
                    <Slider label="Size" min={40} max={220} step={1} value={art.size} show={`${art.size}%`} onChange={(v) => { patchArt({ size: v }); seeGrip(); }} />
                    <Slider label="Rotate" min={-180} max={180} step={1} value={art.rotate} show={`${art.rotate}\u00b0`} onChange={(rotate) => { patchArt({ rotate }); seeGrip(); }} />
                    {art.layout === "repeat" && <Slider label="Spacing" min={75} max={220} step={1} value={grip.spacing} show={`${grip.spacing}%`} onChange={(spacing) => { patchGrip({ spacing }); seeGrip(); }} />}
                    <Check checked={art.invert} onChange={flipGrip}>Swap the solid and empty parts</Check>
                    <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                      <button type="button" className="sd-btn" onClick={() => gripInput.current?.click()}>Change design</button>
                      <button type="button" className="sd-btn" style={{ color: "#f87171" }} onClick={() => patchGrip({ art: null })}><Trash2 size={14} /> Remove</button>
                    </div>
                  </div>
                )}
                <input ref={gripInput} type="file" accept={IMAGE_TYPES} aria-label="Choose your own grip design" style={{ display: "none" }} onChange={(e) => { loadGrip(e.target.files?.[0]); e.target.value = ""; }} />
                {gripError && <p role="alert" className="sd-error">{gripError}</p>}
              </div>
            </section>

            <section {...panel("sizes")}>
              <Heading title="Sizes" />
              <p className="sd-moq"><strong>Minimum {MIN_PAIRS} pairs in each size.</strong> Ordering both sizes means at least {MIN_PAIRS} of each. Leave a size blank if you do not need it.</p>
              {SIZES.map((id) => (
                <label key={id} className="sd-qty">
                  <span style={{ flex: 1 }}>
                    <strong style={{ display: "block", color: "#fff", fontSize: 16 }}>Size {id}</strong>
                    <span style={{ fontSize: 13, color: "rgba(255,255,255,0.6)" }}>{FITS[id]}</span>
                  </span>
                  <input
                    className="sd-input"
                    style={{ width: 104, textAlign: "right" }}
                    inputMode="numeric"
                    maxLength={5}
                    aria-label={`How many pairs in size ${id}`}
                    placeholder={`${MIN_PAIRS}+`}
                    value={pairs[id]}
                    onFocus={() => { if (size.id !== id) patchSize({ id }); }}
                    onBlur={() => { if (pairs[id].trim()) setAskedForPairs(true); }}
                    onChange={(e) => setPairs((q) => ({ ...q, [id]: e.target.value.replace(/[^0-9]/g, "") }))}
                  />
                  <span style={{ fontSize: 14, color: "rgba(255,255,255,0.7)" }}>pairs</span>
                </label>
              ))}
              {askedForPairs && order.problem && <p role="alert" className="sd-error">{order.problem}</p>}
              {!order.problem && <p className="sd-total">{order.total} pairs in total</p>}

              <p className="sd-sub">Size on the foot</p>
              <div className="sd-stack">
                <Check checked={size.show} onChange={(on) => patchSize({ show: on })}>Knit the size on top of the foot</Check>
                {size.show && (
                  <>
                    <div className="sd-choices" role="group" aria-label="Size to preview">
                      {SIZES.map((id) => <button key={id} type="button" aria-pressed={size.id === id} onClick={() => patchSize({ id })}>Preview {id}</button>)}
                    </div>
                    <ColourRow label="Size colour" value={sizeInk(design)} onChange={(colour) => patchSize({ colour })} />
                  </>
                )}
              </div>
            </section>

            <section {...panel("send")}>
              <Heading title="Send it to us" />
              <div className="sd-order">
                {order.lines.map((l) => <Line key={l.size} left={`Size ${l.size}`} right={`${l.pairs} pairs`} />)}
                {order.lines.length > 1 && <Line left="Total" right={`${order.total} pairs`} />}
                {order.problem && (
                  <div style={{ display: "flex", gap: 12, alignItems: "center", justifyContent: "space-between" }}>
                    <span style={{ color: "#fbbf24" }}>{order.problem}</span>
                    <button type="button" className="sd-btn" style={{ flexShrink: 0 }} onClick={() => { setAskedForPairs(true); go("sizes"); }}>Set sizes</button>
                  </div>
                )}
                {design.base && <Line left="Started from" right={design.base} />}
                {own.length > 0 && <Line left="Your images" right={String(own.length)} />}
                <Line left="Grip" right={art ? `Your own design, +${money(extra)} a pair` : PATTERNS.find((p) => p.id === grip.pattern)!.label} />
                {art && !order.problem && <Line left="Custom grip on this order" right={money(extra * order.total)} />}
              </div>
              <p style={{ color: "rgba(255,255,255,0.7)", fontSize: 14, lineHeight: 1.55, margin: "14px 0" }}>
                We help with the design for free. Send us what you have made and we will come back with a proper mockup and a price.
              </p>
              {sent === "done" ? (
                <p role="status" style={{ color: "#6fdc6a", fontWeight: 800, lineHeight: 1.5 }}>
                  {leftOut
                    ? "Sent. Some of your image files were too big to come through, so please email them to nine2five.co.nz@gmail.com."
                    : `Sent. We have your design${own.length || art ? " and your artwork" : ""}, and we will reply by email.`}
                </p>
              ) : (
                <form onSubmit={sendToUs} style={{ display: "grid", gap: 10 }}>
                  <input className="sd-input" name="name" required maxLength={120} autoComplete="name" aria-label="Your name" placeholder="Your name" />
                  <input className="sd-input" name="email" type="email" required maxLength={200} autoComplete="email" aria-label="Email" placeholder="Email" />
                  <input className="sd-input" name="team" required maxLength={120} autoComplete="organization" aria-label="Team or club name" placeholder="Team or club name" value={team} onChange={(e) => setTeam(e.target.value)} />
                  <input name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" style={{ position: "absolute", left: -9999, width: 1, height: 1 }} />
                  <button type="submit" className="sd-btn sd-main" disabled={sent === "sending"}><Send size={15} /> {sent === "sending" ? "Sending..." : "Send this design to us"}</button>
                  {sent === "error" && <p role="alert" className="sd-error">That did not send. Please try again, or download the template and email it to nine2five.co.nz@gmail.com.</p>}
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

            {tab !== "send" && (
              <button type="button" className="sd-btn sd-main" style={{ width: "100%" }} onClick={() => go(TABS[step + 1].id)}>Next: {TABS[step + 1].label} <ArrowRight size={16} /></button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

/* ───────────────────────── small pieces ───────────────────────── */

function Heading({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", minHeight: 30, marginBottom: 10 }}>
      <h2 className="sd-label">{title}</h2>
      {children}
    </div>
  );
}

function Line({ left, right }: { left: string; right: string }) {
  return (
    <div style={{ display: "flex", justifyContent: "space-between", gap: 14 }}>
      <span>{left}</span>
      <strong style={{ color: "#fff", textAlign: "right" }}>{right}</strong>
    </div>
  );
}

function Check({ checked, onChange, children }: { checked: boolean; onChange: (on: boolean) => void; children: React.ReactNode }) {
  return (
    <label className="sd-check">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} /> {children}
    </label>
  );
}

type OnFiles = (files: File[], at: { x: number; y: number }) => void;

/** Somewhere to drop pictures. It lights up while one is held over it. */
function DropArea({ className, onFiles, children }: { className?: string; onFiles: OnFiles; children: React.ReactNode }) {
  const [over, setOver] = useState(false);
  return (
    <div
      className={className}
      style={{ outline: over ? `3px dashed ${GREEN}` : "none", borderRadius: 14 }}
      onDragOver={(e) => { e.preventDefault(); setOver(true); }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setOver(false);
        onFiles([...e.dataTransfer.files], { x: e.clientX, y: e.clientY });
      }}
    >
      {children}
    </div>
  );
}

function DropButton({ title, note, onClick, onFiles }: { title: string; note: string; onClick: () => void; onFiles: OnFiles }) {
  return (
    <DropArea onFiles={onFiles}>
      <button type="button" className="sd-drop" onClick={onClick}>
        <ImagePlus size={28} style={{ color: GREEN }} />
        <span style={{ display: "block", margin: "8px 0 2px", color: "#fff", fontWeight: 800, fontSize: 16 }}>{title}</span>
        <span style={{ fontSize: 13 }}>{note}</span>
      </button>
    </DropArea>
  );
}

/** An empty value means the parts are different colours, so nothing is marked. */
function ColourRow({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <div className="sd-row">
      <span style={{ width: 92, flexShrink: 0, color: "#fff", fontWeight: 700, fontSize: 14 }}>{label}</span>
      <div className="sd-dots">
        {SWATCHES.map(([c, name]) => (
          <button key={c} type="button" className="sd-dot" title={name} aria-label={`${label}: ${name}`} aria-pressed={value.toLowerCase() === c} onClick={() => onChange(c)} style={{ background: c }} />
        ))}
      </div>
      <input type="color" className="sd-pick" aria-label={`${label}: pick any colour`} title="Any colour" value={value || "#ffffff"} onChange={(e) => onChange(e.target.value)} />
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

/** The artwork on the colour of the sock, or on grey when it would not show up. */
function Thumb({ picture, back }: { picture: Picture; back: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const { art, ink } = picture;
  const shown = ink && inkOn(ink) === inkOn(back) ? "#8b9a91" : back;
  useEffect(() => {
    if (ref.current) drawThumb(ref.current, { art, ink }, shown);
  }, [art, ink, shown]);
  return <canvas ref={ref} width={180} height={120} aria-hidden="true" style={{ width: "100%", height: "auto", display: "block", borderRadius: 7 }} />;
}

function Slider({ label, min, max, step, value, show, onChange }: { label: string; min: number; max: number; step: number; value: number; show?: string; onChange: (v: number) => void }) {
  return (
    <label style={{ display: "flex", alignItems: "center", gap: 12, color: "#fff", fontSize: 13, fontWeight: 700 }}>
      <span style={{ width: 80, flexShrink: 0 }}>{label}</span>
      <input type="range" min={min} max={max} step={step} value={value} aria-label={label} onChange={(e) => onChange(Number(e.target.value))} style={{ flex: 1, minWidth: 0, height: 28, accentColor: GREEN }} />
      {show && <span style={{ width: 50, flexShrink: 0, textAlign: "right", fontWeight: 600, color: "rgba(255,255,255,0.65)" }}>{show}</span>}
    </label>
  );
}

/* The site hides sideways overflow in a way that stops anything sticking while
   you scroll, so this page swaps it for clip, which does not. */
const css = `
body, main { overflow-x: clip !important; }
.sd-wrap { max-width: 1240px; margin: 0 auto; padding: 22px 20px 0; }
.sd-grid { display: grid; grid-template-columns: minmax(0, 1.2fr) minmax(0, 1fr); gap: 24px; align-items: start; }
.sd-card { background: #0a1f12; border: 1px solid rgba(255,255,255,0.08); border-radius: 16px; padding: 18px; }
.sd-preview { padding: 10px; }
.sd-preview { position: sticky; top: 84px; z-index: 5; }
.sd-stage { position: relative; height: clamp(400px, calc(100vh - 340px), 720px); height: clamp(400px, calc(100svh - 340px), 720px); border-radius: 12px; overflow: hidden; background: radial-gradient(ellipse at 50% 42%, #1a3d25 0%, #0e2314 68%); }
.sd-label { font-size: 12px; font-weight: 800; letter-spacing: 0.18em; text-transform: uppercase; color: rgba(255,255,255,0.6); }
.sd-small { color: rgba(255,255,255,0.5); font-size: 12px; line-height: 1.5; margin-top: 12px; }
.sd-hint { position: absolute; left: 0; right: 0; bottom: 8px; width: fit-content; max-width: 94%; margin: 0 auto !important; padding: 3px 10px !important; border-radius: 99px; background: rgba(6,21,12,0.62); text-align: center; color: rgba(255,255,255,0.75); font-size: 12px; pointer-events: none; }
.sd-steps { display: grid; gap: 12px; min-width: 0; scroll-margin-top: 84px; }
.sd-tabs { display: flex; gap: 2px; padding: 5px; overflow-x: auto; scrollbar-width: none; border-radius: 14px; background: #0a1f12; border: 1px solid rgba(255,255,255,0.08); }
.sd-tabs button { flex: 1 0 auto; padding: 0 4px; height: 42px; border: none; border-radius: 10px; cursor: pointer; background: transparent; color: rgba(255,255,255,0.7); font-weight: 800; font-size: 13px; }
.sd-tabs button[aria-current=step] { background: ${GREEN}; color: #fff; }
.sd-panel[hidden] { display: none; }
.sd-stack { display: grid; gap: 14px; margin-top: 14px; }
.sd-sub { color: #fff; font-weight: 700; font-size: 14px; margin: 18px 0 8px; }
.sd-note { color: rgba(255,255,255,0.62); font-size: 13px; line-height: 1.5; }
.sd-error { color: #f87171; font-size: 14px; line-height: 1.45; margin-top: 10px; }
.sd-choices { display: flex; flex-wrap: wrap; gap: 6px; }
.sd-choices button { flex: 1 1 auto; min-width: 42px; height: 42px; padding: 0 12px; border-radius: 10px; cursor: pointer; font-weight: 700; font-size: 13px; color: #fff; background: transparent; border: 2px solid rgba(255,255,255,0.14); }
.sd-cards { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
.sd-cards button { text-align: left; padding: 12px; border-radius: 12px; cursor: pointer; color: #fff; background: transparent; border: 2px solid rgba(255,255,255,0.14); }
.sd-cards strong { display: block; font-size: 14px; margin-bottom: 4px; }
.sd-cards span { display: block; font-size: 12px; line-height: 1.45; color: rgba(255,255,255,0.62); }
.sd-choices button[aria-pressed=true], .sd-cards button[aria-pressed=true], .sd-pattern[aria-pressed=true] { border-color: ${GREEN}; background: rgba(46,139,40,0.2); }
.sd-patterns { display: grid; grid-template-columns: repeat(auto-fill, minmax(78px, 1fr)); gap: 7px; }
.sd-models { display: grid; grid-template-columns: repeat(auto-fill, minmax(98px, 1fr)); gap: 8px; }
.sd-models .sd-pattern { padding: 5px 3px; }
.sd-models .sd-pattern span { font-size: 11.5px; line-height: 1.3; }
.sd-models img { display: block; width: calc(100% - 4px); margin: 0 auto !important; height: auto; border-radius: 7px; background: radial-gradient(ellipse at 50% 42%, #2a5236 0%, #16321f 75%); }
.sd-models button[aria-busy=true] img { opacity: 0.5; }
.sd-pics { display: grid; grid-template-columns: repeat(auto-fill, minmax(92px, 1fr)); gap: 8px; }
.sd-pics > button, .sd-add { min-width: 0; width: 100%; }
.sd-pics span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.sd-pics > div { display: grid; }
.sd-add { display: grid; place-content: center; justify-items: center; min-height: 86px; border-style: dashed; border-color: rgba(255,255,255,0.3); }
.sd-own { margin-top: 20px; padding: 14px; border-radius: 14px; background: rgba(46,139,40,0.1); border: 1px solid rgba(46,139,40,0.45); }
.sd-price { flex-shrink: 0; padding: 5px 10px; border-radius: 99px; background: ${GREEN}; color: #fff; font-weight: 800; font-size: 13px; }
.sd-moq { padding: 12px 14px; border-radius: 12px; background: rgba(46,139,40,0.16); border: 1px solid rgba(46,139,40,0.5); color: rgba(255,255,255,0.78); font-size: 14px; line-height: 1.5; margin-bottom: 6px; }
.sd-moq strong { color: #fff; }
.sd-qty { display: flex; align-items: center; gap: 10px; padding: 11px 0; border-bottom: 1px solid rgba(255,255,255,0.08); }
.sd-total { color: #6fdc6a; font-weight: 800; font-size: 15px; margin-top: 12px; }
.sd-order { display: grid; gap: 9px; padding: 14px; border-radius: 12px; background: #06150c; border: 1px solid rgba(255,255,255,0.1); font-size: 14px; line-height: 1.45; color: rgba(255,255,255,0.7); }
.sd-views { display: flex; gap: 4px; padding: 4px; margin-bottom: 8px; border-radius: 12px; background: #06150c; }
.sd-views button { flex: 1; height: 36px; padding: 0 13px; border: none; border-radius: 8px; cursor: pointer; color: rgba(255,255,255,0.75); background: transparent; font-weight: 800; font-size: 13px; }
.sd-views button[aria-pressed=true] { background: ${GREEN}; color: #fff; }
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
.sd-drop { width: 100%; border: 2px dashed rgba(255,255,255,0.24); border-radius: 14px; padding: 20px 16px; text-align: center; cursor: pointer; background: transparent; color: rgba(255,255,255,0.7); display: grid; justify-items: center; }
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
  .sd-preview { top: 74px; padding: 8px; box-shadow: 0 10px 24px rgba(0,0,0,0.45); }
  .sd-stage { height: 38vh; height: 38svh; min-height: 230px; }
  .sd-tabs button { font-size: 12px; padding: 0 3px; }
  .sd-steps { scroll-margin-top: calc(max(38svh, 230px) + 150px); }
}
`;
