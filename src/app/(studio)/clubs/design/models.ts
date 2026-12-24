/*
  The socks we already sell, set up as starting points. The artwork is traced from our own
  factory files and placed to match the factory sheets and photos of the finished socks.
*/
import { deeper } from "./styles";
import { workingCopy, type Design, type Grip, type PartKey, type Picture } from "./sock-art";

/* Our own artwork, in public/sock-designs. The ones with ink are one colour, so they can be recoloured. */
const ARTWORK = {
  kahotea: { name: "Kahotea", ink: true },
  "toa-whenua": { name: "Toa Whenua", ink: true },
  pasifika: { name: "Pasifika", ink: true },
  nine2five: { name: "NINE2FIVE", ink: true },
  "n2f-black": { name: "N2F", ink: true },
  "n2f-black-green": { name: "N2F", ink: false },
  "n2f-white-green": { name: "N2F", ink: false },
  "n2f-black-blue": { name: "N2F", ink: false },
  "tino-rangatiratanga": { name: "Tino Rangatiratanga", ink: false },
} as const;
type ArtworkId = keyof typeof ARTWORK;
export const isArtwork = (id: string): id is ArtworkId => id in ARTWORK;

/** Where a piece of artwork goes. Anything left out gets the usual setting. */
type Placed = Pick<Picture, "u" | "s" | "width"> & Partial<Pick<Picture, "ink" | "ratio" | "both" | "flip" | "method">> & { art: ArtworkId; fill?: string; edge?: string };

interface Model {
  id: string; // the same as the product's address in the shop
  name: string;
  look: number; // the side with the artwork on it, to show first
  colours: Record<PartKey, string>;
  grip: Partial<Grip>;
  sizeColour?: string;
  pictures: Placed[];
}

const WHITE = "#ffffff", BLACK = "#111111", BLUE = "#0b01b3";
const all = (c: string) => ({ body: c, cuff: c, heel: c, toe: c, sole: c });
const plush = (leg: string) => ({ ...all(deeper(leg)), body: leg, cuff: leg });
const TEXT: [string, string] = ["NINE2FIVE", "ETU MAORI"];
const NO_TEXT: [string, string] = ["", ""];

/* The sheets are drawn flat. A worn sock is stretched round the leg, so some ratios are a little wider than the files. */
const kahotea = (ink: string) => ({ art: "kahotea" as const, ink, u: 0.374, s: 0.19, width: 4.8, ratio: 2.1, both: true, flip: true });
const front = (art: ArtworkId, s = 0.21) => ({ art, u: 0, s, width: 6, ratio: 0.27 });
const wordmark = (ink: string) => ({ art: "nine2five" as const, ink, u: 0, s: 0.045, width: 12 });

export const MODELS: Model[] = [
  { id: "white-kahotea", name: "White Kahotea", look: 0.36, colours: all(WHITE), grip: { colour: BLACK, text: TEXT }, pictures: [kahotea(BLACK), front("n2f-black-green")] },
  { id: "black-kahotea", name: "Black Kahotea", look: 0.36, colours: all(BLACK), grip: { colour: "#3f4245", text: TEXT }, pictures: [kahotea(WHITE), front("n2f-white-green")] },
  { id: "grey-kahotea", name: "Grey Kahotea", look: 0.34, colours: plush("#7d7f80"), grip: { colour: BLACK, text: NO_TEXT }, sizeColour: BLACK, pictures: [{ ...kahotea(BLACK), s: 0.205, width: 4.4 }, wordmark(BLACK)] },
  { id: "pink-kahotea", name: "Pink Kahotea", look: 0.36, colours: plush("#f1198e"), grip: { colour: "#2b1a2e", text: TEXT }, sizeColour: BLACK, pictures: [kahotea(BLACK), { ...front("n2f-black"), ink: BLACK }] },
  { id: "toa-whenua", name: "Toa Whenua", look: 0.34, colours: all(WHITE), grip: { colour: BLACK, text: TEXT }, pictures: [{ art: "toa-whenua", ink: BLACK, u: 0.345, s: 0.21, width: 6.2, ratio: 1.3, both: true, flip: true }, front("n2f-black-blue", 0.17)] },
  { id: "pasifika", name: "Pasifika", look: 0.42, colours: all(WHITE), grip: { colour: BLUE, text: NO_TEXT }, sizeColour: BLUE, pictures: [{ art: "pasifika", ink: BLUE, u: 0.5, s: 0.2, width: 3.3, ratio: 3.4 }, wordmark(BLUE)] },
  { id: "basic-black", name: "Basic Black", look: 0.24, colours: all(BLACK), grip: { colour: "#3f4245", text: TEXT }, pictures: [{ art: "n2f-black-green", u: 0.25, s: 0.125, width: 3.5, method: "patch", fill: BLACK, edge: WHITE }] },
  { id: "basic-white", name: "Basic White", look: 0.24, colours: all(WHITE), grip: { colour: BLACK, text: TEXT }, pictures: [{ art: "n2f-white-green", u: 0.25, s: 0.125, width: 3.5, method: "patch", fill: WHITE, edge: BLACK }] },
  { id: "tino-rangatiratanga", name: "Tino Rangatiratanga", look: 0.24, colours: all(WHITE), grip: { pattern: "none", text: TEXT }, pictures: [{ art: "tino-rangatiratanga", u: 0.25, s: 0.145, width: 4.3, both: true, method: "patch", fill: WHITE, edge: WHITE }] },
];

const files = new Map<ArtworkId, Promise<{ img: HTMLImageElement; art: HTMLCanvasElement }>>();
export function artwork(id: ArtworkId) {
  let file = files.get(id);
  if (!file) {
    file = (async () => {
      const img = new window.Image();
      img.src = `/sock-designs/${id}.svg`;
      await img.decode();
      return { img, art: workingCopy(img) };
    })();
    files.set(id, file);
    file.catch(() => files.delete(id)); // so another tap can try again
  }
  return file;
}

/** One of our socks as a design. Everything on it can still be changed. */
export async function openModel(model: Model, blank: Design): Promise<Design> {
  const pictures = await Promise.all(
    model.pictures.map(async ({ art: id, fill, edge, ...at }, i): Promise<Picture> => {
      const { img, art } = await artwork(id);
      return {
        id: `${model.id}-${i}`, name: ARTWORK[id].name, file: null, source: id, text: null, img, art, cleared: null, ratio: art.height / art.width,
        rotate: 0, both: false, flip: false, layout: "spot", gap: 1, stagger: false, over: false, method: "stitched", ...at,
        ink: ARTWORK[id].ink ? (at.ink ?? BLACK) : null, patch: { shape: "cut", fill: fill ?? WHITE, edge: edge ?? WHITE },
      };
    }),
  );
  return {
    colours: model.colours,
    deepCuff: false,
    packaging: blank.packaging,
    grip: { ...blank.grip, ...model.grip },
    size: { ...blank.size, colour: model.sizeColour ?? null },
    pictures,
    club: { main: model.colours.body, second: pictures.find((p) => p.ink)?.ink ?? model.grip.colour ?? BLACK },
    style: null,
    base: model.name,
  };
}
