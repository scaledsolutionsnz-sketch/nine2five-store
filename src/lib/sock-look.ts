/** Each sock design has its own colour family and a cut-out photo of the real sock. */
export interface Look {
  /** Light to mid background. */
  base: [string, string];
  /** Darker paper shapes. */
  deep: [string, string];
  /** Text colour on the light background. */
  ink: string;
}

export const LOOKS = {
  green: { base: ["#b9da9b", "#71ae5a"], deep: ["#2c7431", "#12401f"], ink: "#0a2a15" },
  sage: { base: ["#dbe7d8", "#9ab9a2"], deep: ["#3d7a55", "#1c4a33"], ink: "#0c2c1c" },
  pink: { base: ["#f5a9d1", "#dc4c9b"], deep: ["#b81670", "#7d0a4b"], ink: "#430327" },
  blue: { base: ["#b3cbd6", "#5f8ca2"], deep: ["#1f5269", "#0c2b3b"], ink: "#0b2532" },
  red: { base: ["#e2796a", "#b02a1f"], deep: ["#94170f", "#540a07"], ink: "#3a0604" },
  clay: { base: ["#ecc08d", "#c77c3e"], deep: ["#8f4a1c", "#532509"], ink: "#3a1a06" },
  sand: { base: ["#ece7d6", "#c9bf9f"], deep: ["#8f8258", "#5f5535"], ink: "#2b2615" },
  stone: { base: ["#d8dfdc", "#9cada7"], deep: ["#485c55", "#22322c"], ink: "#17241f" },
} satisfies Record<string, Look>;

export type LookName = keyof typeof LOOKS;

interface Sock { look: LookName; cut: string; w: number; h: number }

const SOCKS: Record<string, Sock> = {
  "black-kahotea": { look: "green", cut: "/cut/black-kahotea.webp", w: 753, h: 1500 },
  "white-kahotea": { look: "sage", cut: "/cut/white-kahotea.webp", w: 790, h: 1500 },
  "pink-kahotea": { look: "pink", cut: "/cut/pink-kahotea.webp", w: 650, h: 1500 },
  "grey-kahotea": { look: "sand", cut: "/cut/grey-kahotea.webp", w: 764, h: 1500 },
  "toa-whenua": { look: "clay", cut: "/cut/toa-whenua.webp", w: 860, h: 977 },
  pasifika: { look: "blue", cut: "/cut/pasifika.webp", w: 1008, h: 744 },
  "tino-rangatiratanga": { look: "red", cut: "/cut/tino-rangatiratanga.webp", w: 693, h: 1500 },
  "basic-black": { look: "stone", cut: "/cut/basic-black.webp", w: 502, h: 1096 },
  "basic-white": { look: "stone", cut: "/cut/basic-white.webp", w: 521, h: 953 },
  basic: { look: "stone", cut: "/cut/basic-black.webp", w: 502, h: 1096 },
};

/** Find a sock by its web address name or its cart name, such as "Basic Grip Sock (White)". */
export function sockLook(slugOrName: string): Sock | null {
  const key = slugOrName.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace("grip sock", "").replace(/[^a-z]+/g, "-").replace(/^-|-$/g, "");
  return SOCKS[key] ?? null;
}
