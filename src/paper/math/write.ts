// What a piece of notation writes, and where (release 0.4.1, step 16b; open decision #437,
// points 8 and 9 of the first decision, which the revamp keeps). In the text a piece goes
// between `$` signs; inside an equation it is written as it is, with a space wherever Typst
// needs one; round words that are chosen, an accent, a letter style or a bracket goes round
// them. The part meant to be typed over is chosen as the piece is written. A numbered
// equation gets a label, and the first of a paper has the line written, once, that has Typst
// number them.
//
// Everything here is a change to a text, worked out from the text and the cursor and nothing
// else: the editor makes the change as one edit, which ⌘Z takes back, and the page tries the
// very same change before it is made (step 16a).
import { written as placed, type Piece } from "../bar";
import {
  equationAt,
  nextLabel,
  numberingOn,
  numberingPlace,
  refersTo,
  type Equation,
} from "./equations";
import type { Wrote } from "./pieces";

/** One edit of a change: what is written in place of `from` to `to` of the text as it was. */
export interface Edit {
  from: number;
  to: number;
  insert: string;
}

/** A change to a text. */
export interface Change {
  /** Its edits, in the order of the text, none touching another. */
  edits: Edit[];
  /** What is chosen once it is made (the cursor, where the two are one), in the text as it then is. */
  anchor: number;
  head: number;
  /** The part that is the change, in the text as it then is: shaded a moment, and outlined where it is tried. */
  written: { from: number; to: number };
  /** The line the numbering was written on, from 1, where this change wrote it. */
  numbered: number | null;
}

/** The text as a change leaves it. */
export function applied(text: string, change: Change): string {
  let out = "";
  let at = 0;
  for (const edit of change.edits) {
    out += text.slice(at, edit.from) + edit.insert;
    at = edit.to;
  }
  return out + text.slice(at);
}

/**
 * A change of one edit, with the line that numbers the equations written too where `number`
 * asks for it and the text has none. `select` and `mark` are places in what the edit writes.
 */
function changeOf(
  text: string,
  edit: Edit,
  select: { from: number; to: number },
  mark: { from: number; to: number },
  number = false,
): Change {
  const line = number && !numberingOn(text) ? numberingPlace(text) : null;
  // The line is written at the paper's head: before the edit, unless the cursor stands above it.
  const first = line !== null && line.at <= edit.from;
  const shift = first ? line.insert.length : 0;
  const start = edit.from + shift;
  const head: Edit[] = line === null ? [] : [{ from: line.at, to: line.at, insert: line.insert }];
  return {
    edits: first ? [...head, edit] : [edit, ...head],
    anchor: start + select.from,
    head: start + select.to,
    written: { from: start + mark.from, to: start + mark.to },
    numbered: line?.line ?? null,
  };
}

/** A change from one that `bar.ts` places: a block after the cursor's paragraph, or a piece at the cursor. */
function blockOf(text: string, from: number, to: number, piece: Piece, number = false): Change {
  const at = placed(text, from, to, piece);
  const start = at.written.from - at.from;
  return changeOf(
    text,
    { from: at.from, to: at.to, insert: at.insert },
    { from: at.anchor - at.from, to: at.head - at.from },
    { from: start, to: start + piece.text.length },
    number,
  );
}

const LETTER = "\\p{L}\\p{N}";
const ENDS_A_WORD = new RegExp(`[${LETTER})\\]'.]$`, "u");
const BEGINS_A_WORD = new RegExp(`^[${LETTER}"(]`, "u");
const A_LETTER_AFTER = new RegExp(`^[${LETTER}]`, "u");
const ENDS_IN_A_LETTER = new RegExp(`[${LETTER})\\]]$`, "u");
const A_WORD_OR_AN_EQUATION_AFTER = new RegExp(`^[${LETTER}$]`, "u");

/** A space before a piece written in an equation, where it would otherwise join what stands before it. */
const spaceBefore = (text: string, at: number, writes: string) =>
  ENDS_A_WORD.test(text.slice(Math.max(0, at - 1), at)) && BEGINS_A_WORD.test(writes) ? " " : "";

/** And one after it, where a letter follows. */
const spaceAfter = (text: string, at: number, writes: string) =>
  A_LETTER_AFTER.test(text.slice(at, at + 1)) && ENDS_IN_A_LETTER.test(writes) ? " " : "";

/** Words chosen that a piece can go round: on one line, and no equation among them. */
const chosen = (text: string, from: number, to: number): string | null => {
  const words = text.slice(from, to);
  return words !== "" && !/[\n$]/.test(words) ? words : null;
};

/** The equation a place is in, by where it opens; -1 in the text. */
const within = (text: string, at: number) => equationAt(text, at)?.from ?? -1;

/**
 * What a piece is written over. A choice that reaches across the edge of an equation is left
 * as it is, and the piece written at its end: no `$` is ever typed over by half.
 */
function over(text: string, from: number, to: number): [number, number] {
  return within(text, from) === within(text, to) ? [from, to] : [to, to];
}

/**
 * A piece of notation written where the cursor is (`begin` to `end` are what is chosen).
 * Inside an equation, as it is. In the text, between `$` signs, or, for a piece on lines of
 * its own, set apart after the cursor's paragraph. With words chosen, a piece that goes
 * round what it holds goes round them, and the cursor after it.
 */
export function notationAt(text: string, begin: number, end: number, one: Wrote): Change {
  const [from, to] = over(text, begin, end);
  const inside = equationAt(text, from, to);
  const words = one.round === null ? null : chosen(text, from, to);
  const writes =
    words === null || one.round === null ? one.writes : one.round[0] + words + one.round[1];
  const typed: readonly [number, number] =
    words === null && one.over !== null ? one.over : [writes.length, writes.length];
  if (inside !== null) {
    // An equation set apart keeps the space after its opening `$` and before its closing one.
    const before = inside.apart && from - 1 === inside.from ? " " : spaceBefore(text, from, writes);
    const after =
      inside.apart && inside.closed && to === inside.to ? " " : spaceAfter(text, to, writes);
    return changeOf(
      text,
      { from, to, insert: `${before}${writes}${after}` },
      { from: before.length + typed[0], to: before.length + typed[1] },
      { from: before.length, to: before.length + writes.length },
    );
  }
  if (one.apart) {
    return blockOf(text, from, to, {
      text: `$ ${writes} $`,
      select: { from: 2 + typed[0], to: 2 + typed[1] },
      block: true,
    });
  }
  // In a sentence: a space before it after a word, and after it before one.
  const lead = text.slice(Math.max(0, from - 1), from);
  const before = /\S/.test(lead) && !/[([“"‘]/.test(lead) ? " " : "";
  const after = A_WORD_OR_AN_EQUATION_AFTER.test(text.slice(to, to + 1)) ? " " : "";
  return changeOf(
    text,
    { from, to, insert: `${before}$${writes}$${after}` },
    { from: before.length + 1 + typed[0], to: before.length + 1 + typed[1] },
    { from: before.length, to: before.length + writes.length + 2 },
  );
}

/**
 * A piece written in place of the letters typed for it (the suggestions under the cursor):
 * `from` to `to` are those letters, inside an equation.
 */
export function typedAt(text: string, from: number, to: number, one: Wrote): Change {
  const before = spaceBefore(text, from, one.writes);
  const after = spaceAfter(text, to, one.writes);
  const typed = one.over ?? [one.writes.length, one.writes.length];
  return changeOf(
    text,
    { from, to, insert: `${before}${one.writes}${after}` },
    { from: before.length + typed[0], to: before.length + typed[1] },
    { from: before.length, to: before.length + one.writes.length },
  );
}

/**
 * **Equation** of Insert, and ⌃= (#437, point 1 of the revamp): `$x$` in the sentence with x
 * chosen, or `$ y $` set apart where the cursor's line is empty; round words that are chosen,
 * the `$` signs, and the cursor after them. `null` where the cursor is in an equation already.
 */
export function equationHere(text: string, from: number, to: number): Change | null {
  if (within(text, from) !== -1 || within(text, to) !== -1) return null;
  const words = chosen(text, from, to);
  if (words !== null) {
    const length = words.length + 2;
    return changeOf(
      text,
      { from, to, insert: `$${words}$` },
      { from: length, to: length },
      { from: 0, to: length },
    );
  }
  const start = text.lastIndexOf("\n", from - 1) + 1;
  const end = text.indexOf("\n", from);
  const line = text.slice(start, end === -1 ? text.length : end);
  if (from === to && line.trim() === "") {
    return blockOf(text, from, to, { text: "$ y $", select: { from: 2, to: 3 }, block: true });
  }
  return notationAt(text, from, to, { writes: "x", over: [0, 1], round: null, apart: false });
}

/**
 * The equation the cursor, or what is chosen, is in: the one the equation's bar is of. A
 * choice that begins in the text and ends in an equation is in that equation.
 */
export const equationOf = (text: string, from: number, to: number = from): Equation | null =>
  equationAt(text, from, to) ?? equationAt(text, to);
const here = equationOf;

/** Why an equation cannot be numbered; `null` where it can, and in the text, where a new one is. */
export function unableOf(inside: Equation | null): string | null {
  if (inside === null) return null;
  if (!inside.closed) return "This equation has no closing $ yet";
  if (!inside.apart) return "Only an equation on lines of its own is numbered";
  if (inside.label !== null) return `This equation is numbered already, as @${inside.label}`;
  return null;
}

/** Why an equation cannot be numbered where the cursor is; `null` where one can. */
export function numberedUnable(text: string, from: number, to: number = from): string | null {
  return unableOf(here(text, from, to));
}

/**
 * **Numbered equation** of Insert (#437, point 9): a new equation set apart with its label,
 * `<eq-1>`, `<eq-2>` and on; with the cursor in an equation set apart, **Number this
 * equation**, the label written after it and the cursor left where it is. The first of a
 * paper also writes, once, the line that has Typst number its equations. `null` where there
 * is nothing to number (`numberedUnable` says why).
 */
export function numberedHere(text: string, from: number, to: number): Change | null {
  if (numberedUnable(text, from, to) !== null) return null;
  const label = nextLabel(text);
  const inside = here(text, from, to);
  if (inside === null) {
    return blockOf(
      text,
      from,
      to,
      { text: `$ y $ <${label}>`, select: { from: 2, to: 3 }, block: true },
      true,
    );
  }
  const at = inside.to + 1;
  const insert = ` <${label}>`;
  return changeOf(
    text,
    { from: at, to: at, insert },
    // The cursor stays where it is, inside the equation.
    { from: from - at, to: to - at },
    { from: inside.from - at, to: insert.length },
    true,
  );
}

/** A label taken off an equation, or how many times the text refers to it, which keeps it on. */
export type Unnumbered = { change: Change } | { refers: number; label: string } | null;

/**
 * **Numbered** of the equation's bar, switched off (#437, point 2 of the revamp): the label
 * is taken away, unless the text refers to it. `null` where the cursor's equation has no label.
 */
export function unnumberedHere(text: string, from: number, to: number): Unnumbered {
  const inside = here(text, from, to);
  if (inside === null || inside.label === null) return null;
  const refers = refersTo(text, inside.label);
  if (refers > 0) return { refers, label: inside.label };
  const at = inside.to + 1;
  return {
    change: changeOf(
      text,
      { from: at, to: inside.labelTo, insert: "" },
      { from: from - at, to: to - at },
      { from: inside.from - at, to: 0 },
    ),
  };
}

/** Why an equation's label stays on: the text refers to it. */
export function refersWords(refers: number, label: string): string {
  return refers === 1
    ? `The text refers to this equation as @${label}. Take that reference away first.`
    : `The text refers to this equation as @${label}, ${refers} times. Take those references away first.`;
}

/**
 * What the equation's bar says once an equation's label is taken away while the text has
 * Typst number its equations: Typst numbers every equation set apart, with a label or
 * without one, so this one keeps its number, and the line that gives it is named.
 */
export function unlabelledWords(label: string, line: number): string {
  return `The label <${label}> is taken away. The equation keeps its number while line ${line} has Typst number every equation set apart.`;
}

/**
 * What the equation's bar says once an equation is numbered (#437, point 9): how to refer to
 * it, and, where this change wrote the line that numbers the equations, that it did.
 */
export function numberedWords(number: number | null, label: string, line: number | null): string {
  const named = number === null ? "This equation" : `Equation ${number}`;
  const refer = `${named} is numbered. Refer to it as @${label}, or from Cross-reference of Insert.`;
  return line === null
    ? refer
    : `${refer} Line ${line}, written now, has Typst number every equation set apart.`;
}
