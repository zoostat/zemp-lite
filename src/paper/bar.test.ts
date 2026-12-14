// The bar over a paper's source (release 0.4, step 22): the words counted, what it says, and
// what Insert writes and where. The bar on the screen is held in the browser
// (`tests/browser/paper-bar.spec.ts`).
import { describe, expect, it } from "vitest";
import {
  equation,
  figureOf,
  footnote,
  fromPaper,
  heading,
  labelFor,
  lengthWords,
  nextProblem,
  offersOf,
  problemsWords,
  readOf,
  reference,
  tableOf,
  wordsOf,
  written,
  type Piece,
} from "./bar";
import { exportsAt } from "./exports";
import { SAMPLE as SAMPLE_FILES, SAMPLE_PAPER } from "./sample";

const SAMPLE = SAMPLE_FILES.find((one) => one.path === SAMPLE_PAPER)?.text ?? "";

describe("the length of a paper", () => {
  it("counts the words of its headings, paragraphs, captions and footnotes", () => {
    expect(wordsOf("= Returns to schooling\n\nA year of schooling pays.\n")).toBe(8);
    expect(wordsOf('#figure(image("a.svg"), caption: [The wage in 2019.])')).toBe(4);
    expect(wordsOf("Words#footnote[And a note.] here.")).toBe(5);
    expect(wordsOf("Some *strong* and _emphasised_ words.")).toBe(5);
    expect(wordsOf("- one\n- two\n+ three\n/ Term: its meaning\n")).toBe(6);
  });

  it("takes a word with an apostrophe, a hyphen, a point or a comma inside it as one", () => {
    expect(wordsOf("The worker's author-date figure of 15,366 and 0.153, e.g. this.")).toBe(10);
    expect(wordsOf("Schooling---and wages -- here")).toBe(4);
  });

  it("does not count comments, code, equations, raw text, labels or a table's cells", () => {
    const text = [
      "// A comment of three words",
      "/* A block /* nested */ comment */",
      '#set text(lang: "en")',
      "#let note = [Defined, not shown here]",
      "#show heading: it => [Shown elsewhere]",
      '#import "x.typ": y',
      "$ ln(w_i) = alpha + beta x $",
      "`raw text` and ```zeff\nlet x = 1\n```",
      "#table(columns: 2, [educ], [0.08])",
      "#grid(columns: 2)[a][b]",
      "Two words <a-label>",
    ].join("\n");
    expect(readOf(text).match(/\S+/g)).toEqual(["and", "Two", "words"]);
    expect(wordsOf(text)).toBe(3);
  });

  it("counts a citation or a cross-reference as one word, and an address's @ as none", () => {
    expect(wordsOf("As @mincer1974 says, @tbl-main shows.")).toBe(5);
    expect(wordsOf("See @fig-wage.")).toBe(2);
    expect(wordsOf("Write to a@b.org today.")).toBe(5);
  });

  it("counts the text shown by a call's content, and in the branches of code that shows it", () => {
    expect(wordsOf("#emph[Two words] and #strong[one]")).toBe(4);
    expect(wordsOf("#if true [Shown words] else [Other words]")).toBe(4);
    expect(wordsOf("#[A block of content]")).toBe(4);
    expect(wordsOf("#text(fill: red)[Coloured words]")).toBe(2);
  });

  it("counts the sample paper's writing: 130 words, its captions among them", () => {
    expect(wordsOf(SAMPLE)).toBe(130);
    expect(readOf(SAMPLE)).toContain("The log wage and the years of schooling in 2019");
    expect(readOf(SAMPLE)).not.toContain("output/schooling.svg");
    expect(readOf(SAMPLE)).not.toContain("alpha");
  });

  it("is said with the tables and figures Typst numbered, a count of none left out", () => {
    const table = { kind: "table" };
    const image = { kind: "image" };
    expect(lengthWords(130, [image, table])).toBe("130 words · 1 table · 1 figure");
    expect(lengthWords(1, [])).toBe("1 word");
    expect(lengthWords(0, [])).toBe("0 words");
    expect(lengthWords(1234, [table, table, { kind: "raw" }])).toBe(
      "1,234 words · 2 tables · 1 figure",
    );
  });
});

describe("Typst's problems, in the bar", () => {
  it("are counted in words", () => {
    expect(problemsWords(0)).toBe("No problems");
    expect(problemsWords(1)).toBe("1 problem");
    expect(problemsWords(3)).toBe("3 problems");
  });

  it("are gone to in turn: the first after the cursor's line, then round again", () => {
    const lines = [4, null, 12, 30];
    expect(nextProblem(lines, null)).toBe(0);
    expect(nextProblem(lines, 1)).toBe(0);
    expect(nextProblem(lines, 4)).toBe(2);
    expect(nextProblem(lines, 12)).toBe(3);
    expect(nextProblem(lines, 30)).toBe(0);
    expect(nextProblem([null, null], 3)).toBeNull();
    expect(nextProblem([], 3)).toBeNull();
  });
});

describe("what Insert offers", () => {
  it("is each table and figure a script exports, with the script and the line that writes it", () => {
    const scripts = [
      {
        path: "scripts/b.zeff",
        text: 'x.export("output/fit.typ")\n// x.export("output/old.svg")\ny.export("output/wage.svg")\n',
      },
      {
        path: "scripts/a.zeff",
        text: 'let m = 1\nreport([m])\n  .export("output/returns.typ")\nexport(d, "output/data.csv")\n',
      },
    ];
    expect(offersOf(scripts)).toEqual([
      { path: "output/returns.typ", script: "scripts/a.zeff", line: 3, kind: "table" },
      { path: "output/fit.typ", script: "scripts/b.zeff", line: 1, kind: "table" },
      { path: "output/wage.svg", script: "scripts/b.zeff", line: 3, kind: "figure" },
    ]);
    expect(exportsAt('a.export("x.typ")\n\nb.export("x.typ")\n')).toEqual([
      { path: "x.typ", line: 1 },
    ]);
  });

  it("names a file from the paper's own folder, and labels it by its name", () => {
    expect(fromPaper("paper/paper.typ", "output/returns.typ")).toBe("../output/returns.typ");
    expect(fromPaper("paper/paper.typ", "paper/tables/fit.typ")).toBe("tables/fit.typ");
    expect(fromPaper("wages.typ", "output/a.svg")).toBe("output/a.svg");
    expect(fromPaper("a/b/p.typ", "a/c/x.svg")).toBe("../c/x.svg");
    expect(labelFor("output/returns.typ", "table", [])).toBe("tbl-returns");
    expect(labelFor("output/Schooling Wage.svg", "figure", [])).toBe("fig-schooling-wage");
    expect(labelFor("output/returns.typ", "table", ["tbl-returns", "tbl-returns-2"])).toBe(
      "tbl-returns-3",
    );
    expect(labelFor("output/Ünïcode.svg", "figure", [])).toBe("fig-unicode");
  });
});

describe("what Insert writes", () => {
  const apply = (text: string, at: number, one: Piece, to = at) => {
    const change = written(text, at, to, one);
    const result = text.slice(0, change.from) + change.insert + text.slice(change.to);
    return {
      result,
      chosen: result.slice(change.anchor, change.head),
      cursor: change.anchor,
      written: result.slice(change.written.from, change.written.to),
    };
  };

  it("writes a table a script exports in a figure of tables, with its label, the cursor in its caption", () => {
    const table = tableOf("paper/paper.typ", "output/returns.typ", ["tbl-returns"]);
    expect(table.text).toBe(
      '#figure(\n  kind: table,\n  include "../output/returns.typ",\n  caption: [],\n) <tbl-returns-2>',
    );
    expect(table.text.slice(table.select.from - 3, table.select.from + 2)).toBe(": [],");
    const figure = figureOf("paper/paper.typ", "output/schooling.svg", []);
    expect(figure.text).toBe(
      '#figure(\n  image("../output/schooling.svg", width: 80%),\n  caption: [],\n) <fig-schooling>',
    );
  });

  it("puts a block after the paragraph the cursor is in, a blank line between", () => {
    const text = "= A\n\nFirst line\nof a paragraph.\n\nNext.\n";
    const done = apply(text, text.indexOf("line"), heading());
    expect(done.result).toBe("= A\n\nFirst line\nof a paragraph.\n\n= Heading\n\nNext.\n");
    expect(done.chosen).toBe("Heading");
    expect(done.written).toBe("= Heading");
    // At the text's end, with no line after it.
    const end = apply("Last words.", 3, equation());
    expect(end.result).toBe("Last words.\n\n$  $");
    expect(end.cursor).toBe("Last words.\n\n$ ".length);
  });

  it("puts a block on a blank line where the cursor is on one, apart from the text around it", () => {
    const between = "Above.\n\n\n\nBelow.\n";
    expect(apply(between, "Above.\n\n".length, heading()).result).toBe(
      "Above.\n\n= Heading\n\nBelow.\n",
    );
    const close = "Above.\n\nBelow.\n";
    expect(apply(close, "Above.\n".length, heading()).result).toBe(
      "Above.\n\n= Heading\n\nBelow.\n",
    );
    expect(apply("", 0, heading()).result).toBe("= Heading");
    expect(apply("   \nText.", 1, equation()).result).toBe("$  $\n\nText.");
  });

  it("writes a footnote, a citation or a cross-reference at the cursor, in place of what is chosen", () => {
    const text = "A long history. More.";
    const note = apply(text, "A long history".length, footnote());
    expect(note.result).toBe("A long history#footnote[]. More.");
    expect(note.cursor).toBe("A long history#footnote[".length);
    // A citation does not join the word before it.
    expect(apply(text, "A long history".length, reference("mincer1974")).result).toBe(
      "A long history @mincer1974. More.",
    );
    expect(apply("See .", 4, reference("tbl-main")).result).toBe("See @tbl-main.");
    // What is chosen is written over.
    expect(apply("See this.", 4, reference("fig-a"), 8).result).toBe("See @fig-a.");
  });
});
