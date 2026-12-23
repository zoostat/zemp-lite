// A test that runs Typst itself, under Node, so it is named `.node.test.ts`; it needs the
// Paper module built (`npm run build:paper`).
//
// The Article template and a paper's settings file (release 0.4, step 20; open decisions #124
// and #264): Typst reads the settings, a setting left out takes the template's, the page is
// A4 and US Letter one setting away, and what the template refuses is said of the setting.
// From release 0.4.1, step 11 (open decision #401, part 1): the twelve settings of the
// document and the page, each with its values and its default, and a paper that names none
// of them set as 0.4 set it. From step 12: the settings of fonts, links and the PDF, and a
// new paper's settings file, which Typst sets with every one of its lines put to use.
import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import type { Said } from "./messages";
import {
  ARTICLE,
  ARTICLE_TEXT,
  LIST,
  LIST_TEXT,
  MAIN,
  firstSettings,
  mainOf,
  placed,
  unread,
} from "./template";

const root = new URL("../../", import.meta.url);
const at = (path: string) => fileURLToPath(new URL(path, root));

interface Paper {
  add_font(bytes: Uint8Array): number;
  put_text(path: string, text: string): boolean;
  put_bytes(path: string, bytes: Uint8Array): boolean;
  set_today(year: number, month: number, day: number): void;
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

/**
 * A paper set by the template from these settings: what Typst said, and the paper. `day` is
 * the reader's day, for a paper that asks for it (`date: today`).
 */
function set(
  settings: string | null,
  writing = WRITING,
  more: Record<string, string> = {},
  day: [number, number, number] | null = null,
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
  if (day !== null) paper.set_today(...day);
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
    // Said plainly, from release 0.4.1, step 12: Typst's own words were "unknown font family".
    expect(told.said[0]?.message).toMatch(/^font: Zemp Lite has no face named `Nosuch Face`/);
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

describe("the settings of fonts, links and the PDF (release 0.4.1, step 12; open decision #401)", () => {
  const BIB =
    "@article{card1999,\n  author = {Card, David},\n  title = {The causal effect},\n  journal = {Handbook},\n  year = {1999},\n  doi = {10.1016/S1573}\n}\n";
  const TEXT = "= One\n\nAs @card1999 shows. `code here` and $x^2$.\n\n== Two\n\nMore.\n";
  const HEAD = "title: A title\nbibliography: ../refs.bib\n";
  const made = (settings: string) => set(HEAD + settings, TEXT, { "refs.bib": BIB });
  const bytes = (paper: Paper) => Buffer.from(paper.pdf(Number.NaN)).toString("latin1");
  const digest = (paper: Paper) => createHash("sha256").update(paper.pdf(Number.NaN)).digest("hex");
  /** The faces the PDF holds, each by its name. */
  const faces = (paper: Paper) =>
    [
      ...new Set(
        (bytes(paper).match(/\/BaseFont\s*\/[A-Za-z+-]+/g) ?? []).map((one) =>
          one.replace(/\/BaseFont\s*\/([A-Z]+\+)?/, "").replace(/-Identity-H$/, ""),
        ),
      ),
    ].sort();
  const heights = (paper: Paper) =>
    (JSON.parse(paper.outline()) as { headings: { y: number }[] }).headings.map((one) => one.y);
  const links = (paper: Paper) => (bytes(paper).match(/\/URI\s*\(/g) ?? []).length;
  const base = made("");

  it("sets a paper that names none of them, or each as the template has it, byte for byte as before", () => {
    expect(base.told.ok).toBe(true);
    expect(base.told.said).toEqual([]);
    const written = made(
      "heading-font: Libertinus Serif\nmath-font: Libertinus Math\ncode-font: DejaVu Sans Mono\nfont-size: 11pt\ndoi-links: true\npdf-standard: none\ntagged-pdf: true\n",
    );
    expect(written.told.said).toEqual([]);
    expect(digest(written.paper)).toBe(digest(base.paper));
    expect(faces(base.paper)).toEqual([
      "DejaVuSansMono",
      "LibertinusMath-Regular",
      "LibertinusSerif-Bold",
      "LibertinusSerif-Italic",
      "LibertinusSerif-Regular",
    ]);
  });

  it("sets the headings and the title in the face `heading-font` names, the body's where it names none", () => {
    const { told, paper } = made("heading-font: DejaVu Sans Mono\n");
    expect(told.said).toEqual([]);
    // The bold of the headings is now the other face's, and the body's bold is not used.
    expect(faces(paper)).toContain("DejaVuSansMono-Bold");
    expect(faces(paper)).not.toContain("LibertinusSerif-Bold");
    // With `font`, the headings follow the body where no face is named for them.
    const body = made("font: DejaVu Sans Mono\n");
    expect(faces(body.paper)).toContain("DejaVuSansMono-Bold");
    expect(faces(body.paper)).not.toContain("LibertinusSerif-Regular");
    const both = made("font: DejaVu Sans Mono\nheading-font: Libertinus Serif\n");
    expect(faces(both.paper)).toContain("LibertinusSerif-Bold");
    expect(faces(both.paper)).not.toContain("DejaVuSansMono-Bold");
  });

  it("sets what is written as code in the face `code-font` names", () => {
    const { told, paper } = made("code-font: Libertinus Serif\n");
    expect(told.said).toEqual([]);
    expect(faces(paper)).not.toContain("DejaVuSansMono");
  });

  it("sets the mathematics in the face `math-font` names, with Typst's own word of a face not made for it", () => {
    const { told, paper } = made("math-font: Libertinus Serif\n");
    expect(told.ok).toBe(true);
    // The figures and the signs are the other face's. (A letter of the mathematics is still
    // Libertinus Math's where the face named has none of its own: Typst falls back to it.)
    expect(digest(paper)).not.toBe(digest(base.paper));
    expect(paper.page_svg(0)).not.toBe(base.paper.page_svg(0));
    expect(told.said.map((one) => [one.severity, one.message, one.file])).toEqual([
      ["warning", "current font is not designed for math", PAPER],
    ]);
  });

  it("sets the body at 10, 11 or 12 points, every other size with it, and refuses another", () => {
    const [small, usual, large] = ["10pt", "11pt", "12pt"].map((size) =>
      made(`font-size: ${size}\n`),
    );
    expect(heights(usual!.paper)).toEqual(heights(base.paper));
    expect(digest(usual!.paper)).toBe(digest(base.paper));
    // The second heading stands higher on the page at 10 points and lower at 12, and the
    // steps are equal: every size is the same share of the body's.
    const second = (one: { paper: Paper }) => heights(one.paper)[1] ?? 0;
    const first = (one: { paper: Paper }) => heights(one.paper)[0] ?? 0;
    expect(second(small!)).toBeLessThan(second(usual!));
    expect(second(large!)).toBeGreaterThan(second(usual!));
    const step = (one: { paper: Paper }) => second(one) - first(one);
    expect(step(small!) / step(usual!)).toBeCloseTo(10 / 11, 2);
    expect(step(large!) / step(usual!)).toBeCloseTo(12 / 11, 2);
    const { told } = made("font-size: 9pt\n");
    expect(told.ok).toBe(false);
    expect(told.said[0]).toMatchObject({
      severity: "error",
      file: SETTINGS,
      line: 3,
      message: "font-size: this setting is `10pt`, `11pt` or `12pt`",
    });
  });

  it("says plainly of a face neither carried nor given, once, at the setting that names it, and sets the paper", () => {
    const { told } = made("heading-font: Nosuch Face\n");
    expect(told.ok).toBe(true);
    // Typst says it of the headings and of the title: of the setting it is one thing.
    expect(told.said).toHaveLength(1);
    expect(told.said[0]).toMatchObject({
      severity: "warning",
      file: SETTINGS,
      line: 3,
      message:
        "heading-font: Zemp Lite has no face named `Nosuch Face`, and no file of `font-files` gives one. Its faces are Libertinus Serif, Libertinus Math and DejaVu Sans Mono.",
    });
    for (const name of ["math-font", "code-font"]) {
      const said = made(`${name}: Nosuch Face\n`).told.said;
      expect(said[0]?.message, name).toMatch(new RegExp(`^${name}: Zemp Lite has no face`));
      expect(said[0]?.line, name).toBe(3);
    }
  });

  it("sets a paper in a font of the project's own, named in `font-files` and given as a file", () => {
    // A paper that is not given the face code is written in: Zemp Lite does not carry it here.
    const built = at("paper/pkg/node/zemp_paper.js");
    const module = createRequire(import.meta.url)(built) as { Paper: new (main: string) => Paper };
    const paper = new module.Paper(MAIN);
    for (const name of readdirSync(at("paper/fonts")).sort()) {
      if (/^Libertinus.*\.otf$/.test(name)) paper.add_font(readFileSync(at(`paper/fonts/${name}`)));
    }
    const settings = "title: A title\ncode-font: DejaVu Sans Mono\n";
    paper.put_text(MAIN, mainOf(PAPER, SETTINGS));
    paper.put_text(ARTICLE, ARTICLE_TEXT);
    paper.put_text(LIST, LIST_TEXT);
    paper.put_text(PAPER, "= One\n\nSome `code here`.\n");
    paper.put_text(SETTINGS, settings);
    const without = JSON.parse(paper.set()) as Set;
    expect(placed(without.said, SETTINGS, settings)[0]?.message).toMatch(
      /^code-font: Zemp Lite has no face named `DejaVu Sans Mono`/,
    );
    expect(faces(paper)).not.toContain("DejaVuSansMono");
    // The settings name the file: Typst asks for it, since the template reads it.
    const named = `${settings}font-files: [fonts/Mono.ttf]\n`;
    paper.put_text(SETTINGS, named);
    const asked = JSON.parse(paper.set()) as Set;
    expect(asked.ok).toBe(false);
    expect(asked.missing).toEqual(["paper/fonts/Mono.ttf"]);
    expect(placed(asked.said, SETTINGS, named)[0]).toMatchObject({
      file: SETTINGS,
      line: 3,
      message: "font-files: file not found (searched at paper/fonts/Mono.ttf)",
    });
    // Given, as a font and as the file, the paper is set in it with nothing said.
    const font = readFileSync(at("paper/fonts/DejaVuSansMono.ttf"));
    expect(paper.add_font(new Uint8Array(font))).toBe(1);
    paper.put_bytes("paper/fonts/Mono.ttf", new Uint8Array(font));
    const given = JSON.parse(paper.set()) as Set;
    expect(given.ok).toBe(true);
    expect(given.said).toEqual([]);
    expect(given.read).toContain("paper/fonts/Mono.ttf");
    expect(faces(paper)).toContain("DejaVuSansMono");
  });

  it("refuses a file of `font-files` that is no font file by its name, at the setting's line", () => {
    const { told } = made("font-files: fonts/Mine.txt\n");
    expect(told.ok).toBe(false);
    expect(told.said[0]).toMatchObject({
      file: SETTINGS,
      line: 3,
      message:
        "font-files: this setting names a font file of the project, as `fonts/Inter.otf`, or a list of such files",
    });
  });

  it("links a work's DOI in the list of references, and does not where `doi-links` is false", () => {
    expect(links(base.paper)).toBe(1);
    const { told, paper } = made("doi-links: false\n");
    expect(told.said).toEqual([]);
    expect(links(paper)).toBe(0);
    // The DOI is still printed: only the link is gone.
    expect(heights(paper)).toEqual(heights(base.paper));
    expect(made("doi-links: 1\n").told.said[0]).toMatchObject({
      file: SETTINGS,
      line: 3,
      message: "doi-links: this setting is `true` or `false`",
    });
  });

  it("writes the PDF to the archival standard where `pdf-standard` is a-2b, checked by Typst itself", () => {
    // Typst's own writing of a PDF says nothing of a standard.
    expect(bytes(base.paper)).not.toContain("pdfaid:part");
    const { told, paper } = made("pdf-standard: a-2b\n");
    expect(told.said).toEqual([]);
    // A file held to a standard must name its date: with no day, Typst refuses it.
    expect(() => paper.pdf(Number.NaN)).toThrow("PDF/A-2b error: missing document date");
    // With the reader's day, it is written, and says which standard it holds to.
    paper.set_today(2026, 12, 23);
    const archival = bytes(paper);
    expect(archival).toContain("<pdfaid:part>2</pdfaid:part>");
    expect(archival).toContain("<pdfaid:conformance>B</pdfaid:conformance>");
    expect(archival).toContain("D:20261223000000Z");
    // The same file all that day, and a time given is the time written.
    expect(digest(paper)).toBe(digest(paper));
    expect(Buffer.from(paper.pdf(1_798_000_000)).toString("latin1")).not.toContain(
      "D:20261223000000Z",
    );
    // A paper that asks for no standard carries no day, whatever the reader's.
    base.paper.set_today(2026, 12, 23);
    expect(bytes(base.paper)).not.toContain("D:2026");
    expect(made("pdf-standard: a-9\n").told.said[0]).toMatchObject({
      file: SETTINGS,
      line: 3,
      message: "pdf-standard: this setting is `none` or `a-2b`",
    });
  });

  it("writes the PDF with its tags, for a screen reader, and without where `tagged-pdf` is false", () => {
    expect(bytes(base.paper)).toContain("/StructTreeRoot");
    const { told, paper } = made("tagged-pdf: false\n");
    expect(told.said).toEqual([]);
    expect(bytes(paper)).not.toContain("/StructTreeRoot");
    // The pages are the same: only the file's description of them is gone.
    expect(heights(paper)).toEqual(heights(base.paper));
    expect(made("tagged-pdf: maybe\n").told.said[0]).toMatchObject({
      file: SETTINGS,
      line: 3,
      message: "tagged-pdf: this setting is `true` or `false`",
    });
  });
});

describe("a new paper's settings file (release 0.4.1, step 12; open decision #401)", () => {
  /** The file with every line that is a setting's put to use: `# ` taken from its beginning. */
  const used = firstSettings("paper.yml")
    .split("\n")
    .map((line) => (/^# *(- )?[\w-]+:( |$)|^# {3}\S/.test(line) ? line.slice(2) : line))
    .join("\n");
  const BIB =
    "@book{mincer1974,\n  author = {Mincer, Jacob},\n  title = {Schooling},\n  year = {1974}\n}\n";

  it("is set by Typst as it is made, with nothing said", () => {
    const { told } = set(firstSettings("paper.yml"));
    expect(told.ok).toBe(true);
    expect(told.said).toEqual([]);
    expect(told.pages).toHaveLength(1);
  });

  it("is set by Typst with every line put to use: each setting it lists is one the template reads, with a value it takes", () => {
    expect(unread(used)).toEqual([]);
    // The one thing the project must hold besides its references: the font file it names.
    const DAY: [number, number, number] = [2026, 12, 23];
    const asking = set(used, "As @mincer1974 shows.\n", { "refs.bib": BIB }, DAY);
    expect(asking.told.ok).toBe(false);
    expect(asking.told.missing).toEqual(["paper/fonts/EBGaramond.otf"]);
    // Without that line, every other is read, and nothing is said.
    const { told, paper } = set(
      used.replace(/^font-files: .*\n/m, ""),
      "As @mincer1974 shows.\n",
      { "refs.bib": BIB },
      DAY,
    );
    expect(told.said).toEqual([]);
    expect(told.ok).toBe(true);
    const page = paper.page_svg(0);
    expect(page.length).toBeGreaterThan(1000);
    // What the lines say is on the page: both authors' lines, the abstract, the keywords.
    expect(told.pages.length).toBeGreaterThan(0);
  });

  it("is set, with every line put to use, as the file that writes only its title is: each line shows the template's own", () => {
    const whole = set(
      used
        .replace(/^font-files: .*\n/m, "")
        // The language is set only where it is named (step 11), and the template's margins
        // are shares of the page that no length written here equals: those two lines are
        // not the template's own until they are written.
        .replace(/^(subtitle|running-head|date|keywords|lang|margin|bibliography): .*\n/gm, "")
        .replace(/^author:\n( .*\n)+/m, "")
        .replace(/^abstract: \|\n( .*\n)+/m, ""),
    );
    const plain = set("title: Paper\n");
    expect(whole.told.said).toEqual([]);
    const digest = (paper: Paper) =>
      createHash("sha256").update(paper.pdf(Number.NaN)).digest("hex");
    expect(digest(whole.paper)).toBe(digest(plain.paper));
  });
});
