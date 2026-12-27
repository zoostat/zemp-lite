// A help page set from its parts (release 0.5, step 11; open decision #388): each part of a
// page of each kind, in the order ruled for a function's page (the plan's question 1), and
// a page with parts missing. The records are hand-made (`records-fixture.ts`); the pages of
// the engine itself are held in `parts.node.test.ts`.
import { describe, expect, it } from "vitest";
import { NO_METHOD, accuracyOf, docOf, illustrationOf, saidDoc, setOf } from "./parts";
import { outlineOf, seeAlsoOf, type Block, type HelpDoc } from "./read";
import { MEAN, RECORDS } from "./records-fixture";

const page = (record: Parameters<typeof docOf>[0]): HelpDoc => {
  const doc = docOf(record);
  if (doc === null) throw new Error("no page");
  return doc;
};
const titles = (doc: HelpDoc) => doc.entries[0]?.sections.map((section) => section.title);
const blocks = (doc: HelpDoc, heading: string): Block[] =>
  doc.entries[0]?.sections.find((section) => section.heading === heading)?.blocks ?? [];

describe("a function's page, set from its parts", () => {
  const doc = page(RECORDS.mean);

  it("has its name, what it does and its facts", () => {
    expect(doc.entries).toHaveLength(1);
    expect(doc.entries[0]).toMatchObject({
      name: "mean",
      of: null,
      does: "The mean of a variable",
      facts: ["stats", "tier 1", "since 0.2.0", "1.0", "exact"],
    });
    expect(doc.notes).toEqual([]);
  });

  it("stands in the order ruled: In brief leads, then usage, the example, options and so on", () => {
    expect(titles(doc)).toEqual([
      "In brief",
      "Usage",
      "Example",
      "Options",
      "Result",
      "How it works",
      "Missing values",
      "Details",
      "Messages",
      "From R and Stata",
      "Accuracy",
      "Next steps",
      "More examples",
      "References",
      "See also",
    ]);
    // Each part has a place of its own, counted on from the page's first.
    const places = [doc.entries[0]?.line, ...(doc.entries[0]?.sections ?? []).map((s) => s.line)];
    expect(places).toEqual(places.map((_, at) => at));
  });

  it("gives the usage, and the first example with its caption and what it printed", () => {
    expect(blocks(doc, "USAGE")).toEqual([
      { kind: "usage", code: "data.mean(var, by:, weights:)" },
    ]);
    expect(blocks(doc, "EXAMPLE")).toEqual([
      {
        kind: "example",
        chained: true,
        examples: [
          {
            caption: "The mean of the wages.",
            code: ["let wages = dataset(wages)", "wages.mean(wage)"],
            kept: ["27.3695"],
          },
        ],
      },
    ]);
    // The others stand under More examples, in the page's order, and run after the first.
    expect(blocks(doc, "MORE EXAMPLES")).toEqual([
      {
        kind: "example",
        chained: true,
        examples: [
          {
            caption: "A share, of a 0/1 variable.",
            code: ["wages.mean(union)"],
            kept: ["0.318053"],
          },
          { caption: null, code: ["wages.mean(educ)"], kept: ["13.2"] },
        ],
      },
    ]);
  });

  it("gives each argument its type, an option its colon and what it is when left out", () => {
    expect(blocks(doc, "OPTIONS")).toEqual([
      {
        kind: "arguments",
        rows: [
          { name: "data", type: "Frame", standing: null, text: "The frame.", shared: false },
          { name: "var", type: "Var", standing: null, text: "The variable.", shared: false },
          {
            name: "by:",
            type: "Vars",
            standing: null,
            text: "One row for each group.",
            shared: true,
          },
          {
            name: "level:",
            type: "Float",
            standing: "0.95",
            text: "The level of the interval.",
            shared: false,
          },
        ],
      },
    ]);
  });

  it("gives the result, and the functions it answers to by group", () => {
    expect(blocks(doc, "RESULT")).toEqual([
      { kind: "paragraph", text: "A `Float`, or a `Frame` with `by:`." },
      {
        kind: "answers",
        groups: [
          { label: "Result interface", names: ["summary", "estimates"] },
          { label: "Result plots", names: ["plot"] },
        ],
      },
    ]);
    // A result nothing is called on says so, in the engine's words; a value that is no
    // result says nothing of methods.
    const none = page({ ...RECORDS.mean, page: { ...MEAN, methods: [] } });
    expect(blocks(none, "RESULT").at(-1)).toEqual({ kind: "paragraph", text: NO_METHOD });
    const plain = page({ ...RECORDS.mean, page: { ...MEAN, methods: null } });
    expect(blocks(plain, "RESULT")).toHaveLength(1);
  });

  it("keeps how it works, the missing values and the details whole, a heading inside as a sub-heading", () => {
    expect(blocks(doc, "HOW IT WORKS").map((block) => block.kind)).toEqual(["paragraph", "list"]);
    expect(blocks(doc, "MISSING VALUES")).toEqual([
      { kind: "paragraph", text: "Rows with `NA` are skipped (W0201)." },
    ]);
    expect(blocks(doc, "DETAILS")).toEqual([
      { kind: "subheading", text: "Summation" },
      { kind: "paragraph", text: "Compensated, in a fixed order." },
    ]);
  });

  it("gives the messages by code, then the common mistake with its wrong call apart", () => {
    const [codes, heading, before, wrong, after] = blocks(doc, "MESSAGES");
    expect(codes).toEqual({
      kind: "codes",
      rows: [
        { key: "Note", kind: "note", text: "a column with no rows" },
        { key: "W0201", kind: "warning", text: "missing values skipped" },
        { key: "Z0401", kind: "error", text: "an expression where the variable goes" },
      ],
    });
    expect(heading).toEqual({ kind: "subheading", text: "A common mistake" });
    expect(before?.kind).toBe("paragraph");
    expect(wrong).toMatchObject({ kind: "example", chained: false });
    expect(after).toEqual({ kind: "paragraph", text: "Add the variable first, with `add`." });
    // A mistake alone is the section, with no heading of its own.
    const alone = page({ ...RECORDS.mean, page: { ...MEAN, messages: [] } });
    expect(blocks(alone, "MESSAGES").map((block) => block.kind)).toEqual([
      "paragraph",
      "example",
      "paragraph",
    ]);
  });

  it("gives what it matches in R and Stata, the page's table and its notes", () => {
    const [names, table, note] = blocks(doc, "FROM R AND STATA");
    expect(names).toEqual({ kind: "paragraph", text: "Equivalents: R mean()." });
    expect(table).toMatchObject({ kind: "table", head: ["Zeff", "R", "Stata"] });
    expect(note?.kind).toBe("paragraph");
  });

  it("says its accuracy in one sentence, as the engine prints it", () => {
    expect(blocks(doc, "ACCURACY")).toEqual([
      { kind: "paragraph", text: "Exact: compared with R 4.6.0 in 120 comparisons." },
    ]);
    expect(accuracyOf({ class: "iterative", reference: null, last_run: "2 December" })).toBe(
      "Iterative. Last run: 2 December.",
    );
  });

  it("gives the next steps, the references and the names under See also", () => {
    expect(blocks(doc, "NEXT STEPS")).toEqual([
      { kind: "list", items: ["To get the middle value, use `median`."] },
    ]);
    expect(blocks(doc, "REFERENCES")).toEqual([{ kind: "references", items: MEAN.references }]);
    expect(blocks(doc, "SEE ALSO")).toEqual([{ kind: "names", names: ["median", "sd"] }]);
    expect(seeAlsoOf(doc)).toEqual(["median", "sd"]);
  });

  it("says after its sections what the engine notes beside the page", () => {
    expect(doc.entries[0]?.notes.map((note) => note.text)).toEqual([
      "Another `mean`, of a list, arrives with release 1.2.",
    ]);
  });

  it("gives the outline: its sections, in the page's order", () => {
    expect(outlineOf(doc).map((item) => item.title)).toEqual(titles(doc));
    expect(outlineOf(doc).every((item) => !item.entry)).toBe(true);
  });
});

describe("a page with parts missing", () => {
  it("leaves out the sections it has nothing for", () => {
    const bare = page({
      ...RECORDS.mean,
      notes: [],
      page: {
        ...MEAN,
        in_brief: [],
        arguments: [],
        value: [],
        methods: null,
        missing_values: [],
        details: [],
        messages: [],
        mistake: null,
        coming_from: null,
        related: [],
        references: [],
        see_also: [],
        examples: [],
      },
    });
    expect(titles(bare)).toEqual(["Usage", "How it works", "Accuracy"]);
    expect(seeAlsoOf(bare)).toEqual([]);
    expect(bare.entries[0]?.notes).toEqual([]);
  });

  it("has one example and no More examples where the page has one", () => {
    const one = page({ ...RECORDS.mean, page: { ...MEAN, examples: MEAN.examples.slice(0, 1) } });
    expect(titles(one)).toContain("Example");
    expect(titles(one)).not.toContain("More examples");
  });

  it("is the usage, the options and where the rest is, while the help file is on its way", () => {
    const short = page(RECORDS.waiting);
    expect(titles(short)).toEqual(["Usage", "Options", "The rest of this page"]);
    expect(blocks(short, "THE REST OF THIS PAGE")).toEqual([
      {
        kind: "paragraph",
        text: "The rest of this page is in the engine's help file, which has not arrived yet.",
      },
    ]);
  });
});

describe("the pages of the other kinds", () => {
  it("one function of a name that has two says what it is called on", () => {
    expect(page(RECORDS.frame).entries[0]).toMatchObject({ name: "histogram", of: "of a frame" });
  });

  it("a dataset's page keeps the engine's order, its variables each with what the page says of it", () => {
    const doc = page(RECORDS.wages);
    expect(doc.entries[0]).toMatchObject({
      name: "wages",
      does: "Synthetic hourly wages of 3,911 workers",
      facts: [
        "datasets",
        "synthetic",
        "18,412 rows × 3 variables",
        "panel worker × year",
        "CC0-1.0",
      ],
    });
    expect(titles(doc)).toEqual([
      "Description",
      "Format",
      "Source",
      "Generation",
      "Licence and citation",
      "References",
      "See also",
      "Examples",
    ]);
    expect(blocks(doc, "FORMAT")).toEqual([
      {
        kind: "arguments",
        rows: [
          { name: "worker", type: "Int", standing: null, text: "Worker", shared: false },
          {
            name: "wage",
            type: "Float",
            standing: null,
            text: "Hourly wage (USD). 22 missing.",
            shared: false,
          },
          {
            name: "union",
            type: "Int",
            standing: null,
            text: "Union member. 0 no, 1 yes. 1,204 missing.",
            shared: false,
          },
        ],
      },
    ]);
    expect(blocks(doc, "EXAMPLES")).toMatchObject([{ kind: "example", chained: true }]);
  });

  it("a code's page gives its meaning, its causes as a list, its example and the fix, and is an illustration", () => {
    const found = setOf(RECORDS.code);
    expect(found).toMatchObject({ kind: "doc", illustrated: true, titled: false });
    const doc = page(RECORDS.code);
    expect(doc.entries[0]).toMatchObject({
      name: "W0201",
      does: "missing values skipped by a statistic",
      facts: [],
    });
    expect(titles(doc)).toEqual(["Meaning", "Common causes", "Example", "Fix"]);
    expect(blocks(doc, "COMMON CAUSES")).toEqual([
      { kind: "list", items: ["A variable with gaps.", "A frame with no rows left."] },
    ]);
    // Its example is given as lines: an example begins at a statement typed after something printed.
    expect(blocks(doc, "EXAMPLE")).toEqual([
      {
        kind: "example",
        chained: true,
        examples: [
          {
            caption: null,
            code: ["wages.mean(hours)"],
            kept: ["37.5", "warning[W0201]: 1 row with NA in hours was skipped (line 2)"],
          },
          { caption: null, code: ["wages.mean(wage)"], kept: ["27.4"] },
        ],
      },
    ]);
    expect(illustrationOf([])).toEqual([]);
    expect(illustrationOf(["a line said", "and another"])).toEqual([
      { caption: null, code: [], kept: ["a line said", "and another"] },
    ]);
  });

  it("a function of the project's own follows a function's order with the parts it has", () => {
    const doc = page(RECORDS.own);
    expect(doc.entries[0]).toMatchObject({
      name: "twice",
      does: "Twice a number.",
      facts: ["scripts/main.zeff", "a function of this project"],
    });
    expect(titles(doc)).toEqual([
      "Usage",
      "Example",
      "Options",
      "Result",
      "How it works",
      "Details",
      "More examples",
      "References",
      "See also",
    ]);
    // An argument the notes say nothing of is in the usage alone.
    expect(blocks(doc, "OPTIONS")).toEqual([
      {
        kind: "arguments",
        rows: [{ name: "x", type: "Float", standing: null, text: "the number", shared: false }],
      },
    ]);
    expect(blocks(doc, "RESULT")).toEqual([{ kind: "paragraph", text: "`Float`: twice it" }]);
  });

  it("a name that arrives later has the engine's line and no page", () => {
    const doc = page(RECORDS.later);
    expect(doc.entries).toEqual([]);
    expect(doc.notes.map((note) => note.text)).toEqual(["`bootstrap` arrives with release 1.3."]);
  });

  it("a name the engine has not is its sentence, a line of its own", () => {
    expect(saidDoc("no function or package is called `lm`. Did you mean `lp`?")).toEqual({
      entries: [],
      notes: [{ text: "no function or package is called `lm`. Did you mean `lp`?", line: 0 }],
    });
    expect(saidDoc("")).toEqual({ entries: [], notes: [] });
  });

  it("the chooser of a name and a package's list are Help's own lists, set from the index", () => {
    expect(setOf(RECORDS.chooser)).toEqual({ kind: "chooser", name: "histogram" });
    expect(setOf(RECORDS.package)).toEqual({ kind: "package", name: "stats" });
    expect(docOf(RECORDS.chooser)).toBeNull();
  });
});
