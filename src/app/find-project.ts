// Find in project (release 0.4.1, step 9; open decision #399, the finding): every script,
// paper and text file of the project searched for what is typed, as whole words, with case,
// or as a regular expression; the matches grouped by file, each with its line. Nothing is
// replaced: **Replace all** is decided for a later release.
//
// This module is the searching itself, on texts it is given: which files are searched, how
// what is typed is read, and the matches of each line. The window (`FindWindow.svelte`)
// reads the files and draws what is found.
import { own } from "../project/files";

/** The three ways of matching, each on or off; all off, the letters are found as typed, in either case. */
export interface Ways {
  /** Whole words only: `wage` is not found in `wages`. */
  words: boolean;
  /** Capitals told from small letters. */
  cased: boolean;
  /** What is typed is a regular expression. */
  regex: boolean;
}

/** One match: its line, counted from 1, and where on the line it is. */
export interface Match {
  line: number;
  /** Where the match begins on its line, counted from 0, in the line as the file has it. */
  column: number;
  /** The line as it is shown: all of a short line, the part about the match of a long one. */
  shown: string;
  /** Where the match is in `shown`. */
  from: number;
  to: number;
}

/** The matches of one file, in the order of its lines. */
export interface Group {
  path: string;
  matches: Match[];
}

export interface Found {
  groups: Group[];
  /** How many matches there are in all, those not listed among them. */
  count: number;
  /** How many files have a match. */
  files: number;
  /** Whether there are more matches than are listed. */
  more: boolean;
}

/** As many matches as are listed: a search for `e` is not ten thousand rows. */
export const MOST = 500;
/** A file larger than this is not searched: no script, paper or note is. */
export const LARGEST = 1_000_000;
/** As much of a long line as is shown, and as much of it before the match. */
const WIDTH = 160;
const BEFORE = 40;

/**
 * Whether a file is one that is searched: a script, a paper, or a text file, which are the
 * files the app opens to be written in (a paper's settings and references and `zeff.toml`
 * among them). The engine's and Zemp's own folders are not searched, and data is not.
 */
export function searched(path: string): boolean {
  return !own(path) && /\.(zeff|typ|txt|md|ya?ml|bib|toml)$/i.test(path);
}

/** Why an expression cannot be read, said plainly, and the same in every browser. */
export const UNREADABLE =
  "That is not an expression that can be read. A bracket may be left open, or a `*`, `+` or `?` may have nothing before it. To find the letters as they are typed, switch **Regular expression** off.";

const escaped = (typed: string): string => typed.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * What is typed, as the expression each line is searched with; `null` where nothing is typed,
 * and the reason, as a sentence, where an expression cannot be read.
 */
export function reading(typed: string, ways: Ways): RegExp | null | { problem: string } {
  if (typed === "") return null;
  const source = ways.regex ? typed : escaped(typed);
  const flags = ways.cased ? "g" : "gi";
  // Read as Unicode where it can be (`\p{L}` is then a letter); else as the older reading,
  // which lets a sign stand after `\` that Unicode's does not.
  for (const more of ["u", ""]) {
    try {
      return new RegExp(source, flags + more);
    } catch {
      // The next reading is tried.
    }
  }
  return { problem: UNREADABLE };
}

const WORD = /[\p{L}\p{N}_]/u;
/** The letter, figure or `_` that ends at a place of a line, or begins there; `""` where none does. */
function before(line: string, at: number): string {
  if (at <= 0) return "";
  const low = line.charCodeAt(at - 1);
  const pair = low >= 0xdc00 && low <= 0xdfff && at >= 2;
  return line.slice(pair ? at - 2 : at - 1, at);
}
function after(line: string, at: number): string {
  const point = line.codePointAt(at);
  return point === undefined ? "" : String.fromCodePoint(point);
}

/** A match as a whole word: no letter, figure or `_` stands against either end of it. */
function whole(line: string, from: number, to: number): boolean {
  return !WORD.test(before(line, from)) && !WORD.test(after(line, to));
}

/** The line as it is shown for a match: a long line is cut about the match, with `…` where cut. */
function showing(
  line: string,
  from: number,
  to: number,
): { shown: string; from: number; to: number } {
  if (line.length <= WIDTH) return { shown: line, from, to };
  // The match begins near the left of what is shown, so that a narrow window still shows it.
  const start = Math.max(0, from - BEFORE);
  const end = Math.min(line.length, start + WIDTH);
  const head = start > 0 ? "…" : "";
  const tail = end < line.length ? "…" : "";
  return {
    shown: head + line.slice(start, end) + tail,
    from: head.length + from - start,
    to: head.length + Math.min(to, end) - start,
  };
}

/** The lines of a text, whichever way they end. */
export const linesOf = (text: string): string[] => text.split(/\r\n|\r|\n/);

/**
 * The matches of one text, line by line. An expression matches within a line (`^` and `$`
 * are the line's ends); a match of nothing is no match. At most `room` are listed; the count
 * is of them all.
 */
export function matchesIn(
  text: string,
  expression: RegExp,
  ways: Pick<Ways, "words">,
  room: number = MOST,
): { matches: Match[]; count: number } {
  const matches: Match[] = [];
  let count = 0;
  const lines = linesOf(text);
  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index] ?? "";
    expression.lastIndex = 0;
    for (;;) {
      const found = expression.exec(line);
      if (found === null) break;
      const from = found.index;
      const to = from + found[0].length;
      if (to === from) {
        // Nothing matched here: look on from the next place, or the search would not end.
        if (from >= line.length) break;
        expression.lastIndex = from + 1;
        continue;
      }
      if (ways.words && !whole(line, from, to)) {
        // Not a whole word: the next place may begin one.
        expression.lastIndex = from + 1;
        continue;
      }
      count += 1;
      if (matches.length < room) {
        matches.push({ line: index + 1, column: from, ...showing(line, from, to) });
      }
    }
  }
  return { matches, count };
}

/** The files in the order they are listed: by folder and name, as the tree has them, capitals not told apart. */
function inOrder(a: string, b: string): number {
  const one = a.toLowerCase();
  const two = b.toLowerCase();
  return one < two ? -1 : one > two ? 1 : a < b ? -1 : a > b ? 1 : 0;
}

/**
 * Search the texts of a project's files. Only those that are searched are (`searched`), so
 * the caller may pass every file. The matches are grouped by file, the files in the order of
 * their paths; at most `MOST` are listed in all.
 */
export function findIn(
  files: readonly { path: string; text: string }[],
  expression: RegExp,
  ways: Pick<Ways, "words">,
): Found {
  const groups: Group[] = [];
  let count = 0;
  let listed = 0;
  let files_ = 0;
  const each = files.filter((file) => searched(file.path)).sort((a, b) => inOrder(a.path, b.path));
  for (const file of each) {
    const { matches, count: here } = matchesIn(file.text, expression, ways, MOST - listed);
    if (here === 0) continue;
    files_ += 1;
    count += here;
    listed += matches.length;
    if (matches.length > 0) groups.push({ path: file.path, matches });
  }
  return { groups, count, files: files_, more: count > listed };
}

/** What was found, counted in words: "3 matches in 2 files". */
export function counted(found: Found): string {
  if (found.count === 0) return "Nothing found";
  const matches = found.count === 1 ? "1 match" : `${found.count.toLocaleString("en-GB")} matches`;
  const files = found.files === 1 ? "1 file" : `${found.files} files`;
  return `${matches} in ${files}${found.more ? `, the first ${MOST} listed` : ""}`;
}
