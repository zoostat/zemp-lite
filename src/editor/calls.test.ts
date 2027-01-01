import { describe, expect, it } from "vitest";
import { openAt } from "./calls";

/** The brackets open at the mark, each by the word before it. */
const open = (marked: string): string[] => {
  const at = marked.indexOf("¦");
  const text = marked.replace("¦", "");
  return openAt(text, at).map((one) => /[\w.]*$/.exec(text.slice(0, one))![0]);
};

describe("the brackets a place stands inside", () => {
  it("are those not yet closed, the outermost first", () => {
    expect(open("w.reg(¦)")).toEqual(["w.reg"]);
    expect(open("w.reg(log(¦wage) ~ educ)")).toEqual(["w.reg", "log"]);
    expect(open("w.reg(log(wage)¦ ~ educ)")).toEqual(["w.reg"]);
    expect(open("w.reg(wage ~ educ)¦")).toEqual([]);
    expect(open("¦w.reg(wage)")).toEqual([]);
  });

  it("go over several lines, and past a list and a block", () => {
    expect(open("w.reg(wage ~ educ,\n    se: robust,\n    ¦\n)")).toEqual(["w.reg"]);
    expect(open("report([m1, ¦])")).toEqual(["report"]);
    expect(open("map(x, fn(y) { y + ¦ })")).toEqual(["map"]);
  });

  it("are not those in a text, a comment or a name between backticks", () => {
    expect(open('print("a (b", ¦)')).toEqual(["print"]);
    expect(open("print(a, // of (these\n    ¦)")).toEqual(["print"]);
    expect(open("print(`a (b`, ¦)")).toEqual(["print"]);
  });

  it("pass over a closing bracket that closes nothing", () => {
    expect(open("let a = 1)\nprint(¦)")).toEqual(["print"]);
    expect(open("print(1], ¦)")).toEqual(["print"]);
  });
});
