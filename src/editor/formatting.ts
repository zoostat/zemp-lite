// **Format the script** (release 0.5, step 37; open decision #376): the whole script, or the
// statements a selection touches, as `zeff fmt` of the carried engine writes them. The engine's
// language server lays the code out and answers with the lines that differ; here is what the
// app makes of the answer: the changes as the editor makes them, where the cursor goes, and the
// words for a script that is left as it is.
import type { Position, Range } from "../engine/language";

/** A change the language server answers with. */
export interface Edit {
  range: Range;
  newText: string;
}

/** A change of a text by its offsets, as the editor makes it. */
export interface Change {
  from: number;
  to: number;
  insert: string;
}

/** The server's edits as changes of the text they are of, from the first to the last. */
export function changesOf(text: string, edits: readonly Edit[]): Change[] {
  const starts = [0];
  for (let at = text.indexOf("\n"); at >= 0; at = text.indexOf("\n", at + 1)) starts.push(at + 1);
  const offset = ({ line, character }: Position) =>
    Math.min((starts[line] ?? text.length) + character, text.length);
  return edits
    .map(({ range, newText }) => ({
      from: offset(range.start),
      to: offset(range.end),
      insert: newText,
    }))
    .sort((a, b) => a.from - b.from);
}

/** A text with the changes made. */
export function applied(text: string, changes: readonly Change[]): string {
  let out = "";
  let at = 0;
  for (const { from, to, insert } of changes) {
    out += text.slice(at, from) + insert;
    at = to;
  }
  return out + text.slice(at);
}

/** The characters the formatter never adds or takes away: all but spaces and commas. */
const KEPT = /[^\s,]/;

/**
 * The same changes, each cut down to the spaces and commas that differ. The server replaces
 * whole lines, and where many lines together change, what stands beside them in the editor (the
 * cursor, a run's results, an error's mark) would lose its statement. The formatter keeps every
 * piece of code in its order, so the two texts are walked side by side, piece by piece. Where
 * they do not match so, a comment having moved past a piece of code, the lines are replaced.
 */
export function finer(text: string, changes: readonly Change[]): Change[] {
  return changes.flatMap((change) => within(text, change) ?? [change]);
}

function within(text: string, { from, to, insert }: Change): Change[] | null {
  const found: Change[] = [];
  let [a, b] = [from, 0];
  for (;;) {
    let [endA, endB] = [a, b];
    while (endA < to && !KEPT.test(text[endA] as string)) endA += 1;
    while (endB < insert.length && !KEPT.test(insert[endB] as string)) endB += 1;
    const [was, now] = [text.slice(a, endA), insert.slice(b, endB)];
    if (was !== now) {
      // What the two gaps begin with alike stays: a line break, before the spaces after it.
      let same = 0;
      while (same < was.length && was[same] === now[same]) same += 1;
      found.push({ from: a + same, to: endA, insert: now.slice(same) });
    }
    if (endA >= to || endB >= insert.length) {
      return endA >= to && endB >= insert.length ? found : null;
    }
    if (text[endA] !== insert[endB]) return null;
    [a, b] = [endA + 1, endB + 1];
  }
}

/** What is chosen in a script, for the command: its code, without the spaces at its two ends. */
export interface Chosen {
  range: Range;
  /** Whether nothing but spaces and blank lines is chosen. */
  blank: boolean;
}

/**
 * What is chosen from `from` to `to`. The blank ends are left out: whole lines chosen from the
 * keyboard end at the start of the line after them, whose statement was not chosen.
 */
export function chosenIn(text: string, from: number, to: number): Chosen | null {
  if (from === to) return null;
  const words = text.slice(from, to);
  const start = from + (words.length - words.trimStart().length);
  const blank = start >= to;
  const end = blank ? to : to - (words.length - words.trimEnd().length);
  const place = (at: number): Position => {
    const before = text.slice(0, at);
    const line = before.split("\n").length - 1;
    return { line, character: at - (before.lastIndexOf("\n") + 1) };
  };
  return { range: { start: place(blank ? from : start), end: place(end) }, blank };
}

/** The lines chosen, for the command's hint: "line 3, which is selected". */
export function chosenWords({ range }: Chosen): string {
  const [first, last] = [range.start.line + 1, range.end.line + 1];
  return first === last
    ? `line ${first}, which is selected`
    : `lines ${first} to ${last}, which are selected`;
}

/** Why a script was left as it is: the words for the foot, and the line, from 1, where there is one. */
export interface Refusal {
  words: string;
  line: number | null;
}

/**
 * The language server's own account of a script it did not format, read into the app's words.
 * The server says it in its log: "file:///… was not formatted, since it does not parse (line 3,
 * the message)".
 */
export function refusalOf(said: string | null): Refusal {
  const left = "not formatted";
  const parse = /was not formatted, since it does not parse \(line (\d+), ([\s\S]*)\)$/.exec(
    said ?? "",
  );
  if (parse !== null) {
    return { words: `${left}, for line ${parse[1]}: ${parse[2]}`, line: Number(parse[1]) };
  }
  if (said?.includes("apart from the rest of the script")) {
    return {
      words: `${left}: the lines selected share a line with other code, so select that code too`,
      line: null,
    };
  }
  const reason = /was not formatted, since ([\s\S]*)$/.exec(said ?? "")?.[1];
  return {
    words:
      reason === undefined ? `${left}: the engine gave no layout for it` : `${left}: ${reason}`,
    line: null,
  };
}
