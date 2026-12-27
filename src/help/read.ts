// A help page as Help sets it (release 0.2.1, step 10a; the owner's choice of 22 November
// 2026, a formatted page). Until release 0.5 the engine's print was read here into its parts.
// From step 11 of that release nothing cuts a page's text apart: the engine gives a page as
// its parts (open decision #388), and `parts.ts` and `methods.ts` set it from them. What is
// left here is the page as Help draws it (a function or a code with its sections, each of
// blocks) and the reading of one line of prose into its pieces: the code it sets between
// backticks, the functions and codes it names, a reference's titles.
//
// Nothing is written here: every part keeps the engine's own characters.

import type { Stop } from "./history";

/** A page, as Help draws it. */
export interface HelpDoc {
  /** The functions of the page, or the one code: each with its sections. */
  entries: Entry[];
  /**
   * Lines the page says outside any function: a function that arrives with a later release
   * has one line and no page, and the engine's sentence for a name it has not is one too.
   */
  notes: Note[];
}

/** A line the engine says beside a page, or in the place of one. */
export interface Note {
  text: string;
  /** Its place in the page, counted from 0: what the page's parts are told apart by. */
  line: number;
}

/** A function of the page, or a code. */
export interface Entry {
  /** `reg`, or `W1001`. */
  name: string;
  /**
   * What the function is called on, where its first line says so: `of a frame` in
   * `summary of a frame: …`, the page of one function of a name that has two (Zeff
   * 0.10.0); `null` on every other page.
   */
  of: string | null;
  /** What it does, as the first line says after the colon. */
  does: string;
  /** Its facts: package, tier, since, edition, accuracy. */
  facts: string[];
  /** Its place in the page, counted from 0. */
  line: number;
  sections: Section[];
  /** What the page says after the function's sections: another function of the name to come. */
  notes: Note[];
}

export interface Section {
  /** What the section is known by, in capitals: `USAGE`, `SEE ALSO`. */
  heading: string;
  /** Its heading as the page shows it: `Usage`, `See also`. */
  title: string;
  /** Its place in the page, counted from 0: where the pane On this page goes to. */
  line: number;
  blocks: Block[];
}

export type Block =
  | { kind: "usage"; code: string }
  | { kind: "arguments"; rows: Argument[] }
  | { kind: "codes"; rows: CodeRow[] }
  /** The names a result answers to, by group: `Result interface`, then its functions. */
  | { kind: "answers"; groups: { label: string; names: string[] }[] }
  | { kind: "references"; items: string[] }
  | { kind: "names"; names: string[] }
  /**
   * Examples: those of a page's own examples run one after another as one script
   * (`chained`); an example elsewhere on the page (a common mistake) runs after all of them.
   */
  | { kind: "example"; examples: PageExample[]; chained: boolean }
  | { kind: "paragraph"; text: string }
  | { kind: "subheading"; text: string }
  | { kind: "list"; items: string[] }
  | { kind: "table"; head: string[]; rows: string[][] }
  /** The functions a method uses or a page of the language names (release 0.4, step 4). */
  | { kind: "uses"; rows: Use[] }
  /** Pages of Help by their titles: the methods a method's page sends one on to. */
  | { kind: "links"; items: { label: string; to: Stop }[] };

/** One example of a page. */
export interface PageExample {
  /** The line above its statements that says what it shows; `null` where it has none. */
  caption: string | null;
  /** The statements typed, a line each. */
  code: string[];
  /** What the page says they print. */
  kept: string[];
}

/**
 * A function a method uses, or a page of the language names: its name, what it is called on
 * where its name has two functions, its one line, and the options the method uses of it.
 */
export interface Use {
  name: string;
  on: string | null;
  text: string;
  options: { name: string; text: string }[];
}

export interface Argument {
  /** `data`, `fe:`, `...`. */
  name: string;
  /** Its type: `Frame`, `classical | robust | hc2 | hc3`; empty where the page gives none. */
  type: string;
  /** What an option is where the call leaves it out; `null` where the page names none. */
  standing: string | null;
  /** Its description. */
  text: string;
  /** Whether the description is one that several functions share. */
  shared: boolean;
}

export interface CodeRow {
  /** `Note`, or a code: `W1001`, `Z0401`. */
  key: string;
  kind: "note" | "warning" | "error";
  text: string;
}

/** A piece of a line of prose. */
export type Piece =
  /** Words in the page's type. */
  | { kind: "text"; text: string }
  /** Code, which the print sets between backticks. */
  | { kind: "code"; text: string }
  /** A function named as a call, `base()`: its page is `name`'s. */
  | { kind: "call"; text: string; name: string }
  /** A code, `W1001`: it has a page of its own. */
  | { kind: "coded"; text: string }
  /** A title, which a reference sets between asterisks. */
  | { kind: "title"; text: string };

const CALL = /^([a-z_][a-z0-9_.]*)\(\)$/;

/**
 * A line of prose in its pieces. The backticks and, in a reference, the asterisks are the
 * print's marks and are not among the pieces' text; every other character is. A line whose
 * backticks do not pair (Stata's own quotation, `` `x' ``) is given as it is.
 */
export function pieces(text: string, titles = false): Piece[] {
  const parts = text.split("`");
  if (parts.length % 2 === 0) return words(text, titles);
  return parts.flatMap((part, at): Piece[] => {
    if (at % 2 === 0) return words(part, titles);
    const call = CALL.exec(part);
    return [
      call === null
        ? { kind: "code", text: part }
        : { kind: "call", text: part, name: call[1] ?? "" },
    ];
  });
}

/**
 * The name the engine suggests in a sentence that it has no such name ("no function or package
 * is called `lm`. Did you mean `lp`?", a sentence of its own from Zeff 0.11.0): the name after
 * "Did you mean", or `null` where the sentence suggests none.
 */
export function suggested(text: string): string | null {
  return /\b[Dd]id you mean `([^`]+)`\?/.exec(text)?.[1] ?? null;
}

/** Words outside code: the codes among them, and in a reference the titles. */
function words(text: string, titles: boolean): Piece[] {
  const marks = titles ? /\b[WZ]\d{4}\b|\*([^*\s][^*]*?)\*/g : /\b[WZ]\d{4}\b/g;
  const all: Piece[] = [];
  let at = 0;
  for (const found of text.matchAll(marks)) {
    if (found.index > at) all.push({ kind: "text", text: text.slice(at, found.index) });
    all.push(
      found[1] === undefined
        ? { kind: "coded", text: found[0] }
        : { kind: "title", text: found[1] },
    );
    at = found.index + found[0].length;
  }
  if (at < text.length) all.push({ kind: "text", text: text.slice(at) });
  return all;
}

/** A place of a page the outline goes to: a function, where the page has several, or a section. */
export interface OutlineItem {
  /** `Usage`, or `summary, data` for a function of a page that holds several of a name. */
  title: string;
  /** The line of the page it stands on, counted from 0. */
  line: number;
  /** Whether it is a function, over its own sections. */
  entry: boolean;
}

/** The outline of a page: its sections, each function named over its own where there are several. */
export function outlineOf(doc: HelpDoc): OutlineItem[] {
  const several = doc.entries.length > 1;
  return doc.entries.flatMap((entry): OutlineItem[] => [
    ...(several
      ? [
          {
            title: [entry.name, entry.facts[0] ?? ""].filter((part) => part !== "").join(", "),
            line: entry.line,
            entry: true,
          },
        ]
      : []),
    ...entry.sections.map((section) => ({
      title: section.title,
      line: section.line,
      entry: false,
    })),
  ]);
}

/**
 * The names a page gives under See also, in its order and each once (release 0.3.1, step
 * 11b; open decision #245), for the list beside the page; none where the page has no such
 * section, or writes it as prose.
 */
export function seeAlsoOf(doc: HelpDoc): string[] {
  const names = doc.entries.flatMap((entry) =>
    entry.sections
      .filter((section) => section.heading === "SEE ALSO")
      .flatMap((section) =>
        section.blocks.flatMap((block) => (block.kind === "names" ? block.names : [])),
      ),
  );
  return [...new Set(names)];
}
