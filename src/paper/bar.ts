// The bar over a paper's source (release 0.4, step 22; open decision #303): what it counts
// of the paper, what it says of Typst's problems, and what **Insert ▾** writes. Insert is the
// one control of Zemp Lite that writes text for the reader: a paper's text, never a Zeff
// statement (#303, amending section 5's rule for Paper alone). What it writes is an ordinary
// edit, which ⌘Z takes back.

import { exportsAt } from "./exports";
import type { Figure } from "./messages";

// ---------------------------------------------------------------------------------------
// The length of the paper

/** Names of calls whose content is no part of the paper's length: a table and a grid. */
const UNCOUNTED = new Set(["table", "grid"]);
/** Keywords that begin a statement of code, which runs to the end of its line. */
const STATEMENTS = new Set([
  "let",
  "set",
  "show",
  "import",
  "include",
  "if",
  "else",
  "for",
  "while",
  "return",
  "context",
  "break",
  "continue",
]);
/** Statements whose content is shown where it stands; the others define it for later. */
const SHOWING = new Set(["if", "else", "for", "while", "context"]);
const IDENT_START = /[\p{L}_]/u;
const IDENT = /[\p{L}\p{N}_-]/u;
const NAME = /^[\p{L}\p{N}_][\p{L}\p{N}_\-.:]*/u;
/** A word: letters and figures, with an apostrophe, a hyphen, a full stop or a comma inside it. */
const WORD = /[\p{L}\p{N}]+(?:['’.,-][\p{L}\p{N}]+)*/gu;

/**
 * The words of a paper's writing that a reader reads: its headings, its paragraphs, its
 * captions and its footnotes, as Typst's markup holds them. Not counted: comments, code (what
 * `#` begins, but for the text in its square brackets), equations, raw text, labels, and the
 * cells of a table written in the paper. A citation or a cross-reference (`@mincer1974`) is
 * one word, as it stands in its sentence. The words are counted from the source, by its shape,
 * not from the page Typst sets.
 */
export function wordsOf(text: string): number {
  return (readOf(text).match(WORD) ?? []).length;
}

/** The text of the writing that is read, each piece apart from the next by a space. */
export function readOf(text: string): string {
  const out: string[] = [];
  let at = 0;
  const length = text.length;
  const put = (piece: string, counted: boolean) => {
    if (counted) out.push(piece);
  };
  const lineEnd = (from: number) => {
    const end = text.indexOf("\n", from);
    return end === -1 ? length : end;
  };
  /** Past a comment at `at`, where one begins there; whether one did. */
  const comment = (): boolean => {
    if (text.startsWith("//", at)) {
      at = lineEnd(at);
      return true;
    }
    if (text.startsWith("/*", at)) {
      let depth = 0;
      while (at < length) {
        if (text.startsWith("/*", at)) {
          depth += 1;
          at += 2;
        } else if (text.startsWith("*/", at)) {
          depth -= 1;
          at += 2;
          if (depth === 0) break;
        } else at += 1;
      }
      return true;
    }
    return false;
  };
  /** Past a formula that begins at `at` with `$`. */
  const math = () => {
    at += 1;
    while (at < length && text[at] !== "$") at += text[at] === "\\" ? 2 : 1;
    at += 1;
  };
  /** Past a text in quotes that begins at `at`. */
  const string = () => {
    at += 1;
    while (at < length && text[at] !== '"') at += text[at] === "\\" ? 2 : 1;
    at += 1;
  };
  /** Past raw text that begins at `at` with one backtick or three or more. */
  const raw = () => {
    let ticks = 0;
    while (text[at + ticks] === "`") ticks += 1;
    if (ticks === 2) {
      at += 2;
      return;
    }
    const fence = "`".repeat(ticks);
    const end = text.indexOf(fence, at + ticks);
    at = end === -1 ? length : end + ticks;
  };

  /**
   * Markup, to its end or, inside square brackets, to the bracket that closes it. `counted`:
   * whether its words are the paper's.
   */
  const markup = (counted: boolean, inside: boolean) => {
    let depth = 0;
    // Content in square brackets is apart from what stands around it.
    if (inside) put(" ", true);
    while (at < length) {
      const character = text[at] as string;
      if (inside && character === "]") {
        if (depth === 0) {
          at += 1;
          put(" ", true);
          return;
        }
        depth -= 1;
      } else if (inside && character === "[") depth += 1;
      if (comment()) continue;
      if (character === "\\") {
        put(" ", true);
        at += 2;
        continue;
      }
      if (character === "`") {
        put(" ", true);
        raw();
        continue;
      }
      if (character === "$") {
        put(" ", true);
        math();
        continue;
      }
      if (character === "<") {
        const name = NAME.exec(text.slice(at + 1));
        if (name !== null && text[at + 1 + name[0].length] === ">") {
          put(" ", true);
          at += name[0].length + 2;
          continue;
        }
      }
      if (character === "@" && !IDENT.test(text[at - 1] ?? " ")) {
        const name = NAME.exec(text.slice(at + 1));
        if (name !== null) {
          // A name does not end with a full stop or a colon: they end the sentence.
          const taken = name[0].replace(/[.:]+$/, "");
          put(" ref ", counted);
          at += taken.length + 1;
          continue;
        }
      }
      if (character === "#" && /[\p{L}_([{]/u.test(text[at + 1] ?? "")) {
        put(" ", true);
        at += 1;
        expression(counted);
        put(" ", true);
        continue;
      }
      put(character, counted);
      at += 1;
    }
  };

  /** An identifier at `at`, read and passed. */
  const identifier = (): string => {
    const from = at;
    while (at < length && IDENT.test(text[at] as string)) at += 1;
    return text.slice(from, at);
  };

  /**
   * Code to the bracket that closes it (`)` or `}`), or to the end of its line where `closer`
   * is a line's end. Square brackets in it hold markup, counted where `counted` is and they
   * are no table's.
   */
  const code = (counted: boolean, closer: ")" | "}" | "\n") => {
    let last = "";
    while (at < length) {
      const character = text[at] as string;
      if (character === closer) {
        if (closer !== "\n") at += 1;
        return;
      }
      if (comment()) continue;
      if (character === '"') string();
      else if (character === "$") math();
      else if (character === "(" || character === "{") {
        at += 1;
        code(counted && !UNCOUNTED.has(last), character === "(" ? ")" : "}");
      } else if (character === "[") {
        at += 1;
        markup(counted && !UNCOUNTED.has(last), true);
      } else if (character === ")" || character === "}") {
        // A bracket that closes what it did not open: left for the caller.
        return;
      } else if (IDENT_START.test(character)) {
        last = identifier();
        continue;
      } else at += 1;
      if (!/\s/.test(character)) last = character === "." ? last : "";
    }
  };

  /** The code an `#` begins in markup: a call with its arguments and content, or a statement. */
  const expression = (counted: boolean) => {
    const character = text[at] as string;
    if (character === "(") {
      at += 1;
      code(counted, ")");
      return;
    }
    if (character === "{") {
      at += 1;
      code(counted, "}");
      return;
    }
    if (character === "[") {
      at += 1;
      markup(counted, true);
      return;
    }
    const name = identifier();
    if (STATEMENTS.has(name)) {
      code(counted && SHOWING.has(name), "\n");
      return;
    }
    // A name, its fields, and its arguments and content written close after it.
    let callee = name;
    for (;;) {
      if (text[at] === "." && IDENT_START.test(text[at + 1] ?? "")) {
        at += 1;
        callee = identifier();
      } else if (text[at] === "(") {
        at += 1;
        code(counted && !UNCOUNTED.has(callee), ")");
      } else if (text[at] === "[") {
        at += 1;
        markup(counted && !UNCOUNTED.has(callee), true);
      } else return;
    }
  };

  markup(true, false);
  return out.join("");
}

/** The number as the bar writes it: `1,234`. */
const counted = (count: number) => count.toLocaleString("en-GB");

/**
 * The length of the paper, as the bar says it: "60 words · 1 table · 1 figure". The tables
 * and figures are those Typst numbered as it last set the paper: a figure of tables is a
 * table, and one of any other kind a figure. A count of none is left out.
 */
export function lengthWords(words: number, figures: readonly Pick<Figure, "kind">[]): string {
  const tables = figures.filter((one) => one.kind === "table").length;
  const others = figures.length - tables;
  const some = (count: number, one: string, many: string) =>
    count === 0 && one !== "word" ? [] : [`${counted(count)} ${count === 1 ? one : many}`];
  return [
    ...some(words, "word", "words"),
    ...some(tables, "table", "tables"),
    ...some(others, "figure", "figures"),
  ].join(" · ");
}

/** What the bar says of Typst's problems: "No problems", "1 problem", "3 problems". */
export function problemsWords(count: number): string {
  return count === 0 ? "No problems" : `${counted(count)} ${count === 1 ? "problem" : "problems"}`;
}

/**
 * Which problem the bar's button goes to next, of those that have a place: the first after
 * the line the cursor is on, and after the last the first again. `null` where none has one.
 */
export function nextProblem(
  lines: readonly (number | null)[],
  cursor: number | null,
): number | null {
  const placed = lines
    .map((line, index) => ({ line, index }))
    .filter((one): one is { line: number; index: number } => one.line !== null);
  if (placed.length === 0) return null;
  const after = placed.find((one) => cursor === null || one.line > cursor);
  return (after ?? placed[0])?.index ?? null;
}

// ---------------------------------------------------------------------------------------
// What Insert offers and writes

/** A table or a figure a script of the project exports, which Insert offers. */
export interface Offer {
  /** The file, by its path in the project. */
  path: string;
  /** The script that writes it, and the line of its `export`, from 1. */
  script: string;
  line: number;
  kind: "table" | "figure";
}

/** A file a paper sets as a table (Typst that a script exported), or as a figure. */
const TABLE = /\.typ$/i;
const FIGURE = /\.(svg|png|jpe?g|gif|webp|pdf)$/i;

/**
 * The tables and figures the project's scripts export, each with its script and the line of
 * its `export`, in the order of the scripts' paths and then of their lines; a file two
 * scripts write is offered with the first. Only a Typst table and a picture are offered.
 */
export function offersOf(scripts: readonly { path: string; text: string }[]): Offer[] {
  const offers: Offer[] = [];
  const sorted = [...scripts].sort((a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0));
  for (const script of sorted) {
    for (const one of exportsAt(script.text)) {
      if (offers.some((offer) => offer.path === one.path)) continue;
      const kind = TABLE.test(one.path) ? "table" : FIGURE.test(one.path) ? "figure" : null;
      if (kind !== null) offers.push({ path: one.path, script: script.path, line: one.line, kind });
    }
  }
  return offers;
}

/** The path of a file of the project as a paper names it: from the paper's own folder. */
export function fromPaper(paper: string, file: string): string {
  const here = paper.split("/").slice(0, -1);
  const there = file.split("/");
  let shared = 0;
  while (shared < here.length && shared < there.length - 1 && here[shared] === there[shared]) {
    shared += 1;
  }
  return [...here.slice(shared).map(() => ".."), ...there.slice(shared)].join("/");
}

/**
 * A label for a table or a figure of a file, as #124 writes them: `tbl-returns`,
 * `fig-schooling`, from the file's name; `-2`, `-3` after it where the paper has one so named.
 */
export function labelFor(file: string, kind: Offer["kind"], taken: readonly string[]): string {
  const name = (file.split("/").pop() ?? file).replace(/\.[^.]*$/, "");
  const stem =
    name
      .toLowerCase()
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || "1";
  const base = `${kind === "table" ? "tbl" : "fig"}-${stem}`;
  if (!taken.includes(base)) return base;
  let count = 2;
  while (taken.includes(`${base}-${count}`)) count += 1;
  return `${base}-${count}`;
}

/**
 * A piece Insert writes: its text, where the cursor (or the part to type over) stands in it
 * once it is written, and whether it is a block of its own (a heading, a table, a figure, an
 * equation), set apart from the text around it by blank lines, or written at the cursor (a
 * footnote, a citation, a cross-reference).
 */
export interface Piece {
  text: string;
  select: { from: number; to: number };
  block: boolean;
}

const piece = (before: string, chosen: string, after: string, block: boolean): Piece => ({
  text: `${before}${chosen}${after}`,
  select: { from: before.length, to: before.length + chosen.length },
  block,
});

/** A heading, its words chosen to be typed over. */
export const heading = (): Piece => piece("= ", "Heading", "", true);

/** A table a script exports, included in a figure of tables with its label; the cursor in its caption. */
export function tableOf(paper: string, file: string, taken: readonly string[]): Piece {
  return piece(
    `#figure(\n  kind: table,\n  include "${fromPaper(paper, file)}",\n  caption: [`,
    "",
    `],\n) <${labelFor(file, "table", taken)}>`,
    true,
  );
}

/** A figure a script exports, drawn in a figure with its label; the cursor in its caption. */
export function figureOf(paper: string, file: string, taken: readonly string[]): Piece {
  return piece(
    `#figure(\n  image("${fromPaper(paper, file)}", width: 80%),\n  caption: [`,
    "",
    `],\n) <${labelFor(file, "figure", taken)}>`,
    true,
  );
}

/** An equation set apart, the cursor inside it. */
export const equation = (): Piece => piece("$ ", "", " $", true);

/** A footnote at the cursor, the cursor inside it. */
export const footnote = (): Piece => piece("#footnote[", "", "]", false);

/** A citation of an entry, or a cross-reference to a label, at the cursor. */
export const reference = (name: string): Piece => piece(`@${name}`, "", "", false);

/** A change to a text: what is written in place of `from` to `to`, and what is chosen after. */
export interface Written {
  from: number;
  to: number;
  insert: string;
  /** The choice once it is written (the cursor where the two are one), and the part written. */
  anchor: number;
  head: number;
  written: { from: number; to: number };
}

/**
 * Where a piece is written in a text whose cursor (or choice) is `from` to `to`. A piece at
 * the cursor takes the place of what is chosen, with a space before a citation that would
 * otherwise join the word before it. A block goes on the cursor's line where that is blank,
 * and otherwise after the paragraph (or the block) the cursor is in; a blank line stands
 * between it and the text before and after it.
 */
export function written(text: string, from: number, to: number, one: Piece): Written {
  if (!one.block) {
    const joins = one.text.startsWith("@") && /[\p{L}\p{N}_]/u.test(text[from - 1] ?? " ");
    const insert = `${joins ? " " : ""}${one.text}`;
    const start = from + (joins ? 1 : 0);
    return {
      from,
      to,
      insert,
      anchor: start + one.select.from,
      head: start + one.select.to,
      written: { from: start, to: start + one.text.length },
    };
  }
  const lines = text.split("\n");
  const starts: number[] = [];
  let sum = 0;
  for (const line of lines) {
    starts.push(sum);
    sum += line.length + 1;
  }
  const blank = (index: number) => index < lines.length && (lines[index] ?? "").trim() === "";
  const filled = (index: number) => index >= 0 && index < lines.length && !blank(index);
  let line = 0;
  while (line + 1 < starts.length && (starts[line + 1] as number) <= from) line += 1;
  const endOf = (index: number) => (starts[index] as number) + (lines[index] as string).length;
  let place: number;
  let replaced: number;
  let before: string;
  let after: string;
  if (blank(line)) {
    // On the blank line, with a blank line between it and the text above and below.
    place = starts[line] as number;
    replaced = endOf(line);
    before = filled(line - 1) ? "\n" : "";
    after = filled(line + 1) ? "\n" : "";
  } else {
    // After the paragraph the cursor is in, a blank line between.
    let last = line;
    while (filled(last + 1)) last += 1;
    place = endOf(last);
    replaced = place;
    before = "\n\n";
    after = "";
  }
  const start = place + before.length;
  return {
    from: place,
    to: replaced,
    insert: `${before}${one.text}${after}`,
    anchor: start + one.select.from,
    head: start + one.select.to,
    written: { from: start, to: start + one.text.length },
  };
}
