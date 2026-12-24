"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Image from "next/image";
import Link from "next/link";
import {
  ArrowLeft, ArrowRight, ClipboardList, Download, FileDown, Footprints, Image as ImageIcon, ImagePlus, Maximize2, Minus, Palette, Plus, Redo2, Rotate3d, RotateCcw, Send, Shuffle, Sparkles, Trash2, Type, Undo2,
} from "lucide-react";
import { CUSTOM_GRIP_EXTRA, CUSTOM_PACK_EXTRA, MIN_PAIRS, money, NO_PAIRS, readOrder, SIZES, type Quantities, type SizeId } from "./order";
import {
  ART_LAYOUTS, clearBackground, COVERS, cuffEnd, describe, drawSheet, drawTemplate, flatSize, gripMask, inkOn, LAYOUTS, METHODS, PARTS, PATCH_SHAPES, PATTERNS, readyArt, repeats, sizeInk, textArt, workingCopy,
  type Design, type Grip, type GripArt, type Layout, type PartKey, type Picture,
} from "./sock-art";
import { clubPrice } from "@/lib/club-pricing";
import { trackMeta } from "@/lib/meta-pixel";
import { partAt } from "./sock-shape";
import { MODELS, openModel } from "./models";
import { forgetDraft, keepDraft, openDraft } from "./saved";
import { recolour, STYLES, styleLook, surprise } from "./styles";
import { useHistory } from "./use-history";
import { Check, Choices, Colour, css, pageCss, DropArea, DropButton, Line, More, Slider, Swatch, Thumb } from "./ui";
import type { Fixed, SockScene, View } from "./sock-scene";

const SockThumb = dynamic(() => import("./sock-thumb"), { ssr: false });
const BACKDROP = "#0e2314";

/* Laid out the way the big kit builders do it: one thing at a time, sock always in view. */
const STEPS = [
  { id: "style", label: "Style", icon: Sparkles, title: "Pick your style", lead: "Choose your club colours, then tap a style. You can change everything after." },
  { id: "colours", label: "Colours", icon: Palette, title: "Colour each part", lead: "Tap a part below, or tap it on the sock." },
  { id: "art", label: "Artwork", icon: ImageIcon, title: "Add your own artwork", lead: "Upload a logo, a pattern or a full design, and choose how it goes on the sock." },
  { id: "grip", label: "Grip", icon: Footprints, title: "Grip on the sole", lead: "Pick a pattern and put your club name under your feet." },
  { id: "order", label: "Order", icon: ClipboardList, title: "Get a quote", lead: "Put in how many pairs to see your price. We help with the design for free, then send you a proper mockup." },
] as const;
type Step = (typeof STEPS)[number]["id"];

const VIEWS: Array<{ id: Fixed; label: string }> = [
  { id: "left", label: "Left" }, { id: "right", label: "Right" }, { id: "front", label: "Front" }, { id: "back", label: "Back" }, { id: "top", label: "Top" }, { id: "sole", label: "Grip" },
];

const FITS: Record<SizeId, string> = { "6-9": "NZ/AU 6 to 9, EU 39 to 43", "10-13": "NZ/AU 10 to 13, EU 44 to 48" };

const CLUB = { main: "#ffffff", second: "#2e8b28" };
const FIRST = styleLook(STYLES[0].id, CLUB.main, CLUB.second);
const DEFAULT: Design = {
  club: CLUB,
  style: STYLES[0].id,
  base: null,
  colours: FIRST.colours,
  deepCuff: FIRST.deepCuff,
  grip: {
    pattern: "nine2five", size: 100, spacing: 100, weight: 100, angle: 0, cover: "full", colour: FIRST.gripColour,
    text: ["NINE2FIVE", "ETU MAORI"], textSize: 100, gap: 100, textColour: null, art: null,
  },
  pictures: [],
  packaging: "ours",
  size: { id: "10-13", show: true, colour: null },
};

const MAX_IMAGES = 6; // of their own
const MAX_WORDS = 4;
/* Where things go on the sock. The side of the foot is turned to read level. */
const PLACES = [
  { id: "sides", label: "Sides of leg", u: 0.235, s: 0.2, both: true, rotate: 0, size: 4.6 },
  { id: "front", label: "Front of leg", u: 0, s: 0.2, both: false, rotate: 0, size: 4.6 },
  { id: "back", label: "Back of leg", u: 0.5, s: 0.18, both: false, rotate: 0, size: 4.6 },
  { id: "foot", label: "Sides of foot", u: 0.2, s: 0.55, both: true, rotate: -38, size: 3.4 },
  { id: "top", label: "Top of foot", u: 0, s: 0.55, both: false, rotate: 0, size: 3.4 },
] as const;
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

/** Their own things stay on when they switch to another sock. */
const theirs = (p: Picture) => p.file !== null || p.text !== null;
const pick = ({ u, s, both, rotate }: (typeof PLACES)[number]) => ({ u, s, both, rotate });
const near = (a: number, b: number) => Math.abs(((a - b + 1.5) % 1) - 0.5);

/** Full screen on its own page, or embedded in the club page. */
export function SockDesigner({ embedded = false }: { embedded?: boolean }) {
  const { now: design, set: setDesign, undo, redo, reset, canUndo, canRedo } = useHistory<Design>(DEFAULT);
  const [pairs, setPairs] = useState<Quantities>(NO_PAIRS);
  const [step, setStep] = useState<Step>("style");
  const [part, setPart] = useState<PartKey | "all" | "">("");
  const [club, setClub] = useState<"main" | "second" | "">("");
  const [status, setStatus] = useState<"loading" | "ready" | "failed">("loading");
  const [angle, setAngle] = useState<Fixed | "">("");
  const [spin, setSpin] = useState(false);
  const [team, setTeam] = useState("");
  const [imageError, setImageError] = useState("");
  const [picked, setPicked] = useState("");
  const [opening, setOpening] = useState("");
  const [gripError, setGripError] = useState("");
  const [askedForPairs, setAskedForPairs] = useState(false);
  const [busy, setBusy] = useState("");
  const [sent, setSent] = useState<"" | "sending" | "done" | "error">("");
  const [sentAs, setSentAs] = useState<{ design: Design; pairs: Quantities } | null>(null); // so a changed design can go again
  const [leftOut, setLeftOut] = useState(false);
  const [copied, setCopied] = useState(false);
  const [welcome, setWelcome] = useState(false);

  const appRef = useRef<HTMLDivElement>(null);
  const hostRef = useRef<HTMLDivElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const imageInput = useRef<HTMLInputElement>(null);
  const swapping = useRef(""); // the image a newly chosen file replaces
  const wanted = useRef(""); // the last sock tapped, if a slower one loads after it
  const gripInput = useRef<HTMLInputElement>(null);
  const flatRef = useRef<HTMLCanvasElement>(null);
  const sceneRef = useRef<SockScene | null>(null);
  const fontRef = useRef("sans-serif");
  const designRef = useRef(design);
  const stepRef = useRef(step);
  const opened = useRef(false); // the saved design has been looked for

  const { colours, deepCuff, grip, pictures, packaging, size } = design;
  const view: View = angle === "sole" ? "grip" : "design";
  const pic = pictures.find((p) => p.id === picked) ?? pictures[pictures.length - 1];
  const own = pictures.filter((p) => p.file);
  const order = useMemo(() => readOrder(pairs), [pairs]);

  const patch = useCallback((p: Partial<Design>) => setDesign((d) => ({ ...d, ...p })), [setDesign]);
  const patchPicture = useCallback((id: string, p: Partial<Picture>) => setDesign((d) => ({ ...d, pictures: d.pictures.map((x) => (x.id === id ? { ...x, ...p } : x)) })), [setDesign]);
  const patchGrip = (p: Partial<Grip>) => setDesign((d) => ({ ...d, grip: { ...d.grip, ...p } }));
  const patchArt = (p: Partial<GripArt>) => setDesign((d) => (d.grip.art ? { ...d, grip: { ...d.grip, art: { ...d.grip.art, ...p } } } : d));
  const patchSize = (p: Partial<Design["size"]>) => setDesign((d) => ({ ...d, size: { ...d.size, ...p } }));

  const turn = useCallback((on: boolean) => {
    setSpin(on);
    sceneRef.current?.setSpin(on);
  }, []);
  /** Turns the sock to one of the set views. Hero is the three quarter view it starts in. */
  const show = useCallback((to: Fixed) => {
    setAngle(to);
    sceneRef.current?.setView(to === "sole" ? "grip" : "design", to);
  }, []);
  const spot = (u: number) => {
    setAngle("");
    sceneRef.current?.showSpot(u);
  };
  const seeGrip = () => { if (angle !== "sole") show("sole"); };
  const seeSock = () => { if (angle === "sole" || angle === "top") show("hero"); };

  /** Moves to a step and turns the sock to the part that step is about. */
  function go(next: Step, stay = false) {
    if (!stay) {
      if (next === "grip") show("sole");
      else if (next === "order") { turn(false); show("top"); }
      else seeSock();
    }
    setStep(next);
    scrollRef.current?.scrollTo({ top: 0 });
  }

  useEffect(() => {
    designRef.current = design;
    sceneRef.current?.update(design);
  }, [design]);

  /* images only move by hand in their own step, so turning the sock never shifts one by mistake */
  useEffect(() => {
    stepRef.current = step;
    sceneRef.current?.setGrab(step === "art");
  }, [step, status]);

  /* start the 3D once, in the browser only */
  useEffect(() => {
    let gone = false;
    const family = titleRef.current ? getComputedStyle(titleRef.current).fontFamily : "sans-serif";
    fontRef.current = family;
    (async () => {
      // words are drawn on a canvas, so the font has to be ready first
      const fonts = Promise.all([500, 700, 800].map((w) => document.fonts.load(`${w} 40px ${family}`))).catch(() => null);
      const draft = await fonts.then(() => openDraft(family)).catch(() => null);
      if (gone) return;
      opened.current = true;
      if (draft) {
        designRef.current = draft.design;
        reset(draft.design);
        setPairs(draft.pairs);
        setTeam(draft.team);
        setWelcome(describe(draft.design).join() !== describe(DEFAULT).join());
      }
      try {
        const { SockScene: Scene } = await import("./sock-scene");
        if (gone || !hostRef.current) return;
        const scene = new Scene(hostRef.current, designRef.current, family, {
          onPick: setPicked,
          onMove: (id, u, s) => patchPicture(id, { u, s }),
          onTurn: () => { turn(false); setAngle((a) => (a === "sole" ? a : "")); },
          onTap: (u, s) => { if (stepRef.current === "colours") setPart(partAt(u, s, cuffEnd(designRef.current.deepCuff))); },
        });
        if (embedded) scene.setWheelZoom(false);
        sceneRef.current = scene;
        setStatus("ready");
        if (!draft && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) turn(true);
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
  }, [embedded, patchPicture, reset, turn]);

  /* keep the design on this device as they go */
  useEffect(() => {
    if (!opened.current || (!canUndo && !canRedo && pairs === NO_PAIRS && !team)) return;
    const empty = design === DEFAULT && pairs === NO_PAIRS && !team;
    const t = setTimeout(() => (empty ? forgetDraft() : keepDraft({ design, pairs, team }).catch(() => undefined)), 700);
    return () => clearTimeout(t);
  }, [design, pairs, team, canUndo, canRedo]);

  /* the usual keys for undo and redo, unless they are typing */
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (!(e.metaKey || e.ctrlKey) || e.key.toLowerCase() !== "z" || (e.target instanceof HTMLInputElement && !["range", "checkbox", "color"].includes(e.target.type))) return;
      if (embedded && e.target !== document.body && !appRef.current?.contains(e.target as Node)) return; // another form on the page
      e.preventDefault();
      if (e.shiftKey) redo();
      else undo();
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [embedded, undo, redo]);

  /* no 3D on this device: show the flat template instead */
  useEffect(() => {
    if (status !== "failed" || !flatRef.current) return;
    const flat = drawSheet(design, null, team, order, fontRef.current);
    flatRef.current.width = flat.width;
    flatRef.current.height = flat.height;
    flatRef.current.getContext("2d")!.drawImage(flat, 0, 0);
  }, [status, design, team, order]);

  /* ── quick styles ── */
  function applyStyle(style: string, main = design.club.main, second = design.club.second) {
    wanted.current = "";
    setOpening("");
    setDesign((d) => {
      const { gripColour, ...look } = styleLook(style, main, second);
      return { ...d, ...look, club: { main, second }, style, base: null, pictures: d.pictures.filter(theirs), grip: { ...d.grip, pattern: d.grip.pattern === "none" ? "nine2five" : d.grip.pattern, colour: gripColour, textColour: null }, size: { ...d.size, colour: null } };
    });
    seeSock();
  }
  function shuffle() {
    const s = surprise(design);
    applyStyle(s.style, s.main, s.second);
  }
  /** Back to the first sock. Undo brings the old design back. */
  function startAgain() {
    wanted.current = "";
    setOpening("");
    setDesign(() => DEFAULT);
    setWelcome(false);
    setPart("");
    setClub("");
    setStep("style");
    scrollRef.current?.scrollTo({ top: 0 });
    show("hero");
  }

  /** Starts from one of our socks. Anything the customer added themselves stays on. */
  async function startFrom(id: string) {
    const model = MODELS.find((m) => m.id === id);
    if (!model) return;
    wanted.current = id;
    setOpening(id);
    setImageError("");
    try {
      const next = await openModel(model, DEFAULT);
      if (wanted.current !== id) return;
      setDesign((d) => {
        const typed = d.grip.text.join() !== DEFAULT.grip.text.join() && !MODELS.some((m) => m.name === d.base && m.grip.text?.join() === d.grip.text.join());
        return {
          ...next,
          pictures: [...next.pictures, ...d.pictures.filter(theirs)],
          grip: { ...next.grip, art: d.grip.art, text: typed ? d.grip.text : next.grip.text },
          packaging: d.packaging,
          size: { ...next.size, id: d.size.id },
        };
      });
      spot(model.look);
    } catch (err) {
      console.error("Could not open that sock:", err);
      setImageError("That sock did not load. Please try again.");
    }
    if (wanted.current === id) setOpening("");
  }

  /* ── artwork and text ── */
  /** The first place with nothing on it yet. */
  function freePlace(placed: Picture[]) {
    const taken = (u: number, s: number) => placed.some((p) => p.layout === "spot" && Math.abs(p.s - s) < 0.1 && [p.u, p.both ? 1 - p.u : p.u].some((v) => near(v, u) < 0.15));
    return PLACES.find((x) => !taken(x.u, x.s)) ?? PLACES[0];
  }
  const fresh = { flip: false, layout: "spot", gap: 1, stagger: false, over: false, method: "stitched", patch: { shape: "cut", fill: "#ffffff", edge: "#ffffff" } } as const;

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
        const ratio = img.naturalHeight / img.naturalWidth;
        /* our blank template comes back the same shape, so it can go straight round the sock */
        const { w, h } = flatSize(), layout: Layout = old ? (old.text === null ? old.layout : "spot") : Math.abs(ratio / (h / w) - 1) < 0.01 ? "full" : "spot";
        const plain = clearBackground(workingCopy(img)) !== null, cleared = plain ? layout !== "full" : null;
        const hit = at && view === "design" ? sceneRef.current?.pick(at.x, at.y) : null;
        const free = freePlace([...now, ...added]);
        const { u, s, both, rotate, size: wide } = hit ? { ...hit, both: false, rotate: 0, size: 4.6 } : free;
        added.push({
          ...fresh, u, s, both, rotate, layout, over: layout === "full", width: Math.max(Math.min(wide, wide / ratio), 1.5),
          ...(old && { u: old.u, s: old.s, width: old.width, rotate: old.rotate, both: old.both, method: old.method, patch: old.patch, gap: old.gap, stagger: old.stagger, over: old.over }),
          id: crypto.randomUUID(), name: file.name, file, source: null, text: null, img, art: readyArt(img, layout, cleared), cleared, ink: null, ratio,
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
      if (last.layout !== "spot") show("hero");
      else if (!at) spot(last.u);
    }
    setImageError(problems.join(" "));
    if (step !== "art") go("art", added.length > 0);
  }
  const chooseImage = (swap = "") => {
    swapping.current = swap;
    imageInput.current?.click();
  };
  function clearBack(p: Picture, on: boolean) {
    if (!p.img) return;
    patchPicture(p.id, { art: readyArt(p.img, p.layout, on), cleared: on });
  }
  /** Changes how a piece of artwork goes on, with settings that suit. */
  function setLayout(p: Picture, layout: Layout) {
    if (layout === p.layout) return;
    const cleared = p.cleared === null ? null : layout !== "full";
    const spotless = layout === "spot" ? { ...pick(PLACES[0]), width: Math.min(p.width, 6) } : { u: 0, s: 0.2, rotate: 0, both: false };
    patchPicture(p.id, { ...spotless, layout, cleared, method: "stitched", gap: 1, stagger: layout === "repeat", over: layout === "full", ...(p.img && { art: readyArt(p.img, layout, cleared) }) });
    turn(false);
    if (layout === "spot") spot(PLACES[0].u);
    else show("hero");
  }
  function addWords() {
    const text = (team.trim() || "YOUR CLUB").toUpperCase().slice(0, 24), art = textArt(text, fontRef.current), ratio = art.height / art.width;
    const { u, s, both, rotate } = freePlace(pictures), body = colours.body;
    const ink = inkOn(design.club.second) !== inkOn(body) ? design.club.second : inkOn(body);
    const words: Picture = {
      ...fresh, u, s, both, rotate, id: crypto.randomUUID(), name: "Text", file: null, source: null, text, img: null, art, cleared: null, ink, ratio,
      width: Math.min(5.4, 1.3 / ratio),
    };
    patch({ pictures: [...pictures, words] });
    setPicked(words.id);
    turn(false);
    spot(u);
  }
  /** New words keep the letters the same height. */
  function retype(p: Picture, text: string) {
    const art = textArt(text, fontRef.current);
    if (!text.trim()) return patchPicture(p.id, { text, art });
    const ratio = art.height / art.width;
    patchPicture(p.id, { text, art, ratio, width: Math.min(Math.max((p.width * p.ratio) / ratio, 1.5), 14) });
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
      show("sole");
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
  async function download(kind: "image" | "template" | "blank") {
    setBusy(kind);
    try {
      if (kind === "template") save(await toBlob(sheet(), "image/png"), "nine2five-sock-template.png");
      else if (kind === "blank") save(await toBlob(drawTemplate(fontRef.current), "image/png"), "nine2five-blank-sock.png");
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
      go("order");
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
      for (const p of own) await attach("image", "image", p.file!, p.img!);
      if (grip.art) {
        await attach("gripart", "grip design file", grip.art.file, grip.art.img);
        body.append("customgrip", "1");
      }
      body.append("packaging", packaging);
      if (notes.length) body.append("note", notes.join(" "));
      for (const id of SIZES) body.append(`pairs_${id}`, pairs[id].trim());
      body.append("details", describe(design).join("\n"));
      const res = await fetch("/api/sock-design", { method: "POST", body });
      setLeftOut(missing);
      setSentAs({ design, pairs });
      setSent(res.ok ? "done" : "error");
      if (res.ok) trackMeta("Lead", { content_name: "Sock design", num_items: order.total });
    } catch (err) {
      console.error(err);
      setSent("error");
    }
  }

  const isSent = sent === "done" && sentAs?.design === design && sentAs.pairs === pairs;
  const wholeSock = PARTS.every((p) => colours[p.key] === colours.body);
  const art = grip.art;
  const noGrip = !art && grip.pattern === "none";
  const usesPattern = !art || art.layout === "centre";
  const adjustable = usesPattern && grip.pattern !== "nine2five" && grip.pattern !== "none";
  const usesText = art ? art.layout === "repeat" : !noGrip;
  const hasText = grip.text.some((t) => t.trim());
  const roomAround = grip.pattern !== "nine2five" && grip.pattern !== "none" && (art?.layout === "centre" || hasText);
  const extra = art ? CUSTOM_GRIP_EXTRA : 0;
  const eachPair = clubPrice(order.total) + extra + (packaging === "custom" ? CUSTOM_PACK_EXTRA : 0);
  const Shell = embedded ? "div" : "main";
  const Heading = embedded ? "h2" : "h1";
  const at = STEPS.findIndex((s) => s.id === step);
  const { title, lead } = STEPS[at];
  const place = pic && PLACES.find((x) => near(x.u, pic.u) < 0.02 && Math.abs(x.s - pic.s) < 0.02 && x.both === pic.both);

  function setPartColour(key: PartKey, v: string) {
    setDesign((d) => ({ ...d, colours: { ...d.colours, [key]: v } }));
    if (key === "sole") seeGrip();
    else seeSock();
  }
  /** One tap goes straight to the smallest order we can make, and never sits below it. */
  function nudge(id: SizeId, by: 1 | -1) {
    const n = Number(pairs[id]) || 0, to = n + by * 10;
    setPairs((q) => ({ ...q, [id]: by > 0 ? String(Math.max(to, MIN_PAIRS)) : to < MIN_PAIRS ? "" : String(to) }));
    if (size.id !== id) patchSize({ id });
  }

  return (
    <Shell ref={appRef} className={embedded ? "sd-app sd-in" : "sd-app"} data-step={step}>
      <style>{embedded ? css : pageCss + css}</style>
      <header className="sd-top">
        {embedded
          ? <Link href="/clubs/design" aria-label="Open the designer full screen"><Maximize2 size={17} /> <span>Full screen</span></Link>
          : <Link href="/clubs" aria-label="Back to clubs"><ArrowLeft size={18} /> <span>Back to clubs</span></Link>}
        <Heading ref={titleRef}>Design your club grip socks</Heading>
        <button type="button" className="sd-btn sd-main" onClick={() => go("order")}>Get a quote</button>
      </header>

      {/* ───── the sock ───── */}
      <DropArea className="sd-stage" onFiles={(files, spotAt) => (view === "grip" ? loadGrip(files[0]) : addImages(files, spotAt))}>
        {status !== "failed" && <div ref={hostRef} className="sd-host" />}
        {status === "failed" && <canvas ref={flatRef} style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "contain" }} />}
        {status === "loading" && <p className="sd-hint" style={{ display: "block", bottom: "50%" }}>Loading your sock...</p>}
        <div className="sd-bar sd-edit" role="group" aria-label="Edit">
          <button type="button" title="Undo" aria-label="Undo" disabled={!canUndo} onClick={undo}><Undo2 size={17} /></button>
          <button type="button" title="Redo" aria-label="Redo" disabled={!canRedo} onClick={redo}><Redo2 size={17} /></button>
          <button type="button" title="Shuffle" aria-label="Shuffle the colours and style" onClick={shuffle}><Shuffle size={16} /> <span>Shuffle</span></button>
          <button type="button" title="Start again" aria-label="Start again" onClick={startAgain}><RotateCcw size={16} /> <span>Start again</span></button>
        </div>
        {status === "ready" && (
          <>
            <div className="sd-bar sd-zoom" role="group" aria-label="Zoom">
              <button type="button" className="sd-pinch" title="Zoom in" aria-label="Zoom in" onClick={() => sceneRef.current?.zoom(0.85)}><Plus size={17} /></button>
              <button type="button" className="sd-pinch" title="Zoom out" aria-label="Zoom out" onClick={() => sceneRef.current?.zoom(1.18)}><Minus size={17} /></button>
              <button type="button" title="Spin" aria-label="Spin the sock by itself" aria-pressed={spin} onClick={() => { if (view === "grip") show("hero"); turn(!spin); }}><Rotate3d size={17} /></button>
            </div>
            <p className="sd-hint">{step === "art" && pictures.some((p) => p.layout === "spot") && view === "design" ? "Drag a logo to move it. Drag the sock to turn it." : step === "colours" ? "Tap a part of the sock to colour it" : embedded ? "Drag to turn" : "Drag to turn, scroll to zoom"}</p>
            <div className="sd-bar sd-views" role="group" aria-label="Views">
              {VIEWS.map((v) => <button key={v.id} type="button" aria-pressed={angle === v.id} onClick={() => { turn(false); show(v.id); }}>{v.label}</button>)}
            </div>
          </>
        )}
        {welcome && (
          <p className="sd-back" role="status">Your last design is back <button type="button" onClick={() => setWelcome(false)}>OK</button></p>
        )}
      </DropArea>

      {/* ───── the steps ───── */}
      <nav className="sd-rail" aria-label="Design steps">
        {STEPS.map(({ id, label, icon: Icon }) => (
          <button key={id} type="button" aria-current={step === id ? "step" : undefined} onClick={() => go(id)}><Icon size={21} aria-hidden="true" /> {label}</button>
        ))}
      </nav>

      <section className="sd-panel" aria-label={title}>
        <div ref={scrollRef} className="sd-scroll">
          <h2>{title}</h2>
          <p className="sd-lead">{lead}</p>

          {step === "style" && (
            <>
              <div className="sd-club">
                {(["main", "second"] as const).map((k) => (
                  <Colour key={k} label={k === "main" ? "Main" : "Second"} value={design.club[k]} open={club === k} onOpen={(on) => setClub(on ? k : "")} onChange={(v) => { setDesign((d) => recolour(d, k, v)); seeSock(); }} />
                ))}
              </div>
              <h3>Club styles</h3>
              <div className="sd-tiles">
                {STYLES.map((s) => {
                  const look = styleLook(s.id, design.club.main, design.club.second);
                  return (
                    <button key={s.id} type="button" className="sd-tile" aria-pressed={design.style === s.id} onClick={() => applyStyle(s.id)}>
                      <div className="sd-flat"><SockThumb colours={look.colours} deepCuff={look.deepCuff} /></div>
                      <span>{s.name}</span>
                    </button>
                  );
                })}
              </div>
              <h3>Got your own design?</h3>
              <DropButton title="Upload your artwork" note="A logo, a pattern or a full sock design" onClick={() => chooseImage()} onFiles={(files) => addImages(files)} />
              <h3>Or start from one of ours</h3>
              <div className="sd-tiles">
                {MODELS.map((m) => (
                  <button key={m.id} type="button" className="sd-tile" aria-pressed={design.base === m.name} aria-busy={opening === m.id} onClick={() => startFrom(m.id)}>
                    <Image src={`/sock-designs/preview/${m.id}.webp`} alt="" width={240} height={264} unoptimized />
                    <span>{m.name}</span>
                  </button>
                ))}
              </div>
              {imageError && <p role="alert" className="sd-error">{imageError}</p>}
            </>
          )}

          {step === "colours" && (
            <div className="sd-colours">
              <Colour
                label="Whole sock"
                value={wholeSock ? colours.body : ""}
                open={part === "all"}
                onOpen={(on) => setPart(on ? "all" : "")}
                onChange={(v) => { patch({ colours: { body: v, cuff: v, heel: v, toe: v, sole: v } }); seeSock(); }}
              />
              {PARTS.map((p) => (
                <Colour
                  key={p.key}
                  label={p.label}
                  value={colours[p.key]}
                  open={part === p.key}
                  onOpen={(on) => {
                    setPart(on ? p.key : "");
                    if (on && p.key === "sole") seeGrip();
                    else if (on) seeSock();
                  }}
                  onChange={(v) => setPartColour(p.key, v)}
                />
              ))}
              <div style={{ paddingTop: 8 }}><Check checked={deepCuff} onChange={(on) => { patch({ deepCuff: on }); seeSock(); }}>Deep cuff colour</Check></div>
            </div>
          )}

          {step === "art" && (
            <>
              <div className="sd-cards">
                <DropArea onFiles={(files) => addImages(files)}>
                  <button type="button" className="sd-drop" disabled={own.length >= MAX_IMAGES} onClick={() => chooseImage()}><ImagePlus size={24} style={{ color: "#6fdc6a" }} /><strong>Upload artwork</strong><span>{own.length >= MAX_IMAGES ? `${MAX_IMAGES} is the most` : "PNG, JPG or SVG"}</span></button>
                </DropArea>
                <button type="button" className="sd-drop" disabled={pictures.filter((p) => p.text !== null).length >= MAX_WORDS} onClick={addWords}><Type size={24} style={{ color: "#6fdc6a" }} /><strong>Add text</strong><span>Club name or slogan</span></button>
              </div>
              <button type="button" className="sd-btn sd-blank" disabled={!!busy || status === "loading"} onClick={() => download("blank")}><FileDown size={15} /> {busy === "blank" ? "Saving..." : "Blank sock template to draw on"}</button>
              {imageError && <p role="alert" className="sd-error">{imageError}</p>}
              {pictures.length > 0 && (
                <>
                  <h3>On your sock</h3>
                  <div className="sd-tiles sd-names">
                    {pictures.map((p) => (
                      <button key={p.id} type="button" className="sd-tile" aria-pressed={p.id === pic?.id} onClick={() => { setPicked(p.id); turn(false); if (p.layout === "spot") spot(p.u); else show("hero"); }}>
                        <Thumb picture={p} back={colours.body} />
                        <span>{p.text ?? p.name}</span>
                      </button>
                    ))}
                  </div>
                </>
              )}
              {pic && (
                <div key={pic.id} className="sd-stack" style={{ marginTop: 16 }}>
                  {pic.text !== null && <input className="sd-input" aria-label="Your text" placeholder="Your text" maxLength={24} value={pic.text} onChange={(e) => retype(pic, e.target.value)} />}
                  <div className="sd-cards" role="group" aria-label="How it goes on">
                    {LAYOUTS.filter((l) => l.id !== "full" || pic.text === null).map((l) => (
                      <button key={l.id} type="button" aria-pressed={pic.layout === l.id} onClick={() => setLayout(pic, l.id)}>
                        <strong>{l.label}</strong>
                        <span>{l.note}</span>
                      </button>
                    ))}
                  </div>
                  {pic.layout === "spot" && (
                    <>
                      <Choices label="Where it goes" options={PLACES} value={place?.id ?? ""} onChange={(id) => { const to = PLACES.find((x) => x.id === id)!; patchPicture(pic.id, pick(to)); turn(false); spot(to.u); }} />
                      <Slider label="Size" min={1.5} max={14} step={0.1} value={pic.width} show={`${pic.width.toFixed(1)} cm`} onChange={(width) => patchPicture(pic.id, { width })} />
                      <div className="sd-cards">
                        {METHODS.map((m) => (
                          <button key={m.id} type="button" aria-pressed={pic.method === m.id} onClick={() => { patchPicture(pic.id, { method: m.id }); seeSock(); }}>
                            <strong>{m.label}</strong>
                            <span>{m.note}</span>
                          </button>
                        ))}
                      </div>
                    </>
                  )}
                  {(pic.layout === "band" || pic.layout === "repeat") && (
                    <>
                      <Slider label="Size" min={1.5} max={24} step={0.1} value={pic.width} show={`${repeats(pic).width.toFixed(1)} cm`} onChange={(width) => patchPicture(pic.id, { width })} />
                      <Slider label="Gap" min={0} max={8} step={0.1} value={pic.gap} show={`${repeats(pic).gap.toFixed(1)} cm`} onChange={(gap) => patchPicture(pic.id, { gap })} />
                      <Slider label="Up / down" min={0.03} max={0.95} step={0.005} value={pic.s} onChange={(s) => patchPicture(pic.id, { s })} />
                      <Slider label="Rotate" min={-180} max={180} step={1} value={pic.rotate} show={`${pic.rotate}\u00b0`} onChange={(rotate) => patchPicture(pic.id, { rotate })} />
                      {pic.layout === "repeat" && <Check checked={pic.stagger} onChange={(stagger) => patchPicture(pic.id, { stagger })}>Offset every second row</Check>}
                    </>
                  )}
                  {pic.layout === "full" && <p className="sd-note">The middle of your artwork goes down the front, and it joins at the back. Use our blank template to line it up exactly.</p>}
                  {(pic.layout === "repeat" || pic.layout === "full") && <Check checked={pic.over} onChange={(over) => patchPicture(pic.id, { over })}>Cover the heel, toe and sole too</Check>}
                  {pic.layout !== "spot" && pic.cleared !== null && <Check checked={pic.cleared} onChange={(on) => clearBack(pic, on)}>Clear the plain background</Check>}
                  <div className="sd-colours">
                    {pic.ink && <Colour label="Colour" value={pic.ink} onChange={(ink) => patchPicture(pic.id, { ink })} />}
                    {pic.method === "patch" && (
                      <>
                        <Choices
                          label="Patch shape"
                          options={PATCH_SHAPES}
                          value={pic.patch.shape}
                          onChange={(shape) => patchPicture(pic.id, { patch: { ...pic.patch, shape, edge: shape !== "cut" && pic.patch.edge === pic.patch.fill ? inkOn(pic.patch.fill) : pic.patch.edge } })}
                        />
                        <Colour label="Patch" value={pic.patch.fill} onChange={(fill) => patchPicture(pic.id, { patch: { ...pic.patch, fill } })} />
                        <Colour label="Edge" value={pic.patch.edge} onChange={(edge) => patchPicture(pic.id, { patch: { ...pic.patch, edge } })} />
                      </>
                    )}
                  </div>
                  <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                    {pic.text === null && <button type="button" className="sd-btn" onClick={() => chooseImage(pic.id)}>Swap image</button>}
                    <button type="button" className="sd-btn" style={{ color: "#fca5a5" }} onClick={() => patch({ pictures: pictures.filter((p) => p.id !== pic.id) })}><Trash2 size={15} /> Remove</button>
                  </div>
                  {pic.layout === "spot" && (
                    <More title="Fine tune">
                      <Slider label="Around" min={0} max={1} step={0.005} value={pic.u} onChange={(u) => { patchPicture(pic.id, { u }); turn(false); seeSock(); sceneRef.current?.face(u); }} />
                      <Slider label="Up / down" min={0.03} max={0.95} step={0.005} value={pic.s} onChange={(s) => patchPicture(pic.id, { s })} />
                      <Slider label="Rotate" min={-180} max={180} step={1} value={pic.rotate} show={`${pic.rotate}\u00b0`} onChange={(rotate) => patchPicture(pic.id, { rotate })} />
                      {pic.cleared !== null && <Check checked={pic.cleared} onChange={(on) => clearBack(pic, on)}>Clear the plain background</Check>}
                      <Check checked={pic.both} onChange={(both) => patchPicture(pic.id, { both })}>Same on both sides</Check>
                      {pic.both && pic.text === null && <Check checked={pic.flip} onChange={(flip) => patchPicture(pic.id, { flip })}>Mirror it on the other side</Check>}
                    </More>
                  )}
                </div>
              )}
              <p className="sd-note" style={{ marginTop: 14 }}>Your artwork stays in this browser until you send us the design.</p>
            </>
          )}

          {step === "grip" && (
            <>
              {usesPattern && (
                <div className="sd-tiles">
                  {PATTERNS.map((p) => (
                    <button key={p.id} type="button" className="sd-tile" aria-pressed={grip.pattern === p.id} onClick={() => { patchGrip({ pattern: p.id }); seeGrip(); }}>
                      <Swatch pattern={p.id} sole={colours.sole} grip={grip.colour} />
                      <span>{p.label}</span>
                    </button>
                  ))}
                </div>
              )}
              {!noGrip && (
                <div className="sd-colours" style={{ marginTop: 14 }}>
                  <Colour label="Grip colour" value={grip.colour} onChange={(colour) => { patchGrip({ colour }); seeGrip(); }} />
                  {grip.textColour !== null && <Colour label={art?.layout === "centre" ? "Your design" : "Text colour"} value={grip.textColour} onChange={(textColour) => { patchGrip({ textColour }); seeGrip(); }} />}
                </div>
              )}
              {usesText && (
                <>
                  <h3>Text on the sole</h3>
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
                    {([0, 1] as const).map((i) => (
                      <input
                        key={i}
                        className="sd-input"
                        aria-label={`Sole text line ${i + 1}`}
                        placeholder={i ? "Line 2" : "Your club name"}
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
                </>
              )}
              {!noGrip && art?.layout !== "fill" && (
                <div style={{ marginTop: 12 }}>
                  <Check checked={grip.textColour !== null} onChange={(on) => { patchGrip({ textColour: on ? (grip.colour === "#2e8b28" ? inkOn(colours.sole) : "#2e8b28") : null }); seeGrip(); }}>
                    {art?.layout === "centre" ? "A second colour for your design" : "A second colour for the text"}
                  </Check>
                </div>
              )}

              <div className="sd-own">
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, marginBottom: 8 }}>
                  <h3>Use your own grip design</h3>
                  <span className="sd-price">+{money(CUSTOM_GRIP_EXTRA)} a pair</span>
                </div>
                {!art ? (
                  <DropButton title="Add your grip design" note="Your crest or pattern becomes the rubber grip. It is one solid colour, so bold shapes work best." onClick={() => gripInput.current?.click()} onFiles={(files) => loadGrip(files[0])} />
                ) : (
                  <div className="sd-stack">
                    <Choices label="How it is laid out" options={ART_LAYOUTS} value={art.layout} onChange={(layout) => { patchArt({ layout }); seeGrip(); }} />
                    <Slider label="Size" min={40} max={220} step={1} value={art.size} show={`${art.size}%`} onChange={(v) => { patchArt({ size: v }); seeGrip(); }} />
                    <Slider label="Rotate" min={-180} max={180} step={1} value={art.rotate} show={`${art.rotate}\u00b0`} onChange={(rotate) => { patchArt({ rotate }); seeGrip(); }} />
                    {art.layout === "repeat" && <Slider label="Spacing" min={75} max={220} step={1} value={grip.spacing} show={`${grip.spacing}%`} onChange={(spacing) => { patchGrip({ spacing }); seeGrip(); }} />}
                    <Check checked={art.invert} onChange={flipGrip}>Swap the solid and empty parts</Check>
                    <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                      <button type="button" className="sd-btn" onClick={() => gripInput.current?.click()}>Change design</button>
                      <button type="button" className="sd-btn" style={{ color: "#fca5a5" }} onClick={() => patchGrip({ art: null })}><Trash2 size={15} /> Remove</button>
                    </div>
                  </div>
                )}
                {gripError && <p role="alert" className="sd-error">{gripError}</p>}
              </div>

              {(adjustable || art?.layout === "repeat" || (usesText && hasText) || roomAround) && (
                <More title="Fine tune">
                  {adjustable && (
                    <>
                      <Slider label="Size" min={50} max={220} step={1} value={grip.size} show={`${grip.size}%`} onChange={(v) => { patchGrip({ size: v }); seeGrip(); }} />
                      <Slider label="Spacing" min={75} max={220} step={1} value={grip.spacing} show={`${grip.spacing}%`} onChange={(spacing) => { patchGrip({ spacing }); seeGrip(); }} />
                      <Slider label="Thickness" min={45} max={170} step={1} value={grip.weight} show={`${grip.weight}%`} onChange={(weight) => { patchGrip({ weight }); seeGrip(); }} />
                      <Slider label="Angle" min={-90} max={90} step={1} value={grip.angle} show={`${grip.angle}\u00b0`} onChange={(v) => { patchGrip({ angle: v }); seeGrip(); }} />
                    </>
                  )}
                  {(adjustable || art?.layout === "repeat") && <Choices label="Where the grip goes" options={COVERS} value={grip.cover} onChange={(cover) => { patchGrip({ cover }); seeGrip(); }} />}
                  {usesText && hasText && <Slider label="Text size" min={60} max={240} step={1} value={grip.textSize} show={`${grip.textSize}%`} onChange={(textSize) => { patchGrip({ textSize }); seeGrip(); }} />}
                  {roomAround && <Slider label="Space around it" min={40} max={400} step={5} value={grip.gap} show={`${grip.gap}%`} onChange={(gap) => { patchGrip({ gap }); seeGrip(); }} />}
                  {usesPattern && grip.pattern === "nine2five" && <p className="sd-note">This is the grip on our socks right now. Pick another pattern to change its size, spacing and angle.</p>}
                </More>
              )}
            </>
          )}

          {step === "order" && (
            <>
              <p className="sd-moq"><strong>Minimum {MIN_PAIRS} pairs in each size.</strong> Want both sizes? That is at least {MIN_PAIRS} of each.</p>
              {SIZES.map((id) => (
                <div key={id} className="sd-qty">
                  <span><strong>Size {id}</strong>{FITS[id]}</span>
                  <div className="sd-step">
                    <button type="button" aria-label={`Fewer pairs in size ${id}`} onClick={() => nudge(id, -1)}><Minus size={16} /></button>
                    <input
                      inputMode="numeric"
                      maxLength={5}
                      aria-label={`How many pairs in size ${id}`}
                      placeholder="0"
                      value={pairs[id]}
                      onFocus={() => { if (size.id !== id) patchSize({ id }); }}
                      onBlur={() => { if (pairs[id].trim()) setAskedForPairs(true); }}
                      onChange={(e) => setPairs((q) => ({ ...q, [id]: e.target.value.replace(/[^0-9]/g, "") }))}
                    />
                    <button type="button" aria-label={`More pairs in size ${id}`} onClick={() => nudge(id, 1)}><Plus size={16} /></button>
                  </div>
                </div>
              ))}
              {askedForPairs && order.problem && <p role="alert" className="sd-error">{order.problem}</p>}
              {!order.problem && <p className="sd-total">{order.total} pairs at {money(eachPair)} each. {money(eachPair * order.total)} in total, GST included.</p>}

              <h3>Size on the foot</h3>
              <div className="sd-stack">
                <Check checked={size.show} onChange={(on) => patchSize({ show: on })}>Knit the size on top of the foot</Check>
                {size.show && (
                  <>
                    <Choices label="Size to preview" options={SIZES.map((id) => ({ id, label: `Preview ${id}` }))} value={size.id} onChange={(id) => { patchSize({ id }); show("top"); }} />
                    <div className="sd-colours"><Colour label="Size colour" value={sizeInk(design)} onChange={(colour) => patchSize({ colour })} /></div>
                  </>
                )}
              </div>

              <h3>Packaging</h3>
              <div className="sd-cards" role="group" aria-label="Packaging">
                <button type="button" aria-pressed={packaging === "ours"} onClick={() => patch({ packaging: "ours" })}>
                  <strong>Nine2Five packaging</strong>
                  <span>Free with every order.</span>
                </button>
                <button type="button" aria-pressed={packaging === "custom"} onClick={() => patch({ packaging: "custom" })}>
                  <strong>Custom packaging</strong>
                  <span>Your own club design. +{money(CUSTOM_PACK_EXTRA)} a pair.</span>
                </button>
              </div>
              {packaging === "custom" && <p className="sd-note" style={{ marginTop: 8 }}>We will email you about your packaging design.</p>}

              <h3>Your order</h3>
              <div className="sd-order">
                {order.lines.map((l) => <Line key={l.size} left={`Size ${l.size}`} right={`${l.pairs} pairs`} />)}
                {order.lines.length > 1 && <Line left="Total" right={`${order.total} pairs`} />}
                <Line left="Style" right={design.base ?? STYLES.find((s) => s.id === design.style)?.name ?? "Your own"} />
                {own.length > 0 && <Line left="Your artwork" right={String(own.length)} />}
                <Line left="Grip" right={art ? `Your own design, +${money(extra)} a pair` : PATTERNS.find((p) => p.id === grip.pattern)!.label} />
                {art && !order.problem && <Line left="Custom grip on this order" right={money(extra * order.total)} />}
                <Line left="Packaging" right={packaging === "custom" ? `Custom, +${money(CUSTOM_PACK_EXTRA)} a pair` : "Nine2Five, free"} />
                {packaging === "custom" && !order.problem && <Line left="Custom packaging on this order" right={money(CUSTOM_PACK_EXTRA * order.total)} />}
                {!order.problem && <Line left="Price a pair" right={money(eachPair)} />}
                {!order.problem && <Line left="Total, GST included" right={money(eachPair * order.total)} />}
                {!order.problem && <span>Delivery is added to your quote.</span>}
              </div>
              <div style={{ height: 14 }} />
              {isSent ? (
                <p role="status" className="sd-total" style={{ margin: 0, lineHeight: 1.5 }}>
                  {leftOut
                    ? "Sent. Some of your image files were too big to come through, so please email them to nine2five.co.nz@gmail.com."
                    : `Sent. We have your design${own.length || art ? " and your artwork" : ""}, and we will reply by email.`}
                </p>
              ) : (
                <form id="sd-quote" onSubmit={sendToUs} style={{ display: "grid", gap: 10 }}>
                  <input className="sd-input" name="team" required maxLength={120} autoComplete="organization" aria-label="Team or club name" placeholder="Team or club name" value={team} onChange={(e) => setTeam(e.target.value)} />
                  <input className="sd-input" name="name" required maxLength={120} autoComplete="name" aria-label="Your name" placeholder="Your name" />
                  <input className="sd-input" name="email" type="email" required maxLength={200} autoComplete="email" aria-label="Email" placeholder="Email" />
                  <input name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" style={{ position: "absolute", left: -9999, width: 1, height: 1 }} />
                  <button type="submit" className="sd-btn sd-main" style={{ height: 48 }} disabled={sent === "sending"}><Send size={16} /> {sent === "sending" ? "Sending..." : "Send my design for a quote"}</button>
                  {sent === "error" && <p role="alert" className="sd-error">That did not send. Please try again, or download the template and email it to nine2five.co.nz@gmail.com.</p>}
                </form>
              )}
              <h3>Show your club first</h3>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                <button type="button" className="sd-btn" disabled={!!busy || status !== "ready"} onClick={() => download("image")}><Download size={15} /> {busy === "image" ? "Saving..." : "Picture"}</button>
                <button type="button" className="sd-btn" disabled={!!busy || status === "loading"} onClick={() => download("template")}><FileDown size={15} /> {busy === "template" ? "Saving..." : "Full template"}</button>
                <button type="button" className="sd-btn" onClick={copyDetails}>{copied ? "Copied" : "Copy details"}</button>
              </div>
              <p className="sd-note" style={{ marginTop: 14 }}>
                This is a preview. Final colours and grip are confirmed with you before anything is made. <Link href="/clubs" target="_blank" style={{ color: "#fff" }}>How team orders work</Link>
              </p>
            </>
          )}
          {status === "failed" && <p className="sd-note" style={{ marginTop: 14 }}>This browser cannot show the 3D sock, so here is the flat template. You can still design and send it.</p>}
        </div>

        <footer className="sd-foot">
          <button type="button" className="sd-btn" disabled={!at} onClick={() => go(STEPS[at - 1].id)}><ArrowLeft size={16} /> Back</button>
          <p>Min {MIN_PAIRS} pairs in each size</p>
          {at < STEPS.length - 1 ? <button type="button" className="sd-btn sd-main" onClick={() => go(STEPS[at + 1].id)}>Next <ArrowRight size={16} /></button> : <button type="submit" form="sd-quote" className="sd-btn sd-main" disabled={sent === "sending" || isSent}>Send <Send size={15} /></button>}
        </footer>
      </section>

      <input ref={imageInput} type="file" multiple accept={IMAGE_TYPES} aria-label="Choose your own images" style={{ display: "none" }} onChange={(e) => { addImages([...(e.target.files ?? [])]); e.target.value = ""; }} />
      <input ref={gripInput} type="file" accept={IMAGE_TYPES} aria-label="Choose your own grip design" style={{ display: "none" }} onChange={(e) => { loadGrip(e.target.files?.[0]); e.target.value = ""; }} />
    </Shell>
  );
}
