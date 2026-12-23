// The equations of a paper's text (release 0.4.1, step 16b; open decision #437): where each
// begins and ends, whether it is set apart on lines of its own, and the label after it. The
// equation's bar stands while the cursor is in one, and what a piece of notation writes
// depends on whether it is written in an equation or in the text.
//
// They are found by the reader that colours a paper in the editor (`editor/typst.ts`), which
// knows a `$` of a formula from one in a comment, in raw text or in a text between quotes. It
// goes by shape and is not Typst's own parser: where the two differ the bar may stand a
// moment where it should not, and what a paper is remains Typst's to say when it sets the page.
import { copy, start, tokens, type Dollar, type State } from "../../editor/typst";

/** An equation of the text. */
export interface Equation {
  /** Where its opening `$` is. */
  from: number;
  /** Where its closing `$` is; the end of the text for one that is not closed yet. */
  to: number;
  closed: boolean;
  /**
   * Whether it is set apart: a space or the end of a line after its opening `$`, and before
   * its closing one. That is Typst's own rule for an equation on lines of its own.
   */
  apart: boolean;
  /** The label written after it, as `eq-1`; `null` where it has none. */
  label: string | null;
  /** Where the label ends, its `>` passed; where the equation ends, for one with no label. */
  labelTo: number;
}

/** A line of the text: its words, where it begins, and what was open as it began. */
interface Line {
  text: string;
  from: number;
  before: State;
  dollars: Dollar[];
}

const LABEL = /^[ \t]*<([\p{L}\p{N}_][\p{L}\p{N}_.:-]*)>/u;

/** What was last read, and of which text: the text is read once however often it is asked of. */
let last: { text: string; lines: Line[]; equations: Equation[] } | null = null;

function read(text: string): { lines: Line[]; equations: Equation[] } {
  if (last !== null && last.text === text) return last;
  const lines: Line[] = [];
  const equations: Equation[] = [];
  const state = start();
  // How many formulas are open, one inside another (a formula in the code of a formula).
  let depth = 0;
  let opened = -1;
  let from = 0;
  const close = (to: number, closed: boolean) => {
    const body = text.slice(opened + 1, to);
    const label = closed ? LABEL.exec(text.slice(to + 1, to + 200)) : null;
    equations.push({
      from: opened,
      to,
      closed,
      apart: /^\s/.test(body) && (!closed || /\s$/.test(body)),
      label: label?.[1] ?? null,
      labelTo: to + 1 + (label?.[0].length ?? 0),
    });
  };
  for (const line of text.split("\n")) {
    const before = copy(state);
    const dollars: Dollar[] = [];
    tokens(line, state, dollars);
    for (const dollar of dollars) {
      if (dollar.opens) {
        if (depth === 0) opened = from + dollar.at;
        depth += 1;
      } else if (depth > 0) {
        depth -= 1;
        if (depth === 0) close(from + dollar.at, true);
      }
    }
    lines.push({ text: line, from, before, dollars });
    from += line.length + 1;
  }
  if (depth > 0) close(text.length, false);
  last = { text, lines, equations };
  return last;
}

/** The equations of a text, in their order: those in the text itself, not one inside another. */
export function equationsOf(text: string): Equation[] {
  return read(text).equations;
}

/**
 * The equation a cursor or a choice is in: after its opening `$` and not past its closing
 * one. `null` in the text, and for a choice that reaches out of the equation it begins in.
 */
export function equationAt(text: string, from: number, to: number = from): Equation | null {
  for (const one of equationsOf(text)) {
    if (one.from >= from) return null;
    if (from <= one.to) return to <= one.to ? one : null;
  }
  return null;
}

/** The line that has Typst number the equations set apart, as Insert writes it. */
export const NUMBERING = '#set math.equation(numbering: "(1)")';

const SETS_NUMBERING = /^\s*#set\s+math\.equation\(/;
const STATEMENT = /^#(import|set|show|let)\b/;

/** Whether a line begins in the text itself: in no code, no formula, no comment and no raw text. */
const inText = (line: Line) =>
  line.before.frames.length === 0 && line.before.comment === 0 && line.before.raw === 0;

/**
 * Whether the text has Typst number its equations: a `#set math.equation(numbering: …)` of
 * its own, with a numbering that is not `none`. The Article template numbers none, so the
 * line is the paper's to write.
 */
export function numberingOn(text: string): boolean {
  return read(text).lines.some(numbers);
}

/** Whether a line is the text's own statement that has Typst number its equations. */
function numbers(line: Line): boolean {
  if (!inText(line) || !SETS_NUMBERING.test(line.text)) return false;
  const named = /\bnumbering\s*:\s*(\S+)/.exec(line.text);
  return named !== null && !/^none\b/.test(named[1] ?? "");
}

/** The line, from 1, that has Typst number the equations; `null` where the text has none. */
export function numberingLine(text: string): number | null {
  const at = read(text).lines.findIndex(numbers);
  return at < 0 ? null : at + 1;
}

/** Where the numbering line is written, and what is written there. */
export interface NumberingPlace {
  at: number;
  insert: string;
  /** The line of the text it becomes, from 1. */
  line: number;
}

/**
 * Where the line that numbers the equations goes (#437, point 9): after the paper's `#import`,
 * `#set`, `#show` and `#let` lines at its head, each taken whole where it runs over several
 * lines. In a paper with none, after the comment it opens with, and a blank line then parts it
 * from the writing; in one with neither, at the top.
 */
export function numberingPlace(text: string): NumberingPlace {
  const { lines } = read(text);
  // The last line of the head's statements, and of the comment the text opens with.
  let statement = -1;
  let comment = -1;
  let within = false;
  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index] as Line;
    if (within && line.before.frames.length > 0) {
      statement = index;
      continue;
    }
    within = false;
    if (line.text.trim() === "") continue;
    if (line.before.comment > 0 || /^\s*(\/\/|\/\*)/.test(line.text)) {
      if (statement < 0) comment = index;
      continue;
    }
    if (!inText(line) || !STATEMENT.test(line.text)) break;
    statement = index;
    within = true;
  }
  const after = Math.max(statement, comment);
  const next = lines[after + 1];
  if (next === undefined) {
    // The head is the whole text: the line goes on a line of its own at its end.
    const whole = text === "" || text.endsWith("\n");
    return {
      at: text.length,
      insert: `${whole ? "" : "\n"}${NUMBERING}\n`,
      line: lines.length + (whole ? 0 : 1),
    };
  }
  // After the head's own statements the blank line that follows them is kept as it is.
  const blank = statement < 0 && next.text.trim() !== "" ? "\n" : "";
  return { at: next.from, insert: `${NUMBERING}\n${blank}`, line: after + 2 };
}

/**
 * The number Typst gives an equation set apart, where the text has them numbered: its count
 * among those of this file. `null` for one in the line, and where none is numbered. (Typst
 * numbers every equation set apart, with a label or without one.)
 */
export function numberOf(text: string, one: Equation): number | null {
  if (!one.apart || !numberingOn(text)) return null;
  let count = 0;
  for (const other of equationsOf(text)) {
    if (other.apart) count += 1;
    if (other.from === one.from) return count;
  }
  return null;
}

/** A label that names an equation, with the number Typst gives it. */
export interface Numbered {
  label: string;
  number: number;
}

/** The equations of a text that can be referred to: each with a label, where they are numbered. */
export function numberedOf(text: string): Numbered[] {
  if (!numberingOn(text)) return [];
  const found: Numbered[] = [];
  let count = 0;
  for (const one of equationsOf(text)) {
    if (!one.apart) continue;
    count += 1;
    if (one.label !== null) found.push({ label: one.label, number: count });
  }
  return found;
}

/** The labels of every equation of a text, numbered or not. */
export function equationLabels(text: string): string[] {
  return equationsOf(text).flatMap((one) => (one.label === null ? [] : [one.label]));
}

/** The next label free for an equation: `eq-1`, then `eq-2`, and on. */
export function nextLabel(text: string): string {
  let count = 1;
  while (text.includes(`<eq-${count}>`)) count += 1;
  return `eq-${count}`;
}

/**
 * How many times the text refers to a label: as `@eq-1`, or by the label written a second
 * time, as in `#ref(<eq-1>)`.
 */
export function refersTo(text: string, label: string): number {
  const name = label.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const at = new RegExp(`@${name}(?![\\p{L}\\p{N}_-])(?![.:][\\p{L}\\p{N}_])`, "gu");
  const written = text.split(`<${label}>`).length - 1;
  return (text.match(at) ?? []).length + Math.max(0, written - 1);
}
