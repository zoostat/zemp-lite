// A test that runs Typst itself, under Node, so it is named `.node.test.ts`; it needs the
// Paper module built (`npm run build:paper`).
//
// The Article template and a paper's settings file (release 0.4, step 20; open decisions #124
// and #264): Typst reads the settings, a setting left out takes the template's, the page is
// A4 and US Letter one setting away, and what the template refuses is said of the setting.
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import type { Said } from "./messages";
import { ARTICLE, ARTICLE_TEXT, MAIN, mainOf, placed } from "./template";

const root = new URL("../../", import.meta.url);
const at = (path: string) => fileURLToPath(new URL(path, root));

interface Paper {
  add_font(bytes: Uint8Array): number;
  put_text(path: string, text: string): boolean;
  set(): string;
  pdf(created: number): Uint8Array;
  outline(): string;
  click(page: number, x: number, y: number): string;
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
const WRITING = "= Introduction\n\nA paragraph, with $x^2$ in it.\n";

/** A paper set by the template from these settings: what Typst said, and the paper. */
function set(settings: string | null, writing = WRITING): { told: Set; paper: Paper } {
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
  paper.put_text(PAPER, writing);
  if (settings !== null) paper.put_text(SETTINGS, settings);
  const told = JSON.parse(paper.set()) as Set;
  return { told: { ...told, said: placed(told.said, SETTINGS, settings) }, paper };
}

/** The PDF's own description of itself, where its title, authors and keywords are written. */
const described = (paper: Paper): string =>
  /<<\/Title[^>]*>>|<<[^>]*\/Creator\(Typst[^>]*>>/.exec(
    Buffer.from(paper.pdf(Number.NaN)).toString("latin1"),
  )?.[0] ?? "";

const size = (told: Set) => told.pages[0]?.map((side) => Math.round(side * 100) / 100);
const A4 = [595.28, 841.89];
const LETTER = [612, 792];

describe("a paper set by the Article template from its settings file", () => {
  it("is set with nothing said, reading its settings, and its mathematics needs no line of the paper", () => {
    const { told } = set("title: A title\n");
    expect(told.said).toEqual([]);
    expect(told.ok).toBe(true);
    expect(told.missing).toEqual([]);
    // What Typst read besides the app's main file: the template, the paper and its settings.
    expect(told.read).toEqual([ARTICLE, PAPER, SETTINGS]);
    expect(told.pages).toHaveLength(1);
  });

  it("reads the title, the authors and the keywords into the paper", () => {
    const { told, paper } = set(
      [
        "title: What a year of schooling adds",
        "author:",
        "  - name: A. Researcher",
        "    affiliation: Department of Economics",
        "  - name: B. Writer",
        "date: 1 December 2026",
        "abstract: |",
        "  The first line of the abstract,",
        "  and its second.",
        "keywords: [schooling, wages]",
        "",
      ].join("\n"),
    );
    expect(told.said).toEqual([]);
    const about = described(paper);
    expect(about).toContain("/Title(What a year of schooling adds)");
    expect(about).toContain("/Author(A. Researcher, B. Writer)");
    expect(about).toContain("/Keywords(schooling, wages)");
    // The head of the paper takes room above the writing: the heading stands lower than
    // in a paper with no title.
    const y = (one: Paper) =>
      (JSON.parse(one.outline()) as { headings: { text: string; y: number }[] }).headings[0]?.y ??
      0;
    expect(y(paper)).toBeGreaterThan(y(set("").paper) + 100);
  });

  it("takes an author as one name or a list of names, and keywords as one line", () => {
    const one = set("author: A. Researcher\nkeywords: schooling, wages\n");
    expect(one.told.said).toEqual([]);
    expect(described(one.paper)).toContain("/Author(A. Researcher)");
    expect(described(one.paper)).toContain("/Keywords(schooling, wages)");
    const two = set("author: [A. Researcher, B. Writer]\n");
    expect(two.told.said).toEqual([]);
    expect(described(two.paper)).toContain("/Author(A. Researcher, B. Writer)");
    // A title that is a number is its digits.
    expect(described(set("title: 2026\n").paper)).toContain("/Title(2026)");
  });

  it("takes the template's for every setting left out: an empty file, a file of comments, a setting with nothing after it", () => {
    for (const settings of ["", "# nothing yet\n", "title:\nauthor:\npaper:\nfont:\n"]) {
      const { told, paper } = set(settings);
      expect(told.said, settings).toEqual([]);
      expect(told.ok, settings).toBe(true);
      expect(size(told), settings).toEqual(A4);
      expect(described(paper), settings).not.toContain("/Title");
    }
  });

  it("is on A4, and on US Letter where the settings say so", () => {
    expect(size(set("title: A\n").told)).toEqual(A4);
    expect(size(set("paper: a4\n").told)).toEqual(A4);
    expect(size(set("paper: A4\n").told)).toEqual(A4);
    expect(size(set("paper: us-letter\n").told)).toEqual(LETTER);
    expect(size(set("paper: letter\n").told)).toEqual(LETTER);
  });

  it("leaves the paper's own rules the last word", () => {
    const { told } = set("paper: us-letter\n", `#set page(paper: "a5")\n${WRITING}`);
    expect(told.said).toEqual([]);
    expect(size(told)).toEqual([419.53, 595.28]);
  });

  it("refuses a paper it is not set on, said at the setting's line", () => {
    const { told } = set("title: A\npaper: a5\n");
    expect(told.ok).toBe(false);
    expect(told.said).toEqual([
      expect.objectContaining({
        severity: "error",
        message: "paper: the Article template is set on `a4` or on `us-letter`",
        file: SETTINGS,
        line: 2,
      }),
    ]);
  });

  it("refuses a template it does not have, and a setting that is not a line of text", () => {
    expect(set("template: thesis\n").told.said).toEqual([
      expect.objectContaining({
        message: "template: Zemp Lite has one template, `article`",
        file: SETTINGS,
        line: 1,
      }),
    ]);
    expect(set("template: article\n").told.said).toEqual([]);
    expect(set("title: [a, b]\n").told.said).toEqual([
      expect.objectContaining({
        message: "title: this setting is a line of text, and what is written here is not",
        file: SETTINGS,
        line: 1,
      }),
    ]);
    expect(set("- one\n- two\n").told.said).toEqual([
      expect.objectContaining({
        message: "settings: the file holds its settings one to a line, as `title: A title`",
        file: SETTINGS,
        line: null,
      }),
    ]);
  });

  it("has Typst's own words of a line of the settings it cannot read, at that line", () => {
    const { told } = set("title: A\nauthor:\n  - name: A\n   affiliation: B\n");
    expect(told.ok).toBe(false);
    expect(told.said).toHaveLength(1);
    expect(told.said[0]).toMatchObject({ severity: "error", file: SETTINGS, line: 4 });
    expect(told.said[0]?.message).toMatch(/^failed to parse YAML/);
  });

  it("warns of a face the browser was not given, at the setting `font`, and sets the paper", () => {
    const { told } = set("title: A\nfont: Nosuch Face\n");
    expect(told.ok).toBe(true);
    expect(told.said[0]).toMatchObject({ severity: "warning", file: SETTINGS, line: 2 });
    expect(told.said[0]?.message).toMatch(/^unknown font family/);
    // A face that is carried is used with nothing said.
    expect(set("font: DejaVu Sans Mono\n").told.said).toEqual([]);
  });

  it("has the title's words be of the template, so that a press on them leads to the settings", () => {
    const { paper } = set("title: A title of the paper\n");
    // The title, in the middle of the page's width, 80 points down; and the heading below
    // it, which is the paper's own.
    const place = (y: number) =>
      (JSON.parse(paper.click(0, 595.28 / 2, y)) as { file: string | null }).file;
    expect(place(80)).toBe(ARTICLE);
    const heading = (JSON.parse(paper.outline()) as { headings: { x: number; y: number }[] })
      .headings[0];
    expect(
      (
        JSON.parse(paper.click(0, (heading?.x ?? 0) + 10, (heading?.y ?? 0) + 4)) as {
          file: string;
        }
      ).file,
    ).toBe(PAPER);
  });

  it("says that the settings file is not there, of the settings file, where it is gone", () => {
    const { told } = set(null);
    expect(told.ok).toBe(false);
    expect(told.missing).toEqual([SETTINGS]);
    expect(told.said[0]).toMatchObject({ severity: "error", file: SETTINGS, line: null });
  });
});
