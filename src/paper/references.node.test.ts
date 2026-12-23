// A test that runs Typst itself, under Node, so it is named `.node.test.ts`; it needs the
// Paper module built (`npm run build:paper`).
//
// Citations and cross-references (release 0.4, step 21; open decision #124): the settings
// name a file of references, Typst lists the works the paper cites in the settings' style,
// a table and a figure are referred to by their labels, and a name Typst does not know is
// said in the reader's words with the nearest name there is.
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import type { Said } from "./messages";
import { checked, entriesOf, labelsOf } from "./references";
import { ARTICLE, ARTICLE_TEXT, LIST, LIST_TEXT, MAIN, mainOf, placed } from "./template";

const root = new URL("../../", import.meta.url);
const at = (path: string) => fileURLToPath(new URL(path, root));

interface Paper {
  add_font(bytes: Uint8Array): number;
  put_text(path: string, text: string): boolean;
  set(): string;
  outline(): string;
}
interface Set {
  ok: boolean;
  pages: [number, number][];
  said: Said[];
  missing: string[];
  read: string[];
}

const PAPER = "paper/paper.typ";
const SETTINGS = "paper/paper.yml";
const REFS = "refs.bib";
// Two works, as a reference manager writes them (the sample paper's own file is held by
// the sample's test).
const BIB = [
  "@book{mincer1974,",
  "  author    = {Mincer, Jacob},",
  "  title     = {Schooling, Experience, {and} Earnings},",
  "  publisher = {National Bureau of Economic Research},",
  "  year      = {1974}",
  "}",
  "",
  "@article{card1999,",
  "  author  = {Card, David},",
  "  title   = {The Causal Effect of Education on Earnings},",
  "  journal = {Journal of Tests},",
  "  volume  = {3},",
  "  pages   = {1801--1863},",
  "  year    = {1999}",
  "}",
  "",
].join("\n");
const NAMED = "title: A title\nbibliography: ../refs.bib\n";

/**
 * A paper set by the template: its writing, its settings, and the other files it is given.
 * What Typst said is placed and worded as the live page does it.
 */
function set(
  writing: string,
  settings: string,
  files: Record<string, string> = { [REFS]: BIB },
): { told: Set; headings: string[] } {
  const built = at("paper/pkg/node/zemp_paper.js");
  expect(existsSync(built), "the Paper module is not built: run `npm run build:paper` first").toBe(
    true,
  );
  const module = createRequire(import.meta.url)(built) as { Paper: new (main: string) => Paper };
  const paper = new module.Paper(MAIN);
  for (const name of readdirSync(at("paper/fonts")).sort()) {
    if (/\.(otf|ttf)$/.test(name)) paper.add_font(readFileSync(at(`paper/fonts/${name}`)));
  }
  paper.put_text(MAIN, mainOf(PAPER, SETTINGS));
  paper.put_text(ARTICLE, ARTICLE_TEXT);
  paper.put_text(LIST, LIST_TEXT);
  paper.put_text(PAPER, writing);
  paper.put_text(SETTINGS, settings);
  for (const [path, text] of Object.entries(files)) paper.put_text(path, text);
  const told = JSON.parse(paper.set()) as Set;
  const said = checked(placed(told.said, SETTINGS, settings), {
    references: told.read
      .filter((path) => path.endsWith(".bib"))
      .map((path) => ({ path, entries: entriesOf(files[path] ?? "") })),
    labels: labelsOf(writing),
  });
  const headings = (JSON.parse(paper.outline()) as { headings: { text: string }[] }).headings.map(
    (one) => one.text,
  );
  return { told: { ...told, said }, headings };
}

const where = (one: Said | undefined) =>
  one === undefined ? null : [one.severity, one.file, one.line, one.message];

describe("a paper that cites from the file of references its settings name", () => {
  it("is set with nothing said, the works it cites listed under References at its end", () => {
    const { told, headings } = set(
      "= Introduction\n\nThe classic estimates @mincer1974 @card1999.\n",
      NAMED,
    );
    expect(told.said).toEqual([]);
    expect(told.ok).toBe(true);
    // The file is found from the folder of the settings file, and read.
    expect(told.read).toEqual([LIST, ARTICLE, PAPER, SETTINGS, REFS]);
    expect(headings).toEqual(["Introduction", "References"]);
  });

  it("sets no list, and no heading of one, where it cites nothing", () => {
    const { told, headings } = set("= Introduction\n\nNo work is cited.\n", NAMED);
    expect(told.said).toEqual([]);
    expect(headings).toEqual(["Introduction"]);
    // The file is read all the same: a key typed next is known at once.
    expect(told.read).toContain(REFS);
  });

  it("takes the file from the project's root where it is so written, and a list of files", () => {
    const cited = "= Introduction\n\nSee @mincer1974 and @able2001.\n";
    const more = "@book{able2001, author = {Able, Ann}, title = {A Book}, year = 2001}\n";
    const { told, headings } = set(cited, "bibliography: [/refs.bib, more.bib]\n", {
      [REFS]: BIB,
      "paper/more.bib": more,
    });
    expect(told.said).toEqual([]);
    expect(told.read).toEqual([LIST, ARTICLE, "paper/more.bib", PAPER, SETTINGS, REFS]);
    expect(headings).toEqual(["Introduction", "References"]);
  });

  it("is set in the style the settings name, and refuses one Typst does not know at that setting", () => {
    const cited = "See @card1999.\n";
    expect(set(cited, `${NAMED}citation-style: apa\n`).told.said).toEqual([]);
    const { told } = set(cited, `${NAMED}citation-style: chicago\n`);
    expect(told.ok).toBe(false);
    expect(told.said.map(where)).toEqual([
      ["error", SETTINGS, 3, "citation-style: unknown style: chicago"],
    ]);
  });

  it("asks for the file where the project has not given it, and says so at the setting", () => {
    const { told } = set("See @card1999.\n", NAMED, {});
    expect(told.ok).toBe(false);
    expect(told.missing).toEqual([REFS]);
    expect(where(told.said[0])?.slice(0, 3)).toEqual(["error", SETTINGS, 2]);
    expect(told.said[0]?.message).toMatch(/^bibliography: file not found/);
  });

  it("refuses a setting that names no file, in the template's words", () => {
    const { told } = set("Text.\n", "bibliography: 3\n");
    expect(told.said.map(where)).toEqual([
      [
        "error",
        SETTINGS,
        1,
        "bibliography: this setting names a file of references, as `refs.bib`, or a list of such files",
      ],
    ]);
  });

  it("has Typst's own words of a line of the file it cannot read, at that line of the file", () => {
    const faulty =
      "@book{a,\n  author = {A},\n  title = {T\n}\n\n@book{b, author = {B}, year = 1999}\n";
    const { told } = set("See @b.\n", NAMED, { [REFS]: faulty });
    expect(told.ok).toBe(false);
    expect(told.said.map(where)).toEqual([
      ["error", REFS, 6, "failed to parse BibLaTeX (expected comma)"],
    ]);
  });
});

describe("a name the paper cites or refers to that is not there", () => {
  it("is said at its place, with the nearest entry and who wrote it", () => {
    const { told } = set("= Introduction\n\nThe estimates @mincr1974 @card1999.\n", NAMED);
    expect(told.ok).toBe(false);
    expect(told.said).toHaveLength(1);
    const one = told.said[0]!;
    expect([one.file, one.line, one.column, one.end_column]).toEqual([PAPER, 3, 15, 25]);
    expect(one.message).toBe(
      "No entry mincr1974 in refs.bib. The nearest is mincer1974, Mincer (1974).",
    );
    expect(one.mend).toEqual({ was: "mincr1974", now: "mincer1974" });
  });

  it("is a label where the nearest name is one: a table and a figure are referred to by theirs", () => {
    const writing = [
      "@tbl-main gives the fit, and @fig-wage shows it.",
      "",
      "#figure(table(columns: 2)[a][b], caption: [A table.]) <tbl-main>",
      "#figure(rect(), caption: [A figure.]) <fig-wage>",
      "",
    ].join("\n");
    expect(set(writing, NAMED).told.said).toEqual([]);
    const { told } = set(writing.replace("@tbl-main", "@tbl-mian"), NAMED);
    expect(told.said.map((one) => [one.line, one.message, one.mend])).toEqual([
      [
        1,
        "Nothing in the paper is labelled tbl-mian, and refs.bib has no entry of that name. The nearest is the label tbl-main.",
        { was: "tbl-mian", now: "tbl-main" },
      ],
    ]);
  });

  it("is said with no name offered where none is near, and where the paper names no file of references", () => {
    const { told } = set("See @zzz.\n", NAMED);
    expect(told.said.map((one) => [one.message, one.mend])).toEqual([
      [
        "Nothing in the paper is labelled zzz, and refs.bib has no entry of that name.",
        { was: "zzz", now: null },
      ],
    ]);
    const bare = set("See @card1999.\n", "title: A title\n", {});
    expect(bare.told.said.map((one) => one.message)).toEqual([
      "Nothing in the paper is labelled card1999, and its settings name no file of references.",
    ]);
  });
});
