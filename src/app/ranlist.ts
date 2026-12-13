// A searchable history of the statements run (release 0.4, step 14; open decision #302): the
// statements run in this window, from the console line and from the script by ⌘↵ or Run, the
// newest first, one run again moved to the top and never listed twice. ⌃R in the console line
// opens the list, narrowed as letters are typed by the matching of the completion (#262): the
// statements that begin with what was typed, then those whose words begin with its pieces in
// turn. Kept with the project in this browser (`.zemp/history.json`), so a project opened
// again has its history; an export leaves `.zemp/` out, and so the history.
import { endOf } from "../output/place";
import type { Run } from "../output/run";

/** Where the history is kept in the project: with the interface's own state, never exported. */
export const HISTORY = ".zemp/history.json";

/** How many statements are kept: enough for weeks of work, small enough to write each time. */
export const KEPT = 500;

/**
 * The history after statements were run, in the order they ran: the last run first, each one
 * run before taken from where it stood. Blank statements are not kept.
 */
export function remembered(list: readonly string[], ran: readonly string[]): string[] {
  let now = [...list];
  for (const one of ran) {
    const statement = one.replace(/\s+$/, "");
    if (statement.trim() === "") continue;
    now = [statement, ...now.filter((was) => was !== statement)];
  }
  return now.slice(0, KEPT);
}

/** A statement's first line, and how many lines follow it. */
export function headOf(statement: string): { head: string; more: number } {
  const lines = statement.split("\n");
  return { head: lines[0] ?? "", more: lines.length - 1 };
}

/** The words of a statement, each with where it begins: a run of letters, digits and `_`. */
function wordsOf(text: string): { text: string; at: number }[] {
  return [...text.matchAll(/[\p{L}\p{N}_]+/gu)].map((word) => ({
    text: word[0],
    at: word.index,
  }));
}

/**
 * How a statement is found by what was typed, capitals and small letters told apart as the
 * engine tells them: 0 where it begins with it; 1 where a word of it begins with it, or its
 * words begin with its pieces in turn (`wr` finds `wages.reg(…)`; words may be passed over);
 * with the letters found, as pairs of from and to. `null` where it is not found.
 */
export function matched(statement: string, typed: string): { how: 0 | 1; at: number[] } | null {
  if (typed === "") return { how: 0, at: [] };
  if (statement.startsWith(typed)) return { how: 0, at: [0, typed.length] };
  const words = wordsOf(statement);
  for (const word of words) {
    if (word.text.startsWith(typed)) return { how: 1, at: [word.at, word.at + typed.length] };
  }
  const fit = (from: number, first: number): number[] | null => {
    if (from === typed.length) return [];
    for (let at = first; at < words.length; at += 1) {
      const here = words[at] as { text: string; at: number };
      // The longest piece first, so that the letters marked are the most a word takes.
      for (let size = Math.min(here.text.length, typed.length - from); size >= 1; size -= 1) {
        if (!here.text.startsWith(typed.slice(from, from + size))) continue;
        const rest = fit(from + size, at + 1);
        if (rest !== null) return [here.at, here.at + size, ...rest];
      }
    }
    return null;
  };
  const at = fit(0, 0);
  return at === null ? null : { how: 1, at };
}

/** A statement of the list as it is shown: its first line, with the letters found marked. */
export interface Listed {
  statement: string;
  head: string;
  /** How many lines follow the first. */
  more: number;
  /** The pieces of the first line, each marked where it is of the letters found. */
  pieces: { text: string; found: boolean }[];
}

/**
 * The list as typed letters narrow it: the statements that begin with them, then those whose
 * words begin with them; within each, the newest first.
 */
export function narrowed(list: readonly string[], typed: string): Listed[] {
  const found = list.flatMap((statement, order) => {
    const match = matched(statement, typed);
    return match === null ? [] : [{ statement, order, match }];
  });
  found.sort((a, b) => a.match.how - b.match.how || a.order - b.order);
  return found.map(({ statement, match }) => {
    const { head, more } = headOf(statement);
    return { statement, head, more, pieces: piecesOf(head, match.at) };
  });
}

/** The first line cut into pieces at the letters found; those past the first line are not marked. */
function piecesOf(head: string, at: readonly number[]): { text: string; found: boolean }[] {
  const pieces: { text: string; found: boolean }[] = [];
  let from = 0;
  for (let one = 0; one + 1 < at.length; one += 2) {
    const start = Math.min(at[one] as number, head.length);
    const stop = Math.min(at[one + 1] as number, head.length);
    if (start > from) pieces.push({ text: head.slice(from, start), found: false });
    if (stop > start) pieces.push({ text: head.slice(start, stop), found: true });
    from = Math.max(from, stop);
  }
  if (from < head.length) pieces.push({ text: head.slice(from), found: false });
  return pieces;
}

/**
 * A statement as the console line holds it: one line, its lines joined by a space, each
 * without the room it was indented by. The script keeps the statement as it was written.
 */
export function onOneLine(statement: string): string {
  return statement
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line !== "")
    .join(" ");
}

/**
 * The statements of a run, in the order they ran, as the script wrote them: of `asked`, the
 * lines of those asked for, where only some were (⌘↵ runs a statement with what it needs,
 * and only the statement asked for is remembered).
 */
export function ranIn(run: Run, asked?: readonly number[]): string[] {
  const lines = run.text.split("\n");
  return run.statements
    .filter((statement) => asked === undefined || asked.includes(statement.line))
    .map((statement) =>
      lines.slice(statement.line - 1, endOf(run.ranges, statement.line)).join("\n"),
    );
}

/** The history as the project keeps it, read back; anything else is an empty history. */
export function readHistory(text: string | null): string[] {
  if (text === null) return [];
  try {
    const held: unknown = JSON.parse(text);
    if (typeof held !== "object" || held === null) return [];
    const statements = (held as { statements?: unknown }).statements;
    return Array.isArray(statements)
      ? statements.filter((one): one is string => typeof one === "string").slice(0, KEPT)
      : [];
  } catch {
    return [];
  }
}

/** The history as the project keeps it. */
export function writtenHistory(list: readonly string[]): string {
  return `${JSON.stringify({ statements: list }, null, 2)}\n`;
}
