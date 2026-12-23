// A test that runs Typst itself, under Node, so it is named `.node.test.ts`; it needs the
// Paper module built (`npm run build:paper`).
//
// The Article template and a paper's settings file (release 0.4, step 20; open decisions #124
// and #264): Typst reads the settings, a setting left out takes the template's, the page is
// A4 and US Letter one setting away, and what the template refuses is said of the setting.
// From release 0.4.1, step 11 (open decision #401, part 1): the twelve settings of the
// document and the page, each with its values and its default, and a paper that names none
// of them set as 0.4 set it.
import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import type { Said } from "./messages";
import { ARTICLE, ARTICLE_TEXT, LIST, LIST_TEXT, MAIN, mainOf, placed } from "./template";

const root = new URL("../../", import.meta.url);
const at = (path: string) => fileURLToPath(new URL(path, root));

interface Paper {
  add_font(bytes: Uint8Array): number;
  put_text(path: string, text: string): boolean;
  set(): string;
  pdf(created: number): Uint8Array;
  outline(): string;
  click(page: number, x: number, y: number): string;
  page_svg(index: number): string;
  spot(path: string, line: number, column: number): string;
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
function set(
  settings: string | null,
  writing = WRITING,
  more: Record<string, string> = {},
): { told: Set; paper: Paper } {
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
  if (settings !== null) paper.put_text(SETTINGS, settings);
  for (const [path, text] of Object.entries(more)) paper.put_text(path, text);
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
    expect(told.read).toEqual([LIST, ARTICLE, PAPER, SETTINGS]);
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

describe("the settings of the document and the page (release 0.4.1, step 11; open decision #401)", () => {
  const words = (count: number) => "Words of a paragraph that goes on. ".repeat(count);
  /** Four headings: two short paragraphs under the first, and writing enough for four pages. */
  const LONG = `= One\n\n${words(8)}\n\n${words(8)}\n\n= Two\n\n${words(16)}\n\n= Three\n\n${words(60)}\n\n= Four\n\n${words(300)}\n`;
  const HEAD = "title: A title\nauthor:\n  - name: A. Researcher\n    email: a@b.org\n";
  const bytes = (paper: Paper) => Buffer.from(paper.pdf(Number.NaN)).toString("latin1");
  const digest = (paper: Paper) => createHash("sha256").update(paper.pdf(Number.NaN)).digest("hex");
  const headings = (paper: Paper) =>
    (
      JSON.parse(paper.outline()) as {
        headings: { text: string; page: number; x: number; y: number }[];
      }
    ).headings;
  const figures = (paper: Paper) =>
    (JSON.parse(paper.outline()) as { figures: { supplement: string }[] }).figures;
  /** The glyphs drawn on a page: each letter, digit and sign is one. */
  const glyphs = (paper: Paper, index = 0) => (paper.page_svg(index).match(/<use /g) ?? []).length;
  /** Where a place of the writing stands on its page. */
  const spot = (paper: Paper, line: number) =>
    (JSON.parse(paper.spot(PAPER, line, 1)) as { spots: { page: number; x: number; y: number }[] })
      .spots[0]!;
  /** The template's word of a wrong value, and the line it is said at. */
  const refused = (settings: string) => {
    const { told } = set(settings);
    expect(told.ok, settings).toBe(false);
    expect(told.said, settings).toHaveLength(1);
    expect(told.said[0], settings).toMatchObject({ severity: "error", file: SETTINGS });
    return [told.said[0]?.message, told.said[0]?.line];
  };
  const base = set(HEAD, LONG);

  it("sets a paper that names none of them byte for byte as it was set before they were read", () => {
    // The same paper with every one of them written with its default beside it: Typst is told
    // nothing it was not told before, and the PDF is the same file.
    const defaults = [
      "columns: 1",
      "line-spacing: single",
      "indent: false",
      "page-numbers: foot-centre",
      "title-page: false",
      "line-numbers: false",
      "anonymous: false",
      "",
    ].join("\n");
    const written = set(HEAD + defaults, LONG);
    expect(written.told.said).toEqual([]);
    expect(digest(written.paper)).toBe(digest(base.paper));
    // (The sample paper's PDF is held to the bytes the desktop Typst wrote at 0.4 by the
    // module's own test, `paper/tests/pdf.rs`, and to the bytes kept at 0.4 by the browser's.)
    // A PDF is the same file twice, with every setting of the step in it.
    const all = [
      HEAD,
      "running-head: Short head",
      "lang: de-AT",
      "margin: {top: 3cm, sides: 2.5cm}",
      "columns: 2",
      "line-spacing: double",
      "indent: true",
      "page-numbers: foot-right",
      "title-page: true",
      "line-numbers: true",
      "",
    ].join("\n");
    const once = set(all, LONG);
    expect(once.told.said).toEqual([]);
    expect(digest(once.paper)).toBe(digest(set(all, LONG).paper));
    expect(digest(once.paper)).not.toBe(digest(base.paper));
  });

  it("sets a running head at the head of every page after the first", () => {
    const { told, paper } = set(`${HEAD}running-head: Short head\n`, LONG);
    expect(told.said).toEqual([]);
    // Its words are of a line of the template, at the right of the page's head: on the second
    // page and not on the first; with no running head nothing stands there.
    const at = (one: Paper, page: number) =>
      (JSON.parse(one.click(page, 480, 50)) as { file: string | null }).file;
    expect(at(paper, 1)).toBe(ARTICLE);
    expect(at(paper, 0)).toBeNull();
    expect(at(base.paper, 1)).toBeNull();
    // The writing stands where it stood.
    expect(headings(paper)).toEqual(headings(base.paper));
  });

  it("links an author's ORCID iD, and names the authors to write to", () => {
    const one = set(
      "title: A title\nauthor:\n  - name: A. Researcher\n    orcid: 0000-0002-1825-0097\n",
      LONG,
    );
    expect(one.told.said).toEqual([]);
    expect(bytes(one.paper)).toContain("https://orcid.org/0000-0002-1825-0097");
    expect(bytes(base.paper)).not.toContain("orcid.org");
    // The check letter of an iD may be X.
    expect(set("author:\n  - name: A\n    orcid: 0000-0002-1694-233X\n").told.said).toEqual([]);
    // A corresponding author: one line more in the head, so the writing begins lower.
    const two = set(`${HEAD}    corresponding: true\n`, LONG);
    expect(two.told.said).toEqual([]);
    expect(headings(two.paper)[0]!.y).toBeGreaterThan(headings(base.paper)[0]!.y + 10);
    expect(set(`${HEAD}    corresponding: false\n`, LONG).told.said).toEqual([]);
    expect(headings(set(`${HEAD}    corresponding: false\n`, LONG).paper)).toEqual(
      headings(base.paper),
    );
  });

  it("is in the language the settings name: its hyphenation, and Typst's word for a table", () => {
    // A narrow block of long German words, a box under it that fits the page only where the
    // words are broken as German breaks them, and a table.
    const sentence =
      "Die Arbeitslosenversicherung und die Krankenversicherungsbeiträge der Bundesrepublik Deutschland wurden durch Rechtsverordnungen der Wirtschaftsministerkonferenz grundlegend umgestaltet, wobei die Geschwindigkeitsbegrenzungen unberücksichtigt blieben. ";
    const german = `#block(width: 5cm)[${sentence.repeat(2)}]\n\n#rect(height: 220pt)\n\n= Danach\n\n#figure(table(columns: 2, [a], [b]), caption: [Eine Tabelle])\n`;
    const none = set("title: Ein Titel\n", german);
    const named = set("title: Ein Titel\nlang: de\n", german);
    const own = set("title: Ein Titel\n", `#set text(lang: "de")\n${german}`);
    expect(named.told.said).toEqual([]);
    expect(none.told.pages).toHaveLength(2);
    expect(named.told.pages).toHaveLength(1);
    // As a rule of the paper itself would have it.
    const stands = (paper: Paper) => headings(paper).map((one) => [one.page, one.x, one.y]);
    expect(stands(named.paper)).toEqual(stands(own.paper));
    expect(figures(none.paper)[0]?.supplement).toBe("Table");
    expect(figures(named.paper)[0]?.supplement).toBe("Tabelle");
    // The PDF says its language, with its region where one is named; a paper that names none
    // is left as it was.
    const said = (paper: Paper) => /\/Lang\s*\(([^)]*)\)/.exec(bytes(paper))?.[1];
    expect(said(none.paper)).toBe("en");
    expect(said(named.paper)).toBe("de");
    expect(said(set("lang: en-US\n").paper)).toBe("en-US");
    expect(said(set("lang: EN_gb\n").paper)).toBe("en-GB");
    // The list of the works cited is under "References" in English, and under Typst's own
    // word in another language.
    const cited = (lang: string | null) => {
      const { told, paper } = set(
        `bibliography: refs.bib\n${lang === null ? "" : `lang: ${lang}\n`}`,
        "= One\n\nAs @card1999 shows.\n",
        {
          "paper/refs.bib":
            "@book{card1999, author = {Card, David}, title = {Earnings}, year = {1999}}\n",
        },
      );
      expect(told.said, `${lang}`).toEqual([]);
      return headings(paper).at(-1)?.text;
    };
    expect(cited(null)).toBe("References");
    expect(cited("en-US")).toBe("References");
    expect(cited("de")).toBe("Bibliografie");
    expect(cited("fr")).toBe("Bibliographie");
    // The template's own words are in the language where it has them, and in English else.
    for (const lang of ["de", "fr", "es", "it", "pt", "nl", "en-GB"]) {
      const { told } = set(`title: A\nabstract: B\nkeywords: [c]\nlang: ${lang}\n`);
      expect(told.said, lang).toEqual([]);
    }
    expect(digest(set("title: A\nabstract: B\nlang: sv\n").paper)).not.toBe(
      digest(set("title: A\nabstract: B\nlang: de\n").paper),
    );
  });

  it("sets the margins the settings give, each a length, and the template's where one is left out", () => {
    const point = (length: number, unit: "cm" | "in") =>
      (unit === "cm" ? length / 2.54 : length) * 72;
    const wide = set("margin: {top: 4cm, bottom: 3cm, sides: 3cm}\n", LONG);
    expect(wide.told.said).toEqual([]);
    expect(headings(wide.paper)[0]!.x).toBeCloseTo(point(3, "cm"), 1);
    // The sides alone: the head and the foot are the template's.
    const plain = set("", LONG);
    const sides = set("margin:\n  sides: 1in\n", LONG);
    expect(headings(sides.paper)[0]!.x).toBeCloseTo(72, 1);
    expect(headings(sides.paper)[0]!.y).toBeCloseTo(headings(plain.paper)[0]!.y, 2);
    // The head alone, in each unit: the writing begins that much lower.
    const top = (written: string) => headings(set(`margin: {top: ${written}}\n`, LONG).paper)[0]!.y;
    expect(top("4cm") - top("3cm")).toBeCloseTo(point(1, "cm"), 1);
    expect(top("40mm")).toBeCloseTo(top("4cm"), 2);
    expect(top("72pt")).toBeCloseTo(top("1in"), 2);
    expect(headings(set("margin: {top: 4cm}\n", LONG).paper)[0]!.x).toBeCloseTo(
      headings(plain.paper)[0]!.x,
      2,
    );
    // The foot: more of it, and less writing on the page.
    expect(set("margin: {bottom: 8cm}\n", LONG).told.pages.length).toBeGreaterThan(
      plain.told.pages.length,
    );
  });

  it("sets the writing in two columns, the head of the paper across both", () => {
    // Twelve headings, each with a paragraph: enough for both columns of a page.
    const many = Array.from(
      { length: 12 },
      (_, index) => `= Part ${index + 1}\n\n${words(12)}\n`,
    ).join("\n");
    const two = set(`${HEAD}columns: 2\n`, many);
    const base = set(HEAD, many);
    expect(two.told.said).toEqual([]);
    const middle = 595.28 / 2;
    // A heading stands in the second column, which no heading of one column does; the first
    // begins under the head, at the left.
    expect(headings(two.paper).some((one) => one.x > middle)).toBe(true);
    expect(headings(base.paper).every((one) => one.x < middle)).toBe(true);
    expect(headings(two.paper)[0]!.x).toBeCloseTo(headings(base.paper)[0]!.x, 2);
    expect(headings(two.paper)[0]!.y).toBeGreaterThan(140);
    // The title is in the middle of the page, as with one column.
    const title = (one: Paper) => (JSON.parse(one.click(0, middle, 86)) as { file: string }).file;
    expect(title(two.paper)).toBe(ARTICLE);
    expect(set(`${HEAD}columns: 1\n`, many).told.pages).toHaveLength(base.told.pages.length);
  });

  it("sets the lines one and a half times and twice as far apart, a table's and a note's as they were", () => {
    // The second paragraph begins three lines' distances under the first: two within the
    // first, and the one between the two.
    // (The space between two paragraphs is 0.55 of the letters' size more than that between
    // two lines, at each spacing: it is taken off before the three are averaged.)
    const pitch = (paper: Paper) => (spot(paper, 5).y - spot(paper, 3).y - 0.55 * 11) / 3;
    const single = pitch(base.paper);
    const half = set(`${HEAD}line-spacing: one-and-a-half\n`, LONG);
    const double = set(`${HEAD}line-spacing: double\n`, LONG);
    expect(half.told.said).toEqual([]);
    expect(double.told.said).toEqual([]);
    expect(pitch(set(`${HEAD}line-spacing: single\n`, LONG).paper)).toBeCloseTo(single, 6);
    // (To within a hundredth: the template takes a capital's height as 0.65 of the letters'
    // size, and that of the face carried is 0.658.)
    expect(Math.abs(pitch(half.paper) / single - 1.5)).toBeLessThan(0.01);
    expect(Math.abs(pitch(double.paper) / single - 2)).toBeLessThan(0.01);
    expect(double.told.pages.length).toBeGreaterThan(half.told.pages.length);
    expect(half.told.pages.length).toBeGreaterThan(base.told.pages.length);
    // A table's caption of two lines takes the room it took.
    const captioned = `= One\n\n#figure(table(columns: 2, [a], [b]), caption: [${words(6)}])\n\n= Two\n`;
    const room = (settings: string) => {
      const found = headings(set(settings, captioned).paper);
      return found[1]!.y - found[0]!.y;
    };
    expect(room("line-spacing: double\n")).toBeCloseTo(room(""), 2);
  });

  it("sets in the first line of a paragraph that follows another, with no space between the two", () => {
    const indented = set(`${HEAD}indent: true\n`, LONG);
    expect(indented.told.said).toEqual([]);
    // The second paragraph under a heading: one and a half times the size of the letters in.
    expect(spot(indented.paper, 5).x - spot(base.paper, 5).x).toBeCloseTo(16.5, 1);
    // The first under a heading is not set in.
    expect(spot(indented.paper, 3).x).toBeCloseTo(spot(base.paper, 3).x, 2);
    // No space between the two: the second begins higher than it did.
    expect(spot(indented.paper, 5).y).toBeLessThan(spot(base.paper, 5).y - 5);
    expect(headings(set(`${HEAD}indent: false\n`, LONG).paper)).toEqual(headings(base.paper));
  });

  it("numbers the pages at the middle of the foot, at its right, or not at all", () => {
    const right = set(`${HEAD}page-numbers: foot-right\n`, LONG);
    const none = set(`${HEAD}page-numbers: none\n`, LONG);
    expect(right.told.said).toEqual([]);
    expect(none.told.said).toEqual([]);
    // One glyph fewer on the page that has no number, and the writing where it stood.
    expect(glyphs(none.paper)).toBe(glyphs(base.paper) - 1);
    expect(glyphs(right.paper)).toBe(glyphs(base.paper));
    expect(headings(none.paper)).toEqual(headings(base.paper));
    expect(digest(right.paper)).not.toBe(digest(base.paper));
    // Written as an American would write it.
    expect(digest(set(`${HEAD}page-numbers: foot-center\n`, LONG).paper)).toBe(digest(base.paper));
  });

  it("gives the head of the paper a page of its own, with no number, and begins the writing on page 1", () => {
    const apart = set(`${HEAD}abstract: An abstract.\ntitle-page: true\n`, LONG);
    expect(apart.told.said).toEqual([]);
    expect(apart.told.pages).toHaveLength(base.told.pages.length + 1);
    // The first heading is at the head of the second page.
    expect(headings(apart.paper)[0]).toMatchObject({ text: "One", page: 1 });
    expect(headings(apart.paper)[0]!.y).toBeLessThan(90);
    // The title's page holds the title, the author and the abstract, and no number: the
    // glyphs of its words, and none more.
    const one = set(`${HEAD}abstract: An abstract.\n`, "");
    expect(glyphs(apart.paper, 0)).toBe(glyphs(one.paper, 0) - 1);
    // A paper with nothing for its head has no empty page before it.
    expect(set("title-page: true\n", LONG).told.pages).toHaveLength(
      set("", LONG).told.pages.length,
    );
  });

  it("numbers the lines of the writing, and not those of the head or of a table", () => {
    const counted = set(
      `${HEAD}abstract: An abstract.\nline-numbers: true\n`,
      "= One\n\nA line.\n",
    );
    const plain = set(`${HEAD}abstract: An abstract.\n`, "= One\n\nA line.\n");
    expect(counted.told.said).toEqual([]);
    // Two lines of writing, numbered 1 and 2: two glyphs more.
    expect(glyphs(counted.paper)).toBe(glyphs(plain.paper) + 2);
    const tabled = "= One\n\n#figure(table(columns: 2, [a], [b]), caption: [A table])\n";
    expect(glyphs(set("line-numbers: true\n", tabled).paper)).toBe(
      glyphs(set("", tabled).paper) + 1,
    );
    expect(headings(counted.paper)).toEqual(headings(plain.paper));
  });

  it("hides who wrote the paper for review: on the page and in the PDF", () => {
    const people =
      "title: A title\nauthor:\n  - name: A. Researcher\n    affiliation: A department\n    email: a@b.org\n    orcid: 0000-0002-1825-0097\n    corresponding: true\n";
    const shown = set(people, LONG);
    const hidden = set(`${people}anonymous: true\n`, LONG);
    expect(hidden.told.said).toEqual([]);
    expect(described(shown.paper)).toContain("/Author(A. Researcher)");
    expect(bytes(hidden.paper)).not.toContain("/Author");
    expect(bytes(hidden.paper)).not.toContain("orcid.org");
    expect(described(hidden.paper)).toContain("/Title(A title)");
    // The page is as that of a paper with a title and no author.
    expect(digest(hidden.paper)).toBe(digest(set("title: A title\n", LONG).paper));
    expect(digest(set(`${people}anonymous: false\n`, LONG).paper)).toBe(digest(shown.paper));
  });

  it("refuses a value that is not one of a setting's, in a sentence said at the setting's line", () => {
    expect(refused("title: A\ncolumns: 3\n")).toEqual(["columns: this setting is `1` or `2`", 2]);
    expect(refused("line-spacing: 2\n")).toEqual([
      "line-spacing: this setting is `single`, `one-and-a-half` or `double`",
      1,
    ]);
    expect(refused("title: A\n\npage-numbers: top\n")).toEqual([
      "page-numbers: this setting is `foot-centre`, `foot-right` or `none`",
      3,
    ]);
    for (const name of ["indent", "title-page", "line-numbers", "anonymous"]) {
      expect(refused(`title: A\n${name}: yes\n`), name).toEqual([
        `${name}: this setting is \`true\` or \`false\``,
        2,
      ]);
      expect(set(`${name}: true\n`).told.said, name).toEqual([]);
      expect(set(`${name}:\n`).told.said, name).toEqual([]);
    }
    expect(refused("lang: english\n")).toEqual([
      "lang: a language is written as `en-GB`, `en-US` or `de`: its letters, then a hyphen and a region's two where one is meant",
      1,
    ]);
    expect(refused("title: A\nmargin: 2cm\n")).toEqual([
      "margin: this setting holds `top`, `bottom` and `sides`, each a length, as `{top: 2.5cm, bottom: 2.5cm, sides: 3cm}`",
      2,
    ]);
    expect(refused("margin: {left: 2cm}\n")).toEqual([
      "margin: `left` is not one of `top`, `bottom` or `sides`",
      1,
    ]);
    expect(refused("margin:\n  top: 2 cm\n")).toEqual([
      "margin: a length is written as `2.5cm`, `25mm`, `1in` or `72pt`",
      1,
    ]);
    expect(refused("running-head: [a, b]\n")).toEqual([
      "running-head: this setting is a line of text, and what is written here is not",
      1,
    ]);
    // What is written under an author is said at its own line, the author's who has it.
    expect(
      refused(
        "author:\n  - name: A\n    orcid: 0000-0002-1825-0097\n  - name: B\n    orcid: 1825-0097\n",
      ),
    ).toEqual([
      "orcid: `1825-0097` is not an ORCID iD, which is written as `0000-0002-1825-0097`",
      5,
    ]);
    expect(refused("author:\n  - name: A\n    corresponding: maybe\n")).toEqual([
      "corresponding: this setting is `true` or `false`",
      3,
    ]);
  });
});
