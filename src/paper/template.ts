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
import type { Said } from "./messages";

/** The folder of the app's own Typst files, as Typst sees it: no file of a project is in it. */
export const OWN = ".zemp/typst";
/** The main file Typst is given for a paper that has a settings file. */
export const MAIN = `${OWN}/main.typ`;
/** The Article template, where Typst finds it. */
export const ARTICLE = `${OWN}/article.typ`;
/** The Article template's text, as the build carries it (`paper/templates/article.typ`). */
export const ARTICLE_TEXT: string = article;

/** Whether a path is a settings file by its name: YAML. */
export const isYaml = (path: string): boolean => /\.ya?ml$/i.test(path);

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

/**
 * What a new paper's settings file holds: its title, from its name; the other settings as
 * lines to be uncommented, so that the file shows what may be written and the page shows
 * nothing its writer did not write; and the template and the paper, each the template's own.
 */
export function firstSettings(file: string): string {
  const paper = file.replace(/\.yml$/i, ".typ");
  return [
    `# The settings of the paper beside this file, ${paper}. Typst reads them as you type,`,
    "# and a setting left out takes the Article template's. A line begun with # is not read:",
    "# take the # and the space after it away to use the line.",
    `title: ${yamlText(titled(file))}`,
    "# author:",
    "#   - name: A. Researcher",
    "#     affiliation: Department of Economics",
    "# date: today",
    "# abstract: |",
    "#   What the paper asks, and what it finds, in a few sentences.",
    "# keywords: [first keyword, second keyword]",
    "",
    "template: article",
    "paper: a4          # or us-letter",
    "",
    "# The works the paper cites, as @key in its writing, are listed at its end from a file",
    "# of references, found from this file's folder:",
    `# bibliography: ${REFERENCES}`,
    "# citation-style: chicago-author-date",
    "",
  ].join("\n");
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

/** The line (from 1) of a setting in a settings file, by its name; `null` where it is not written. */
export function settingLine(text: string, name: string): number | null {
  const lines = text.split("\n");
  const at = lines.findIndex((line) => line.startsWith(`${name}:`));
  return at === -1 ? null : at + 1;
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
  return said.map((one) => {
    if (one.file === null || !isOwn(one.file)) return one;
    const own = one.message.replace(/^assertion failed: /, "");
    // Where Typst reads a setting at a line of the template (a file of references it cannot
    // find, a citation style it does not know), its words are of that setting.
    const read = one.file === ARTICLE ? settingAt(one.line) : null;
    const message = read === null ? own : `${read}: ${own}`;
    // A face the browser was not given is Typst's own warning, of the setting `font`.
    const name = /^unknown font family/.test(message) ? "font" : /^([a-z-]+): /.exec(message)?.[1];
    const line = text === null || name === undefined ? null : settingLine(text, name);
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
}
