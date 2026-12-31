// The Variables tab's dictionary and the variable's card (open decision #266, the rows
// Variables and The card; #306, the shares; #265, the five examples; release 0.4, step 8).
// As in `properties.ts`, every figure is the engine's own: this file says which statements are
// asked and reads cells out of what the engine prints; it computes and rounds nothing.

import type { Variable } from "../engine/messages";
import { firstValues, isCounted, tabulated, type Counted } from "./properties";
import { named } from "./zeff";

/**
 * Whether a variable carries labels for its values: an `Int` whose codes read as words, or a
 * variable of another type whose data has value labels (one R's `haven` wrote is a `Float`).
 */
export const hasLabels = (variable: Pick<Variable, "codes" | "labels">): boolean =>
  (variable.codes === null && (variable.labels?.length ?? 0) > 0) ||
  (variable.codes ?? []).some((one) => one.shown !== String(one.code));

/**
 * Whether a variable's summary is its shares (#306): it has value labels, or two values as
 * the engine counts them in its column's header.
 */
export const byShares = (variable: Pick<Variable, "type" | "codes" | "labels" | "bars">): boolean =>
  hasLabels(variable) ||
  (variable.bars?.levels !== undefined &&
    variable.bars.levels.length === 2 &&
    !/^Category\b/.test(variable.type));

/** The kind of a variable, as the chips of Variables count them. */
export type Sort = "number" | "labelled" | "category" | "other";
export function sortOf(variable: Pick<Variable, "type" | "codes" | "labels">): Sort {
  if (hasLabels(variable)) return "labelled";
  if (/^(Int|Float)\b/.test(variable.type)) return "number";
  if (/^Category\b/.test(variable.type)) return "category";
  return "other";
}

/** The statement whose print gives a variable's examples: its first six distinct values that are not missing. */
export const examplesAsked = (base: string, name: string): string => {
  const v = named(name);
  return `${base}.select([${v}]).drop_missing([${v}]).distinct([${v}]).head(6)`;
};

/**
 * A variable's five examples by #265's rule, from the engine's print of `examplesAsked`: the
 * first five distinct values that are not missing, in the order they first appear; fewer
 * where it has fewer, and `more` where it has more. `null` where the print is not a frame.
 */
export function examplesOf(printed: string): { values: string[]; more: boolean } | null {
  const values = firstValues(printed);
  if (values === null) return null;
  return { values: values.slice(0, 5), more: values.length > 5 };
}

/**
 * A variable's shares (#306), from the engine's `tabulate` of it: each value's share by its
 * label, in the order of the codes, at most three, then "and N more"; then the missing count,
 * or "no NA". `null` where the print is not such a table.
 */
export function sharesOf(
  printed: string,
  variable: Pick<Variable, "codes">,
): { shares: Counted[]; missing: string | null; line: string } | null {
  const table = tabulated(printed);
  if (table === null) return null;
  const order = (variable.codes ?? []).map((one) => one.shown);
  const rank = (value: string) => {
    const at = order.indexOf(value);
    return at < 0 ? order.length : at;
  };
  const shares = table.rows
    .filter((row) => row.value !== "NA")
    .map((row, at) => ({ row, at }))
    .sort((a, b) => rank(a.row.value) - rank(b.row.value) || a.at - b.at)
    .map(({ row }) => row);
  const missing = table.rows.find((row) => row.value === "NA")?.n ?? null;
  const said = shares.slice(0, 3).map((row) => `${row.value} ${row.share}%`);
  if (shares.length > 3) said.push(`and ${shares.length - 3} more`);
  said.push(missing === null ? "no NA" : `${missing} NA`);
  return { shares, missing, line: said.join(", ") };
}

/**
 * The largest level of a category, from the engine's `tabulate`: its value and its share, the
 * first of the largest where two are as large. `null` where the print is not such a table.
 */
export function largestOf(printed: string): Counted | null {
  const table = tabulated(printed);
  if (table === null) return null;
  const count = (row: Counted) => Number(row.n.replace(/,/g, ""));
  let largest: Counted | null = null;
  for (const row of table.rows) {
    if (row.value === "NA") continue;
    if (largest === null || count(row) > count(largest)) largest = row;
  }
  return largest;
}

/**
 * The cells of a `summary` of several variables, each variable's by the heads of the table's
 * columns (`N`, `missing`, `mean`, `sd`, `min`, `max`).
 */
export function summaryRows(printed: string): Record<string, Record<string, string>> {
  const cells = (line: string) => line.trim().split(/\s{2,}/);
  const lines = printed.split("\n").filter((line) => line.trim() !== "");
  const head = lines.findIndex((line) => cells(line)[0] === "variable");
  if (head < 0) return {};
  const heads = cells(lines[head] ?? "");
  const found: Record<string, Record<string, string>> = {};
  for (const line of lines.slice(head + 1)) {
    const row = cells(line);
    if (row.length !== heads.length) break;
    found[row[0] ?? ""] = Object.fromEntries(
      heads.slice(1).map((name, at) => [name, row[at + 1] ?? ""]),
    );
  }
  return found;
}

/** What the dictionary asks of the engine for one variable's summary. */
export interface DictionaryAsked {
  name: string;
  how: "shares" | "largest" | "distinct" | "range";
  statements: string[];
}

/**
 * The statements the dictionary asks for the summaries of a frame's variables: one `summary`
 * of every number, a `tabulate` of each variable of shares and of each category, the count of
 * distinct values of a text, and the least and greatest of a date or a time.
 */
export function dictionaryAsked(
  base: string,
  variables: readonly Pick<Variable, "name" | "type" | "codes" | "bars">[],
): { numbers: string | null; each: DictionaryAsked[] } {
  const numbers: string[] = [];
  const each: DictionaryAsked[] = [];
  for (const variable of variables) {
    const v = named(variable.name);
    if (byShares(variable)) {
      each.push({ name: variable.name, how: "shares", statements: [`${base}.tabulate(${v})`] });
    } else if (/^(Int|Float)\b/.test(variable.type)) {
      numbers.push(v);
    } else if (/^Category\b/.test(variable.type)) {
      each.push({ name: variable.name, how: "largest", statements: [`${base}.tabulate(${v})`] });
    } else if (!isCounted(variable.type)) {
      // A period or a list, whose values the engine does not count: it has no summary.
      continue;
    } else if (/Date|Time/.test(variable.type)) {
      each.push({
        name: variable.name,
        how: "range",
        statements: [`${base}.min(${v})`, `${base}.max(${v})`],
      });
    } else {
      each.push({
        name: variable.name,
        how: "distinct",
        statements: [`n_distinct(${base}[${JSON.stringify(variable.name)}])`],
      });
    }
  }
  return {
    numbers: numbers.length === 0 ? null : `${base}.summary([${numbers.join(", ")}])`,
    each,
  };
}

/** The panel a frame is, from its header as the engine writes it: its unit and its time. */
export { panelOf } from "../output/printed-head";

/** A statement of the script, by its first line and its text. */
export interface Said {
  line: number;
  text: string;
}

/**
 * The statements of a script that read a variable, after the one that made its frame: those
 * whose text, its comments and its strings left out, names the variable as a word.
 */
export function readersOf(statements: readonly Said[], name: string, after: number): Said[] {
  const word = new RegExp(
    `(^|[^A-Za-z0-9_.])${name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![A-Za-z0-9_])`,
  );
  return statements.filter((one) => {
    if (one.line <= after) return false;
    const bare = one.text.replace(/"(?:[^"\\]|\\.)*"/g, '""').replace(/\/\/.*$/gm, "");
    return word.test(bare);
  });
}
