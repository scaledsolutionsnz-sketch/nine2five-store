/*
  Keeps the design on this device, so leaving the page or closing the tab does not lose it.
  It stays in the browser. Nothing goes anywhere until the design is sent to us.
*/
import type { Quantities } from "./order";
import { gripMask, readyArt, textArt, type Design, type GripArt, type Picture } from "./sock-art";
import { artwork, isArtwork } from "./models";

export interface Draft { design: Design; pairs: Quantities; team: string }

/* Pictures are kept as the file, our artwork's name or the words, then drawn again. */
type KeptPicture = Omit<Picture, "img" | "art">;
type KeptArt = Omit<GripArt, "img" | "mask">;
type Kept = Omit<Draft, "design"> & { v: number; design: Omit<Design, "pictures" | "grip"> & { pictures: KeptPicture[]; grip: Omit<Design["grip"], "art"> & { art: KeptArt | null } } };
const VERSION = 1;
const PLAIN = { layout: "spot", gap: 1, stagger: false, over: false } as const; // designs saved before artwork could cover the sock

function store<T>(mode: IDBTransactionMode, run: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return new Promise((ok, fail) => {
    const open = indexedDB.open("nine2five-sock-designer", 1);
    open.onupgradeneeded = () => open.result.createObjectStore("drafts");
    open.onerror = () => fail(open.error);
    open.onsuccess = () => {
      const db = open.result, tx = db.transaction("drafts", mode), ask = run(tx.objectStore("drafts"));
      tx.oncomplete = () => { ok(ask.result); db.close(); };
      tx.onabort = tx.onerror = () => { fail(tx.error); db.close(); };
    };
  });
}

export async function keepDraft({ design, pairs, team }: Draft): Promise<void> {
  const { pictures, grip, ...rest } = design;
  const kept: Kept = {
    v: VERSION, pairs, team,
    design: {
      ...rest,
      pictures: pictures.map((p) => { const { img, art, ...k } = p; void img; void art; return k; }),
      grip: { ...grip, art: grip.art && (({ img, mask, ...k }) => { void img; void mask; return k; })(grip.art) },
    },
  };
  await store("readwrite", (s) => s.put(kept, "latest"));
}
export const forgetDraft = () => store("readwrite", (s) => s.delete("latest")).catch(() => undefined);

async function load(file: File): Promise<HTMLImageElement> {
  const img = new window.Image();
  img.src = await new Promise<string>((ok, fail) => {
    const r = new FileReader();
    r.onload = () => ok(String(r.result));
    r.onerror = () => fail(r.error);
    r.readAsDataURL(file);
  });
  await img.decode().catch(() => null);
  if (!img.naturalWidth) throw new Error("unreadable");
  return img;
}

/** The last design on this device, or null. Anything that will not open again is left off. */
export async function openDraft(font: string): Promise<Draft | null> {
  const kept = (await store("readonly", (s) => s.get("latest"))) as Kept | undefined;
  if (!kept || kept.v !== VERSION) return null;
  const pictures = await Promise.all(
    kept.design.pictures.map(async (old): Promise<Picture | null> => {
      const p = { ...PLAIN, ...old };
      try {
        if (p.text !== null) return { ...p, img: null, art: textArt(p.text, font) };
        if (p.source && isArtwork(p.source)) return { ...p, ...(await artwork(p.source)) };
        if (!p.file) return null;
        const img = await load(p.file);
        return { ...p, img, art: readyArt(img, p.layout, p.cleared) };
      } catch {
        return null;
      }
    }),
  );
  let art: GripArt | null = null;
  const old = kept.design.grip.art;
  if (old) {
    const img = await load(old.file).catch(() => null), mask = img && gripMask(img, old.invert);
    if (img && mask) art = { ...old, img, mask };
  }
  return { pairs: kept.pairs, team: kept.team, design: { ...kept.design, deepCuff: kept.design.deepCuff ?? false, packaging: kept.design.packaging ?? "ours", pictures: pictures.filter((p) => p !== null), grip: { ...kept.design.grip, art } } };
}
