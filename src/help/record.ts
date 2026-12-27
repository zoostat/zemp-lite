// A help page as the engine gives it (open decision #388; Zeff 0.11.0, format 1): what
// `zeff help <name> --format json` prints, and what the worker answers a request for a page
// with. A record names its kind, gives the page in its parts and the notes beside it, and
// keeps the page as printed in `text`. Help sets a page from the parts (`parts.ts`), and the
// build holds that the parts, joined, are the text (`written.ts`, `tools/help-pages.mjs`).
// The names of the members are the engine's.
import type { LanguageIndex, LanguagePage, MethodPage, MethodsIndex } from "../engine/messages";

/** The format of a record this release reads. */
export const FORMAT = 1;

/** A piece of a page's prose: a paragraph, a heading inside a part, a list, or a table of three columns. */
export type Prose =
  | { kind: "paragraph"; text: string }
  | { kind: "heading"; text: string }
  | { kind: "list"; items: string[] }
  | { kind: "table"; head: string[]; rows: string[][] };

/** An example: its caption where it has one, its statements, and what the engine printed for them. */
export interface RecordExample {
  caption: string | null;
  code: string[];
  output: string[];
}

/** An argument of a function: an option is written with its name and a colon. */
export interface RecordArgument {
  name: string;
  option: boolean;
  type: string;
  /** What an option is where the call leaves it out; `null` where the page names none. */
  default: string | null;
  /** Whether its description is one that several functions share. */
  shared: boolean;
  text: string;
}

/** A function's page. */
export interface FunctionParts {
  name: string;
  /** What it is called on, where its name has two functions: `of a frame`. */
  on: string | null;
  summary: string;
  package: string;
  tier: number;
  since: string;
  status: string;
  class: string;
  /**
   * `null` for a whole page. While the engine is without its help file, the sentence that
   * says where the rest is: the page then has its usage and its arguments and nothing else.
   */
  waiting: string | null;
  in_brief: Prose[];
  usage: string;
  description: Prose[];
  arguments: RecordArgument[];
  value: Prose[];
  /** The methods of its result by group; `null` where its value is no result. */
  methods: { group: string; names: string[] }[] | null;
  missing_values: Prose[];
  details: Prose[];
  /** Its warnings by code, and its notes, whose code is `null`. */
  messages: { code: string | null; when: string }[];
  mistake: { before: Prose[]; example: RecordExample | null; after: Prose[] } | null;
  coming_from: { equivalent: string | null; blocks: Prose[] } | null;
  related: Prose[];
  accuracy: { class: string; reference: string | null; last_run: string | null };
  references: string[];
  see_also: string[];
  examples: RecordExample[];
}

/** The chooser of a name with two functions. */
export interface FunctionsParts {
  name: string;
  functions: { on: string; summary: string; usage: string; package: string; ask: string }[];
}

/** A shipped dataset's page. */
export interface DatasetParts {
  name: string;
  summary: string;
  source_kind: string;
  rows: number;
  columns: number;
  panel: { unit: string; time: string } | null;
  licence: string;
  description: Prose[];
  format: {
    name: string;
    type: string;
    label: string;
    unit: string;
    values: string;
    missing: number;
  }[];
  source: Prose[];
  generation: Prose[];
  licence_and_citation: Prose[];
  references: string[];
  see_also: string[];
  examples: RecordExample[];
}

/** A package's list of functions. */
export interface PackageParts {
  name: string;
  tier: number;
  planned: number;
  functions: { name: string; on: string | null; summary: string }[];
}

/** A code's explained page. Its example is given as its lines, a statement typed after `> `. */
export interface CodeParts {
  code: string;
  kind: string;
  title: string;
  meaning: string;
  causes: string[];
  example: string[];
  fix: string;
  link: string;
  text: string;
  markdown: string;
}

/** A function of the project's own, written with its notes above it. */
export interface OwnFunction {
  name: string;
  module: string | null;
  file: string;
  summary: string;
  usage: string;
  description: string[];
  arguments: { name: string; type: string | null; given: string | null; text: string | null }[];
  value: { type: string; text: string | null };
  details: string[];
  references: string[];
  see_also: string[];
  examples: RecordExample[];
}

/** The functions of the project of one name: one, or in several modules more. */
export interface ProjectParts {
  functions: OwnFunction[];
}

/** A line beside a page, or in the place of one, and what it is about. */
export interface RecordNote {
  about: string;
  text: string;
}

interface Of<Kind extends string, Page> {
  type: "help";
  format: number;
  /** The name as it was asked for. */
  name: string;
  kind: Kind;
  page: Page;
  notes: RecordNote[];
  /** The page as `zeff help` prints it. */
  text: string;
}

/** What the engine gives for a name. */
export type HelpRecord =
  | Of<"function", FunctionParts>
  | Of<"functions", FunctionsParts>
  | Of<"dataset", DatasetParts>
  | Of<"package", PackageParts>
  | Of<"code", CodeParts>
  | Of<"methods", MethodsIndex>
  | Of<"method", MethodPage>
  | Of<"language", LanguageIndex>
  | Of<"language_page", LanguagePage>
  | Of<"project", ProjectParts>
  /** No page: the notes say what there is to say of the name. */
  | Of<"notice", null>;

/** What a request for a page is answered with: the record, or the engine's sentence. */
export interface HelpFound {
  record: HelpRecord | null;
  message: string;
}

/**
 * Whether a record is a function's page without the rest of it: the engine is without its
 * help file, and the page says where the rest is.
 */
export const withoutRest = (record: HelpRecord | null): boolean =>
  record !== null && record.kind === "function" && record.page.waiting !== null;
