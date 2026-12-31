// Suggested kinds (open decision #305, points 1 to 3; release 0.4, step 10). A plain file
// carries no labels, value labels or categories, and nothing says that a column of 0 and 1 is
// a yes or no, a text of twelve values a category, a run of whole numbers a code, or that two
// columns make a panel. The app reads a few counts from the engine it carries and applies the
// entry's rules; what it finds is a suggestion, never a change: shown with what was seen and
// the statement that would make it so, and written into the script only when accepted. From
// the release that carries Zeff 0.11.0 the suggestions are the engine's own (`suggest_kinds`).

import type { Variable } from "../engine/messages";
import { counted } from "../margin/notes";
import { hasLabels } from "./dictionary";
import { quoted } from "./edits";
import { named } from "./zeff";

/** A category is suggested for at most this many distinct texts; a code has more values. */
export const MOST = 50;
/** Whole numbers between these are read as years: the time of a panel. */
export const YEARS: readonly [number, number] = [1800, 2100];
/** The pairs of a unit and a time asked of the engine for a panel, at most. */
export const MOST_PAIRS = 8;

export type Kind =
  "yes / no" | "category" | "a code" | "panel unit" | "panel time" | "dates written as text";

/**
 * Whether a variable already carries what a kind would give it: a label, value labels, a
 * category type or a measurement level. Such a variable is given no suggestion (point 1).
 */
export function carries(
  variable: Pick<Variable, "label" | "codes" | "labels" | "type" | "measure">,
): boolean {
  return (
    variable.label !== "" ||
    hasLabels(variable) ||
    /^Category\b/.test(variable.type) ||
    variable.measure !== ""
  );
}

type Sort = "number" | "text" | "date";
const sortOf = (type: string): Sort | null =>
  /^(Int|Float)\b/.test(type)
    ? "number"
    : /^Str\b/.test(type)
      ? "text"
      : /^Date\b/.test(type)
        ? "date"
        : null;

/** What is asked of the engine for one variable. */
export interface KindAsked {
  name: string;
  type: string;
  sort: Sort;
  statements: string[];
}

/**
 * The statements asked of the engine for a frame's kinds, after its script: the frame's count
 * of rows; for each number that carries nothing, its values that are not missing, its
 * distinct values, its least and its greatest; for each text, its values, its distinct values,
 * and how many of them read as a date; for each date, its values and its distinct values (a
 * panel's time). The whole frame is asked, whatever rows the view keeps. The unit and the
 * time of a panel already declared carry their part in it, and are asked nothing.
 */
export function kindsAsked(
  frame: string,
  variables: readonly Pick<Variable, "name" | "label" | "codes" | "type" | "measure">[],
  panel: { unit: string; time: string } | null = null,
): { rows: string; each: KindAsked[] } {
  const f = named(frame);
  const each: KindAsked[] = [];
  for (const variable of variables) {
    const sort = sortOf(variable.type);
    if (sort === null || carries(variable)) continue;
    if (variable.name === panel?.unit || variable.name === panel?.time) continue;
    const v = named(variable.name);
    const present = `${f}.select([${v}]).drop_missing([${v}])`;
    const statements = [`${present}.n_rows()`, `${present}.distinct([${v}]).n_rows()`];
    if (sort === "number") statements.push(`${f}.min(${v})`, `${f}.max(${v})`);
    if (sort === "text") {
      statements.push(`${present}.add(${v} = to(${v}, Date)).drop_missing([${v}]).n_rows()`);
    }
    each.push({ name: variable.name, type: variable.type, sort, statements });
  }
  return { rows: `${f}.n_rows()`, each };
}

/** What the engine counted of one variable. */
export interface Seen {
  name: string;
  type: string;
  /** Its values that are not missing, and the distinct ones among them. */
  present: number;
  distinct: number;
  /** Of a number: its least and greatest value, and each as the engine prints it. */
  least: number | null;
  greatest: number | null;
  leastSaid: string;
  greatestSaid: string;
  /** Of a text: how many of its values read as a date in the ISO form. */
  dates: number | null;
}

/** A count as the engine prints one: `18412`; `null` where it printed none. */
export function countOf(printed: string): number | null {
  const said = (printed.trim().split("\n")[0] ?? "").trim().replaceAll(",", "");
  return /^-?\d+(\.\d+)?(e[-+]?\d+)?$/i.test(said) ? Number(said) : null;
}

/** What was seen of a variable, from what the engine printed for its statements. */
export function seenOf(asked: KindAsked, printed: readonly string[]): Seen {
  const line = (at: number) => (printed[at] ?? "").trim().split("\n")[0]?.trim() ?? "";
  const number = asked.sort === "number";
  return {
    name: asked.name,
    type: asked.type,
    present: countOf(printed[0] ?? "") ?? 0,
    distinct: countOf(printed[1] ?? "") ?? 0,
    least: number ? countOf(printed[2] ?? "") : null,
    greatest: number ? countOf(printed[3] ?? "") : null,
    leastSaid: number ? line(2) : "",
    greatestSaid: number ? line(3) : "",
    dates: asked.sort === "text" ? (countOf(printed[2] ?? "") ?? 0) : null,
  };
}

const isInt = (seen: Seen) => /^Int\b/.test(seen.type);
const isNumber = (seen: Seen) => /^(Int|Float)\b/.test(seen.type);
const isText = (seen: Seen) => /^Str\b/.test(seen.type);

/** A number whose values are exactly 0 and 1, with nothing else but missing values. */
export const isYesNo = (seen: Seen): boolean =>
  isNumber(seen) && seen.distinct === 2 && seen.least === 0 && seen.greatest === 1;

/**
 * A whole-number column of more than 50 distinct values that are exactly the whole numbers
 * from 1 (or 0) up to its count, with no gap.
 */
export const isCode = (seen: Seen): boolean =>
  isInt(seen) &&
  seen.distinct > MOST &&
  (seen.least === 0 || seen.least === 1) &&
  seen.greatest !== null &&
  seen.greatest - seen.least + 1 === seen.distinct;

/** A text whose every value reads as a date in the ISO form. */
export const isDates = (seen: Seen): boolean =>
  isText(seen) && seen.present > 0 && seen.dates === seen.present;

/** A text of at most 50 distinct values. */
export const isCategory = (seen: Seen): boolean =>
  isText(seen) && seen.distinct >= 1 && seen.distinct <= MOST;

/** A panel's time: a Date, or whole numbers between 1800 and 2100. */
const isTime = (seen: Seen): boolean =>
  /^Date\b/.test(seen.type) ||
  (isInt(seen) &&
    seen.least !== null &&
    seen.greatest !== null &&
    seen.least >= YEARS[0] &&
    seen.greatest <= YEARS[1]);

/** A panel's unit: a code or a text column. */
const isUnit = (seen: Seen): boolean => isCode(seen) || isText(seen);

/**
 * The pairs of a unit and a time to count for a panel: a unit that repeats and a time, each
 * with no missing value, in the order of the frame's columns; none where the frame is a panel
 * already. Each pair is asked as the count of its distinct rows.
 */
export function pairsAsked(
  frame: string,
  seen: readonly Seen[],
  rows: number,
  panel: boolean,
): { unit: string; time: string; statement: string }[] {
  if (panel || rows === 0) return [];
  const whole = seen.filter((one) => one.present === rows);
  const pairs: { unit: string; time: string; statement: string }[] = [];
  for (const unit of whole.filter((one) => isUnit(one) && one.distinct < rows)) {
    for (const time of whole.filter((one) => isTime(one) && one.name !== unit.name)) {
      pairs.push({
        unit: unit.name,
        time: time.name,
        statement: `${named(frame)}.distinct([${named(unit.name)}, ${named(time.name)}]).n_rows()`,
      });
    }
  }
  return pairs.slice(0, MOST_PAIRS);
}

/** A suggested kind of one variable: what was seen, and why it is suggested. */
export interface Suggestion {
  kind: Kind;
  variable: string;
  type: string;
  /** Of a panel: its unit and its time, the same in the suggestion of each. */
  unit: string | null;
  time: string | null;
  /** What it looks like, in a few words, and the reason in sentences. */
  title: string;
  reason: string;
}

/**
 * The name a kind has in a key. Release 0.4 named the dates' kind otherwise, and a project
 * keeps the keys of the suggestions put off: the older name stays in the key, so that a
 * suggestion put off at 0.4 stays put off. It is never shown.
 */
const KEYED_AS: Partial<Record<Kind, string>> = { "dates written as text": "dates held as text" };

/** The key a suggestion is put off by (**Not now**): its variable and its kind. */
export const keyOf = (suggestion: Pick<Suggestion, "variable" | "kind">): string =>
  `${suggestion.variable}:${KEYED_AS[suggestion.kind] ?? suggestion.kind}`;

const values = (count: number) => `${counted(count)} ${count === 1 ? "value" : "values"}`;

/**
 * The suggestions of a frame, by the rules of #305, point 2, in the order of its columns: a
 * panel first, of the first pair of a unit and a time that together pick out every row once;
 * then, of each other variable that carries nothing, a yes or no, a code, dates written as text
 * or a category. A measurement is given none.
 */
export function suggest(
  seen: readonly Seen[],
  pairs: readonly { unit: string; time: string; count: number | null }[],
  rows: number,
): Suggestion[] {
  const found: Suggestion[] = [];
  const panel = rows === 0 ? undefined : pairs.find((pair) => pair.count === rows);
  const unit = seen.find((one) => one.name === panel?.unit);
  const time = seen.find((one) => one.name === panel?.time);
  for (const one of seen) {
    const basis = { variable: one.name, type: one.type, unit: null, time: null };
    if (panel !== undefined && unit !== undefined && time !== undefined) {
      if (one.name === unit.name || one.name === time.name) {
        found.push({
          ...basis,
          kind: one.name === unit.name ? "panel unit" : "panel time",
          unit: unit.name,
          time: time.name,
          title: `Looks like a panel: ${unit.name} and ${time.name}.`,
          reason:
            `Each ${unit.name} is in several rows (${values(unit.distinct)} of ${unit.name}, ` +
            `${counted(time.distinct)} of ${time.name}), and the two together pick out every ` +
            `row: ${counted(rows)} pairs, none repeated. Declaring the panel lets lag, diff ` +
            `and fixed effects use them without naming them again.`,
        });
        continue;
      }
    }
    const missing = rows - one.present;
    if (isYesNo(one)) {
      found.push({
        ...basis,
        kind: "yes / no",
        title: "Looks like yes / no.",
        reason:
          `Its values are 0 and 1 and nothing else${
            missing > 0 ? ` but ${values(missing).replace("value", "missing value")}` : ""
          }. Nothing says what 1 means: no and yes stand in, for you to change before ` +
          `the statement is written.`,
      });
    } else if (isCode(one)) {
      found.push({
        ...basis,
        kind: "a code",
        title: "Looks like a code.",
        reason:
          `${counted(one.distinct)} whole numbers, every one from ${one.leastSaid} to ` +
          `${one.greatestSaid} with no gap: a number that names something. Its mean has ` +
          `no meaning, and is not shown. Where a model needs it, write ` +
          `category(${named(one.name)}).`,
      });
    } else if (isDates(one)) {
      found.push({
        ...basis,
        kind: "dates written as text",
        title: "Looks like dates written as text.",
        reason:
          `${one.present === 1 ? "Its one value reads" : `Every one of its ${values(one.present)} reads`} ` +
          `as a date written like 2026-10-16. As a Date it is ordered in time, and the ` +
          `functions of dates read it.`,
      });
    } else if (isCategory(one)) {
      found.push({
        ...basis,
        kind: "category",
        title: "Looks like a category.",
        reason:
          `A text of ${counted(one.distinct)} different ${one.distinct === 1 ? "value" : "values"} ` +
          `in ${counted(rows)} rows. As a category its levels are counted in tables, and a ` +
          `model takes it as indicators.`,
      });
    }
  }
  return found;
}

/**
 * Why a variable that carries nothing is given no suggestion, for its card (point 2: "its
 * card says why"); `""` for a variable of which nothing was asked.
 */
export function noSuggestion(one: Seen): string {
  const name = named(one.name);
  if (one.present === 0) return "Every value is missing: there is nothing to read a kind from.";
  if (isText(one)) {
    return (
      `${counted(one.distinct)} different texts, more than the ${MOST} a category is ` +
      `suggested for: it is left as text.`
    );
  }
  if (!isNumber(one)) return "";
  if (one.distinct === 1) {
    return `It holds one value alone, ${one.leastSaid}: there is nothing to read a kind from.`;
  }
  return (
    `${counted(one.distinct)} ${isInt(one) ? "whole numbers" : "values"} from ${one.leastSaid} ` +
    `to ${one.greatestSaid}: it reads as a measurement, and is left as a number. If its ` +
    `values are codes, make it a category yourself, in the script: category(${name}).`
  );
}

/**
 * The statement that makes a suggestion so, binding the frame again under its own name as an
 * edit does (`edits.ts`); `null` for a code, which is given none. The two words of a yes or
 * no are the user's. Value labels name the codes of an Int, so a 0/1 column stored as Float is
 * made whole numbers first.
 */
export function statementOf(
  frame: string,
  suggestion: Suggestion,
  words: readonly [string, string] = ["no", "yes"],
): string | null {
  const f = named(frame);
  const v = named(suggestion.variable);
  const call = (() => {
    switch (suggestion.kind) {
      case "yes / no": {
        const labels = `label(${v}, [0 => ${quoted(words[0].trim())}, 1 => ${quoted(words[1].trim())}])`;
        return /^Int\b/.test(suggestion.type) ? labels : `add(${v} = to(${v}, Int)).${labels}`;
      }
      case "category":
        return `add(${v} = category(${v}))`;
      case "dates written as text":
        return `add(${v} = to(${v}, Date))`;
      case "panel unit":
      case "panel time":
        return `panel(unit: ${named(suggestion.unit ?? "")}, time: ${named(suggestion.time ?? "")})`;
      case "a code":
        return null;
    }
  })();
  return call === null ? null : `let ${f} = ${f}.${call}`;
}

/** How many suggestions a list holds: a panel is one, of its two variables. */
export const countOfSuggestions = (suggestions: readonly Suggestion[]): number =>
  suggestions.filter((one) => one.kind !== "panel time").length;
