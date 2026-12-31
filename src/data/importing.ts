// The import preview, without its window (the Zemp Specification, section 8, "Importing
// data"; release 0.5, step 19): which files it opens for, the choices of the delimited
// reader, the name the frame is given, and the statement each choice writes. The statement
// is the whole of what the preview does to a script: the engine reads the file by the
// `import(…)` written here, apart from the runs of the page, and the same text is written at
// the cursor on **OK**. Only what differs from the reader's own defaults is written, so a
// file read as it stands is `import("data/pay.csv")` and nothing more.
//
// A workbook (step 20) has the choices of the workbook reader in place of a separator: the
// sheet, from the workbook's own list, and the cells of it.
//
// A zip archive (step 22) has the file read of it, whose own name then chooses the reader; a
// JSON file the array its records lie in; and a fixed-width text where its fields lie.
//
// The reader's words are the engine's: nothing here says what a file is or why it cannot be
// read.
import { count } from "../app/format";
import { said, type Said } from "../output/run";
import { isName, quoted } from "./edits";
import { named } from "./zeff";

/** How many rows of the file the preview shows. */
export const SHOWN = 8;

/** What stands between the values: as the reader finds it, or one that is named. */
export type Separator = "found" | "comma" | "semicolon" | "tab" | "space" | "other";

/** The separators offered, in the order of the list, each with its name there. */
export const SEPARATORS: readonly { is: Separator; name: string }[] = [
  { is: "found", name: "As the reader finds it" },
  { is: "comma", name: "Comma" },
  { is: "semicolon", name: "Semicolon" },
  { is: "tab", name: "Tab" },
  { is: "space", name: "Space" },
  { is: "other", name: "Another character" },
];

/** How the fields of a fixed-width text are given: how wide each is, or where it lies. */
export type Fields = "widths" | "positions";

/** The choices of the readers the preview offers: each kind of file writes its own. */
export interface Choices {
  /** The file read of a zip archive, by its path in it; `null` while none is chosen. */
  member: string | null;
  /** Whether the archive holds several files, so that the statement names the one read. */
  several: boolean;
  /** Whether a `.txt` or a `.dat` is read as fixed-width text, and not as separated values. */
  fixed: boolean;
  separator: Separator;
  /** The character typed, where the separator is another one. */
  other: string;
  /** The fields of a fixed-width text as they were typed: "5, -2, 8", or "1-5, 8-15". */
  fieldsBy: Fields;
  fields: string;
  /** The names of those fields as they were typed: "id, age". */
  fieldNames: string;
  /** The sheet of a workbook, by its name; `null` for the first, which the reader takes. */
  sheet: string | null;
  /** The cells of the sheet, as they were typed; empty for all that hold a value. */
  range: string;
  /** The columns read of a Parquet or an Arrow file, by the file's names; `null` for all. */
  columns: string[] | null;
  /** The array of records read of a JSON file, by its path; `null` where the file is one. */
  records: string | null;
  /** Whether the first row of the file, or of the cells read, has the names of the columns. */
  header: boolean;
  /** The names as the file has them, or made snake_case. */
  names: "keep" | "snake";
}

/** The file read as it stands: every choice the reader's own. */
export const AS_READ: Choices = {
  member: null,
  several: false,
  fixed: false,
  separator: "found",
  other: "",
  fieldsBy: "widths",
  fields: "",
  fieldNames: "",
  sheet: null,
  range: "",
  columns: null,
  records: null,
  header: true,
  names: "keep",
};

/**
 * The readers the preview has choices for, each by the names of its files: delimited text;
 * workbooks of Excel and OpenDocument (step 20); Parquet and Arrow, whose columns can be
 * chosen, and Stata, whose file says everything of itself (step 21); JSON, whose records may
 * lie inside an object, and JSON Lines; fixed-width text; and a plain text, `.txt` or `.dat`,
 * which may be of separated values or of fixed width (step 22).
 */
export type Reader = "text" | "book" | "columns" | "stata" | "json" | "lines" | "fixed" | "plain";
const READERS: readonly [Reader, RegExp][] = [
  ["text", /\.(csv|tsv)$/i],
  ["book", /\.(xlsx|xlsm|xls|ods)$/i],
  ["columns", /\.(parquet|pq|arrow|feather)$/i],
  ["stata", /\.dta$/i],
  ["json", /\.json$/i],
  ["lines", /\.(jsonl|ndjson)$/i],
  ["fixed", /\.fwf$/i],
  ["plain", /\.(txt|dat)$/i],
];

/** Whether a file is a zip archive, or packed with gzip, by its name. */
export const isArchive = (path: string): boolean => /\.zip$/i.test(path);
const isPacked = (path: string): boolean => isArchive(path) || /\.gz$/i.test(path);

/**
 * The name the engine chooses a reader by: the file's own, or that of the file packed in it.
 * Of a zip archive it is the file chosen, and empty while none is.
 */
export const inside = (path: string, member: string | null = null): string =>
  isArchive(path) ? (member ?? "") : path.replace(/\.gz$/i, "");

/** The reader a file is previewed by, from its name; `null` where the preview has no choices for it. */
export const readerOf = (path: string, member: string | null = null): Reader | null =>
  READERS.find(([, names]) => names.test(inside(path, member)))?.[0] ?? null;

/** Whether a file is a plain text, which **Open** shows in Script and **Import** previews. */
export const isPlainText = (path: string): boolean => !isPacked(path) && readerOf(path) === "plain";

/**
 * Whether **Open** on a file opens the import preview: one of the readers above is its own, or
 * it is packed. A `.txt` or a `.dat` is a text opened in Script, as before, and reaches the
 * preview by **Import** in its menu.
 */
export const previews = (path: string): boolean =>
  isPacked(path) || (readerOf(path) !== null && !isPlainText(path));

/** Whether the choices read the file as fixed-width text. */
export function isFixed(path: string, choices: Choices): boolean {
  const reader = readerOf(path, choices.member);
  return reader === "fixed" || (reader === "plain" && choices.fixed);
}

/** The parts of a list as it was typed, its commas or spaces between them. */
const parts = (text: string): string[] => text.split(/[\s,]+/).filter((one) => one !== "");

/** The widths typed, a negative one passed over; `null` where one is no whole number. */
export function widthsOf(text: string): number[] | null {
  const all = parts(text);
  return all.every((one) => /^-?\d{1,6}$/.test(one)) ? all.map(Number) : null;
}

/** The first and the last character of each field typed; `null` where one is not written so. */
export function positionsOf(text: string): [number, number][] | null {
  const all: [number, number][] = [];
  for (const one of parts(text.replace(/\s*-\s*/g, "-"))) {
    const [, first, last] = /^(\d{1,6})(?:-(\d{1,6}))?$/.exec(one) ?? [];
    if (first === undefined) return null;
    all.push([Number(first), Number(last ?? first)]);
  }
  return all;
}

/**
 * Why the file is not read with the choices as they stand, in words for the window; `null`
 * where it is. Nothing is asked of the engine until there is something to read.
 */
export function unready(path: string, choices: Choices): string | null {
  if (readerOf(path, choices.member) === "columns" && choices.columns?.length === 0) {
    return "Choose a column to read first";
  }
  if (!isFixed(path, choices)) return null;
  if (parts(choices.fields).length === 0) return "Say first where the fields lie";
  if (choices.fieldsBy === "widths") {
    return widthsOf(choices.fields) === null
      ? "The widths are whole numbers with commas between them"
      : null;
  }
  return positionsOf(choices.fields) === null
    ? "Each position is a first and a last character, such as 1-5"
    : null;
}

/** A run of characters of a line, and the field that holds them: its place, or `null` for none. */
export interface Stretch {
  from: number;
  to: number;
  field: number | null;
}

/** A line of `length` characters cut into the fields given, for the window to mark them. */
export function stretches(choices: Choices, length: number): Stretch[] {
  const fields: [number, number][] = [];
  if (choices.fieldsBy === "widths") {
    let at = 0;
    for (const width of widthsOf(choices.fields) ?? []) {
      if (width > 0) fields.push([at, at + width]);
      at += Math.abs(width);
    }
  } else {
    for (const [first, last] of positionsOf(choices.fields) ?? []) fields.push([first - 1, last]);
  }
  const all: Stretch[] = [];
  for (let at = 0; at < length; at += 1) {
    const found = fields.findIndex(([from, to]) => at >= from && at < to);
    const field = found < 0 ? null : found;
    const last = all.at(-1);
    if (last !== undefined && last.field === field) last.to = at + 1;
    else all.push({ from: at, to: at + 1, field });
  }
  return all;
}

/**
 * The widths after a press between two characters of the lines, `at` characters from the
 * first: a field begins there, or, where one began there, it is one with the field before it.
 * With no width given yet the whole line is one field, `longest` characters wide.
 */
export function markedAt(widths: readonly number[], longest: number, at: number): number[] {
  const now = widths.length === 0 ? [longest] : [...widths];
  if (at <= 0) return now;
  let from = 0;
  for (const [index, width] of now.entries()) {
    const to = from + Math.abs(width);
    if (at < to) {
      const sign = Math.sign(width);
      return [
        ...now.slice(0, index),
        sign * (at - from),
        sign * (to - at),
        ...now.slice(index + 1),
      ];
    }
    if (at === to) {
      const next = now[index + 1];
      if (next === undefined) return now;
      const both = Math.abs(width) + Math.abs(next);
      const one = width < 0 && next < 0 ? -both : both;
      return [...now.slice(0, index), one, ...now.slice(index + 2)];
    }
    from = to;
  }
  return [...now, at - from, ...(longest > at ? [longest - at] : [])];
}

/**
 * The fields as typed in the other way of giving them, so that none is lost by the change:
 * widths as positions, and positions as widths with what lies between them passed over.
 * Empty where positions overlap or go back, which no widths say.
 */
export function turned(text: string, to: Fields): string {
  if (to === "positions") {
    let at = 0;
    const all: string[] = [];
    for (const width of widthsOf(text) ?? []) {
      if (width > 0) all.push(`${at + 1}-${at + width}`);
      at += Math.abs(width);
    }
    return all.join(", ");
  }
  let at = 0;
  const all: number[] = [];
  for (const [first, last] of positionsOf(text) ?? []) {
    if (first <= at || last < first) return "";
    if (first > at + 1) all.push(at + 1 - first);
    all.push(last - first + 1);
    at = last;
  }
  return all.join(", ");
}

/** The character a choice of separator names; `null` where the reader finds its own. */
function delimiter(choices: Choices): string | null {
  switch (choices.separator) {
    case "found":
      return null;
    case "comma":
      return ",";
    case "semicolon":
      return ";";
    case "tab":
      return "\t";
    case "space":
      return " ";
    case "other":
      return choices.other;
  }
}

/**
 * The `import(…)` that reads a file with the choices made: the path, then each choice that
 * is not the reader's own, in the order of the function's page (`file:`, `delim:`, `header:`,
 * `widths:`, `positions:`, `sheet:`, `range:`, `columns:`, `records:`, `names:`). Each reader
 * has its own choices, and one made for a file of another kind is not written. What another
 * character, a range or a width is, is the engine's to judge: one it does not take is written
 * all the same, and the engine says why it is none.
 */
export function callOf(path: string, choices: Choices): string {
  const options: string[] = [];
  const reader = readerOf(path, choices.member);
  const fixed = isFixed(path, choices);
  const text = reader === "text" || (reader === "plain" && !fixed);
  const book = reader === "book";
  if (isArchive(path) && choices.several && choices.member !== null) {
    options.push(`file: ${quoted(choices.member)}`);
  }
  const delim = text ? delimiter(choices) : null;
  if (delim !== null) options.push(`delim: ${quoted(delim)}`);
  if (!choices.header && (book || text)) options.push("header: false");
  if (fixed && choices.fieldsBy === "widths") {
    const widths = widthsOf(choices.fields) ?? [];
    if (widths.length > 0) options.push(`widths: [${widths.join(", ")}]`);
  } else if (fixed) {
    const positions = (positionsOf(choices.fields) ?? []).map((one) => `[${one.join(", ")}]`);
    if (positions.length > 0) options.push(`positions: [${positions.join(", ")}]`);
  }
  if (book && choices.sheet !== null) options.push(`sheet: ${quoted(choices.sheet)}`);
  const range = choices.range.trim();
  if (book && range !== "") options.push(`range: ${quoted(range)}`);
  if (reader === "columns" && choices.columns !== null) {
    options.push(`columns: [${choices.columns.map(named).join(", ")}]`);
  }
  if (reader === "json" && choices.records !== null) {
    options.push(`records: ${quoted(choices.records)}`);
  }
  if (fixed) {
    const typed = choices.fieldNames.trim().replace(/,$/, "");
    const names = typed === "" ? [] : typed.split(",").map((one) => quoted(one.trim()));
    if (names.length > 0) options.push(`names: [${names.join(", ")}]`);
  } else if (choices.names === "snake") options.push("names: snake");
  return `import(${[quoted(path), ...options].join(", ")})`;
}

/** The statement written into the script: the frame the file is read into, by its name. */
export const statementOf = (name: string, path: string, choices: Choices): string =>
  `let ${name.trim()} = ${callOf(path, choices)}`;

/**
 * The name a file's frame is offered: the file's own name without its ending, each character
 * that a name cannot have made `_`, and `data_` before a digit that would begin it.
 */
export function nameFor(path: string): string {
  const file = path.slice(path.lastIndexOf("/") + 1).replace(/\.gz$/i, "");
  const stem = file.replace(/\.[A-Za-z0-9]+$/, "");
  const name = stem.replace(/[^A-Za-z0-9_]+/g, "_").replace(/^_+|_+$/g, "");
  if (name === "") return "data";
  return /^[0-9]/.test(name) ? `data_${name}` : name;
}

/**
 * Why a name cannot be written, by its form alone, in words for under its field; `null`
 * where its form is a name's. Whether the language keeps the word for itself is the engine's
 * to say, and is asked of it.
 */
export function nameRefusal(name: string): string | null {
  const given = name.trim();
  if (given === "") return "Type the name the script will know the data by.";
  if (!isName(given)) return "A name is letters, digits and _, and does not begin with a digit.";
  return null;
}

/**
 * The refusal of a file the engine stopped on (open decision #454): it reads a damaged Arrow
 * file in a browser without a way to refuse it, and ends. Said as the engine's error is, so
 * that it stands where one does.
 */
export const stoppedOn = (path: string): string =>
  /\.(arrow|feather)$/i.test(path)
    ? `error: \`${path}\` is damaged or not a whole Arrow file: the engine stopped on it, and was started again\n`
    : `error: the engine stopped on \`${path}\`, and was started again\n`;

/** What the reader said of a file, message by message, in the engine's words. */
export const readerSaid = (text: string): Said[] => said(text);

/** The first error in what the engine said of a statement, as its one sentence; `null` for none. */
export function firstError(text: string): string | null {
  return said(text).find((one) => one.kind === "error")?.sentence ?? null;
}

/** How many rows are shown of how many: "the first 8 of 18,412 rows", "all 3 rows". */
export function rowsShown(shown: number, total: number): string {
  if (total === 0) return "no rows";
  if (shown >= total) return total === 1 ? "its 1 row" : `all ${count(total)} rows`;
  return `the first ${count(shown)} of ${count(total)} rows`;
}
