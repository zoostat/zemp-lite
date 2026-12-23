// The Paper place, in what it knows without a screen (release 0.3, step 12): which files of a
// project are papers, where a new paper is made and what it is called, what a new paper
// holds, what the place shows, and the words of the fetching of Typst.
import type { Progress, Why } from "./fetching";
import { share } from "./fetching";
import type { Figure, Heading, Said } from "./messages";

/** The folder a new paper is made in (the owner's answer to question 3 of release 0.3). */
export const PAPERS = "paper";

/** Whether a file of this path is a paper: a Typst source, anywhere in the project. */
export const isPaper = (path: string): boolean => /\.typ$/i.test(path);

interface Node {
  kind: "file" | "folder";
  path: string;
  children?: Node[];
}

/**
 * The papers of a project, each by its path: those of the folder `paper` first, then every
 * other Typst source (a table a script exported is one, and opens as a paper does), each
 * group in the order of its paths. The app's own folders hold none.
 */
export function papersOf(tree: readonly Node[]): string[] {
  const found: string[] = [];
  const walk = (nodes: readonly Node[]) => {
    for (const node of nodes) {
      if (node.kind === "folder") walk(node.children ?? []);
      else if (isPaper(node.path) && !/^\.(zemp|zeff)\//.test(node.path)) found.push(node.path);
    }
  };
  walk(tree);
  const own = (path: string) => path.startsWith(`${PAPERS}/`);
  const ordered = (paths: string[]) => paths.sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
  return [...ordered(found.filter(own)), ...ordered(found.filter((path) => !own(path)))];
}

/**
 * The name a new paper is offered: `paper` for the first of the folder, then `paper-2`,
 * `paper-3`, the first that no file of the folder has, capitals apart.
 */
export function offeredName(papers: readonly string[]): string {
  const taken = new Set(papers.map((path) => path.toLowerCase()));
  for (let count = 1; ; count += 1) {
    const name = count === 1 ? "paper" : `paper-${count}`;
    if (!taken.has(`${PAPERS}/${name}.typ`)) return name;
  }
}

/** The file's name a typed name gives: `.typ` after it where it lacks it. */
export function fileNamed(typed: string): string {
  const name = typed.trim();
  return name === "" || isPaper(name) ? name : `${name}.typ`;
}

/**
 * The line that names the face of a paper's mathematics (`paper/fonts/SOURCE.md`): what a
 * paper with no settings file is told to begin with, where Typst warns of its mathematics.
 * A paper with a settings file has it from the Article template (`template.ts`).
 */
export const MATHEMATICS = '#show math.equation: set text(font: "Libertinus Math")';

/** What the middle of the place shows. */
export type Shown =
  /** No paper is open: what Paper is, the papers of the project, and New paper. */
  | { kind: "none"; papers: string[] }
  /** A paper is open and its text is being read. */
  | { kind: "reading"; path: string }
  /** A paper is open: its source in the editor. */
  | { kind: "paper"; path: string };

/**
 * What the place shows: the paper it has open where that file is still in the project, and
 * otherwise what it shows with none.
 */
export function shownOf(
  open: string | null,
  papers: readonly string[],
  loaded: (path: string) => boolean,
): Shown {
  if (open === null || !papers.includes(open)) return { kind: "none", papers: [...papers] };
  return loaded(open) ? { kind: "paper", path: open } : { kind: "reading", path: open };
}

/** A count of bytes as megabytes with one decimal, as the fetching says it: `6.9 MB`. */
export const megabytes = (bytes: number): string => `${(bytes / 1_000_000).toFixed(1)} MB`;

/** Where the module of the page stands. */
export type Fetching =
  | { state: "waiting" }
  | { state: "fetching"; progress: Progress | null }
  | { state: "starting" }
  | { state: "ready"; typst: string }
  /**
   * The fetching failed. `why` is what the pane tells a reader, and `message` the particulars
   * it keeps for whoever asks for them; with no `why` (Typst came and could not be started)
   * the message is what the pane says.
   */
  | { state: "failed"; message: string; why?: Why };

/**
 * What the page's pane says of Typst: before it is fetched, while it comes, once it is here,
 * and where it could not be fetched. `travels` is the bytes that travel, as the build says
 * them; `null` where it does not. `lasting` is whether the browser keeps projects after the
 * page is loaded again: a reader told to load it again is told so, or to export first.
 */
export function fetchingWords(fetching: Fetching, travels: number | null, lasting = true): string {
  const size = travels === null ? "" : `, ${megabytes(travels)}`;
  switch (fetching.state) {
    case "waiting":
      return `Typst sets the page. It is fetched the first time a paper is opened${size}, and this browser keeps it afterwards.`;
    case "fetching": {
      if (fetching.progress?.again === true) {
        return "The server did not send Typst just now. Asking again, for up to half a minute.";
      }
      const done = fetching.progress === null ? 0 : share(fetching.progress);
      return `Fetching Typst${size}: ${done}%. This browser keeps it afterwards.`;
    }
    case "starting":
      return "Starting Typst, which this browser already has.";
    case "ready":
      return `Typst ${fetching.typst} is ready.`;
    case "failed":
      if (fetching.why === undefined) return `Typst could not be fetched: ${fetching.message}`;
      if (fetching.why !== "updated") return FAILED[fetching.why];
      return `${FAILED.updated} ${lasting ? UPDATED_KEPT : UPDATED_NOT_KEPT}`;
  }
}

/**
 * What the line at the window's foot says of Typst while Paper is shown (release 0.4.1, step
 * 14; open decision #403, point 5): its version and how long the last setting took, or in a
 * few words how its fetching stands. The whole sentence of a fetching is the page's pane's
 * (`fetchingWords`). `ms` is the time of the last setting, `null` before the first.
 */
export function typstWords(fetching: Fetching, ms: number | null, busy: boolean): string {
  switch (fetching.state) {
    case "waiting":
      return "Typst not fetched yet";
    case "fetching":
      return fetching.progress?.again === true
        ? "Asking for Typst again"
        : `Fetching Typst: ${fetching.progress === null ? 0 : share(fetching.progress)}%`;
    case "starting":
      return "Starting Typst";
    case "failed":
      return "Typst could not be fetched";
    case "ready":
      return ms === null
        ? `Typst ${fetching.typst} · setting the paper…`
        : `Typst ${fetching.typst} · set in ${Math.max(1, Math.round(ms))} ms${busy ? " · setting again…" : ""}`;
  }
}

/**
 * Why Typst did not come, in plain words (release 0.4, step 24a): what happened and what to
 * do, with no status of the host in the sentence. The particulars are `particularsOf`.
 */
const FAILED: Record<Why, string> = {
  "not-yet": "Typst could not be fetched just now. Try again in a minute.",
  updated:
    "Zemp Lite was updated while this window was open, and the server no longer has this window's Typst.",
  refused: "Typst could not be fetched. Try again.",
  "no-answer":
    "Typst could not be fetched, because nothing answered. Check the network, then try again.",
  stopped: "Typst stopped arriving before all of it had come. Try again.",
  wrong: "Typst could not be fetched: what came was not the file of this version. Try again.",
};

/** What follows where the page is to be loaded again: in a browser that keeps projects, and in one that does not. */
const UPDATED_KEPT =
  "Load the page again to use the new version. Your work is kept in this browser.";
const UPDATED_NOT_KEPT =
  "This browser keeps a project only until the page is loaded again. Export the project first, then load the page again.";

/**
 * What mends a failed fetching: the page loaded again, where the browser keeps a newer
 * release than this window's; asking again, otherwise.
 */
export function mendOf(fetching: Fetching): "load-again" | "try-again" | null {
  if (fetching.state !== "failed") return null;
  return fetching.why === "updated" ? "load-again" : "try-again";
}

/**
 * The particulars of a failed fetching, kept out of the sentence: the file, and what the
 * server answered. `null` where the sentence itself is all there is to say.
 */
export function particularsOf(fetching: Fetching): string | null {
  return fetching.state === "failed" && fetching.why !== undefined ? fetching.message : null;
}

/** What Typst says of a formula set with no face for mathematics among the paper's fonts. */
const NO_MATHEMATICS = "current font is not designed for math";

/**
 * What Typst said, as the app shows it at a line: Typst's own message, its hints after it,
 * and, for a formula set without the face of its mathematics, the line the paper is to begin
 * with (Typst names its own face, which Zemp Lite does not carry).
 */
export function wordsOf(said: Pick<Said, "message" | "hints">): string {
  const hints = said.hints.map((hint) => ` (${hint})`).join("");
  const more =
    said.message === NO_MATHEMATICS ? `. Begin the paper with the line: ${MATHEMATICS}` : "";
  return `${said.message}${hints}${more}`;
}

/** One thing Typst said, placed for the page's pane and for the editor. */
export interface Told {
  severity: "error" | "warning";
  /** The line of the paper's own source it stands at, from 1; `null` where it is of another file, or of none. */
  line: number | null;
  /** Where it is, in words, before the message: `line 3`, or another file's path and line. */
  where: string;
  text: string;
  /**
   * Where it is gone to, where it is of the paper's other file (its settings while its
   * writing is shown, or its writing while its settings are) and at a line of it.
   */
  go?: { file: string; line: number };
  /**
   * Where it is of a name the paper cites or refers to that is not there (step 21): the
   * name, and the nearest name there is, or `null` where none is near.
   */
  mend?: { was: string; now: string | null };
}

/**
 * What Typst said of a setting, each thing placed: at its line of the paper's own source, or
 * named by its file where it is of another (a table the paper includes). Things said twice of
 * one place are said once. `main` is the file shown as the source; `others`, the paper's
 * other files where it has them (its writing, its settings, its file of references), whose
 * lines can be gone to.
 */
export function toldOf(
  said: readonly Said[],
  main: string,
  others: string | readonly (string | null)[] | null = null,
): Told[] {
  const reached = typeof others === "string" ? [others] : (others ?? []);
  const seen = new Set<string>();
  const told: Told[] = [];
  for (const one of said) {
    const own = one.file === main;
    const where =
      one.file === null
        ? ""
        : own
          ? one.line === null
            ? ""
            : `line ${one.line}`
          : one.line === null
            ? one.file
            : `${one.file}, line ${one.line}`;
    const text = wordsOf(one);
    const key = `${one.severity}|${where}|${text}`;
    if (seen.has(key)) continue;
    seen.add(key);
    told.push({
      severity: one.severity,
      line: own ? one.line : null,
      where,
      text,
      ...(one.file !== null && one.file !== main && reached.includes(one.file) && one.line !== null
        ? { go: { file: one.file, line: one.line } }
        : {}),
      ...(one.mend === undefined ? {} : { mend: one.mend }),
    });
  }
  return told;
}

/**
 * What the page's bar says while a change is tried on the pages (release 0.4.1, step 16a;
 * open decision #437, point 8): the page the change stands on, counted from 1, and that it is
 * not written; or why it cannot be tried, with the script to run where the change needs a
 * file that a script of the project writes.
 */
export function triedWords(
  trial: {
    ok: boolean;
    areas: readonly { page: number }[];
    said: readonly Pick<Said, "severity" | "message" | "hints">[];
    absent: readonly string[];
  },
  writers: readonly { script: string; files: readonly string[] }[] = [],
): string {
  if (trial.ok) {
    const on = trial.areas.map((area) => area.page + 1);
    if (on.length === 0) return "Tried, not yet written";
    const first = Math.min(...on);
    const last = Math.max(...on);
    return first === last
      ? `Tried on page ${first}, not yet written`
      : `Tried on pages ${first} to ${last}, not yet written`;
  }
  const file = trial.absent[0];
  if (file !== undefined) {
    const writer = writers.find((one) => one.files.includes(file));
    return writer === undefined
      ? `This cannot be tried. The project has no file ${file}.`
      : `This cannot be tried yet. Run ${writer.script} to make ${file}.`;
  }
  const error = trial.said.find((one) => one.severity === "error");
  return error === undefined
    ? "Typst cannot set this, so it is not tried"
    : `Typst cannot set this, so it is not tried: ${wordsOf(error)}`;
}

/** The count of pages, in words: `1 page`, `3 pages`. */
export const pagesWords = (count: number): string => `${count} page${count === 1 ? "" : "s"}`;

/**
 * What the page's pane says above the pages: that the pages are of the text as it stands,
 * with what Typst warns of; or that Typst refuses the text, and what is shown meanwhile.
 */
export function standingWords(ok: boolean, pages: number, told: readonly Told[]): string {
  const errors = told.filter((one) => one.severity === "error").length;
  const warnings = told.length - errors;
  const counted = (count: number, word: string) => `${count} ${word}${count === 1 ? "" : "s"}`;
  if (ok) return warnings === 0 ? "" : `Typst set the paper, with ${counted(warnings, "warning")}.`;
  const refused = `Typst refuses the text as it stands (${counted(Math.max(errors, 1), "error")}).`;
  return pages === 0
    ? `${refused} There is no page yet.`
    : `${refused} The ${pages === 1 ? "page is" : "pages are"} of the text as it last set, not of the present text.`;
}

/**
 * The line of a paper's own source, from 1, that names another file of the project (a table
 * it includes, a figure it places), so that what came from that file can be gone to in the
 * paper itself; `null` where no line names it. A name is read as Typst reads it: from the
 * paper's own folder, or from the project's top where it begins with `/`.
 */
export function lineNaming(text: string, main: string, file: string): number | null {
  const folder = main.split("/").slice(0, -1);
  const lines = text.split("\n");
  for (const [index, line] of lines.entries()) {
    for (const quoted of line.matchAll(/"([^"\n]+)"/g)) {
      const named = quoted[1] as string;
      const parts = named.startsWith("/") ? [] : [...folder];
      for (const part of named.replace(/^\//, "").split("/")) {
        if (part === "..") parts.pop();
        else if (part !== "." && part !== "") parts.push(part);
      }
      if (parts.join("/") === file) return index + 1;
    }
  }
  return null;
}

/**
 * A row of the Outline: a heading of the paper, or one of its tables and figures (release
 * 0.3.1, step 10; open decision #245), with where it is gone to.
 */
export interface OutlineRow {
  /** A heading's level; a table or a figure stands one level under the heading it follows. */
  level: number;
  /** A heading's words; for a table or a figure its name, as "Table 1". */
  text: string;
  /** For a table or a figure: which it is, and its caption where it has one. */
  figure?: { kind: "table" | "figure"; caption: string | null };
  /**
   * The line of the paper's own source it is gone to, from 1: its own, or for a heading of a
   * file the paper includes, the line that names that file; `null` where neither is known.
   */
  line: number | null;
  /** The file it is written in where that is not the paper itself. */
  from: string | null;
  /** Where it stands on the pages: the page from 0, and points from the page's top. */
  page: number;
  y: number;
}

/** The name of a table or a figure, as the page numbers it: "Table 1", "Figure 2", "Figure". */
export function figureName(figure: Pick<Figure, "kind" | "supplement" | "number">): string {
  const word =
    figure.supplement.trim() !== ""
      ? figure.supplement.trim()
      : figure.kind === "table"
        ? "Table"
        : "Figure";
  return figure.number === null ? word : `${word} ${figure.number}`;
}

/**
 * The rows of the Outline: the paper's headings, and its tables and figures, in the order
 * they stand on the pages, each with where it is gone to.
 */
export function outlineOf(
  headings: readonly Heading[],
  main: string,
  text: string,
  figures: readonly Figure[] = [],
): OutlineRow[] {
  const placed = (one: Heading | Figure) => {
    const own = one.file === main;
    return {
      line: own ? one.line : one.file === null ? null : lineNaming(text, main, one.file),
      from: own ? null : one.file,
      page: one.page,
      y: one.y,
    };
  };
  const rows: OutlineRow[] = headings.map((one) => ({
    level: one.level,
    text: one.text,
    ...placed(one),
  }));
  for (const one of figures) {
    // Where it stands among the rows: after the last that is above it on the pages.
    let at = 0;
    while (
      at < rows.length &&
      ((rows[at] as OutlineRow).page < one.page ||
        ((rows[at] as OutlineRow).page === one.page && (rows[at] as OutlineRow).y <= one.y))
    ) {
      at += 1;
    }
    // One level under the heading it follows, or at the first level where it follows none.
    const above = rows
      .slice(0, at)
      .reverse()
      .find((row) => row.figure === undefined);
    rows.splice(at, 0, {
      level: above === undefined ? 1 : above.level + 1,
      text: figureName(one),
      figure: { kind: one.kind === "table" ? "table" : "figure", caption: one.caption },
      ...placed(one),
    });
  }
  return rows;
}

/**
 * The row the cursor is under, by its place among the rows: the last heading written at or
 * above the cursor's line; `null` where the cursor is above them all, or its line is not known.
 */
export function rowAt(rows: readonly OutlineRow[], line: number | null): number | null {
  if (line === null) return null;
  let found: number | null = null;
  rows.forEach((row, index) => {
    if (row.line !== null && row.line <= line) found = index;
  });
  return found;
}
