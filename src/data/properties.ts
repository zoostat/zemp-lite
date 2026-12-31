// One variable's properties, in the Variables pane of the Data place (open decision #203; the
// owner's answer of 22 November 2026 on which statistics, by the variable's type). Every number
// is the engine's own: the pane asks the engine a few statements, run after the script as the
// console line runs one, and shows cells of what it prints. Nothing here computes or formats a
// statistic; this file only says which statements are asked, and reads the cells out of the
// engine's prints.
//
// The statements, and what the released engine prints for each, are held in
// `tests/scripts/properties.json`: the unit tests hold this file to them, and the worker's
// native tests run each through the engine.

import type { Variable } from "../engine/messages";
import { isFrame } from "../output/printed-head";
import { named } from "./zeff";

export type Key =
  | "summary"
  | "quartiles"
  | "distinct"
  | "values"
  | "missing"
  | "least"
  | "greatest"
  // A text of many values (open decision #209; release 0.3, step 20).
  | "lengthsFrame"
  | "lengths"
  | "lengthRange"
  | "empty"
  | "first"
  | "repeats"
  // A text of few values (step 21): its first and its last value in the order of the rows,
  // shown where every value differs.
  | "firstRow"
  | "lastRow"
  // The card's five examples (open decision #265; release 0.4, step 8), asked by the card.
  | "examples";

/**
 * The frame the pane has the engine make for a text of many values, and its column of each
 * value's length in characters (`n_chars`): the engine counts the lengths, and its own
 * histogram of that column is the chart the pane draws.
 */
export const LENGTHS_FRAME = "zemp_lengths";
export const LENGTHS = "zemp_n_chars";

export interface Asked {
  key: Key;
  statement: string;
}

/** What kind of variable it is, for what is asked of it. */
export function kindOf(variable: Pick<Variable, "type" | "bars">): {
  /** An `Int` or a `Float`: N, mean, sd, min, the quartiles and max. */
  number: boolean;
  /** Few values, each counted by the engine in the column's header: each value's count and share. */
  few: boolean;
  /** A date or a time of many values: its least and its greatest. */
  moment: boolean;
  /**
   * A text of many values (a review, a comment, an open answer): the lengths of its values,
   * its empty and missing rows, its first values in full and the values that repeat.
   */
  longText: boolean;
} {
  const number = /^(Int|Float)\b/.test(variable.type);
  const few = variable.bars?.levels !== undefined;
  return {
    number,
    few,
    moment: !number && !few && /Date|Time/.test(variable.type),
    longText: !few && /^Str\b/.test(variable.type),
  };
}

/**
 * A variable's type in words, as the head of its column says it (open decision #266): whole
 * number, decimal, labelled (a whole number whose values have labels), category, date, time,
 * date and time, text, or true or false; a type of none of these by its name in the engine.
 */
export function typeInWords(variable: Pick<Variable, "type" | "codes" | "labels">): string {
  const type = variable.type;
  if (/^Int\b/.test(type)) {
    const labelled = (variable.codes ?? []).some((one) => one.shown !== String(one.code));
    return labelled ? "labelled" : "whole number";
  }
  if (/^Float\b/.test(type)) return (variable.labels?.length ?? 0) > 0 ? "labelled" : "decimal";
  if (/^Category\b/.test(type)) return "category";
  if (/^(DateTime|Datetime)\b/.test(type)) return "date and time";
  if (/^Date\b/.test(type)) return "date";
  if (/^Time\b/.test(type)) return "time";
  if (/^Str\b/.test(type)) return "text";
  if (/^Bool\b/.test(type)) return "true or false";
  return type;
}

/**
 * Whether the engine counts a variable's distinct and missing values (`n_distinct`,
 * `is_missing`): a period, such as Stata's quarters, and a list, such as an array of JSON, are
 * refused by both in Zeff 0.11.0, so neither is asked of them (release 0.5, step 21).
 */
export const isCounted = (type: string): boolean =>
  /^(Bool|Int|Float|Str|Date|DateTime|Datetime|Time|Category)\b/.test(type);

/** Whether a type is of whole numbers: `Int`, with or without its labels. */
export const isWhole = (type: string): boolean => /^Int\b/.test(type);

/**
 * The statements asked of the engine for a variable, in order. `base` is the frame as the view
 * shows it: its name, or the name kept to the rows of the view's condition.
 */
export function asked(base: string, variable: Pick<Variable, "name" | "type" | "bars">): Asked[] {
  const v = named(variable.name);
  const kind = kindOf(variable);
  const all: Asked[] = [];
  if (!isCounted(variable.type)) return all;
  if (kind.number) {
    all.push({ key: "summary", statement: `${base}.summary([${v}])` });
    all.push({ key: "quartiles", statement: `${base}.quantile(${v}, p: [0.25, 0.5, 0.75])` });
  }
  // A whole number's least and greatest are asked for alone as well (the owner's ruling of 3
  // December 2026): `summary` prints every figure of its table to three decimals, `0.000` and
  // `1.000`, where the engine prints the value itself as `0` and `1`, as it prints the median.
  if (kind.number && isWhole(variable.type)) {
    all.push({ key: "least", statement: `${base}.min(${v})` });
    all.push({ key: "greatest", statement: `${base}.max(${v})` });
  }
  if (kind.moment) {
    all.push({ key: "least", statement: `${base}.min(${v})` });
    all.push({ key: "greatest", statement: `${base}.max(${v})` });
  }
  if (kind.few) all.push({ key: "values", statement: `${base}.tabulate(${v})` });
  if (kind.few && /^Str\b/.test(variable.type)) {
    all.push({ key: "firstRow", statement: `${base}.head(1).select([${v}])` });
    all.push({ key: "lastRow", statement: `${base}.tail(1).select([${v}])` });
  }
  if (kind.longText) {
    // The lengths, counted by the engine's `n_chars` in a frame of the pane's own.
    all.push({
      key: "lengthsFrame",
      statement: `let ${LENGTHS_FRAME} = ${base}.add(${LENGTHS} = n_chars(${v}))`,
    });
    all.push({ key: "lengths", statement: `${LENGTHS_FRAME}.summary([${LENGTHS}])` });
    all.push({
      key: "lengthRange",
      statement: `${LENGTHS_FRAME}.quantile(${LENGTHS}, p: [0, 0.5, 1])`,
    });
    // An empty answer and a missing one are not the same: each is counted.
    all.push({
      key: "empty",
      statement: `${base}.add(zemp_empty = ${v} == "").tabulate(zemp_empty)`,
    });
    all.push({ key: "first", statement: `${base}.head(5).select([${v}])` });
    all.push({ key: "repeats", statement: `${base}.duplicates([${v}])` });
  }
  all.push({
    key: "distinct",
    statement: `n_distinct(${base}[${JSON.stringify(variable.name)}])`,
  });
  // The rows with and without a value, counted and shared by the engine's own `tabulate`.
  all.push({
    key: "missing",
    statement: `${base}.add(zemp_missing = is_missing(${v})).tabulate(zemp_missing)`,
  });
  return all;
}

/** The cells of a line of a printed table: its columns stand two spaces or more apart. */
const cells = (line: string) => line.trim().split(/\s{2,}/);
const written = (printed: string) => printed.split("\n").filter((line) => line.trim() !== "");

/**
 * The cells of a `summary` of one variable, by the heads of its columns (`N`, `missing`,
 * `mean`, `sd`, `min`, `max`); `null` where the print is not such a table.
 */
export function summaryCells(printed: string): Record<string, string> | null {
  const lines = written(printed);
  const head = lines.findIndex((line) => cells(line)[0] === "variable");
  const row = lines[head + 1];
  if (head < 0 || row === undefined) return null;
  const heads = cells(lines[head] ?? "");
  const values = cells(row);
  if (values.length !== heads.length) return null;
  return Object.fromEntries(heads.slice(1).map((name, at) => [name, values[at + 1] ?? ""]));
}

/**
 * The values of a print of values alone: one value (`n_distinct`, `min`, `max`), or a list
 * (`quantile` at several points). From Zeff 0.11.0 the engine prints a list in brackets, on
 * one line where it fits (`[17.56, 24.35, 33.73]`) and otherwise with a bracket to a line and
 * the items between them, a comma after the last; until then it printed a value to a line.
 * Each value comes as the engine wrote it. A comma inside a quoted text divides nothing.
 */
export function printedValues(printed: string): string[] {
  const whole = printed.trim();
  if (!whole.startsWith("[") || !whole.endsWith("]")) {
    return written(printed).map((line) => line.trim());
  }
  const values: string[] = [];
  let value = "";
  let quoted = false;
  const inside = whole.slice(1, -1);
  for (let at = 0; at < inside.length; at += 1) {
    const sign = inside[at] ?? "";
    if (quoted && sign === "\\") {
      value += sign + (inside[at + 1] ?? "");
      at += 1;
    } else if (sign === '"') {
      quoted = !quoted;
      value += sign;
    } else if (sign === "," && !quoted) {
      values.push(value.trim());
      value = "";
    } else {
      value += sign;
    }
  }
  values.push(value.trim());
  return values.filter((one) => one !== "");
}

export interface Counted {
  value: string;
  n: string;
  share: string;
}

/**
 * The rows of a one-way `tabulate`: each value with its count and its percentage, and the
 * total under the rule; `null` where the print is not such a table.
 */
export function tabulated(printed: string): { rows: Counted[]; total: Counted | null } | null {
  const lines = written(printed);
  const head = lines.findIndex((line) => {
    const found = cells(line);
    return found.length === 3 && found[1] === "N" && found[2] === "%";
  });
  if (head < 0) return null;
  const rows: Counted[] = [];
  let total: Counted | null = null;
  let under = false;
  for (const line of lines.slice(head + 1)) {
    if (line.trim().startsWith("─")) {
      under = true;
      continue;
    }
    const found = cells(line);
    if (found.length !== 3) return null;
    const one = { value: found[0] ?? "", n: found[1] ?? "", share: found[2] ?? "" };
    if (under) total = one;
    else rows.push(one);
  }
  return { rows, total };
}

/**
 * The rows with a value and without, from the engine's count of `is_missing`: how many have
 * one, how many have none and what share of the rows that is, and how many rows there are.
 */
export function missingCells(
  printed: string,
): { present: string; missing: string; share: string | null; rows: string } | null {
  const table = tabulated(printed);
  if (table === null || table.total === null) return null;
  const none = table.rows.find((row) => row.value === "true");
  const some = table.rows.find((row) => row.value === "false");
  return {
    present: some?.n ?? "0",
    missing: none?.n ?? "0",
    share: none?.share ?? null,
    rows: table.total.n,
  };
}

/**
 * The same for a variable whose values `tabulate` is not asked to count (`isCounted`), from
 * the engine's count that comes with the rows of the grid. It has no share: none is worked
 * out here.
 */
export const missingOf = (
  missing: number,
  rows: number,
): { present: string; missing: string; share: string | null; rows: string } => ({
  present: String(rows - missing),
  missing: String(missing),
  share: null,
  rows: String(rows),
});

/**
 * The rows of a text with something in it, of empty text and missing, from the engine's count
 * of `v == ""`: `false` is a text, `true` an empty one, `NA` a missing one. `null` where the
 * print is not such a table.
 */
export function emptyCells(
  printed: string,
): { text: string; empty: string; missing: string } | null {
  const table = tabulated(printed);
  if (table === null) return null;
  const of = (value: string) => table.rows.find((row) => row.value === value)?.n ?? "0";
  return { text: of("false"), empty: of("true"), missing: of("NA") };
}

/**
 * The values of a frame of one column as the engine prints it (`head(5).select([v])`), each
 * in full: what stands after the row's number, however many spaces the value itself holds.
 * An empty text is an empty value. `null` where the print is not such a frame.
 */
export function firstValues(printed: string): string[] | null {
  const lines = printed.split("\n");
  if (!isFrame(lines[0] ?? "")) return null;
  const found: string[] = [];
  for (const line of lines.slice(1)) {
    const row = /^\s*\d[\d,]*(?: {3}(.*))?$/.exec(line);
    if (row !== null) found.push(row[1] ?? "");
  }
  return found;
}

/**
 * The values that repeat, each with how many rows hold it, from the engine's `duplicates`:
 * none where it prints its heads alone. `null` where the print is not such a table.
 */
export function repeated(printed: string): { value: string; copies: string }[] | null {
  const lines = written(printed);
  const head = lines.findIndex((line) => /\s{2,}copies$/.test(line));
  if (head < 0) return null;
  const found: { value: string; copies: string }[] = [];
  for (const line of lines.slice(head + 1)) {
    const row = /^ {2}(.*?) {2,}(\d[\d,]*)$/.exec(line);
    if (row === null) return null;
    found.push({ value: row[1] ?? "", copies: row[2] ?? "" });
  }
  return found;
}

/** A count as the engine prints it, without the commas between its thousands. */
const plain = (cell: string) => cell.replace(/,/g, "").trim();

/**
 * Whether every value of a variable differs: the engine's count of its distinct values is its
 * count of the rows with a value, and there is more than one. Two cells of the engine's are
 * held against each other; nothing is counted here.
 */
export function allDiffer(distinct: string, present: string): boolean {
  const values = plain(distinct);
  return /^\d+$/.test(values) && values === plain(present) && Number(values) > 1;
}

/** What the pane says of a text of few values (Language Reference, section 4: text never becomes a category silently). */
export const FEW_TEXT = "Text of few values: category() would make it a category.";
/** What it says of a variable whose every value differs, and that looks like an identifier. */
export const IDENTIFIER = "Every value is different: this looks like an identifier.";
/** What it says of a long text whose every value differs, where its values are not all of one length. */
export const ALL_DIFFER = "Every value is different.";

/**
 * The line the pane adds for a variable whose every value differs, or `null` where it adds
 * none. A text of few values, and a whole number, look like an identifier. A text of many
 * values does where its values are all of one length (the engine's shortest and longest are
 * the same cell); a column of reviews, each its own length, is only said to have no two alike.
 */
export function differingLine(
  variable: Pick<Variable, "type" | "bars">,
  distinct: string,
  present: string,
  lengths: readonly string[] = [],
): string | null {
  if (!allDiffer(distinct, present)) return null;
  const kind = kindOf(variable);
  if (kind.longText) {
    return lengths.length === 3 && lengths[0] === lengths[2] ? IDENTIFIER : ALL_DIFFER;
  }
  if (/^Str\b/.test(variable.type) || /^Int\b/.test(variable.type)) return IDENTIFIER;
  return null;
}
