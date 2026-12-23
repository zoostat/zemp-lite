// Finding a piece of notation by name (release 0.4.1, step 16b; open decision #437, point 3 of
// the revamp): by its meaning (variance), by Typst's word (hat) or, after a backslash, by
// LaTeX's (`\leq`, `\frac`, `\begin`). The find field of the equation's bar, the search of the
// palette and the suggestions under the cursor all find by this.
import { equationAt } from "./equations";
import { FOUND, type Notation } from "./pieces";

/** The word a piece begins with, as Typst writes it: `var` of `op("Var")(X)`, `hat` of `hat(x)`. */
export function typstWord(writes: string): string {
  const named = /^op\("([^"]+)"/.exec(writes) ?? /^([\p{L}.]+)/u.exec(writes);
  return (named?.[1] ?? "").toLowerCase();
}

/** The words of LaTeX a piece is written with there: `\frac` of `\frac{a}{b}`. */
const latexWords = (latex: string): string[] => latex.toLowerCase().match(/\\[a-z]+/g) ?? [];

/**
 * How well a piece answers what was typed: 0 for the word itself, then a word begun, then a
 * later word of the name begun, then the letters anywhere in the name; `null` where it does
 * not answer. After a backslash only LaTeX's words are looked at.
 */
function rank(one: Notation, typed: string): number | null {
  if (typed.startsWith("\\")) {
    const words = latexWords(one.latex);
    if (words[0] === typed) return 0;
    if (words.includes(typed)) return 1;
    return words.some((word) => word.startsWith(typed)) ? 2 : null;
  }
  const name = one.name.toLowerCase();
  const word = typstWord(one.writes);
  if (word === typed || name === typed) return 0;
  if (name.startsWith(typed) || word.startsWith(typed)) return 1;
  if (name.split(/[\s,()'-]+/).some((part) => part.startsWith(typed))) return 2;
  return typed.length > 2 && name.includes(typed) ? 3 : null;
}

/**
 * The pieces that answer what was typed, the nearest first and of two as near the one with
 * the shorter name; no more than `most`. `among` narrows what is looked through (the palette
 * searches its own pieces). Nothing is found for nothing typed.
 */
export function found(typed: string, most: number, among: readonly Notation[] = FOUND): Notation[] {
  const asked = typed.trim().toLowerCase();
  if (asked === "" || asked === "\\") return [];
  const ranked: { rank: number; at: number; one: Notation }[] = [];
  among.forEach((one, at) => {
    const how = rank(one, asked);
    if (how !== null) ranked.push({ rank: how, at, one });
  });
  return ranked
    .sort((a, b) => a.rank - b.rank || a.one.name.length - b.one.name.length || a.at - b.at)
    .slice(0, most)
    .map((entry) => entry.one);
}

/** The letters being typed that may begin a piece: a word of Typst, or a backslash and LaTeX's. */
const TYPED = /\\?[\p{L}][\p{L}.]*$/u;

/**
 * What is being typed before the cursor, inside an equation, that the suggestions answer: two
 * letters at least, or a backslash and a letter (#437, point 4 of the revamp). `null` where
 * there is nothing to suggest for.
 */
export function typedBefore(before: string): string | null {
  const word = TYPED.exec(before.slice(-40))?.[0] ?? null;
  return word !== null && word.length >= 2 ? word : null;
}

/** Whether a stretch of an equation ends inside a text between quotes. */
function quoted(body: string): boolean {
  let open = false;
  for (let at = 0; at < body.length; at += 1) {
    if (body[at] === "\\") at += 1;
    else if (body[at] === '"') open = !open;
  }
  return open;
}

/** What the suggestions offer at a place of a text. */
export interface Suggested {
  /** Where the letters typed begin: what is chosen is written in their place. */
  from: number;
  typed: string;
  rows: Notation[];
}

/** How many pieces the list under the cursor offers at most. */
export const MOST_SUGGESTED = 7;

/**
 * What the list under the cursor offers where the cursor stands (#437, point 4 of the
 * revamp): inside an equation, for two letters typed, or a backslash and a letter, the pieces
 * they may begin. `null` in the text, in words between quotes, in the middle of a word, and
 * where the one piece found is already written whole.
 */
export function suggestedAt(text: string, at: number): Suggested | null {
  const inside = equationAt(text, at);
  if (inside === null) return null;
  const begins = inside.from + 1;
  const typed = typedBefore(text.slice(Math.max(begins, at - 40), at));
  if (typed === null) return null;
  if (/^[\p{L}\p{N}_]/u.test(text.slice(at, at + 1))) return null;
  const from = at - typed.length;
  if (quoted(text.slice(begins, from))) return null;
  const rows = found(typed, MOST_SUGGESTED);
  if (rows.length === 0) return null;
  if (rows.length === 1 && rows[0]?.writes === typed) return null;
  return { from, typed, rows };
}
