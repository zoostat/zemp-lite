// The page "Coming from R or Stata" (release 0.4, step 24; open decision #247, K1): its tables
// built from the pages as Help reads them, each row opening its function's page, and the
// build stopped where a row calls a name the engine does not have. On every page of the
// engine the release carries, in `coming.node.test.ts`.
import { describe, expect, it } from "vitest";
import type { HelpIndex, IndexedFunction, LanguageIndex } from "../engine/messages";
import {
  calledIn,
  calledOf,
  comingFrom,
  factsOf,
  namesOf,
  rowsOf,
  stopOf,
  unknownIn,
  unknownWords,
  type ComingFrom,
} from "./coming";
import { readPage } from "./read";

/** A page as the engine prints it, with a section _Coming from R or Stata_ of these lines. */
const printed = (title: string, coming: string[]) =>
  [
    `${title}                                   core, tier 0, since 0.2.0, 1.0, closed form`,
    "",
    "USAGE",
    "    sqrt(x)",
    "",
    "COMING FROM R OR STATA",
    ...coming,
    "",
    "SEE ALSO",
    "    abs, exp",
  ].join("\n");

const SQRT = printed("sqrt: Square root", [
  "    Equivalents: Same name in R and Stata.",
  "",
  "    Zeff      R         Stata",
  "    sqrt(x)   sqrt(x)   sqrt(x)",
  "",
  "    For a negative number R returns `NaN` with a warning.",
]);

const MEAN = printed("mean: Arithmetic mean", [
  "    Equivalents: R mean().",
  "",
  "    Zeff                     R                                            Stata",
  "    d.mean(wage)             mean(d$wage, na.rm = TRUE)                   summarize wage, then display r(mean)",
  "    d.mean(wage, by: year)   tapply(d$wage, d$year, mean, na.rm = TRUE)   tabstat wage, by(year) statistics(mean)",
]);

/** A function of the index, as the engine lists it. */
const fn = (name: string, called = "of values", type: string | null = null): IndexedFunction => ({
  name,
  summary: `${name}'s one line`,
  usage: `${name}(x)`,
  method: type !== null,
  first: type === null ? null : { name: "data", type },
  called,
  names: [],
});

const INDEX: HelpIndex = {
  engine: "0.11.0",
  packages: [
    { name: "core", tier: 0, functions: [fn("sqrt"), fn("min", "of values", "Float"), fn("PI")] },
    {
      name: "data",
      tier: 1,
      functions: [fn("mean", "of a frame", "Frame"), fn("min", "of a frame", "Frame")],
    },
    { name: "time", tier: 1, functions: [fn("today")] },
  ],
  datasets: [],
};

/** The pages the build would read: `min`'s two have a table each; `PI`, `today` none. */
const PAGES: Record<string, string> = {
  "core sqrt": SQRT,
  "data mean": MEAN,
  "core min": printed("min of values: Smallest of two or more values, row by row", [
    "    Zeff        R              Stata",
    "    min(a, b)   pmin(a, b)     min(a, b)",
  ]),
  "data min": printed("min of a frame: Smallest non-missing value", [
    "    Zeff         R                            Stata",
    "    d.min(x)     min(d$x, na.rm = TRUE)       summarize x, then r(min)",
  ]),
  "core PI": printed("PI: The constant π", ["    Equivalents: R pi.", "", "    R calls it `pi`."]),
};

const asked: string[] = [];
const COMING = comingFrom(INDEX, (pkg, one, several) => {
  asked.push(`${pkg} ${one.name}${several ? ` ${one.called}` : ""}`);
  const page = PAGES[`${pkg} ${one.name}`];
  return page === undefined ? null : readPage(page);
});

describe("the tables, built from the pages as Help reads them", () => {
  it("takes the rows of the table under Coming from R or Stata, and nothing else of the section", () => {
    expect(rowsOf(readPage(SQRT))).toEqual([["sqrt(x)", "sqrt(x)", "sqrt(x)"]]);
    expect(rowsOf(readPage(MEAN))).toEqual([
      ["d.mean(wage)", "mean(d$wage, na.rm = TRUE)", "summarize wage, then display r(mean)"],
      [
        "d.mean(wage, by: year)",
        "tapply(d$wage, d$year, mean, na.rm = TRUE)",
        "tabstat wage, by(year) statistics(mean)",
      ],
    ]);
    // A section with no table, or a page with no such section, gives none.
    expect(rowsOf(readPage(PAGES["core PI"] ?? ""))).toEqual([]);
    expect(rowsOf(readPage("sqrt: Square root        core, tier 0\n\nUSAGE\n    sqrt(x)"))).toEqual(
      [],
    );
  });

  it("asks for each function's page, the one of a name that has two by what it is called on", () => {
    expect(asked).toEqual([
      "core sqrt",
      "core min of values",
      "core PI",
      "data mean",
      "data min of a frame",
      "time today",
    ]);
  });

  it("is one table for each package, in the index's order, each function with its rows in its page's order", () => {
    expect(COMING).toEqual({
      engine: "0.11.0",
      packages: [
        {
          name: "core",
          functions: [
            { name: "sqrt", on: null, of: null, rows: [["sqrt(x)", "sqrt(x)", "sqrt(x)"]] },
            {
              name: "min",
              on: "Float",
              of: "of values",
              rows: [["min(a, b)", "pmin(a, b)", "min(a, b)"]],
            },
          ],
        },
        {
          name: "data",
          functions: [
            {
              name: "mean",
              on: null,
              of: null,
              rows: rowsOf(readPage(MEAN)),
            },
            {
              name: "min",
              on: "Frame",
              of: "of a frame",
              rows: [["d.min(x)", "min(d$x, na.rm = TRUE)", "summarize x, then r(min)"]],
            },
          ],
        },
      ],
    } satisfies ComingFrom);
  });

  it("has each row open its function's page, the one of a name that has two by its package and its type", () => {
    const [core, data] = COMING.packages;
    expect(stopOf("core", core!.functions[0]!)).toEqual({ kind: "name", name: "sqrt" });
    expect(stopOf("data", data!.functions[1]!)).toEqual({
      kind: "name",
      name: "min",
      form: { package: "data", on: "Frame" },
    });
    expect(calledOf(core!.functions[0]!)).toBe("sqrt");
    expect(calledOf(data!.functions[1]!)).toBe("min · of a frame");
  });

  it("counts its rows, functions and packages", () => {
    expect(factsOf(COMING)).toEqual(["Zeff 0.11.0", "5 rows", "4 functions", "2 packages"]);
  });
});

describe("the names a row calls, each one the engine must have", () => {
  it("reads each name written before a bracket, with the names before it joined by dots", () => {
    expect(calledIn("d.mean(wage, by: year)")).toEqual(["d.mean"]);
    expect(calledIn("dist.normal(0, 1).cdf(1.96)")).toEqual(["dist.normal", "cdf"]);
    expect(calledIn("fit.influence()")).toEqual(["fit.influence"]);
    expect(calledIn("map(xs, fn(x) { x * 2 })")).toEqual(["map", "fn"]);
    expect(calledIn("sqrt(abs(x)) + sqrt(y)")).toEqual(["sqrt", "abs"]);
    // Nothing between quotes is a call, and a cell of words calls nothing.
    expect(calledIn('print("Mean (of all):", m)')).toEqual(["print"]);
    expect(calledIn('format("a \\"b(c)\\"", x)')).toEqual(["format"]);
    expect(calledIn("percent: col")).toEqual([]);
    expect(calledIn("x.is(Failed)")).toEqual(["x.is"]);
  });

  it("knows the engine's functions and the words of its language", () => {
    const language: LanguageIndex = {
      version: "0.11.0",
      pages: [{ name: "Functions", slug: "functions", summary: "", words: ["fn", "return"] }],
    };
    const names = namesOf(INDEX, language);
    expect([...names].sort()).toEqual(["PI", "fn", "mean", "min", "return", "sqrt", "today"]);
    expect(namesOf(INDEX, null).has("fn")).toBe(false);
  });

  it("finds none where every call is the engine's: a function by its name, a method by the part after its last dot", () => {
    const names = new Set(["mean", "min", "sqrt", "dist.normal", "cdf"]);
    expect(unknownIn(COMING, names)).toEqual([]);
    const called: ComingFrom = {
      engine: "0.11.0",
      packages: [
        {
          name: "dist",
          functions: [
            {
              name: "cdf",
              on: null,
              of: null,
              rows: [["dist.normal(0, 1).cdf(1.96)", "pnorm(1.96)", "normal(1.96)"]],
            },
          ],
        },
      ],
    };
    expect(unknownIn(called, names)).toEqual([]);
  });

  it("finds a call to a name the engine does not have, and the build's sentence names each, with its row", () => {
    const renamed: ComingFrom = {
      engine: "0.11.0",
      packages: [
        {
          name: "glm",
          functions: [
            {
              name: "glm",
              on: null,
              of: null,
              rows: [
                ["d.glm(y ~ x, family: binomial)", "glm(y ~ x, family = binomial)", "logit y x"],
                ["d.logistic(y ~ x)", "glm(y ~ x, family = binomial)", "logit y x"],
              ],
            },
          ],
        },
        {
          name: "core",
          functions: [
            {
              name: "sqrt",
              on: null,
              of: null,
              rows: [["sqrt(squared(x))", "sqrt(x^2)", "sqrt(x^2)"]],
            },
          ],
        },
      ],
    };
    const unknown = unknownIn(renamed, new Set(["glm", "sqrt"]));
    expect(unknown).toEqual([
      { name: "d.logistic", cell: "d.logistic(y ~ x)", pkg: "glm", function: "glm" },
      { name: "squared", cell: "sqrt(squared(x))", pkg: "core", function: "sqrt" },
    ]);
    expect(unknownWords(unknown, "0.11.0")).toBe(
      "the page Coming from R or Stata calls 2 names that Zeff 0.11.0 does not have: " +
        "`d.logistic` in `d.logistic(y ~ x)`, on the page of `glm` (glm); " +
        "`squared` in `sqrt(squared(x))`, on the page of `sqrt` (core)",
    );
    expect(unknownWords(unknown.slice(0, 1), "0.11.0")).toMatch(
      /^the page Coming from R or Stata calls a name that Zeff 0\.11\.0 does not have: `d\.logistic`/,
    );
  });
});
