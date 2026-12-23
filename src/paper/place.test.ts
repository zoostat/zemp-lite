import { describe, expect, it } from "vitest";
import {
  MATHEMATICS,
  fetchingWords,
  typstWords,
  type Fetching,
  mendOf,
  particularsOf,
  fileNamed,
  isPaper,
  lineNaming,
  megabytes,
  offeredName,
  figureName,
  outlineOf,
  pagesWords,
  papersOf,
  rowAt,
  shownOf,
  standingWords,
  toldOf,
  triedWords,
  wordsOf,
} from "./place";
import type { Why } from "./fetching";

const file = (path: string) => ({ kind: "file" as const, path });
const folder = (path: string, children: ReturnType<typeof file>[]) => ({
  kind: "folder" as const,
  path,
  children,
});

describe("the papers of a project", () => {
  it("are its Typst sources, wherever they stand, capitals apart", () => {
    expect(isPaper("paper/paper.typ")).toBe(true);
    expect(isPaper("output/table.TYP")).toBe(true);
    expect(isPaper("scripts/main.zeff")).toBe(false);
    expect(isPaper("notes/typ")).toBe(false);
    expect(isPaper("paper.typ.txt")).toBe(false);
  });

  it("are listed with those of the folder paper first, each group by its paths", () => {
    const tree = [
      folder("output", [file("output/table.typ"), file("output/wages.svg")]),
      folder("paper", [file("paper/second.typ"), file("paper/first.typ"), file("paper/notes.md")]),
      folder("scripts", [file("scripts/main.zeff")]),
      file("draft.typ"),
      folder(".zemp", [file(".zemp/kept.typ")]),
    ];
    expect(papersOf(tree)).toEqual([
      "paper/first.typ",
      "paper/second.typ",
      "draft.typ",
      "output/table.typ",
    ]);
    expect(papersOf([])).toEqual([]);
  });
});

describe("a new paper", () => {
  it("is offered the first name the folder paper does not hold", () => {
    expect(offeredName([])).toBe("paper");
    expect(offeredName(["output/paper.typ"])).toBe("paper");
    expect(offeredName(["paper/paper.typ"])).toBe("paper-2");
    expect(offeredName(["paper/Paper.typ", "paper/paper-2.typ"])).toBe("paper-3");
    expect(offeredName(["paper/paper-2.typ"])).toBe("paper");
  });

  it("is a Typst file by its name, whatever was typed", () => {
    expect(fileNamed("returns")).toBe("returns.typ");
    expect(fileNamed("  returns.typ ")).toBe("returns.typ");
    expect(fileNamed("Returns.TYP")).toBe("Returns.TYP");
    expect(fileNamed("draft.v2")).toBe("draft.v2.typ");
    expect(fileNamed("   ")).toBe("");
  });
});

describe("what the place shows", () => {
  const papers = ["paper/paper.typ", "output/table.typ"];

  it("with no paper open, or with one that is gone: what Paper is, and the papers there are", () => {
    expect(shownOf(null, papers, () => true)).toEqual({ kind: "none", papers });
    expect(shownOf("paper/gone.typ", papers, () => true)).toEqual({ kind: "none", papers });
    expect(shownOf(null, [], () => false)).toEqual({ kind: "none", papers: [] });
  });

  it("with a paper open: the paper, once its text has been read", () => {
    expect(shownOf("paper/paper.typ", papers, () => false)).toEqual({
      kind: "reading",
      path: "paper/paper.typ",
    });
    expect(shownOf("paper/paper.typ", papers, (path) => path === "paper/paper.typ")).toEqual({
      kind: "paper",
      path: "paper/paper.typ",
    });
  });
});

describe("what the page's pane says of Typst", () => {
  const progress = (received: number) => ({ received, of: 7_531_100, files: 0, among: 10 });

  it("says the size before the fetching, and while it comes with how far it has gone", () => {
    expect(megabytes(7_531_100)).toBe("7.5 MB");
    expect(fetchingWords({ state: "waiting" }, 7_531_100)).toBe(
      "Typst sets the page. It is fetched the first time a paper is opened, 7.5 MB, and this browser keeps it afterwards.",
    );
    expect(fetchingWords({ state: "fetching", progress: null }, 7_531_100)).toBe(
      "Fetching Typst, 7.5 MB: 0%. This browser keeps it afterwards.",
    );
    expect(fetchingWords({ state: "fetching", progress: progress(3_765_550) }, 7_531_100)).toBe(
      "Fetching Typst, 7.5 MB: 50%. This browser keeps it afterwards.",
    );
    // Fetched ahead (release 0.4, step 19): nothing to fetch, only Typst to start.
    expect(fetchingWords({ state: "starting" }, 7_531_100)).toBe(
      "Starting Typst, which this browser already has.",
    );
    // Never 100 before every byte has come.
    expect(fetchingWords({ state: "fetching", progress: progress(7_531_099) }, 7_531_100)).toBe(
      "Fetching Typst, 7.5 MB: 99%. This browser keeps it afterwards.",
    );
  });

  it("says Typst's version and timing in a few words for the window's foot, or how the fetching stands", () => {
    expect(typstWords({ state: "waiting" }, null, false)).toBe("Typst not fetched yet");
    expect(typstWords({ state: "fetching", progress: null }, null, false)).toBe(
      "Fetching Typst: 0%",
    );
    expect(typstWords({ state: "fetching", progress: progress(3_765_550) }, null, false)).toBe(
      "Fetching Typst: 50%",
    );
    expect(
      typstWords({ state: "fetching", progress: { ...progress(0), again: true } }, null, false),
    ).toBe("Asking for Typst again");
    expect(typstWords({ state: "starting" }, null, false)).toBe("Starting Typst");
    expect(typstWords({ state: "failed", message: "503" }, null, false)).toBe(
      "Typst could not be fetched",
    );
    expect(typstWords({ state: "ready", typst: "0.15.1" }, null, false)).toBe(
      "Typst 0.15.1 · setting the paper…",
    );
    expect(typstWords({ state: "ready", typst: "0.15.1" }, 184.6, false)).toBe(
      "Typst 0.15.1 · set in 185 ms",
    );
    // Never "0 ms", and a setting begun again is said after the last one's time.
    expect(typstWords({ state: "ready", typst: "0.15.1" }, 0.2, true)).toBe(
      "Typst 0.15.1 · set in 1 ms · setting again…",
    );
  });

  it("says no size where the build gave none, and what happened once the fetching has ended", () => {
    expect(fetchingWords({ state: "fetching", progress: null }, null)).toBe(
      "Fetching Typst: 0%. This browser keeps it afterwards.",
    );
    expect(fetchingWords({ state: "ready", typst: "0.15.1" }, 7_531_100)).toBe(
      "Typst 0.15.1 is ready.",
    );
    // A fault that is not of the fetching (Typst came and could not be started) by its own words.
    const started: Fetching = { state: "failed", message: "the worker could not be started" };
    expect(fetchingWords(started, 7_531_100)).toBe(
      "Typst could not be fetched: the worker could not be started",
    );
    expect(mendOf(started)).toBe("try-again");
    expect(particularsOf(started)).toBeNull();
  });

  it("says that a file the server did not send is being asked for again, while it is", () => {
    const again = { received: 0, of: 7_531_100, files: 0, among: 10, again: true };
    expect(fetchingWords({ state: "fetching", progress: again }, 7_531_100)).toBe(
      "The server did not send Typst just now. Asking again, for up to half a minute.",
    );
    expect(mendOf({ state: "fetching", progress: again })).toBeNull();
    expect(particularsOf({ state: "fetching", progress: again })).toBeNull();
  });

  const ALL = ["not-yet", "updated", "refused", "no-answer", "stopped", "wrong"] as const;

  it("says in plain words why Typst did not come and what to do, the server's answer kept apart", () => {
    const particulars = "zemp_paper_bg.wasm: the server answered 503, asked 7 times";
    const failed = (why: Why): Fetching => ({ state: "failed", message: particulars, why });
    const words = (why: Why) => fetchingWords(failed(why), 7_531_100);
    expect(words("not-yet")).toBe("Typst could not be fetched just now. Try again in a minute.");
    expect(words("updated")).toBe(
      "Zemp Lite was updated while this window was open, and the server no longer has this window's Typst. Load the page again to use the new version. Your work is kept in this browser.",
    );
    // In a browser that keeps a project only for the life of the page (a private window), the
    // reader is told to export first: loading the page again would lose the project.
    expect(fetchingWords(failed("updated"), 7_531_100, false)).toBe(
      "Zemp Lite was updated while this window was open, and the server no longer has this window's Typst. This browser keeps a project only until the page is loaded again. Export the project first, then load the page again.",
    );
    // Nothing else the pane says depends on it.
    expect(fetchingWords(failed("not-yet"), 7_531_100, false)).toBe(words("not-yet"));
    expect(words("refused")).toBe("Typst could not be fetched. Try again.");
    expect(words("no-answer")).toBe(
      "Typst could not be fetched, because nothing answered. Check the network, then try again.",
    );
    expect(words("wrong")).toBe(
      "Typst could not be fetched: what came was not the file of this version. Try again.",
    );
    expect(words("stopped")).toBe("Typst stopped arriving before all of it had come. Try again.");
    for (const why of ALL) {
      // No status and no file's name in what a reader is told; both in the particulars.
      expect(words(why)).not.toMatch(/\d{3}|wasm|host/);
      expect(particularsOf(failed(why))).toBe(particulars);
      expect(mendOf(failed(why))).toBe(why === "updated" ? "load-again" : "try-again");
    }
  });
});

describe("what Typst said, as the app shows it", () => {
  const said = (
    more: Partial<Parameters<typeof toldOf>[0][number]> = {},
  ): Parameters<typeof toldOf>[0][number] => ({
    severity: "error",
    message: "unknown variable: nosuch",
    hints: [],
    file: "paper/paper.typ",
    line: 3,
    column: 2,
    end_line: 3,
    end_column: 8,
    from: 20,
    to: 26,
    ...more,
  });

  it("is Typst's message with its hints, and for a formula without its face the line to begin with", () => {
    expect(wordsOf({ message: "unknown variable: nosuch", hints: [] })).toBe(
      "unknown variable: nosuch",
    );
    expect(wordsOf({ message: "unexpected argument", hints: ["remove it", "or name it"] })).toBe(
      "unexpected argument (remove it) (or name it)",
    );
    expect(
      wordsOf({
        message: "current font is not designed for math",
        hints: ["rendering may be poor"],
      }),
    ).toBe(
      'current font is not designed for math (rendering may be poor). Begin the paper with the line: #show math.equation: set text(font: "Libertinus Math")',
    );
  });

  it("is placed at its line of the paper, or named by the file it is of, each thing once", () => {
    expect(
      toldOf(
        [
          said(),
          said(),
          said({ severity: "warning", message: "unknown font family: arial", line: 1 }),
          said({ file: "paper/tables/fit.typ", line: 2, message: "expected expression" }),
          said({ file: "output/table.typ", line: null, message: "file is not valid utf-8" }),
          said({ file: null, line: null, message: "the document has no pages" }),
        ],
        "paper/paper.typ",
      ),
    ).toEqual([
      { severity: "error", line: 3, where: "line 3", text: "unknown variable: nosuch" },
      { severity: "warning", line: 1, where: "line 1", text: "unknown font family: arial" },
      {
        severity: "error",
        line: null,
        where: "paper/tables/fit.typ, line 2",
        text: "expected expression",
      },
      { severity: "error", line: null, where: "output/table.typ", text: "file is not valid utf-8" },
      { severity: "error", line: null, where: "", text: "the document has no pages" },
    ]);
  });

  it("carries the nearest name for a name that is not there, and reaches each of the paper's other files", () => {
    const things = [
      said({
        line: 4,
        message: "No entry mincr in refs.bib.",
        mend: { was: "mincr", now: "mincer" },
      }),
      said({ file: "refs.bib", line: 6, message: "failed to parse BibLaTeX (expected comma)" }),
      said({ file: "paper/tables/fit.typ", line: 2, message: "expected expression" }),
    ];
    expect(toldOf(things, "paper/paper.typ", ["paper/paper.yml", "refs.bib", null])).toEqual([
      {
        severity: "error",
        line: 4,
        where: "line 4",
        text: "No entry mincr in refs.bib.",
        mend: { was: "mincr", now: "mincer" },
      },
      {
        severity: "error",
        line: null,
        where: "refs.bib, line 6",
        text: "failed to parse BibLaTeX (expected comma)",
        go: { file: "refs.bib", line: 6 },
      },
      {
        severity: "error",
        line: null,
        where: "paper/tables/fit.typ, line 2",
        text: "expected expression",
      },
    ]);
    // The file of references shown: its own line, and the writing's to go to.
    expect(
      toldOf(things, "refs.bib", ["paper/paper.typ", "paper/paper.yml"]).map((one) => [
        one.line,
        one.where,
        one.go,
      ]),
    ).toEqual([
      [null, "paper/paper.typ, line 4", { file: "paper/paper.typ", line: 4 }],
      [6, "line 6", undefined],
      [null, "paper/tables/fit.typ, line 2", undefined],
    ]);
  });

  it("gives the place to go to for what is said of the paper's other file, its settings or its writing", () => {
    const things = [
      said({ file: "paper/paper.yml", line: 3, message: "paper: no" }),
      said({ file: "paper/paper.yml", line: null, message: "settings: no" }),
      said({ line: 4 }),
    ];
    // The writing shown: what is of the settings names its file and line, and can be gone to.
    expect(toldOf(things, "paper/paper.typ", "paper/paper.yml")).toEqual([
      {
        severity: "error",
        line: null,
        where: "paper/paper.yml, line 3",
        text: "paper: no",
        go: { file: "paper/paper.yml", line: 3 },
      },
      { severity: "error", line: null, where: "paper/paper.yml", text: "settings: no" },
      { severity: "error", line: 4, where: "line 4", text: "unknown variable: nosuch" },
    ]);
    // The settings shown: their own lines, and the writing's to go to.
    expect(toldOf(things, "paper/paper.yml", "paper/paper.typ")).toEqual([
      { severity: "error", line: 3, where: "line 3", text: "paper: no" },
      { severity: "error", line: null, where: "", text: "settings: no" },
      {
        severity: "error",
        line: null,
        where: "paper/paper.typ, line 4",
        text: "unknown variable: nosuch",
        go: { file: "paper/paper.typ", line: 4 },
      },
    ]);
  });

  it("says above the pages how they stand to the text", () => {
    const error = { severity: "error" as const, line: 3, where: "line 3", text: "x" };
    const warning = { severity: "warning" as const, line: 1, where: "line 1", text: "y" };
    expect(pagesWords(1)).toBe("1 page");
    expect(pagesWords(12)).toBe("12 pages");
    expect(standingWords(true, 2, [])).toBe("");
    expect(standingWords(true, 2, [warning])).toBe("Typst set the paper, with 1 warning.");
    expect(standingWords(true, 2, [warning, warning])).toBe(
      "Typst set the paper, with 2 warnings.",
    );
    expect(standingWords(false, 1, [error, warning])).toBe(
      "Typst refuses the text as it stands (1 error). The page is of the text as it last set, not of the present text.",
    );
    expect(standingWords(false, 3, [error, error])).toBe(
      "Typst refuses the text as it stands (2 errors). The pages are of the text as it last set, not of the present text.",
    );
    expect(standingWords(false, 0, [error])).toBe(
      "Typst refuses the text as it stands (1 error). There is no page yet.",
    );
  });
});

describe("what the page's bar says of a change tried on the pages (release 0.4.1, step 16a)", () => {
  const error = { severity: "error" as const, message: "unknown variable: nosuch", hints: [] };
  const tried = (areas: number[]) => ({
    ok: true,
    areas: areas.map((page) => ({ page })),
    said: [],
    absent: [],
  });

  it("names the page the change stands on, from 1, and says it is not written", () => {
    expect(triedWords(tried([2]))).toBe("Tried on page 3, not yet written");
    expect(triedWords(tried([2, 2]))).toBe("Tried on page 3, not yet written");
    // A table over three pages, and a footnote whose words fall on the next page.
    expect(triedWords(tried([2, 3, 4]))).toBe("Tried on pages 3 to 5, not yet written");
    expect(triedWords(tried([0, 1]))).toBe("Tried on pages 1 to 2, not yet written");
    // A change that draws nothing of its own.
    expect(triedWords(tried([]))).toBe("Tried, not yet written");
  });

  it("says why a change cannot be tried: the script to run, the file that is not there, or Typst's words", () => {
    const lacking = { ok: false, areas: [], said: [error], absent: ["output/tables/fit.typ"] };
    expect(
      triedWords(lacking, [{ script: "scripts/wages.zeff", files: ["output/tables/fit.typ"] }]),
    ).toBe("This cannot be tried yet. Run scripts/wages.zeff to make output/tables/fit.typ.");
    expect(triedWords(lacking, [{ script: "scripts/other.zeff", files: ["output/x.typ"] }])).toBe(
      "This cannot be tried. The project has no file output/tables/fit.typ.",
    );
    expect(triedWords({ ok: false, areas: [], said: [error], absent: [] })).toBe(
      "Typst cannot set this, so it is not tried: unknown variable: nosuch",
    );
    // A warning is not why, and Typst's hints come with its words.
    expect(
      triedWords({
        ok: false,
        areas: [],
        said: [
          { severity: "warning", message: "a warning", hints: [] },
          { severity: "error", message: "unclosed delimiter", hints: ["close it"] },
        ],
        absent: [],
      }),
    ).toBe("Typst cannot set this, so it is not tried: unclosed delimiter (close it)");
    expect(triedWords({ ok: false, areas: [], said: [], absent: [] })).toBe(
      "Typst cannot set this, so it is not tried",
    );
  });
});

describe("the Outline of a paper", () => {
  const heading = (more: Partial<Parameters<typeof outlineOf>[0][number]> = {}) => ({
    level: 1,
    text: "Returns",
    file: "paper/paper.typ" as string | null,
    line: 2 as number | null,
    page: 0,
    x: 72,
    y: 80,
    ...more,
  });

  it("finds the line of the paper that names another file, as Typst reads the name", () => {
    const text = [
      "= Returns",
      '#include "tables/fit.typ"',
      '#figure(image("../output/wages.svg", width: 80%), caption: [Wages])',
      '#include "/output/table.typ"',
      '#let note = "tables/fit.typ is included above"',
    ].join("\n");
    expect(lineNaming(text, "paper/paper.typ", "paper/tables/fit.typ")).toBe(2);
    expect(lineNaming(text, "paper/paper.typ", "output/wages.svg")).toBe(3);
    expect(lineNaming(text, "paper/paper.typ", "output/table.typ")).toBe(4);
    expect(lineNaming(text, "paper/paper.typ", "output/none.typ")).toBe(null);
    // A paper at the project's top reads from there.
    expect(lineNaming('#include "tables/fit.typ"', "draft.typ", "tables/fit.typ")).toBe(1);
    expect(lineNaming('#include "./a.typ"', "paper/p.typ", "paper/a.typ")).toBe(1);
  });

  it("lists the headings in the paper's order, each with the line it is gone to", () => {
    const text = '= Returns\n\n== The data\n#include "tables/fit.typ"\n';
    expect(
      outlineOf(
        [
          heading({ line: 1 }),
          heading({ level: 2, text: "The data", line: 3, y: 140 }),
          // A heading of the included table is gone to at the line that includes it.
          heading({ level: 2, text: "Fit", file: "paper/tables/fit.typ", line: 1, y: 200 }),
          // One of a file no line names, and one of no file at all.
          heading({ text: "Elsewhere", file: "output/other.typ", line: 5, page: 1 }),
          heading({ text: "Made by a function", file: null, line: null, page: 1 }),
        ],
        "paper/paper.typ",
        text,
      ),
    ).toEqual([
      { level: 1, text: "Returns", line: 1, from: null, page: 0, y: 80 },
      { level: 2, text: "The data", line: 3, from: null, page: 0, y: 140 },
      { level: 2, text: "Fit", line: 4, from: "paper/tables/fit.typ", page: 0, y: 200 },
      { level: 1, text: "Elsewhere", line: null, from: "output/other.typ", page: 1, y: 80 },
      { level: 1, text: "Made by a function", line: null, from: null, page: 1, y: 80 },
    ]);
  });

  it("lists the tables and figures among the headings, where they stand on the pages, each by its name", () => {
    // Release 0.3.1, step 10 (open decision #245).
    const figure = (
      more: Partial<Parameters<typeof figureName>[0]> & {
        y: number;
        page?: number;
        line?: number | null;
        file?: string | null;
        caption?: string | null;
      },
    ) => ({
      kind: "table",
      supplement: "Table",
      number: 1 as number | null,
      caption: null as string | null,
      label: null as string | null,
      file: "paper/paper.typ" as string | null,
      line: 5 as number | null,
      page: 0,
      x: 72,
      ...more,
    });
    const rows = outlineOf(
      [
        heading({ line: 1, y: 80 }),
        heading({ level: 2, text: "Results", line: 4, y: 200 }),
        heading({ text: "Appendix", line: 20, page: 1, y: 60 }),
      ],
      "paper/paper.typ",
      '= Returns\n== Results\n#include "tables/fit.typ"\n',
      [
        // Above every heading: at the first level, first of the rows.
        figure({ kind: "image", supplement: "Figure", y: 40, line: null, file: null }),
        figure({ y: 260, line: 6, caption: "The estimates." }),
        figure({ kind: "image", supplement: "", number: 2, y: 400, line: 9 }),
        // Of a file the paper includes: gone to at the line that includes it.
        figure({ number: 2, y: 500, file: "paper/tables/fit.typ", line: 1 }),
        figure({ kind: "listing", supplement: "Listing", number: null, page: 1, y: 300, line: 30 }),
      ],
    );
    expect(
      rows.map((row) => [row.level, row.text, row.line, row.page, row.figure?.kind ?? ""]),
    ).toEqual([
      [1, "Figure 1", null, 0, "figure"],
      [1, "Returns", 1, 0, ""],
      [2, "Results", 4, 0, ""],
      [3, "Table 1", 6, 0, "table"],
      [3, "Figure 2", 9, 0, "figure"],
      [3, "Table 2", 3, 0, "table"],
      [1, "Appendix", 20, 1, ""],
      [2, "Listing", 30, 1, "figure"],
    ]);
    expect(rows[3]?.figure?.caption).toBe("The estimates.");
    expect(rows[5]?.from).toBe("paper/tables/fit.typ");
    // The name, as the page numbers it: Typst's own word where it gives one.
    expect(figureName({ kind: "table", supplement: "Tabelle", number: 3 })).toBe("Tabelle 3");
    expect(figureName({ kind: "table", supplement: "", number: null })).toBe("Table");
    expect(figureName({ kind: "image", supplement: " ", number: 1 })).toBe("Figure 1");
    // With no table or figure the rows are the headings alone, as they were.
    expect(outlineOf([heading({ line: 1 })], "paper/paper.typ", "", [])).toEqual(
      outlineOf([heading({ line: 1 })], "paper/paper.typ", ""),
    );
  });

  it("marks the heading the cursor is under: the last at or above its line", () => {
    const rows = outlineOf(
      [heading({ line: 2 }), heading({ line: 9 }), heading({ file: null, line: null })],
      "paper/paper.typ",
      "",
    );
    expect(rowAt(rows, 1)).toBe(null);
    expect(rowAt(rows, 2)).toBe(0);
    expect(rowAt(rows, 8)).toBe(0);
    expect(rowAt(rows, 9)).toBe(1);
    expect(rowAt(rows, 400)).toBe(1);
    expect(rowAt(rows, null)).toBe(null);
    expect(rowAt([], 3)).toBe(null);
  });
});

describe("the line a paper with no settings file is told to begin with", () => {
  it("names the face Zemp Lite carries for mathematics", () => {
    expect(MATHEMATICS).toBe('#show math.equation: set text(font: "Libertinus Math")');
  });
});
