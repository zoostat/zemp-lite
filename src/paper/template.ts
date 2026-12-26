// A paper's settings file and the Article template (release 0.4, step 20; open decisions
// #124 and #264). A paper is `paper/<name>.typ`, holding only its writing; where a file
// `<name>.yml` stands beside it, the paper is set by the Article template from the settings
// in that file, which Typst itself reads. A paper with no settings file beside it is set as
// it is written, as at 0.3.
//
// The paper carries no `#import` and no `#show`, so something else must apply the template:
// Typst is given a main file of the app's own, three lines that read the settings, apply
// the template and include the paper. That file and the template are in a folder of the
// app's own, which no file of a project can be in; they are held in memory, not written to
// the project. This file is what is known without Typst: the names, the main file's text,
// what a new paper's settings hold, and where what Typst says of the settings is placed.
import article from "../../paper/templates/article.typ?raw";
import list from "../../paper/templates/article.json?raw";
import { isYaml } from "../project/file-kinds";
import type { Said } from "./messages";
import { nearest } from "./references";

/** The folder of the app's own Typst files, as Typst sees it: no file of a project is in it. */
export const OWN = ".zemp/typst";
/** The main file Typst is given for a paper that has a settings file. */
export const MAIN = `${OWN}/main.typ`;
/** The Article template, where Typst finds it. */
export const ARTICLE = `${OWN}/article.typ`;
/** The Article template's text, as the build carries it (`paper/templates/article.typ`). */
export const ARTICLE_TEXT: string = article;
/**
 * The list of the settings the template reads, which the template itself reads beside it
 * (release 0.4.1, step 11; open decision #401): one list, so that what the app says of a
 * setting and what the template does with it cannot differ.
 */
export const LIST = `${OWN}/article.json`;
/** Its text, as Typst is given it. */
export const LIST_TEXT: string = list;

/** A setting of the list: its name, its kind, and what its kind needs. */
export interface Listed {
  name: string;
  /**
   * `text` is a line of text; `choice` one of `values`; `flag` is `true` or `false`;
   * `language` a language as `en-GB`; `margins` and `authors` hold the settings of `holds`;
   * `list` is a list of words, and `files` one file or a list of files.
   */
  kind: "text" | "choice" | "flag" | "language" | "margins" | "authors" | "list" | "files";
  /** The values of a choice, as they are written. */
  values?: string[];
  /** What the setting is where it is left out; absent where that is nothing. */
  default?: string | boolean;
  /** Other ways of writing a value, each with the value it means. */
  also?: Record<string, string>;
  /** The settings written under this one. */
  holds?: string[];
  /** The part of a new paper's settings file it is listed in. */
  section: string;
  /** The lines that write it in a new paper's settings file, the first begun with its name. */
  first: string[];
  /** What a new paper's settings file says of it, after its values. */
  note?: string;
  /** Whether a new paper's settings file writes it, where the others are lines not yet read. */
  written?: boolean;
}

const read = JSON.parse(list) as { sections: string[]; settings: Listed[]; later: string[] };
/** The settings the template reads, in the order of #401's table. */
export const SETTINGS: readonly Listed[] = read.settings;
/** The parts of a new paper's settings file, in their order. */
export const SECTIONS: readonly string[] = read.sections;
/**
 * The settings #401 names that no release reads yet: a paper that writes one is told that it
 * comes later, not that the name is unknown.
 */
export const LATER: readonly string[] = read.later;

// Whether a path is a settings file by its name, YAML: the rule lies in a small module of its
// own (release 0.5, step 7), and is given on from here to those who took it from here.
export { isYaml };

/** The settings file of a paper, by the paper's path: the same name beside it, in `.yml`. */
export const settingsOf = (paper: string): string => paper.replace(/\.typ$/i, ".yml");

/**
 * The paper a settings file is of, by the file's path: the paper of the same name beside it,
 * among the papers of the project. `null` where the file is no settings file, or no paper of
 * that name stands beside it.
 */
export function paperOf(settings: string, papers: readonly string[]): string | null {
  if (!/\.yml$/i.test(settings)) return null;
  return papers.find((paper) => settingsOf(paper) === settings) ?? null;
}

/** A path as Typst writes a string: from the project's root, with `\` and `"` escaped. */
const quoted = (path: string): string => `"/${path.replace(/\\/g, "\\\\").replace(/"/g, '\\"')}"`;

/**
 * The main file Typst is given for a paper with its settings: the settings are read, the
 * template set over the paper, and the paper included. The paper's own file stays as its
 * writer left it, and what it names beside itself is still found from where it stands.
 */
export function mainOf(paper: string, settings: string): string {
  // The folder the settings file stands in: the files it names (its references) are found
  // from there, as a reader of the file would expect.
  const folder = settings.includes("/") ? settings.slice(0, settings.lastIndexOf("/")) : "";
  return [
    `#import ${quoted(ARTICLE)}: article`,
    `#show: article.with(yaml(${quoted(settings)}), folder: ${folder === "" ? '""' : quoted(folder)})`,
    `#include ${quoted(paper)}`,
    "",
  ].join("\n");
}

/** Whether a file is one of the app's own, and none of the project's. */
export const isOwn = (path: string): boolean => path === OWN || path.startsWith(`${OWN}/`);

/** A title from a paper's file name: its first letter a capital. */
function titled(file: string): string {
  const name = file.replace(/\.(typ|yml)$/i, "");
  return `${name.charAt(0).toUpperCase()}${name.slice(1)}`;
}

/** A title as YAML writes a line of text: in quotes where a sign in it would mean something. */
function yamlText(text: string): string {
  return /^[\w][\w .,()'-]*$/.test(text) && !/\s$/.test(text) ? text : JSON.stringify(text);
}

/** The column a line's note begins at in a new paper's settings file, where the line is shorter. */
const NOTES_AT = 37;
/** The width of a heading of the file, with its rule. */
const RULED = 60;

/**
 * What a new paper's settings file says after a setting's line: its values where it is one
 * of a few (`a4 | us-letter`, `true | false`), then the list's own words of it. `null` for a
 * setting that needs none.
 */
export function noteOf(one: Listed): string | null {
  const values =
    one.kind === "choice" && (one.values?.length ?? 0) > 1
      ? (one.values ?? []).join(" | ")
      : one.kind === "flag"
        ? "true | false"
        : null;
  if (values === null) return one.note ?? null;
  return one.note === undefined ? values : `${values}: ${one.note}`;
}

/**
 * A setting's lines in a new paper's settings file: begun with `# ` where the setting is not
 * written, and its note after the first, where that is one line. The notes begin at one
 * column, whether their line is read or not.
 */
function linesOf(one: Listed, lines: readonly string[]): string[] {
  const begun = lines.map((line) => (one.written === true ? line : `# ${line}`));
  const note = noteOf(one);
  // A setting of several lines has no note: one after `abstract: |` would be the abstract's.
  if (note === null || begun.length > 1) return begun;
  const [line = ""] = begun;
  return [`${line.padEnd(NOTES_AT)}  # ${note}`];
}

/**
 * What a new paper's settings file holds (release 0.4.1, step 12; open decision #401): every
 * setting the template reads, in the order and under the headings of the list
 * (`article.json`), each with its values in a note. Its title, from its name, its template
 * and its paper are written; every other setting is a line to be uncommented, so that the
 * file shows what may be written and the page shows nothing its writer did not write. It is
 * made from the list the template reads, so the two cannot differ.
 */
export function firstSettings(file: string): string {
  const paper = file.replace(/\.yml$/i, ".typ");
  const out = [
    `# The settings of the paper beside this file, ${paper}.`,
    "# Typst reads them as you type, and a setting left out takes the Article",
    "# template's. A line begun with # is not read: take the # and the space",
    "# after it away to use the line.",
  ];
  for (const section of SECTIONS) {
    out.push("", `# ── ${section} `.padEnd(RULED, "─"));
    if (section === "References") {
      out.push(
        "# The works the paper cites, as @key in its writing, are listed at its",
        "# end from a file of references, found from this file's folder.",
      );
    }
    for (const one of SETTINGS.filter((each) => each.section === section)) {
      out.push(
        ...linesOf(one, one.name === "title" ? [`title: ${yamlText(titled(file))}`] : one.first),
      );
    }
  }
  out.push("");
  return out.join("\n");
}

/**
 * What a file of references holds when Zemp Lite makes it: lines that say what it is for,
 * and no entry. (A `%` begins a comment; the entry shown is not read, and is not listed.)
 */
export function firstReferences(): string {
  return [
    "% The works this paper cites, one entry each, as BibTeX writes them. A reference manager,",
    "% or a journal's page, gives an entry to paste here, whole. In the paper,",
    "% cite a work by its key: @mincer1974. A line begun with % is not read, as this entry:",
    "%",
    "% @book{mincer1974,",
    "%   author    = {Mincer, Jacob},",
    "%   title     = {Schooling, Experience, and Earnings},",
    "%   publisher = {National Bureau of Economic Research},",
    "%   year      = {1974}",
    "% }",
    "",
    "",
  ].join("\n");
}

/** What a new paper holds: a heading to write under. Its title is in its settings file. */
export function firstWriting(): string {
  return ["= Introduction", "", ""].join("\n");
}

/** The file of references a new paper's settings offer: `refs.bib`, at the project's root. */
export const REFERENCES = "../refs.bib";

/** Whether a path is a file of references by its name: BibTeX. */
export const isBib = (path: string): boolean => /\.bib$/i.test(path);

/**
 * The setting Typst reads at a line of the template (from 1): the line ends with `@setting`
 * and the setting's name. `null` where the line reads none.
 */
export function settingAt(line: number | null): string | null {
  if (line === null) return null;
  return /\/\/ @setting ([a-z-]+)\s*$/.exec(ARTICLE_TEXT.split("\n")[line - 1] ?? "")?.[1] ?? null;
}

/**
 * The line (from 1) of a setting in a settings file, by its name; `null` where it is not
 * written. A setting written under another (an author's `orcid`, a margin's `top`) is found
 * where no setting of the file itself has the name: the first such line, or, where `value`
 * is given, the first that holds that value, since each author may have one.
 */
export function settingLine(text: string, name: string, value?: string): number | null {
  const lines = text.split("\n");
  const at = lines.findIndex((line) => line.startsWith(`${name}:`));
  if (at !== -1) return at + 1;
  const under = lines
    .map((line, index) => ({ line, index }))
    .filter(({ line }) => new RegExp(`^\\s+(?:-\\s+)?${name}:`).test(line));
  // What a line writes for the setting: without the note after it, and without its quotes.
  const writes = (line: string): string =>
    line
      .slice(line.indexOf(":") + 1)
      .replace(/\s+#.*$/, "")
      .trim()
      .replace(/^(["'])(.*)\1$/, "$2");
  const holding =
    value === undefined ? undefined : under.find(({ line }) => writes(line) === value);
  const found = holding ?? under[0];
  return found === undefined ? null : found.index + 1;
}

/** A name written in a settings file that the template does not read. */
export interface Unread {
  /** The name as it is written. */
  name: string;
  /** Its line, from 1. */
  line: number;
  /** The setting it is written under (`author`), or `null` for one of the file itself. */
  under: string | null;
  /** The nearest name the template reads there, or `null` where none is near. */
  near: string | null;
  /** Whether it is a setting #401 names that no release reads yet. */
  later: boolean;
}

/**
 * The names a settings file writes that the template does not read (release 0.4.1, step 12;
 * open decision #401): a setting of the file itself that is not in the list, and what is
 * written under `author` that an author does not hold. Each with the nearest name the list
 * has, where one is near. A line that is not read (`# ...`), the lines of a text of several
 * lines, and what stands between braces are passed over: what a margin holds is the
 * template's to refuse.
 */
export function unread(text: string): Unread[] {
  const found: Unread[] = [];
  const names = SETTINGS.map((one) => one.name);
  let under: Listed | null = null;
  text.split("\n").forEach((line, index) => {
    if (/^\s*(#.*)?$/.test(line)) return;
    const own = /^([A-Za-z][\w-]*)\s*:/.exec(line)?.[1];
    if (own !== undefined) {
      under = SETTINGS.find((one) => one.name === own) ?? null;
      if (under !== null) return;
      found.push({
        name: own,
        line: index + 1,
        under: null,
        near: nearest(own, names),
        later: LATER.includes(own),
      });
      return;
    }
    // What is written under an author: each name is one an author holds.
    if (under?.kind !== "authors") return;
    const held = /^\s*(?:-\s+)?([A-Za-z][\w-]*)\s*:/.exec(line)?.[1];
    const holds = under.holds ?? [];
    if (held === undefined || holds.includes(held)) return;
    found.push({
      name: held,
      line: index + 1,
      under: under.name,
      near: nearest(held, holds),
      later: false,
    });
  });
  return found;
}

/**
 * What Zemp Lite says of each such name, at its line of the settings file: a warning, since
 * Typst sets the paper without it, with the nearest name to be put in its place by one press.
 */
export function unreadSaid(settings: string, text: string | null): Said[] {
  if (text === null) return [];
  return unread(text).map((one) => {
    const where = one.under === null ? "of the Article template" : `an ${one.under} holds`;
    const message = one.later
      ? `\`${one.name}\` is a setting of a later release. This one does not read it yet.`
      : one.near === null
        ? `\`${one.name}\` is not a setting ${where}. It is not read.`
        : `\`${one.name}\` is not a setting ${where}. The nearest is \`${one.near}\`.`;
    return {
      severity: "warning",
      message,
      file: settings,
      line: one.line,
      column: 1,
      end_line: one.line,
      end_column: 1,
      from: null,
      to: null,
      hints: [],
      ...(one.later ? {} : { mend: { was: one.name, now: one.near, as: "setting" as const } }),
    };
  });
}

/** The faces Zemp Lite carries for a paper (`paper/fonts`), as a setting names them. */
export const CARRIED: readonly string[] = [
  "Libertinus Serif",
  "Libertinus Math",
  "DejaVu Sans Mono",
];

/** A font file, by its name: a face or a collection of faces. */
export const isFont = (path: string): boolean => /\.(otf|ttf|ttc|otc)$/i.test(path);

/**
 * The setting of a settings file that names a face, capitals apart (Typst says a face in
 * small letters): its name, and the face as it is written there. `null` where none does.
 */
function facedBy(text: string | null, face: string): { name: string; written: string } | null {
  if (text === null) return null;
  for (const line of text.split("\n")) {
    const found = /^(font|heading-font|math-font|code-font):\s*(.*)$/.exec(line);
    if (found === null) continue;
    const written = (found[2] ?? "")
      .replace(/\s+#.*$/, "")
      .trim()
      .replace(/^(["'])(.*)\1$/, "$2");
    if (written.toLowerCase() === face.toLowerCase()) return { name: found[1] ?? "font", written };
  }
  return null;
}

/** A language as a settings file names it: `en-GB`, `en-US`, `de`. */
export interface Language {
  /** Its letters, small: `en`. */
  lang: string;
  /** Its region's two letters, small (`gb`), or `null` where it names none. */
  region: string | null;
}

/**
 * The language a settings file names in `lang`, as the template reads it; `null` where it
 * names none, or names what is no language. (Spelling asks, before Typst has set the paper.)
 */
export function languageOf(text: string | null): Language | null {
  if (text === null) return null;
  for (const line of text.split("\n")) {
    const written = /^lang:\s*(.*)$/.exec(line)?.[1];
    if (written === undefined) continue;
    const value = written
      .replace(/\s+#.*$/, "")
      .trim()
      .replace(/^(["'])(.*)\1$/, "$2")
      .trim();
    const found = /^([A-Za-z]{2,3})(?:[-_]([A-Za-z]{2}))?$/.exec(value);
    if (found === null) return null;
    return { lang: (found[1] ?? "").toLowerCase(), region: found[2]?.toLowerCase() ?? null };
  }
  return null;
}

/**
 * What Typst said of a setting, placed for its reader. The template refuses a setting it
 * cannot use in a sentence that begins with the setting's name (`paper: …`), and Typst says
 * that of a line of the template, which is none of the reader's; so each such thing is said
 * of the settings file instead, at the line of the setting where it is written there. What
 * Typst says of the settings file itself (a line it cannot read) and of the paper is left
 * as it is. What Typst says of a line of the template where it reads a setting (`settingAt`)
 * is said of that setting, with the setting's name before it.
 */
export function placed(said: readonly Said[], settings: string, text: string | null): Said[] {
  const moved = said.map((one) => {
    if (one.file === null || !isOwn(one.file)) return one;
    const own = one.message.replace(/^assertion failed: /, "");
    // Where Typst reads a setting at a line of the template (a file of references it cannot
    // find, a citation style it does not know), its words are of that setting.
    const read = one.file === ARTICLE ? settingAt(one.line) : null;
    const typst = read === null ? own : `${read}: ${own}`;
    // A face the browser was not given is Typst's own warning. It is said plainly, of the
    // setting that names the face: `font`, or one of the three beside it.
    const face = /^unknown font family: (.+)$/.exec(typst)?.[1];
    const naming = face === undefined ? null : facedBy(text, face);
    const message =
      face === undefined
        ? typst
        : `${naming?.name ?? "font"}: Zemp Lite has no face named \`${naming?.written ?? face}\`, and no file of \`font-files\` gives one. Its faces are ${CARRIED.slice(0, -1).join(", ")} and ${CARRIED.at(-1) ?? ""}.`;
    const name = /^([a-z-]+): /.exec(message)?.[1];
    // Where the template names what was written (an author's ORCID iD), the line is the one
    // that holds it.
    const written = /^[a-z-]+: `([^`]+)` /.exec(message)?.[1];
    const line = text === null || name === undefined ? null : settingLine(text, name, written);
    return {
      ...one,
      message,
      file: settings,
      line,
      column: line === null ? null : 1,
      end_line: line,
      end_column: line === null ? null : 1,
      from: null,
      to: null,
    };
  });
  // Typst says a face it does not have once for each place the template uses it (a heading,
  // the title): of the settings file that is one thing, said once.
  return moved.filter(
    (one, index) =>
      one.file !== settings ||
      moved.findIndex(
        (other) =>
          other.file === one.file &&
          other.line === one.line &&
          other.severity === one.severity &&
          other.message === one.message,
      ) === index,
  );
}
