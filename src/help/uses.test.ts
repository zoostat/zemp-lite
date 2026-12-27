import { describe, expect, it } from "vitest";
import type { HelpIndex } from "../engine/messages";
import { calledOn } from "./index-fixture";
import { bare, usedIn } from "./uses";

/** A function of the index, by its name. */
const fn = (name: string) => ({
  name,
  summary: `what ${name} does`,
  usage: `data.${name}()`,
  method: true,
  first: { name: "data", type: "Frame" },
  called: calledOn("Frame"),
  names: [],
});
const index: HelpIndex = {
  engine: "0.11.0",
  packages: [
    { name: "data", tier: 1, functions: [fn("dataset"), fn("where"), fn("mean"), fn("summary")] },
    { name: "results", tier: 1, functions: [fn("summary"), fn("coef")] },
    { name: "regress", tier: 2, functions: [fn("reg")] },
    { name: "core", tier: 0, functions: [fn("log"), fn("dist.normal"), fn("import")] },
  ],
  datasets: [{ name: "wages", title: "wages", summary: "Synthetic hourly wages" }],
};

describe("a script without its comments and its texts", () => {
  it("blanks a comment to the end of its line, and keeps every other letter where it was", () => {
    const text = "let w = dataset(wages) // then mean(wage)\nw.mean(wage)\n";
    const read = bare(text);
    expect(read).toBe(`let w = dataset(wages) ${" ".repeat(18)}\nw.mean(wage)\n`);
    expect(read).toHaveLength(text.length);
  });

  it("blanks a text between its quotes, an escaped quote inside it, and a raw text with no escapes", () => {
    expect(bare('label("say \\"mean(x)\\" twice")')).toBe(`label(${" ".repeat(23)})`);
    // A raw text ends at the first quote: the backslash before it escapes nothing.
    expect(bare('match(r"\\d+\\", x)')).toBe(`match(r${" ".repeat(6)}, x)`);
    // A name that ends in r is no raw text's mark.
    expect(bare('older("a\\"b")')).toBe(`older(${" ".repeat(6)})`);
    // A text left open ends with its line, as the engine reads it (Z0311).
    expect(bare('say("open\nmean(x)')).toBe(`say(${" ".repeat(5)}\nmean(x)`);
    // Two slashes inside a text are no comment.
    expect(bare('import("data//wages.csv").mean(x)')).toBe(`import(${" ".repeat(17)}).mean(x)`);
  });
});

describe("the functions a script uses (release 0.5, step 12; open decision #387, point 5)", () => {
  it("are the functions of the index its calls name, first used first, each once", () => {
    const script = [
      "let wages = dataset(wages)",
      "let young = wages.where(age < 30)",
      "young.summary()",
      "let m = young.reg(log(wage) ~ educ, se: robust)",
      "m.summary()",
      "young.mean(wage)",
    ].join("\n");
    expect(usedIn(script, index)).toEqual(["dataset", "where", "summary", "reg", "log", "mean"]);
  });

  it("pass over a name that is no call, a name of the reader's own, and what the index does not have", () => {
    // `mean` named as a value is no call; `twice` is the script's own; `wages(` is no function.
    const script = "fn twice(x: Float) -> Float { x * 2 }\nlet mean = 3\ntwice(mean)\nwages(1)\n";
    expect(usedIn(script, index)).toEqual([]);
    // A space, or a line's end in a chain, may part a name from its bracket and its dot.
    expect(usedIn("w\n  .where (age > 30)\n  . mean (wage)\n", index)).toEqual(["where", "mean"]);
  });

  it("find a function with a namespace by its whole name, as the index names it", () => {
    expect(usedIn("let p = dist.normal(0, 1)\n", index)).toEqual(["dist.normal"]);
    // `w.mean(` is the function `mean`: the index has no `w.mean`.
    expect(usedIn("w.mean(x)\n", index)).toEqual(["mean"]);
  });

  it("read nothing out of a comment or a text", () => {
    const script = '// reg(y ~ x) would do\nlet w = import("mean(wage).csv") // summary()\n';
    expect(usedIn(script, index)).toEqual(["import"]);
  });

  it("are none before the index is given, and in an empty script", () => {
    expect(usedIn("w.mean(x)", null)).toEqual([]);
    expect(usedIn("", index)).toEqual([]);
  });
});
