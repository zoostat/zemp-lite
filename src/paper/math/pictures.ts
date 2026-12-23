// The pictures of the notation, as the app draws them (release 0.4.1, step 16b; open decision
// #437, point 9 of the revamp): each is Typst's own setting of a piece, made by the build with
// the Typst this release carries (`tools/math-pictures.mjs`) and fetched with the Paper
// module's files. A picture is drawn in the colour of the words around it: Typst's SVG is the
// shape through which that colour shows, so one picture serves the light theme and the dark,
// and nothing of the SVG is put into the page as markup.
import { keyOf } from "./pieces";

/** A picture: Typst's setting of a piece, with its measures in points at the size it was set in. */
export interface Picture {
  w: number;
  h: number;
  /** Where the line of the text runs in it, from its top; `null` for a piece set apart. */
  base: number | null;
  /** Typst's own SVG. */
  svg: string;
}

/** The pictures of a build. */
export interface Pictures {
  /** The Typst that set them. */
  typst: string;
  /** The size of the letters they were set in, in points. */
  size: number;
  pictures: Readonly<Record<string, Picture>>;
}

const isPicture = (one: unknown): one is Picture => {
  if (typeof one !== "object" || one === null) return false;
  const { w, h, base, svg } = one as Record<string, unknown>;
  return (
    typeof w === "number" &&
    w > 0 &&
    typeof h === "number" &&
    h > 0 &&
    (base === null || typeof base === "number") &&
    typeof svg === "string" &&
    svg.startsWith("<svg ")
  );
};

/** The pictures of the file the build made, from its text; `null` where it is not that file. */
export function read(text: string): Pictures | null {
  let file: unknown;
  try {
    file = JSON.parse(text);
  } catch {
    return null;
  }
  if (typeof file !== "object" || file === null) return null;
  const { typst, size, pictures } = file as Record<string, unknown>;
  if (typeof typst !== "string" || typeof size !== "number" || size <= 0) return null;
  if (typeof pictures !== "object" || pictures === null) return null;
  if (!Object.values(pictures).every(isPicture)) return null;
  return { typst, size, pictures: pictures as Record<string, Picture> };
}

/** The picture of a piece in the line of the text, or of one set apart; `null` where there is none. */
export function pictureOf(all: Pictures | null, apart: boolean, text: string): Picture | null {
  return all?.pictures[keyOf(apart, text)] ?? null;
}

/** The address each picture is drawn from, made the first time it is drawn. */
const addresses = new WeakMap<Picture, string>();

/** A picture's SVG as an address a style can name. */
function addressOf(picture: Picture): string {
  let address = addresses.get(picture);
  if (address === undefined) {
    address = `url("data:image/svg+xml,${encodeURIComponent(picture.svg)}")`;
    addresses.set(picture, address);
  }
  return address;
}

/** How large a picture may be drawn. */
export interface Room {
  /** The size of the letters it is drawn at, in pixels, where there is room for that. */
  letters: number;
  /** The most it may be high and wide, in pixels; no bound where one is left out. */
  high?: number;
  wide?: number;
}

/** How a picture is drawn: what its element's style says. */
export interface Drawn {
  /** The size of the letters, in pixels: its other measures are in ems of this. */
  letters: number;
  width: string;
  height: string;
  /** How far it is set down, so that its line runs with the line of the words beside it. */
  lowered: string;
  /** The picture, as the shape the ink shows through. */
  shape: string;
}

const em = (points: number, size: number) => `${(points / size).toFixed(3)}em`;

/**
 * A picture as it is drawn in some room: at the size of the letters asked for, or smaller
 * where it would otherwise be higher or wider than the room. It is never drawn larger.
 */
export function drawn(picture: Picture, size: number, room: Room): Drawn {
  const letters = Math.min(
    room.letters,
    room.high === undefined ? Infinity : (room.high * size) / picture.h,
    room.wide === undefined ? Infinity : (room.wide * size) / picture.w,
  );
  return {
    letters: Math.round(letters * 100) / 100,
    width: em(picture.w, size),
    height: em(picture.h, size),
    lowered: picture.base === null ? "0" : `-${em(picture.h - picture.base, size)}`,
    shape: addressOf(picture),
  };
}
