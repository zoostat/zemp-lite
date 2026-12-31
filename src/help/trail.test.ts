import { describe, expect, it } from "vitest";
import type { CodeFamily, HelpIndex } from "../engine/messages";
import { HOME, type Stop } from "./history";
import {
  HOME_WORDS,
  LISTED,
  codesIn,
  functionsIn,
  inScript,
  inWords,
  readLately,
  referenceOf,
  startHere,
  topicsOf,
} from "./home";
import { topicList } from "./methods";
import { LANGUAGE_INDEX, METHODS_INDEX } from "./methods-fixture";
import { calledOn } from "./index-fixture";
import { codesPage, packagePage, packagesPage } from "./pages";
import { familyOf, homesOf, topicOf, trailOf } from "./trail";

/** A function of the index: called on a value of the type `on`, as `data.name()` is. */
const fn = (name: string, summary = `what ${name} does`, on = "Frame") => ({
  name,
  summary,
  usage: `${on === "Frame" ? "data" : on.toLowerCase()}.${name}()`,
  method: true,
  first: { name: on === "Frame" ? "data" : on.toLowerCase(), type: on },
  called: calledOn(on),
  names: [],
});
const index: HelpIndex = {
  engine: "0.11.0",
  packages: [
    { name: "data", tier: 1, functions: [fn("summary"), fn("mean")] },
    {
      name: "results",
      tier: 1,
      functions: [fn("summary", "what summary does of a result", "Result"), fn("coef")],
    },
    { name: "stats", tier: 1, functions: [fn("t_test", "t-tests for one mean")] },
    { name: "plot", tier: 1, functions: [fn("plot"), fn("text")] },
    { name: "datasets", tier: 1, functions: [fn("dataset"), fn("datasets")] },
  ],
  datasets: [
    { name: "sleep", title: "sleep", summary: "Student's 1908 data" },
    { name: "wages", title: "wages", summary: "Synthetic hourly wages" },
  ],
};
const families: CodeFamily[] = [
  {
    name: "Z01xx",
    area: "Names: variables, bindings, functions, packages",
    codes: [
      { code: "Z0101", kind: "error", title: "no such name" },
      { code: "Z0103", kind: "error", title: "no such function" },
    ],
  },
  {
    name: "W0xxx",
    area: "Warnings, numbered by the same areas",
    codes: [{ code: "W0201", kind: "warning", title: "missing values skipped by a statistic" }],
  },
];

/** A trail as it reads, with the page each step opens: `label>kind` or `label.` for the last. */
const read = (stop: Stop, i: HelpIndex | null = index, f: CodeFamily[] | null = families) =>
  trailOf(stop, i, f)
    .map((step) => `${step.beside ? ", " : ""}${step.label}${step.to === null ? "." : ""}`)
    .join(" › ")
    .replaceAll(" › , ", ", ");

describe("the trail of a page of Help", () => {
  it("is nothing on Home, whose own button is marked as the page open", () => {
    expect(trailOf(HOME, index, families)).toEqual([]);
  });

  it("puts a function under its package, each step before it a link to its page", () => {
    const trail = trailOf({ kind: "name", name: "t_test" }, index, families);
    // It begins under Home: the word Help is not among its steps.
    expect(trail.map((step) => step.label)).toEqual(["Functions", "stats", "t_test"]);
    expect(trail.map((step) => step.to)).toEqual([
      { kind: "packages" },
      { kind: "package", name: "stats" },
      null,
    ]);
    // The package and the function are names of the engine's; the word is not.
    expect(trail.map((step) => step.name)).toEqual([false, true, true]);
  });

  it("names both packages of a name two packages have, side by side", () => {
    expect(read({ kind: "name", name: "summary" })).toBe("Functions › data, results › summary.");
    const trail = trailOf({ kind: "name", name: "summary" }, index, families);
    expect(trail[1]).toMatchObject({ to: { kind: "package", name: "data" }, beside: false });
    expect(trail[2]).toMatchObject({ to: { kind: "package", name: "results" }, beside: true });
    expect(homesOf(index, "summary")).toEqual(["data", "results"]);
  });

  it("tells a package from the function of its name", () => {
    // The function `plot` of the package `plot`, and the package itself.
    expect(read({ kind: "name", name: "plot" })).toBe("Functions › plot › plot.");
    const trail = trailOf({ kind: "name", name: "plot" }, index, families);
    expect(trail[1]?.to).toEqual({ kind: "package", name: "plot" });
    expect(read({ kind: "package", name: "plot" })).toBe("Functions › plot.");
    expect(read({ kind: "name", name: "datasets" })).toBe("Functions › datasets › datasets.");
  });

  it("puts a shipped dataset under the package of datasets", () => {
    expect(read({ kind: "name", name: "wages" })).toBe("Functions › datasets › wages.");
    expect(homesOf(index, "wages")).toEqual(["datasets"]);
  });

  it("gives a name the index does not know alone", () => {
    expect(read({ kind: "name", name: "a_learning" })).toBe("a_learning.");
    expect(read({ kind: "name", name: "t_test" }, null)).toBe("t_test.");
    expect(homesOf(null, "t_test")).toEqual([]);
  });

  it("puts a code under its family, and a family under the codes", () => {
    const trail = trailOf({ kind: "code", code: "W0201" }, index, families);
    expect(trail.map((step) => step.label)).toEqual(["Messages", "W0xxx", "W0201"]);
    expect(trail.map((step) => step.to)).toEqual([
      { kind: "codes", family: null },
      { kind: "codes", family: "W0xxx" },
      null,
    ]);
    expect(read({ kind: "codes", family: null })).toBe("Messages.");
    expect(read({ kind: "codes", family: "Z01xx" })).toBe("Messages › Z01xx.");
    // A code no family lists, or the families not yet given: under the codes alone.
    expect(read({ kind: "code", code: "Q9999" })).toBe("Messages › Q9999.");
    expect(read({ kind: "code", code: "W0201" }, index, null)).toBe("Messages › W0201.");
    expect(familyOf(families, "Z0103")).toBe("Z01xx");
    expect(familyOf(families, "Q9999")).toBeNull();
  });
});

describe("the trail of a method's page and of a page of the language", () => {
  it("puts a method under the methods, and a page of the language under the language", () => {
    const words = (stop: Stop) =>
      trailOf(stop, index, families).map((step) => [step.label, step.to]);
    expect(words({ kind: "method", name: null })).toEqual([["Methods", null]]);
    expect(words({ kind: "method", name: "Adjustment sets" })).toEqual([
      ["Methods", { kind: "method", name: null }],
      ["Adjustment sets", null],
    ]);
    // With the index of the methods a method stands under its topic (release 0.5, step 12:
    // the index at the left of Help is gone, and the trail is the way to a page's neighbours).
    const under = (stop: Stop) =>
      trailOf(stop, index, families, METHODS_INDEX).map((step) => [step.label, step.to]);
    expect(under({ kind: "method", name: "Adjustment sets" })).toEqual([
      ["Methods", { kind: "method", name: null }],
      ["Causal graphs", { kind: "topic", name: "Causal graphs" }],
      ["Adjustment sets", null],
    ]);
    expect(under({ kind: "topic", name: "Causal graphs" })).toEqual([
      ["Methods", { kind: "method", name: null }],
      ["Causal graphs", null],
    ]);
    // A method the index does not know stands under the methods alone.
    expect(under({ kind: "method", name: "Nothing" }).map(([label]) => label)).toEqual([
      "Methods",
      "Nothing",
    ]);
    expect(topicOf(METHODS_INDEX, "Robust standard errors")).toBe("Linear regression");
    expect(topicOf(METHODS_INDEX, "Nothing")).toBeNull();
    expect(topicOf(null, "Adjustment sets")).toBeNull();
    expect(words({ kind: "language", name: "`for` loops" })).toEqual([
      ["The language", { kind: "language", name: null }],
      ["for loops", null],
    ]);
  });

  it("gives the page of R and Stata alone, under Start here (release 0.4, step 24)", () => {
    const words = (stop: Stop) =>
      trailOf(stop, index, families).map((step) => [step.label, step.to]);
    expect(words({ kind: "coming" })).toEqual([["Coming from R or Stata", null]]);
  });
});

describe("a package's page", () => {
  it("lists the functions the index has, in its order, each opening its page", () => {
    const page = packagePage(index, "stats")!;
    expect(page.title).toBe("stats");
    expect(page.named).toBe(true);
    expect(page.facts).toEqual(["package, tier 1", "1 function in Zeff 0.11.0"]);
    expect(page.groups).toEqual([
      {
        key: "functions",
        heading: null,
        rows: [
          { name: "t_test", words: "t-tests for one mean", to: { kind: "name", name: "t_test" } },
        ],
      },
    ]);
    expect(packagePage(index, "data")!.facts[1]).toBe("2 functions in Zeff 0.11.0");
  });

  it("lists the shipped datasets under `datasets`, after its functions", () => {
    const page = packagePage(index, "datasets")!;
    expect(page.facts).toEqual(["package, tier 1", "2 functions in Zeff 0.11.0", "2 datasets"]);
    expect(page.groups.map((group) => group.rows.map((row) => row.name))).toEqual([
      ["dataset", "datasets"],
      ["sleep", "wages"],
    ]);
    expect(page.groups[1]?.heading).toEqual({ name: null, words: "Datasets" });
    expect(page.groups[1]?.rows[1]).toEqual({
      name: "wages",
      words: "Synthetic hourly wages",
      to: { kind: "name", name: "wages" },
    });
  });

  it("is none for a name that is no package, and before the index is given", () => {
    expect(packagePage(index, "t_test")).toBeNull();
    expect(packagePage(null, "stats")).toBeNull();
  });
});

describe("the front of Help (release 0.5, step 12; open decision #387, point 5)", () => {
  it("counts the functions and the codes of the engine", () => {
    // `summary` is of two packages and is counted in each, as each package counts its own.
    expect(functionsIn(index)).toBe(9);
    expect(codesIn(families)).toBe(3);
    expect(codesIn(null)).toBe(0);
    expect(HOME_WORDS.title).toBe("Help");
  });

  it("starts with the pages to read first, the language among them where the engine gives it", () => {
    const start = startHere(LANGUAGE_INDEX);
    expect(start.map((one) => one.words)).toEqual([
      "Getting started",
      "Coming from R or Stata",
      "The language in two pages",
      "Keyboard shortcuts",
    ]);
    expect(start.map((one) => one.to)).toEqual([
      { kind: "using", page: "getting-started" },
      { kind: "coming" },
      { kind: "language", name: null },
      { kind: "using", page: "keyboard-shortcuts" },
    ]);
    // None is a name of the engine's, and each says what it leads to.
    expect(start.every((one) => !one.name && one.title !== "")).toBe(true);
    // An engine without the pages of the language: the three others.
    expect(startHere(null).map((one) => one.words)).toEqual([
      "Getting started",
      "Coming from R or Stata",
      "Keyboard shortcuts",
    ]);
    // A count is in words to twenty, and in figures past it.
    expect([1, 18, 20, 21, 1200].map(inWords)).toEqual([
      "one",
      "eighteen",
      "twenty",
      "21",
      "1,200",
    ]);
    expect(
      startHere({ version: "0.11.0", pages: [LANGUAGE_INDEX.pages[0]!] }).map((one) => one.words),
    ).toContain("The language in one page");
  });

  it("lists the functions the open script calls, first used first, and none with no script", () => {
    const script = "let w = dataset(wages)\nw.summary()\nw.mean(wage)\nw.summary()\n";
    expect(inScript(script, index).map((one) => [one.words, one.to, one.name])).toEqual([
      ["dataset", { kind: "name", name: "dataset" }, true],
      ["summary", { kind: "name", name: "summary" }, true],
      ["mean", { kind: "name", name: "mean" }, true],
    ]);
    // No project open, or the index not yet given: nothing.
    expect(inScript(null, index)).toEqual([]);
    expect(inScript(script, null)).toEqual([]);
    // A long script: the first of its functions, no more than the front lists.
    const many: HelpIndex = {
      engine: "0.11.0",
      packages: [
        {
          name: "many",
          tier: 1,
          functions: Array.from({ length: 12 }, (_, at) => fn(`f${at}`)),
        },
      ],
      datasets: [],
    };
    const long = Array.from({ length: 12 }, (_, at) => `d.f${at}()`).join("\n");
    expect(inScript(long, many).map((one) => one.words)).toEqual(
      Array.from({ length: LISTED }, (_, at) => `f${at}`),
    );
  });

  it("lists the pages read lately by what each is called, a name of the engine's in the code's face", () => {
    const lately: Stop[] = [
      { kind: "name", name: "t_test" },
      { kind: "method", name: "Adjustment sets" },
      { kind: "code", code: "W0201" },
      { kind: "language", name: "`for` loops" },
      { kind: "using", page: "the-notes" },
      { kind: "name", name: "summary", form: { package: "results", on: "Result" } },
    ];
    expect(readLately(lately, index).map((one) => [one.words, one.name])).toEqual([
      ["t_test", true],
      ["Adjustment sets", false],
      ["W0201", true],
      ["for loops", false],
      ["The notes beside each statement", false],
      ["summary of a result", true],
    ]);
    expect(readLately(lately, index).map((one) => one.to)).toEqual(lately);
    expect(readLately([], index)).toEqual([]);
  });

  it("lists the topics of the methods with their counts, each opening the methods of its topic", () => {
    expect(topicsOf(METHODS_INDEX)).toEqual([
      { name: "Linear regression", count: 2, to: { kind: "topic", name: "Linear regression" } },
      { name: "Causal graphs", count: 1, to: { kind: "topic", name: "Causal graphs" } },
    ]);
    expect(topicsOf(null)).toEqual([]);
    // A topic's page: its methods, each with its one line, each opening its page.
    const page = topicList(METHODS_INDEX, "Linear regression")!;
    expect(page.title).toBe("Linear regression");
    expect(page.facts).toEqual(["2 methods", "Zeff 0.11.0"]);
    expect(page.groups).toHaveLength(1);
    expect(page.groups[0]?.heading).toBeNull();
    expect(page.groups[0]?.rows).toEqual([
      {
        name: "Ordinary least squares",
        words: "A line fitted.",
        to: { kind: "method", name: "Ordinary least squares" },
      },
      {
        name: "Robust standard errors",
        words: "Errors.",
        to: { kind: "method", name: "Robust standard errors" },
      },
    ]);
    expect(topicList(METHODS_INDEX, "Causal graphs")?.facts[0]).toBe("1 method");
    expect(topicList(METHODS_INDEX, "Nothing")).toBeNull();
    expect(topicList(null, "Linear regression")).toBeNull();
  });

  it("gives as its reference the functions, the messages, the language and the app's own pages", () => {
    const all = referenceOf(index, families, LANGUAGE_INDEX);
    expect(all.map((one) => [one.words, one.line])).toEqual([
      ["Functions", "9, in 5 packages"],
      ["Messages", "3 codes, each with its fix"],
      ["The language", "2 pages"],
      ["Using Zemp Lite", "the places, step by step, in 22 pages"],
    ]);
    expect(all.map((one) => one.to)).toEqual([
      { kind: "packages" },
      { kind: "codes", family: null },
      { kind: "language", name: null },
      { kind: "using", page: null },
    ]);
    // An engine without the pages of the language has no such row.
    expect(referenceOf(index, null).map((one) => one.key)).toEqual(["functions", "codes", "using"]);
    expect(referenceOf(index, null)[1]?.line).toBe("0 codes, each with its fix");
  });
});

describe("the page of the packages", () => {
  it("lists every package of the index, in its order, with its count, each opening its page", () => {
    const page = packagesPage(index)!;
    expect(page.title).toBe("Functions");
    expect(page.named).toBe(false);
    expect(page.facts).toEqual(["5 packages", "9 functions in Zeff 0.11.0"]);
    expect(page.groups[0]?.rows.map((row) => `${row.name}: ${row.words}`)).toEqual([
      "data: 2 functions, tier 1",
      "results: 2 functions, tier 1",
      "stats: 1 function, tier 1",
      "plot: 2 functions, tier 1",
      "datasets: 2 functions, tier 1",
    ]);
    expect(page.groups[0]?.rows[2]?.to).toEqual({ kind: "package", name: "stats" });
    expect(packagesPage(null)).toBeNull();
  });

  it("is a step of every trail under it, and a page of the history apart from Home", () => {
    expect(read({ kind: "packages" })).toBe("Functions.");
    expect(trailOf({ kind: "package", name: "stats" }, index, families)[0]?.to).toEqual({
      kind: "packages",
    });
  });
});

describe("the page of the codes by family", () => {
  it("lists every family with its codes, as the engine gives them", () => {
    const page = codesPage(families)!;
    expect(page.title).toBe("Messages");
    expect(page.named).toBe(false);
    expect(page.facts).toEqual(["3 codes", "2 families"]);
    expect(page.groups.map((group) => group.key)).toEqual(["Z01xx", "W0xxx"]);
    expect(page.groups[0]?.heading).toEqual({
      name: "Z01xx",
      words: "Names: variables, bindings, functions, packages",
    });
    expect(page.groups[0]?.rows[1]).toEqual({
      name: "Z0103",
      words: "no such function",
      to: { kind: "code", code: "Z0103" },
    });
    expect(codesPage(null)).toBeNull();
  });
});
