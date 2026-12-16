// The house style of what a reader reads (open decision #386), for the pages of Using Zemp
// Lite: the rules of the engine's own check (`check-style` of Zeff 0.11.0), read on a page as
// its reader parses it. A place is a sentence:
//
// - a semicolon between clauses (one inside brackets is left);
// - a second colon in a sentence;
// - a sentence of more than 40 words;
// - a raised dot between words, and an arrow, in running text;
// - the four words used in a private sense: "carried", "held", "shipped" and "mended".
//
// Code, keys and the names of controls are not prose: each is the script's, the keyboard's or
// the screen's own, and counts as one word. The label that opens an item of a list (a key, a
// control or a setting's name, then a colon) is a fixed layout, not punctuation.
import type { Piece, UsingDoc } from "./read";

/** The longest sentence the style allows, in words. */
export const LONGEST = 40;

const PRIVATE = ["carried", "held", "shipped", "mended"];

/** A place that breaks the style: the sentence, and what is wrong with it. */
export interface Slip {
  rule: string;
  sentence: string;
}

/** The prose of some pieces: code, keys and controls each stand as one word of no marks. */
function prose(pieces: Piece[]): string {
  return pieces
    .map((piece) =>
      piece.kind === "text"
        ? piece.text
        : piece.kind === "link"
          ? piece.text.replace(/[;:·→←]/g, "")
          : piece.kind === "code"
            ? "code"
            : piece.kind === "key"
              ? "key"
              : "Control",
    )
    .join("");
}

/** An item of a list without the label that opens it: `key: …`, `Control: …`, `Theme: …`. */
function unlabelled(item: string): string {
  const colon = item.indexOf(": ");
  if (colon < 0) return item;
  const label = item.slice(0, colon);
  if (/[.?!;]/.test(label) || label.trim().split(/\s+/).length > 10) return item;
  return item.slice(colon + 2);
}

/** The sentences of a text. */
const sentences = (text: string) =>
  text
    .split(/(?<=[.?!])\s+/)
    .map((one) => one.trim())
    .filter((one) => one !== "");

/** What is wrong with one sentence. */
function slipsOf(sentence: string): string[] {
  const found: string[] = [];
  // What stands in brackets is read apart: a semicolon there parts the items of a list.
  const outside = sentence.replace(/\([^()]*\)/g, "()");
  if (outside.includes(";")) found.push("a semicolon between clauses");
  if ((outside.match(/:(?=\s|$)/g) ?? []).length > 1) found.push("a second colon");
  const words = sentence.split(/\s+/).filter((word) => /[\p{L}\p{N}]/u.test(word)).length;
  if (words > LONGEST) found.push(`a sentence of ${words} words`);
  if (/\s·\s/.test(sentence)) found.push("a raised dot");
  if (/[→←]/.test(sentence)) found.push("an arrow");
  for (const word of PRIVATE) {
    if (new RegExp(`\\b${word}\\b`, "i").test(sentence)) found.push(`the word "${word}"`);
  }
  return found;
}

/** Every place of a page that breaks the house style. */
export function slips(doc: UsingDoc): Slip[] {
  const texts: string[] = [doc.line];
  for (const block of doc.blocks) {
    if (block.kind === "paragraph") texts.push(prose(block.pieces));
    else if (block.kind === "list")
      texts.push(...block.items.map((item) => unlabelled(prose(item))));
    else if (block.kind === "picture") texts.push(block.words);
    else texts.push(block.text);
  }
  return slipsIn(texts);
}

/**
 * Every place of some texts that breaks the house style: each text a paragraph, an item or a
 * heading, already read as prose. The release notes are checked by this (#386, point 3).
 */
export function slipsIn(texts: string[]): Slip[] {
  return texts.flatMap((text) =>
    sentences(text).flatMap((sentence) => slipsOf(sentence).map((rule) => ({ rule, sentence }))),
  );
}

/** An item without the label that opens it, as `slips` reads an item of a page's list. */
export const withoutLabel = unlabelled;
