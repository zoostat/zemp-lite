// Errors on the line (release 0.4, step 12; open decision #377, rule 1): where an error of the
// engine's check stands in the script, from the engine's own record of it. The engine gives a
// finding's place as a line and a column counted from 1 in characters, with the end not
// included; the editor counts from 0 in the units of its text (UTF-16), in which a character
// outside the basic plane is two. This module turns the one into the other, and reads nothing
// of the script's meaning: every word and every place is the engine's.

import { lineMap } from "../margin/follow";

/**
 * The one sure replacement the engine gives for a finding (release 0.5, step 13; open decision
 * #377, the fix link): what to write, and the place it is written over, in the editor's units
 * as an error's place is. The engine's record of a finding has a place for its fixes as data
 * (`fixes`, each with its `edits`). One is offered as **Change to …** only where the record
 * has exactly one fix of exactly one edit; where it has none, or a choice of several, the
 * engine's help says the fix in words and nothing is offered to press.
 */
export interface Fix {
  /** What is written: `helpers::mean`. */
  replacement: string;
  /** The line the place begins on, from 1, and where in it, from 0. */
  line: number;
  from: number;
  /** The line it ends on, and where in it, the end not included. */
  endLine: number;
  to: number;
  /** What stands there in the text the finding is of: the change is made only over this. */
  was: string;
}

/** An error or a warning of the engine on a line of the script. */
export interface LineError {
  /** Red or amber (open decision #377, rules 1 and 4). */
  kind: "error" | "warning";
  /** The line it is on, counted from 1: where its place begins. */
  line: number;
  /** Where the underline begins in that line, in the editor's units from 0. */
  from: number;
  /** The line the underline ends on, and where in it, the end not included. */
  endLine: number;
  to: number;
  /** The engine's code, as `Z0103`; `null` where it gives none. */
  code: string | null;
  /** The engine's one sentence. */
  message: string;
  /** What the engine writes at the place itself ("expected one of classical, robust"); "" for none. */
  label: string;
  /** The engine's advice, each line of it. */
  help: string[];
  /** The one sure replacement, where the engine's record gives one; otherwise not there. */
  fix?: Fix;
}

const record = (value: unknown): Record<string, unknown> | null =>
  typeof value === "object" && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;

const whole = (value: unknown): number | null =>
  typeof value === "number" && Number.isInteger(value) && value >= 1 ? value : null;

/**
 * Where the character counted `column` from 1 begins in a line, in the editor's units from 0.
 * A column past the line's end is the line's end.
 */
export function unitsAt(line: string, column: number): number {
  let units = 0;
  let characters = 1;
  for (const character of line) {
    if (characters >= column) break;
    units += character.length;
    characters += 1;
  }
  return units;
}

/**
 * The errors and warnings of the engine that stand on lines of a script, in the order of its
 * lines: of `findings` (the check's, or the record of the error that stopped a run), those
 * that are errors or warnings, name the file `path` (or none) and give a place in `text`. A place that is empty, or lies past its line's end, is given the one character at it,
 * or the last of the line, so that there is always something to underline; a line with no
 * character has an empty place, and is marked by its tint alone.
 */
export function errorsOf(
  findings: readonly Record<string, unknown>[],
  path: string,
  text: string,
): LineError[] {
  const lines = text.split("\n");
  const found: LineError[] = [];
  for (const finding of findings) {
    const severity = finding["severity"];
    if (severity !== "error" && severity !== "warning") continue;
    const file = finding["file"];
    if (typeof file === "string" && file !== path) continue;
    const span = record(finding["span"]);
    const line = whole(span?.["line"]);
    const column = whole(span?.["column"]);
    if (span === null || line === null || column === null || line > lines.length) continue;
    const first = lines[line - 1] as string;
    const endLine = Math.min(Math.max(whole(span["end_line"]) ?? line, line), lines.length);
    const last = lines[endLine - 1] as string;
    let from = unitsAt(first, column);
    let to = unitsAt(last, whole(span["end_column"]) ?? column);
    if (endLine === line && to <= from) {
      // An empty place: the character at it, or the line's last where it is at the end.
      if (from >= first.length) from = Math.max(0, first.length - lastLength(first));
      to = Math.min(first.length, from + (firstLength(first.slice(from)) || 1));
    }
    const labels = Array.isArray(finding["labels"]) ? (finding["labels"] as unknown[]) : [];
    const primary =
      labels.map(record).find((label) => label !== null && label["primary"] === true) ?? null;
    const help = Array.isArray(finding["help"]) ? (finding["help"] as unknown[]) : [];
    const fix = fixOf(finding["fixes"], lines);
    found.push({
      kind: severity,
      line,
      from,
      endLine,
      to,
      code: typeof finding["code"] === "string" ? finding["code"] : null,
      message: typeof finding["message"] === "string" ? finding["message"] : "",
      label: typeof primary?.["text"] === "string" ? primary["text"] : "",
      help: help.filter((one): one is string => typeof one === "string"),
      ...(fix === null ? {} : { fix }),
    });
  }
  return found.sort((a, b) => a.line - b.line || a.from - b.from);
}

/**
 * The one sure replacement among a finding's fixes: the edit of the only fix, where that fix
 * has one edit alone, with a place in the text and something to write. `null` otherwise.
 */
function fixOf(fixes: unknown, lines: readonly string[]): Fix | null {
  if (!Array.isArray(fixes) || fixes.length !== 1) return null;
  const edits = record(fixes[0])?.["edits"];
  if (!Array.isArray(edits) || edits.length !== 1) return null;
  const edit = record(edits[0]);
  const replacement = edit?.["replacement"];
  const line = whole(edit?.["line"]);
  const column = whole(edit?.["column"]);
  const endLine = whole(edit?.["end_line"]);
  const endColumn = whole(edit?.["end_column"]);
  if (edit === null || typeof replacement !== "string" || replacement === "") return null;
  if (line === null || column === null || endLine === null || endColumn === null) return null;
  if (endLine < line || endLine > lines.length) return null;
  const from = unitsAt(lines[line - 1] as string, column);
  const to = unitsAt(lines[endLine - 1] as string, endColumn);
  if (endLine === line && to < from) return null;
  const was =
    endLine === line
      ? (lines[line - 1] as string).slice(from, to)
      : [
          (lines[line - 1] as string).slice(from),
          ...lines.slice(line, endLine - 1),
          (lines[endLine - 1] as string).slice(0, to),
        ].join("\n");
  return { replacement, line, from, endLine, to, was };
}

/** The units of the first character of a text; 0 for an empty one. */
const firstLength = (text: string): number => [...text][0]?.length ?? 0;
/** The units of the last character of a text; 0 for an empty one. */
const lastLength = (text: string): number => [...text].at(-1)?.length ?? 0;

/** A piece of the engine's sentence: words, or code it wrote between backticks. */
export interface Piece {
  code: boolean;
  text: string;
}

/**
 * The engine's sentence in pieces, the code it writes between backticks apart from its words,
 * so that code is set as code and the backticks are not shown. A name that itself holds a
 * backtick is written by the engine between two (`` `let` ``), and is read so.
 */
export function pieces(sentence: string): Piece[] {
  const found: Piece[] = [];
  const words = (text: string) => {
    if (text !== "") found.push({ code: false, text });
  };
  let at = 0;
  while (at < sentence.length) {
    const open = sentence.indexOf("`", at);
    if (open < 0) break;
    const fence = sentence.startsWith("``", open) ? "``" : "`";
    const close = sentence.indexOf(fence, open + fence.length);
    if (close < 0) break;
    words(sentence.slice(at, open));
    const inside = sentence.slice(open + fence.length, close);
    found.push({ code: true, text: fence === "``" ? inside.trim() : inside });
    at = close + fence.length;
  }
  words(sentence.slice(at));
  return found;
}

/**
 * The errors of a text carried to a later text of the same script: each kept where the lines
 * it stands on are unchanged, moved with them, and dropped where they were edited or taken
 * out. A line's columns are its own, so only the line moves.
 */
export function carried(errors: readonly LineError[], from: string, to: string): LineError[] {
  if (from === to) return [...errors];
  const map = lineMap(from, to);
  return errors.flatMap((error) => {
    const line = map.get(error.line);
    const endLine = map.get(error.endLine);
    if (
      line === undefined ||
      endLine === undefined ||
      endLine - line !== error.endLine - error.line
    ) {
      return [];
    }
    // Its fix moves with the lines it is written over, and goes where they were edited.
    const fix = error.fix;
    const fixLine = fix === undefined ? undefined : map.get(fix.line);
    const fixEnd = fix === undefined ? undefined : map.get(fix.endLine);
    const moved: LineError = { ...error, line, endLine };
    if (
      fix !== undefined &&
      fixLine !== undefined &&
      fixEnd !== undefined &&
      fixEnd - fixLine === fix.endLine - fix.line
    ) {
      moved.fix = { ...fix, line: fixLine, endLine: fixEnd };
    } else {
      delete moved.fix;
    }
    return [moved];
  });
}

/**
 * A text with a fix written into it; `null` where what the fix is to be written over no
 * longer stands at its place, so that nothing is ever written over something else.
 */
export function fixed(text: string, fix: Fix): { text: string; from: number; to: number } | null {
  const lines = text.split("\n");
  if (fix.endLine > lines.length) return null;
  const start = (line: number) =>
    lines.slice(0, line - 1).reduce((sum, one) => sum + one.length + 1, 0);
  const from = start(fix.line) + fix.from;
  const to = start(fix.endLine) + fix.to;
  if (text.slice(from, to) !== fix.was) return null;
  return { text: text.slice(0, from) + fix.replacement + text.slice(to), from, to };
}

/** What a fix's link says: **Change to `helpers::mean`**. */
export const FIX_WORDS = "Change to";

/** The first line of an error as it is read out: the message, and the label after a colon. */
export const sentenceOf = (error: Pick<LineError, "message" | "label">): string =>
  error.label === "" ? error.message : `${error.message}: ${error.label}`;
