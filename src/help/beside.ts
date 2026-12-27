// What the column of Help beside the script shows (release 0.5, step 13; open decision #387,
// point 3). The column follows the cursor: an error or a warning on the cursor's line first,
// with its message, its meaning and its fix; otherwise the function the cursor is on, or the
// one whose call it is in, with its usage, its one line, its options and its first example;
// otherwise a word of the language or a dataset with its one line; and where the cursor is on
// none of these, what the column showed last. Of a function's options, those the reader's
// own call sets are marked "yours", each with what the call gives it; a default the call
// leaves is not marked. Every word shown is the engine's page's or the reader's own script's:
// this module chooses and marks, and writes only the few words of the column itself.
import type { LineError } from "../editor/errors";
import type { Call } from "./call";
import type { Stop } from "./history";
import type { CodeParts, FunctionParts, OwnFunction, RecordExample } from "./record";

/** Where in a script the column was asked from: the place its page is opened from. */
export interface From {
  path: string;
  /** The line, counted from 1, and the place in it, in the editor's units from 0. */
  line: number;
  character: number;
}

/** An argument of a function as the column shows it. */
export interface Marked {
  /** As a call writes it: an option with its colon (`se:`), any other argument bare. */
  name: string;
  type: string;
  /** What an option is where the call leaves it out; `null` where the page names none. */
  standing: string | null;
  text: string;
  /** What the reader's call gives it; `null` where the call leaves it out. */
  yours: string | null;
}

/** What the column shows. */
export type Beside = { from: From } & (
  | {
      kind: "message";
      error: LineError;
      /** The line of the script the message is on, as it is written. */
      code: string;
      /** The page of the message's code; `null` where it has no code, or the engine no page. */
      page: Pick<CodeParts, "code" | "title" | "meaning" | "fix"> | null;
    }
  | {
      kind: "function";
      name: string;
      does: string;
      usage: string;
      marked: Marked[];
      example: RecordExample | null;
      /** The reader's call: its line, and what it is called on where the page's function is called on something. */
      call: { line: number; on: string | null; set: number } | null;
    }
  /**
   * A word of the language, or a dataset that comes with the engine: its page's name, as the
   * engine writes it, code between backticks; its one line; and the page it opens.
   */
  | { kind: "word"; name: string; does: string; stop: Stop }
);

/** The words of the column that are the app's own. */
export const BESIDE_WORDS = {
  /** The column's name, for a screen reader, and the word before what it shows. */
  label: "Help beside the script",
  head: "Help",
  page: "Open the page",
  /** What the link says on resting over it: the key stands here, and in no control. */
  pageTitle: "Open the whole page in the Help place: ⇧F1 in the script",
  close: "Close Help",
  closeTitle: "Close: F1 in the script",
  /** Where nothing has been shown yet. */
  none: "Put the cursor on a function's name, or on a line with an error or a warning, and what Help says of it stands here. It follows the cursor.",
  call: "Your call",
  options: "Options",
  example: "Example",
  meaning: "Meaning",
  fix: "Fix",
  yours: "yours",
  standing: "default",
  /** Under **Change to …**: what a press does. */
  writes: (line: number, mac: boolean) =>
    `Writes it into line ${line}. ${mac ? "⌘Z" : "Ctrl Z"} takes it back.`,
} as const;

/**
 * The error or the warning the column shows for a line: an error before a warning, and of
 * several of a kind the first on the line. `null` where the line has none.
 */
export function messageOn(problems: readonly LineError[], line: number): LineError | null {
  const here = problems.filter((one) => one.line === line);
  return here.find((one) => one.kind === "error") ?? here[0] ?? null;
}

/** What the engine said of a line, as it writes the head of a finding and its help. */
export const saidOf = (error: LineError): string[] => [
  `${error.code === null ? error.kind : `${error.kind}[${error.code}]`}: ${error.message}${
    error.label === "" ? "" : `: ${error.label}`
  }`,
  ...error.help.map((line) => `  = help: ${line}`),
];

/**
 * The arguments of a function's page, each with what a call gives it. An option is marked
 * where the call writes it by its name with something after the colon; given twice, the last
 * stands, as the reader last wrote it. An argument that is no option is never marked: the
 * column marks the options a call sets.
 */
export function markedOf(page: Pick<FunctionParts, "arguments">, call: Call | null): Marked[] {
  return page.arguments.map((one) => {
    const given = one.option
      ? ((call?.given ?? []).filter((each) => each.name === one.name).at(-1)?.value ?? "")
      : "";
    return {
      name: one.option ? `${one.name}:` : one.name,
      type: one.type,
      standing: one.option ? one.default : null,
      text: one.text,
      yours: given === "" ? null : given,
    };
  });
}

/**
 * What the reader's call is called on, where the page's function is called on something: its
 * usage then begins with its first argument and a dot (`data.reg(…)`). A namespace before a
 * name (`dist.normal(…)`) is no such thing, and is not named.
 */
export function calledOn(
  page: Pick<FunctionParts, "usage" | "arguments">,
  call: Call | null,
): string | null {
  const first = page.arguments[0];
  if (call === null || first === undefined || first.option) return null;
  return page.usage.startsWith(`${first.name}.`) ? call.on : null;
}

/** What the column shows of a function of the engine's, with the reader's call where there is one. */
export function ofFunction(page: FunctionParts, call: Call | null, from: From): Beside {
  const marked = markedOf(page, call);
  return {
    kind: "function",
    from,
    name: page.name,
    does: page.summary,
    usage: page.usage,
    marked,
    example: page.examples[0] ?? null,
    call:
      call === null
        ? null
        : {
            line: call.line,
            on: calledOn(page, call),
            set: marked.filter((one) => one.yours !== null).length,
          },
  };
}

/**
 * What the column shows of a function of the project's own: its name, its one line, its
 * usage and its arguments as its notes describe them, one given by its name in the reader's
 * call marked as an option is.
 */
export function ofOwn(page: OwnFunction, call: Call | null, from: From): Beside {
  const marked = page.arguments.map((one) => {
    const given = (call?.given ?? []).filter((each) => each.name === one.name).at(-1)?.value ?? "";
    return {
      name: one.name,
      type: one.type ?? "",
      standing: one.given,
      text: one.text ?? "",
      yours: given === "" ? null : given,
    };
  });
  return {
    kind: "function",
    from,
    name: page.name,
    does: page.summary,
    usage: page.usage,
    marked,
    example: null,
    call:
      call === null
        ? null
        : { line: call.line, on: null, set: marked.filter((one) => one.yours !== null).length },
  };
}

/**
 * The sentence under **Your call**: its line, what it is called on, and whether any option
 * it sets is marked below.
 */
export function callWords(call: { line: number; on: string | null; set: number }): {
  before: string;
  on: string | null;
  after: string;
} {
  const after =
    call.set === 0
      ? "It sets no option."
      : call.set === 1
        ? "The option it sets is marked."
        : "The options it sets are marked.";
  return call.on === null
    ? { before: `Line ${call.line}.`, on: null, after }
    : { before: `Line ${call.line}, on`, on: call.on, after };
}
