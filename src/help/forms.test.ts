import { describe, expect, it } from "vitest";
import type { HelpIndex, IndexedFunction } from "../engine/messages";
import { aroundOf } from "./around";
import { askedFor, askedOf, formOf, formed, formsOf, sameForm, severalOf, shownOf } from "./forms";
import { called, same, type Stop } from "./history";
import { calledOn } from "./index-fixture";
import { chooserPage, packagePage } from "./pages";
import { HISTOGRAM_FRAME, HISTOGRAM_PLOT, MEAN, RECORDS } from "./records-fixture";
import { trailOf } from "./trail";

/** A function of the index, by the value it is called on and how its usage begins. */
const fn = (
  name: string,
  summary: string,
  first: { name: string; type: string } | null,
  method = true,
): IndexedFunction => ({
  name,
  summary,
  usage: method && first !== null ? `${first.name}.${name}(var)` : `${name}(a, b, ...)`,
  method,
  first,
  called: calledOn(first?.type ?? null),
  names: [],
});
const frame = { name: "data", type: "Frame" };
const index: HelpIndex = {
  engine: "0.11.0",
  packages: [
    {
      name: "core",
      tier: 0,
      functions: [
        fn("min", "Smallest of two or more values", { name: "a", type: "Float | Date" }, false),
        fn("abs", "Absolute value", { name: "x", type: "Float" }, false),
      ],
    },
    {
      name: "data",
      tier: 1,
      functions: [fn("min", "Smallest non-missing value", frame), fn("mean", "Mean", frame)],
    },
    {
      name: "plot",
      tier: 1,
      functions: [
        fn("histogram", "A histogram layer", { name: "p", type: "Plot" }),
        fn("point", "A layer of points", { name: "p", type: "Plot" }),
        fn("histogram", "A histogram of a variable of a frame", frame),
      ],
    },
  ],
  datasets: [],
};

describe("the words that tell two functions of a name apart", () => {
  it("are the engine's own, as its index gives them for each function", () => {
    // Whatever the type of the value: the app makes no words of its own.
    const graph = fn("plot", "A causal graph drawn as a figure", { name: "g", type: "Dag" });
    const said: HelpIndex = {
      engine: "0.11.0",
      packages: [
        { name: "plot", tier: 1, functions: [fn("plot", "Start a layered plot", frame)] },
        { name: "identify", tier: 2, functions: [graph] },
        {
          name: "dist",
          tier: 1,
          functions: [
            { ...fn("quantile", "Value", { name: "d", type: "Distribution" }), called: "as said" },
            fn("quantile", "Sample quantiles", frame),
          ],
        },
      ],
      datasets: [],
    };
    expect(formsOf(said, "plot").map((one) => one.words)).toEqual([
      "of a frame",
      "of a causal graph",
    ]);
    expect(formsOf(said, "quantile").map((one) => one.words)).toEqual(["as said", "of a frame"]);
    // What identifies a function of a name stays its package and the type it is called on.
    expect(formsOf(said, "plot").map((one) => one.form)).toEqual([
      { package: "plot", on: "Frame" },
      { package: "identify", on: "Dag" },
    ]);
  });

  it("are each function's own, in the index's order", () => {
    expect(formsOf(index, "histogram").map((one) => `${one.words} · ${one.form.package}`)).toEqual([
      "of a plot · plot",
      "of a frame · plot",
    ]);
    expect(formsOf(index, "min").map((one) => `${one.words} · ${one.form.package}`)).toEqual([
      "of values · core",
      "of a frame · data",
    ]);
    expect(formsOf(index, "mean")).toHaveLength(1);
    expect(formsOf(index, "nothing")).toEqual([]);
    expect(formsOf(null, "min")).toEqual([]);
    expect([...severalOf(index)]).toEqual(["min", "histogram"]);
    expect(severalOf(null).size).toBe(0);
  });

  it("say the package too where the engine has the same words for two functions", () => {
    const alike: HelpIndex = {
      engine: "0.11.0",
      packages: [
        { name: "data", tier: 1, functions: [fn("rank", "Ranks", frame)] },
        { name: "stats", tier: 1, functions: [fn("rank", "Ranks, tested", frame)] },
      ],
      datasets: [],
    };
    expect(formsOf(alike, "rank").map((one) => one.words)).toEqual([
      "of a frame, in data",
      "of a frame, in stats",
    ]);
    // The engine is asked in its own words, without the package.
    expect(formsOf(alike, "rank").map(askedFor)).toEqual(["rank of a frame", "rank of a frame"]);
  });

  it("find one function among those of its name", () => {
    const of = formed(index, "histogram", { package: "plot", on: "Frame" });
    expect(of?.function.summary).toBe("A histogram of a variable of a frame");
    expect(formed(index, "histogram", { package: "data", on: "Frame" })).toBeNull();
    expect(sameForm({ package: "plot", on: "Plot" }, { package: "plot", on: "Plot" })).toBe(true);
    expect(sameForm({ package: "plot", on: "Plot" }, { package: "plot", on: "Frame" })).toBe(false);
    expect(sameForm(undefined, undefined)).toBe(true);
    expect(sameForm(undefined, { package: "plot", on: "Plot" })).toBe(false);
  });
});

describe("what the engine is asked for the page of a name", () => {
  it("is the name and what it is called on, for one function of a name with two", () => {
    expect(askedOf(index, "histogram", { package: "plot", on: "Frame" })).toBe(
      "histogram of a frame",
    );
    expect(askedOf(index, "histogram", { package: "plot", on: "Plot" })).toBe(
      "histogram of a plot",
    );
    expect(askedOf(index, "min", { package: "core", on: "Float | Date" })).toBe("min of values");
    expect(formsOf(index, "min").map(askedFor)).toEqual(["min of values", "min of a frame"]);
  });

  it("is the name alone for the bare name, a name of one function, and a function the index has not", () => {
    expect(askedOf(index, "histogram", undefined)).toBe("histogram");
    expect(askedOf(index, "mean", undefined)).toBe("mean");
    expect(askedOf(index, "mean", { package: "data", on: "Frame" })).toBe("mean");
    expect(askedOf(index, "histogram", { package: "plot", on: "Fit" })).toBe("histogram");
    expect(askedOf(index, "mine", undefined)).toBe("mine");
    expect(askedOf(null, "histogram", { package: "plot", on: "Frame" })).toBe("histogram");
  });
});

describe("the engine's record of a name with two functions", () => {
  const [layer, whole] = formsOf(index, "histogram");

  it("is the chooser for the bare name, set from the index in the place of the engine's own", () => {
    expect(shownOf(RECORDS.chooser, index, "histogram", undefined)).toEqual({
      kind: "chooser",
      forms: [layer, whole],
    });
    // A form the name has not: the chooser.
    expect(shownOf(RECORDS.chooser, index, "histogram", { package: "plot", on: "Fit" }).kind).toBe(
      "chooser",
    );
  });

  it("is one function's page for a form, where the record is the page of that function", () => {
    const one = shownOf(RECORDS.frame, index, "histogram", { package: "plot", on: "Frame" });
    expect(one.kind).toBe("one");
    if (one.kind !== "one") return;
    expect(one.of.words).toBe("of a frame");
    const other = shownOf(RECORDS.plot, index, "histogram", { package: "plot", on: "Plot" });
    expect(other.kind === "one" && other.of.words).toBe("of a plot");
    // The page of the other function of the name is not this one's: it is shown as it came.
    expect(shownOf(RECORDS.plot, index, "histogram", { package: "plot", on: "Frame" })).toEqual({
      kind: "whole",
    });
    // So is the chooser, should the engine give it where one function was asked for.
    expect(
      shownOf(RECORDS.chooser, index, "histogram", { package: "plot", on: "Frame" }).kind,
    ).toBe("whole");
  });

  it("is the record as it came for a name of one function, and where it is of another", () => {
    expect(shownOf(RECORDS.mean, index, "mean", undefined)).toEqual({ kind: "whole" });
    // A function of the project's own of that name is given in the engine's place.
    const own = { ...RECORDS.own, name: "histogram" };
    expect(shownOf(own, index, "histogram", undefined).kind).toBe("whole");
    expect(shownOf(own, index, "histogram", { package: "plot", on: "Frame" }).kind).toBe("whole");
    // Without the index nothing says the name has two; and with no record, the bare name
    // still has its chooser.
    expect(shownOf(RECORDS.chooser, null, "histogram", undefined).kind).toBe("whole");
    expect(shownOf(null, index, "histogram", undefined).kind).toBe("chooser");
  });
});

describe("the function a page is of, among those of its name", () => {
  it("is the one of its package that is called on what the page says", () => {
    const forms = formsOf(index, "histogram");
    expect(formOf(HISTOGRAM_FRAME, forms)?.words).toBe("of a frame");
    expect(formOf(HISTOGRAM_PLOT, forms)?.words).toBe("of a plot");
    const mins = formsOf(index, "min");
    const min = (on: string, home: string) => ({ ...MEAN, name: "min", on, package: home });
    expect(formOf(min("of a frame", "data"), mins)?.words).toBe("of a frame");
    expect(formOf(min("of values", "core"), mins)?.words).toBe("of values");
  });

  it("is none where the page is of none of them", () => {
    const forms = formsOf(index, "histogram");
    expect(formOf(MEAN, forms)).toBeNull();
    expect(formOf({ ...HISTOGRAM_FRAME, package: "data" }, forms)).toBeNull();
    expect(formOf({ ...HISTOGRAM_FRAME, on: "of a fit" }, forms)).toBeNull();
    // Under the name alone a page of two of one package is of neither.
    expect(formOf({ ...HISTOGRAM_FRAME, on: null }, forms)).toBeNull();
    expect(formOf(HISTOGRAM_FRAME, [])).toBeNull();
  });
});

describe("a name with two functions, in the history, the trail and the lists", () => {
  const bare: Stop = { kind: "name", name: "histogram" };
  const whole: Stop = { kind: "name", name: "histogram", form: { package: "plot", on: "Frame" } };
  const layer: Stop = { kind: "name", name: "histogram", form: { package: "plot", on: "Plot" } };

  it("is three pages: the chooser and each function", () => {
    expect(same(bare, whole)).toBe(false);
    expect(same(whole, layer)).toBe(false);
    expect(same(whole, { ...whole, form: { package: "plot", on: "Frame" } })).toBe(true);
    expect(called(bare, index)).toBe("histogram");
    expect(called(whole, index)).toBe("histogram of a frame");
    expect(called(layer, index)).toBe("histogram of a plot");
    // The words are the index's: before it has come, the name alone.
    expect(called(whole)).toBe("histogram");
    expect(called(whole, null)).toBe("histogram");
  });

  it("has the chooser as a step of each function's trail", () => {
    const trail = trailOf(whole, index, null);
    expect(trail.map((step) => step.label)).toEqual([
      "Packages",
      "plot",
      "histogram",
      "of a frame",
    ]);
    expect(trail.map((step) => step.to)).toEqual([
      { kind: "packages" },
      { kind: "package", name: "plot" },
      bare,
      null,
    ]);
    expect(trail.map((step) => step.name)).toEqual([false, true, true, false]);
    // The chooser's own trail is the name's, under every package that has it.
    expect(trailOf(bare, index, null).map((step) => step.label)).toEqual([
      "Packages",
      "plot",
      "histogram",
    ]);
    expect(trailOf({ kind: "name", name: "min" }, index, null).map((step) => step.label)).toEqual([
      "Packages",
      "core",
      "data",
      "min",
    ]);
    // One function of `min` stands under its own package alone.
    expect(
      trailOf(
        { kind: "name", name: "min", form: { package: "data", on: "Frame" } },
        index,
        null,
      ).map((step) => step.label),
    ).toEqual(["Packages", "data", "min", "of a frame"]);
  });

  it("is a chooser of each function, with its usage and its one line", () => {
    const page = chooserPage(index, "histogram")!;
    expect(page.title).toBe("histogram");
    expect(page.named).toBe(true);
    expect(page.lead).toBe("histogram is two functions. Choose one by what it is called on.");
    expect(page.groups[0]?.rows).toEqual([
      {
        name: "histogram",
        of: "of a plot",
        words: "A histogram layer",
        usage: "p.histogram(var)",
        to: layer,
      },
      {
        name: "histogram",
        of: "of a frame",
        words: "A histogram of a variable of a frame",
        usage: "data.histogram(var)",
        to: whole,
      },
    ]);
    expect(chooserPage(index, "mean")).toBeNull();
    expect(chooserPage(null, "histogram")).toBeNull();
  });

  it("is listed twice on its package's page, each row saying which and opening its own page", () => {
    const page = packagePage(index, "plot")!;
    expect(page.facts[1]).toBe("3 functions in Zeff 0.11.0");
    expect(page.groups[0]?.rows.map((row) => `${row.name} ${row.of ?? ""}`.trim())).toEqual([
      "histogram of a plot",
      "point",
      "histogram of a frame",
    ]);
    expect(page.groups[0]?.rows[0]?.to).toEqual(layer);
    expect(page.groups[0]?.rows[1]?.to).toEqual({ kind: "name", name: "point" });
    // A name two packages have: each package lists its own, which opens its own page.
    expect(packagePage(index, "data")!.groups[0]?.rows[0]).toEqual({
      name: "min",
      words: "Smallest non-missing value",
      of: "of a frame",
      to: { kind: "name", name: "min", form: { package: "data", on: "Frame" } },
    });
  });

  it("stands in Topics in its own package, the function open marked, both beside the chooser", () => {
    const marks = (stop: Stop) =>
      aroundOf(stop, index, null).map((group) => [
        group.name,
        ...group.rows.map(
          (row) => `${row.here ? "*" : ""}${row.name}${row.of ? ` ${row.of}` : ""}`,
        ),
      ]);
    expect(marks(whole)).toEqual([
      ["plot", "histogram of a plot", "point", "*histogram of a frame"],
    ]);
    expect(marks(bare)).toEqual([
      ["plot", "*histogram of a plot", "point", "*histogram of a frame"],
    ]);
    expect(marks({ kind: "name", name: "min", form: { package: "data", on: "Frame" } })).toEqual([
      ["data", "*min of a frame", "mean"],
    ]);
    expect(marks({ kind: "name", name: "min" })).toEqual([
      ["core", "*min of values", "abs"],
      ["data", "*min of a frame", "mean"],
    ]);
    expect(aroundOf(whole, index, null)[0]?.rows[2]?.to).toEqual(whole);
  });
});
