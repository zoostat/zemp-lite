// How wide a column of the grid is, and what stands under its name (release 0.4.1, step 3;
// open decision #425, point 6). A column is as wide as its name and its widest value, and the
// grid ends where its columns end. A number column's type ("whole number", "decimal") is said
// in its tooltip and in Variables, not under its name: under the name it made a column of
// two-figure numbers as wide as the words. The count of missing values stays under the name,
// and so do the kinds a reader must know to read the cells ("labelled", "category", "text").
import { counted } from "../margin/notes";

/** A type in words that is a number's: said in the tooltip, not under the name. */
export const isNumberWord = (type: string): boolean =>
  type === "whole number" || type === "decimal";

/** What stands under a column's name: its kind, unless it is a number's, and its missing values. */
export function headFacts(type: string, missing: number): { kind: string; missing: string } {
  return {
    kind: isNumberWord(type) ? "" : type,
    missing: missing > 0 ? `${counted(missing)} NA` : "",
  };
}

/** The words under a name as one line, as they are measured: `category · 12 NA`. */
export function headLine(type: string, missing: number): string {
  const { kind, missing: na } = headFacts(type, missing);
  return [kind, na].filter((part) => part !== "").join(" · ");
}

/** What a column's head says while the pointer rests on it: a number's type first. */
export function headTitle(name: string, type: string, label: string): string {
  const rest = label === "" ? `${name}: press for its card` : label;
  return isNumberWord(type) ? `${type} · ${rest}` : rest;
}

/** The widest a column is drawn: a longer value is cut short, its whole in the card. */
export const WIDEST = 280;

/**
 * The width of a column in pixels: its name (in the code face, 8 pixels a letter) or the line
 * under it (in the text face, 7), with the room the sort button and the padding take; or its
 * widest value of the rows read, with the cell's padding; and never more than `WIDEST`. Where
 * the pointer is a finger the head's two buttons are 32 pixels each (open decision #243), and
 * the head is wider by as much.
 */
export function columnWidth(
  name: string,
  under: string,
  values: readonly string[],
  finger = false,
): number {
  const head = Math.max(name.length * 8, under.length * 7) + (finger ? 88 : 52);
  const longest = values.reduce((most, value) => Math.max(most, value.length), 0);
  return Math.min(Math.max(head, longest * 8 + 24), WIDEST);
}
