// Suggested kinds (open decision #305). A plain file carries no labels, value labels or
// categories, and nothing says that a column of 0 and 1 is a yes or no, or that two columns
// make a panel. The suggestions are the engine's own (release 0.5, step 23): the table
// `data.suggest_kinds()` prints, read here cell by cell, so that the app and the command line
// never differ. No rule of what is suggested, and when, is written in the app. What is here
// is how the table is read, and the words a card puts round what the engine saw. A suggestion
// is never a change: it is written into the script only when accepted.

import { named } from "./zeff";
import { quoted } from "./edits";

/**
 * The width the table is asked for, in characters: wider than any table, since one wider than
 * its page is folded into blocks, each with some of the columns.
 */
export const UNFOLDED = 1_000_000;

/** What is asked of the engine: the kinds of a frame, or of one variable of it alone. */
export const kindsAsked = (frame: string, alone: string | null = null): string =>
  `${named(frame)}${alone === null ? "" : `.select([${named(alone)}])`}.suggest_kinds()`;

/** A suggested kind of one variable: a row of the engine's table, each cell as it prints it. */
export interface Suggestion {
  variable: string;
  type: string;
  /** What was seen in the values: `397 values, 1 to 397 with no gap`. */
  seen: string;
  /** The kind, in the engine's words: `yes / no`, `a code`, `panel unit`. */
  kind: string;
  statement: string;
}

/** The engine's answer for a frame. */
export interface Kinds {
  suggestions: Suggestion[];
  /** Why each other variable is given none, in the engine's words: `read as measurements`. */
  why: Record<string, string>;
  /** Whether a closing line gave a count in place of some names, as it does after twenty. */
  cut: boolean;
}

/**
 * The names a closing line lists. A name may have a comma of its own, so the list is read by
 * the names there are, which it gives in the frame's order; `null` where it cannot be read.
 */
function listed(
  list: string,
  names: readonly string[],
  from = 0,
): { found: string[]; cut: boolean } | null {
  if (/^and [\d,]+ more$/.test(list)) return { found: [], cut: true };
  for (let at = from; at < names.length; at++) {
    const name = names[at] ?? "";
    if (list === name) return { found: [name], cut: false };
    if (!list.startsWith(`${name}, `)) continue;
    const rest = listed(list.slice(name.length + 2), names, at + 1);
    if (rest !== null) return { found: [name, ...rest.found], cut: rest.cut };
  }
  return null;
}

/** The engine's table read from its print, unfolded, for a frame of these variables. */
export function kindsOf(printed: string, names: readonly string[]): Kinds {
  const kinds: Kinds = { suggestions: [], why: {}, cut: false };
  const lines = printed.split("\n");
  const head = lines.findIndex((line) => /^ *variable {3,}type {3,}seen {3,}kind {3,}/.test(line));
  let next = 0;
  for (const line of head < 0 ? [] : lines.slice(head + 1)) {
    if (line.trim() === "") break;
    const row = line.trimStart();
    // A row begins with its variable, and the rows are in the frame's order.
    for (let at = next; at < names.length; at++) {
      const name = names[at] ?? "";
      if (!row.startsWith(name)) continue;
      const cells = /^ {3,}(\S+) {3,}(.+?) {3,}(.+?) {3,}(.+)$/.exec(row.slice(name.length));
      if (cells === null) continue;
      const [, type = "", seen = "", kind = "", statement = ""] = cells;
      kinds.suggestions.push({ variable: name, type, seen, kind, statement: statement.trimEnd() });
      next = at + 1;
      break;
    }
  }
  const others = names.filter((name) => !kinds.suggestions.some((one) => one.variable === name));
  for (const line of lines) {
    const [, words = "", list = ""] = /^Not suggested, (.+?): (.+)\.$/.exec(line.trimEnd()) ?? [];
    const read = list === "" ? null : listed(list, others);
    for (const name of read?.found ?? []) kinds.why[name] = words;
    if (read?.cut === true) kinds.cut = true;
  }
  return kinds;
}

const UNIT = "panel unit";
const TIME = "panel time";

/** Whether a suggestion is one of the two of a panel, which stand and fall together. */
export const ofPanel = (one: Pick<Suggestion, "kind">): boolean =>
  one.kind === UNIT || one.kind === TIME;

/** How many suggestions a list has: a panel is one, of its two variables. */
export const countOfSuggestions = (suggestions: readonly Suggestion[]): number =>
  suggestions.filter((one) => one.kind !== TIME).length;

/**
 * The name a kind has in a key. Release 0.4 named the dates' kind otherwise, and a project
 * keeps the keys of the suggestions put off: the older name stays in the key, so that a
 * suggestion put off at 0.4 stays put off. It is never shown.
 */
const KEYED_AS: Record<string, string> = { "a date": "dates held as text" };

/** The key a suggestion is put off by (**Not now**): its variable and its kind. */
export const keyOf = (one: Pick<Suggestion, "variable" | "kind">): string =>
  `${one.variable}:${KEYED_AS[one.kind] ?? one.kind}`;

/**
 * The count of distinct values of a variable whose number names something, as the engine
 * wrote it: a code, or the unit of a panel. Its mean has no meaning and is not shown. `null`
 * for any other.
 */
export function namesSomething(one: Suggestion | null): string | null {
  if (one === null || !/^(Int|Float)\b/.test(one.type)) return null;
  return one.kind === "a code" || one.kind === UNIT
    ? (/^[\d,]+/.exec(one.seen)?.[0] ?? null)
    : null;
}

/** What a card says of a suggestion: what it looks like, then what was seen and what follows. */
export function wordsOf(
  one: Suggestion,
  all: readonly Suggestion[],
): { title: string; reason: string } {
  const seen = `Seen in it: ${one.seen}.`;
  if (ofPanel(one)) {
    const unit = all.find((other) => other.kind === UNIT);
    const time = all.find((other) => other.kind === TIME);
    return {
      title: `Looks like a panel: ${unit?.variable ?? ""} and ${time?.variable ?? ""}.`,
      reason:
        `Seen in ${unit?.variable ?? ""}: ${unit?.seen ?? ""}. Seen in ${time?.variable ?? ""}: ` +
        `${time?.seen ?? ""}. The two together pick out every row once. Declaring the panel ` +
        `lets lag, diff and fixed effects use them without naming them again.`,
    };
  }
  switch (one.kind) {
    case "yes / no":
      return {
        title: "Looks like yes / no.",
        reason:
          `${seen} Nothing says what 1 means: no and yes stand in, for you to change before ` +
          `the statement is written.`,
      };
    case "category":
      return {
        title: "Looks like a category.",
        reason:
          `${seen} As a category its levels are counted in tables, and a model takes it as ` +
          `indicators.`,
      };
    case "a code":
      return {
        title: "Looks like a code.",
        reason:
          `${seen} It is a number that names something. Its mean has no meaning, and is not ` +
          `shown. Where a model needs it, write ${one.statement.replace(/ in a model$/, "")}.`,
      };
    case "a date":
      return {
        title: "Looks like dates written as text.",
        reason: `${seen} As a Date it is ordered in time, and the functions of dates read it.`,
      };
    default:
      // A kind a later engine suggests: its own words.
      return { title: `Looks like ${one.kind}.`, reason: seen };
  }
}

/**
 * Why a variable is given no suggestion, for its card, from the engine's words; `""` where the
 * variable already has a kind, a label or a place in a panel, of which its card says so.
 */
export function noSuggestion(name: string, why: string | undefined): string {
  if (why === undefined || why.startsWith("already ")) return "";
  if (why === "read as measurements") {
    return (
      `It is read as a measurement, and is left as a number. If its values are codes, make it ` +
      `a category yourself, in the script: category(${named(name)}).`
    );
  }
  if (why.startsWith("text ")) return `It is ${why}, and is left as text.`;
  if (why.startsWith("with ")) {
    return `It is a variable ${why}: there is nothing to read a kind from.`;
  }
  return `The engine's reason: ${why}.`;
}

/** The words a statement gives the values of a variable, which stand in for the reader's own. */
export function placeholders(one: Suggestion): { value: string; word: string }[] {
  const labels = /\.label\(.*\[([^[\]]*)\]\)$/.exec(one.statement)?.[1] ?? "";
  return [...labels.matchAll(/([^\s,]+) => "([^"]*)"/g)].map(([, value = "", word = ""]) => ({
    value,
    word,
  }));
}

/**
 * The statement that makes a suggestion so, binding the frame again under its own name as an
 * edit does (`edits.ts`): the engine's, with the reader's words in place of those that stand
 * in. `null` where the engine gives none, as for a code. A panel's is on its unit's row.
 */
export function statementOf(
  frame: string,
  one: Suggestion,
  all: readonly Suggestion[],
  words: readonly string[] | null = null,
): string | null {
  const from = one.kind === TIME ? all.find((other) => other.kind === UNIT) : one;
  if (from === undefined || !from.statement.startsWith(".")) return null;
  const standing = placeholders(from);
  let call = from.statement;
  if (words !== null && standing.length > 0) {
    const pairs = standing.map(({ value, word }, at) => {
      return `${value} => ${quoted((words[at] ?? word).trim())}`;
    });
    call = `${call.slice(0, call.lastIndexOf("["))}[${pairs.join(", ")}])`;
  }
  return `let ${named(frame)} = ${named(frame)}${call}`;
}
