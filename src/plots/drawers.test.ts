// Which scripts of a project draw a plot (release 0.3.2, step 13; open decision #232, P6).
import { describe, expect, it } from "vitest";
import type { HelpIndex } from "../engine/messages";
import { calledOn } from "../help/index-fixture";
import { beginners, drawers, drawersLine, drawsPlot } from "./drawers";

const fn = (name: string, type: string | null) => ({
  name,
  summary: "",
  usage: "",
  method: true,
  first: type === null ? null : { name: "x", type },
  called: calledOn(type),
  names: [],
});
const INDEX: HelpIndex = {
  engine: "0.10.0",
  packages: [
    { name: "core", tier: 0, functions: [fn("print", "Any"), fn("text", "Any")] },
    {
      name: "plot",
      tier: 2,
      functions: [
        fn("plot", "Frame"),
        fn("points", "Plot"),
        fn("text", "Plot"),
        fn("histogram", "Plot"),
        fn("scatter", "Frame"),
        fn("histogram", "Frame"),
        fn("coef_plot", "Result"),
      ],
    },
  ],
  datasets: [],
};
const BEGIN = beginners(INDEX);

describe("the functions that begin a plot", () => {
  it("are those of the engine's plot package called on a frame or a result, not on a plot", () => {
    expect([...BEGIN].sort()).toEqual(["coef_plot", "histogram", "plot", "scatter"]);
    expect(beginners(null).size).toBe(0);
  });
});

describe("a statement that draws a plot", () => {
  it("calls a function that begins one, as its own value or bound by let", () => {
    expect(drawsPlot("y2019.scatter(educ, lwage, fit: linear)", BEGIN)).toBe(true);
    expect(drawsPlot("let shape = wages.plot(x: lwage).histogram(bins: 30)", BEGIN)).toBe(true);
    expect(drawsPlot("wages\n    .plot(x: year, y: m)\n    .points()", BEGIN)).toBe(true);
    expect(drawsPlot("fit.coef_plot()", BEGIN)).toBe(true);
  });

  it("does not where the plot is handed on to a file", () => {
    expect(drawsPlot('y2019.scatter(educ, lwage).export("output/schooling.svg")', BEGIN)).toBe(
      false,
    );
  });

  it("does not where it calls none, names one in a comment or in a text, or only a layer", () => {
    expect(drawsPlot("wages.summary([lwage])", BEGIN)).toBe(false);
    expect(drawsPlot("let m = wages.reg(lwage ~ educ)  // then scatter(educ, lwage)", BEGIN)).toBe(
      false,
    );
    expect(drawsPlot('print("try plot(x: wage)")', BEGIN)).toBe(false);
    expect(drawsPlot("print(text(3))", BEGIN)).toBe(false);
    // A name that is no call.
    expect(drawsPlot("let plot = 3", BEGIN)).toBe(false);
  });
});

describe("the scripts of a project that draw one", () => {
  const scripts = [
    { path: "scripts/main.zeff", statements: ["let w = dataset(wages)", "w.summary([wage])"] },
    { path: "scripts/paper.zeff", statements: ['w.scatter(educ, wage).export("output/a.svg")'] },
    { path: "scripts/plots.zeff", statements: ["let w = dataset(wages)", "w.histogram(wage)"] },
    { path: "scripts/more.zeff", statements: ["dataset(wages).plot(x: wage).points()"] },
  ];

  it("are named in the project's order", () => {
    expect(drawers(scripts, BEGIN)).toEqual(["scripts/plots.zeff", "scripts/more.zeff"]);
    expect(drawers(scripts, new Set())).toEqual([]);
  });

  it("are said in a sentence, by their names", () => {
    expect(drawersLine(["scripts/plots.zeff"], "scripts/main.zeff")).toBe(
      "In this project plots.zeff draws plots.",
    );
    expect(drawersLine(["scripts/plots.zeff", "scripts/more.zeff"], "scripts/main.zeff")).toBe(
      "In this project plots.zeff and more.zeff draw plots.",
    );
    expect(drawersLine(["a.zeff", "b.zeff", "c.zeff"], null)).toBe(
      "In this project a.zeff, b.zeff and c.zeff draw plots.",
    );
  });

  it("say nothing of the script whose run drew none, nor where no other draws one", () => {
    expect(drawersLine(["scripts/main.zeff"], "scripts/main.zeff")).toBe("");
    expect(drawersLine(["scripts/main.zeff", "scripts/plots.zeff"], "scripts/main.zeff")).toBe(
      "In this project plots.zeff draws plots.",
    );
    expect(drawersLine([], "scripts/main.zeff")).toBe("");
  });
});
