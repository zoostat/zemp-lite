// The searchable history (release 0.4, step 14; open decision #302): its order, a statement
// never listed twice, the matching of the completion (#262), and what is kept.
import { describe, expect, it } from "vitest";
import { begin, end, hear } from "../output/run";
import {
  KEPT,
  headOf,
  matched,
  narrowed,
  onOneLine,
  ranIn,
  readHistory,
  remembered,
  writtenHistory,
} from "./ranlist";

describe("the order of the history", () => {
  it("puts the newest first, and a statement run again at the top, never twice", () => {
    let list = remembered([], ["let a = 1", "print(a)"]);
    expect(list).toEqual(["print(a)", "let a = 1"]);
    list = remembered(list, ["wages.n_rows()"]);
    expect(list).toEqual(["wages.n_rows()", "print(a)", "let a = 1"]);
    list = remembered(list, ["let a = 1"]);
    expect(list).toEqual(["let a = 1", "wages.n_rows()", "print(a)"]);
    // Trailing room is not a difference; a blank statement is not kept.
    expect(remembered(list, ["print(a)  \n", "  "])).toEqual([
      "print(a)",
      "let a = 1",
      "wages.n_rows()",
    ]);
  });

  it("keeps no more than its number, the oldest going first", () => {
    const many = Array.from({ length: KEPT + 20 }, (_, at) => `print(${at})`);
    const list = remembered([], many);
    expect(list).toHaveLength(KEPT);
    expect(list[0]).toBe(`print(${KEPT + 19})`);
    expect(list.at(-1)).toBe("print(20)");
  });
});

describe("the matching of the completion (#262)", () => {
  it("finds a statement by its beginning, then by the beginning of a word", () => {
    expect(matched("wages.reg(lwage ~ educ)", "wag")).toEqual({ how: 0, at: [0, 3] });
    expect(matched("wages.reg(lwage ~ educ)", "reg")).toEqual({ how: 1, at: [6, 9] });
    expect(matched("wages.reg(lwage ~ educ)", "edu")).toEqual({ how: 1, at: [18, 21] });
    // Not inside a word, and capitals told apart, as the engine tells them.
    expect(matched("wages.reg(lwage ~ educ)", "duc")).toBeNull();
    expect(matched("wages.reg(lwage ~ educ)", "Reg")).toBeNull();
  });

  it("finds a statement whose words begin with the pieces typed, in turn, passing words over", () => {
    // `wr`: wages, reg.
    expect(matched("wages.reg(lwage ~ educ)", "wr")).toEqual({ how: 1, at: [0, 1, 6, 7] });
    // `ft`: fisher_test is one word of the statement, as a name is.
    expect(matched("d.fisher_test(a, b)", "fia")).toEqual({ how: 1, at: [2, 4, 14, 15] });
    expect(matched("print(1)", "pz")).toBeNull();
  });

  it("narrows the list: those that begin with the letters first, then the rest, each newest first", () => {
    const list = ["print(m)", "let m = wages.mean(wage)", "m2.summary()", "let r = m"];
    expect(narrowed(list, "m").map((one) => one.statement)).toEqual([
      "m2.summary()",
      "print(m)",
      "let m = wages.mean(wage)",
      "let r = m",
    ]);
    expect(narrowed(list, "").map((one) => one.statement)).toEqual(list);
    expect(narrowed(list, "zz")).toEqual([]);
    // The letters found are marked on the first line.
    expect(narrowed(["print(mean)"], "me")[0]?.pieces).toEqual([
      { text: "print(", found: false },
      { text: "me", found: true },
      { text: "an)", found: false },
    ]);
  });
});

describe("a statement of several lines", () => {
  const long = "let m = wages.reg(lwage ~ educ,\n    cluster: worker)";

  it("is listed on its first line, with a mark that more follows", () => {
    expect(headOf(long)).toEqual({ head: "let m = wages.reg(lwage ~ educ,", more: 1 });
    expect(headOf("print(1)")).toEqual({ head: "print(1)", more: 0 });
    // Letters found past the first line are not marked there.
    expect(narrowed([long], "clu")[0]?.pieces).toEqual([
      { text: "let m = wages.reg(lwage ~ educ,", found: false },
    ]);
  });

  it("goes into the console line on one line", () => {
    expect(onOneLine(long)).toBe("let m = wages.reg(lwage ~ educ, cluster: worker)");
  });
});

describe("the statements of a run", () => {
  const TEXT = "let a = 1\nlet m = a +\n    2\nprint(m)\n";
  const ran = () => {
    const run = begin("scripts/main.zeff", TEXT, 0, "10:00");
    hear(
      run,
      {
        type: "ranges",
        statements: [
          { line: 1, end: 1, kind: "statement" },
          { line: 2, end: 3, kind: "statement" },
          { line: 4, end: 4, kind: "statement" },
        ],
      },
      0,
    );
    for (const [at, line] of [1, 2, 4].entries()) {
      hear(run, { type: "started", statement: at + 1, of: 3, line }, 0);
      hear(run, { type: "finished", statement: at + 1, of: 3, line, failed: false }, 0);
    }
    end(
      run,
      {
        exitCode: 0,
        stdout: "",
        stderr: "",
        statements: [],
        frames: [],
        written: [],
        stopped: false,
      },
      1,
    );
    return run;
  };

  it("are each written as the script writes it, in the order they ran", () => {
    expect(ranIn(ran())).toEqual(["let a = 1", "let m = a +\n    2", "print(m)"]);
  });

  it("are only those asked for, where a statement was run with what it needs", () => {
    expect(ranIn(ran(), [4])).toEqual(["print(m)"]);
  });
});

describe("what the project keeps", () => {
  it("is read back as it was written; anything else is an empty history", () => {
    const list = ["print(a)", "let a = 1"];
    expect(readHistory(writtenHistory(list))).toEqual(list);
    expect(readHistory(null)).toEqual([]);
    expect(readHistory("not json")).toEqual([]);
    expect(readHistory('{"statements": [1, "print(a)"]}')).toEqual(["print(a)"]);
  });
});
