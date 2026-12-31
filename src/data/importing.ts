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
// The reader's words are the engine's: nothing here says what a file is or why it cannot be
// read.
import { count } from "../app/format";
import { said, type Said } from "../output/run";
import { isName, quoted } from "./edits";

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

/** The choices of the readers the preview offers: each kind of file writes its own. */
export interface Choices {
  separator: Separator;
  /** The character typed, where the separator is another one. */
  other: string;
  /** The sheet of a workbook, by its name; `null` for the first, which the reader takes. */
  sheet: string | null;
  /** The cells of the sheet, as they were typed; empty for all that hold a value. */
  range: string;
  /** Whether the first row of the file, or of the cells read, has the names of the columns. */
  header: boolean;
  /** The names as the file has them, or made snake_case. */
  names: "keep" | "snake";
}

/** The file read as it stands: every choice the reader's own. */
export const AS_READ: Choices = {
  separator: "found",
  other: "",
  sheet: null,
  range: "",
  header: true,
  names: "keep",
};

/** Whether a file is a workbook by its name: Excel's `.xlsx`, `.xlsm` and `.xls`, or `.ods`. */
export const isWorkbook = (path: string): boolean => /\.(xlsx|xlsm|xls|ods)$/i.test(path);

/**
 * Whether **Open** on a file opens the import preview: a delimited file by its name, `.csv`
 * or `.tsv`, or a workbook. A `.txt` is a text opened in Script, as before.
 */
export const previews = (path: string): boolean => /\.(csv|tsv)$/i.test(path) || isWorkbook(path);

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
 * is not the reader's own, in the order of the function's page (`delim:`, `header:`,
 * `sheet:`, `range:`, `names:`). A separator is written for delimited text alone, a sheet and
 * its cells for a workbook alone. What another character or a range is, is the engine's to
 * judge: one it does not take is written all the same, and the engine says why it is none.
 */
export function callOf(path: string, choices: Choices): string {
  const options: string[] = [];
  const book = isWorkbook(path);
  const delim = book ? null : delimiter(choices);
  if (delim !== null) options.push(`delim: ${quoted(delim)}`);
  if (!choices.header) options.push("header: false");
  if (book && choices.sheet !== null) options.push(`sheet: ${quoted(choices.sheet)}`);
  const range = choices.range.trim();
  if (book && range !== "") options.push(`range: ${quoted(range)}`);
  if (choices.names === "snake") options.push("names: snake");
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
  const file = path.slice(path.lastIndexOf("/") + 1);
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
