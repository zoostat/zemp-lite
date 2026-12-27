// The preview beside what a search of Help found (release 0.5, step 14; open decision #387,
// point 2; after the chosen drawing): what the match chosen is, in short, so that a reader
// knows before opening it whether it is the page meant. A function has its one line, its
// usage and its first example; a method its call and its example; a message its meaning, its
// fix and its example; a page of the language its example; a dataset its size and its
// example; a package the names of its functions; a page of the app its one line.
//
// What the index of the help holds is there at once (`shortOf`). The rest is the engine's
// page of the match, asked for when it is chosen (`previewOf`). Every word is the engine's
// but the few that say what kind of thing it is.
import type { HelpIndex, LanguagePage, MethodPage } from "../engine/messages";
import { formsOf } from "./forms";
import { illustrationOf } from "./parts";
import type { HelpRecord } from "./record";
import { asTyped, type Entry } from "./search";

/** What the engine gives for the page of a match: its record, a method, or the language's page. */
export type Detail =
  | { kind: "record"; record: HelpRecord | null }
  | { kind: "method"; page: MethodPage }
  | { kind: "language"; page: LanguagePage };

export interface Preview {
  name: string;
  /** Whether the name is code: a function's, a package's, a dataset's, or a message's. */
  mono: boolean;
  /** Which function of its name it is: "of a frame". */
  of: string | null;
  /** What it is, in a few words of the app's; a name of the engine's stands in backticks. */
  what: string;
  does: string;
  /** How it is written: a function's usage, a method's call. */
  usage: string | null;
  /** The parts of a message's page a reader needs first. */
  parts: { heading: string; text: string }[];
  /** The functions of a package, by name. */
  names: string[];
  /** The statements of its first example, without what they print; none where it has none. */
  example: string[] | null;
  /**
   * The engine is without its help file, so that the example is not there yet: it comes with
   * the file, or when the page is opened.
   */
  short: boolean;
}

/** The words of the panel that are the app's own. */
export const FOUND_WORDS = {
  kinds: "Kinds of result",
  preview: "Preview",
  /** Why a kind is greyed. */
  none: "Nothing of this kind was found",
  example: "Example",
  short: "Its example comes with its page.",
  /** The keys, at the foot of the panel. */
  keys: (mac: boolean) =>
    `↑ and ↓ move, Return opens the page, ${mac ? "⌘Return" : "Ctrl Return"} copies the example, Esc closes`,
  copied: (name: string) => `Copied the example of ${name}.`,
  noExample: (name: string) => `${name} has no example to copy.`,
  /** A name typed that several functions have: none is chosen yet. */
  several: (name: string) => `${name} is several functions: choose one with ↓ to copy its example.`,
  notCopied: "The browser did not let the example be copied.",
} as const;

const statements = (example: { code: string[] } | null | undefined): string[] | null =>
  example === null || example === undefined || example.code.length === 0 ? null : example.code;

/** What the index alone says of a match. */
export function shortOf(entry: Entry, index: HelpIndex | null): Preview {
  const about = {
    function: () => `A function of the package \`${entry.packages[0] ?? ""}\``,
    package: () => "A package",
    dataset: () => "A dataset that comes with the engine",
    code: () => (entry.name.startsWith("W") ? "A warning" : "An error"),
    method: () => "A method",
    language: () => "A page of the language",
    page: () => "A page of Using Zemp Lite",
  } as const;
  const names =
    entry.kind === "package"
      ? (index?.packages.find((one) => one.name === entry.name)?.functions ?? []).map(
          (one) => one.name,
        )
      : [];
  return {
    name: entry.name,
    mono: entry.kind !== "page" && entry.kind !== "method" && entry.kind !== "language",
    of: entry.of ?? null,
    what: about[entry.kind](),
    does: entry.words,
    usage: entry.usage ?? null,
    parts: [],
    // A name two functions of the package have stands once.
    names: [...new Set(names)],
    example: null,
    short: false,
  };
}

/** The preview of a match: what the index says of it, and what the engine's page adds. */
export function previewOf(entry: Entry, index: HelpIndex | null, detail: Detail | null): Preview {
  const short = shortOf(entry, index);
  if (detail === null) return short;
  if (detail.kind !== "record") {
    const topic = detail.kind === "method" ? `, of the topic ${detail.page.topic}` : "";
    return { ...short, what: `${short.what}${topic}`, example: statements(detail.page.example) };
  }
  const record = detail.record;
  switch (record?.kind) {
    case "function":
      return {
        ...short,
        usage: record.page.usage,
        example: statements(record.page.examples[0]),
        short: record.page.waiting !== null,
      };
    case "dataset": {
      const [rows, columns] = [record.page.rows, record.page.columns].map((one) =>
        one.toLocaleString("en-GB"),
      );
      return {
        ...short,
        what: `${short.what}: ${rows} rows × ${columns} variables`,
        example: statements(record.page.examples[0]),
      };
    }
    case "code":
      return {
        ...short,
        parts: [
          { heading: "Meaning", text: record.page.meaning },
          { heading: "Fix", text: record.page.fix },
        ],
        example: statements(illustrationOf(record.page.example)[0]),
      };
    default:
      return short;
  }
}

/**
 * The name typed, where it is the name of several functions (#215): Return then opens the
 * short page that sets them side by side, and the preview shows them until one is chosen.
 */
export function severalTyped(
  typed: string,
  index: HelpIndex | null,
): { name: string; forms: { of: string; does: string; usage: string }[] } | null {
  const name = asTyped(typed);
  const forms = formsOf(index, name);
  if (forms.length < 2) return null;
  return {
    name,
    forms: forms.map((one) => ({
      of: one.words,
      does: one.function.summary,
      usage: one.function.usage,
    })),
  };
}
