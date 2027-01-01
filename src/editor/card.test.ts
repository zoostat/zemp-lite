import { describe, expect, it } from "vitest";
import { argAt, callsAround, type Call } from "../help/call";
import {
  CARD_WORDS,
  cardOf,
  fills,
  firstSentence,
  functionOf,
  listed,
  meantOf,
  nowOf,
  paramOf,
  paramsOf,
  ticksOf,
  type Row,
} from "./card";
import type { LineError } from "./errors";
import type { Usage } from "./usage";

/** A usage from its label and the arguments the engine lists, in the engine's order. */
function usage(label: string, names: string[], says: string[] = []): Usage {
  const parts = names.map((name): [number, number] => {
    const from = label.indexOf(name);
    return [from, from + name.length];
  });
  return { usage: label, parts, active: null, summary: "What it does", docs: says };
}
const REG = usage(
  "data.reg(formula, fe: Terms, se: classical | robust | hc2 | hc3, cluster: Var, level: Float = 0.95)",
  [
    "data",
    "formula",
    "fe: Terms",
    "se: classical | robust | hc2 | hc3",
    "cluster: Var",
    "level: Float = 0.95",
  ],
  ["The frame.", "The model. More of it.", "The fixed effects.", "The kind of standard error."],
);
// The engine lists `...` after every other argument, wherever the usage writes it.
const PRINT = usage('print(x, ..., sep: Str = " ")', ["x", 'sep: Str = " "', "..."]);
const UPDATE = usage("data.update(where: Column<Bool>, name = Column | Bool, ...)", [
  "data",
  "where: Column<Bool>",
  "name = Column | Bool, ...",
]);
const ROUND = usage("round(x, digits: Int = 0)", ["x", "digits: Int = 0"]);
const NORMAL = usage("dist.normal(mean: Float = 0, sd: Float = 1)", [
  "mean: Float = 0",
  "sd: Float = 1",
]);

/** The innermost call round the mark `¦` of a text, the text without the mark, and the mark's place. */
function at(marked: string): { call: Call; text: string; at: number } {
  const place = marked.indexOf("¦");
  const text = marked.replace("¦", "");
  const call = callsAround(text, place)[0];
  if (call === undefined) throw new Error(`no call round the mark of ${marked}`);
  return { call, text, at: place };
}
const names = (one: Usage, marked: string) => {
  const { call } = at(marked);
  const params = paramsOf(one, call.dotted);
  return fills(params, call).map((to) => (to === null ? null : params[to]?.name));
};
const now = (one: Usage, marked: string) => {
  const found = at(marked);
  const params = paramsOf(one, found.call.dotted);
  const to = nowOf(params, found.call, found.at);
  return to === null ? null : params[to]?.name;
};
const card = (one: Usage, marked: string, problems: LineError[] = []) => {
  const found = at(marked);
  return cardOf(one, found.call, found.at, problems, found.text);
};
const shown = (rows: Row[]) =>
  rows.map((row) => `${row.state} ${row.name}: ${row.beside.map((piece) => piece.text).join("")}`);
/** An error of the engine on the first line of a text, over `word`. */
function error(text: string, word: string, more: Partial<LineError>): LineError {
  const from = text.replace("¦", "").indexOf(word);
  return {
    kind: "error",
    line: 1,
    from,
    endLine: 1,
    to: from + word.length,
    code: null,
    message: "",
    label: "",
    help: [],
    ...more,
  };
}

describe("an argument of a usage", () => {
  it("is read as the usage writes it", () => {
    expect(paramOf("formula")).toMatchObject({ kind: "plain", name: "formula", standing: null });
    expect(paramOf("fe: Terms")).toMatchObject({ kind: "option", name: "fe", type: "Terms" });
    expect(paramOf("se: classical | robust | hc2 | hc3")).toMatchObject({
      kind: "option",
      name: "se",
      type: "classical | robust | hc2 | hc3",
      standing: null,
    });
    expect(paramOf("weight_type: frequency | analytic = analytic")).toMatchObject({
      name: "weight_type",
      type: "frequency | analytic",
      standing: "analytic",
    });
    expect(paramOf('sep: Str = " "')).toMatchObject({ name: "sep", type: "Str", standing: '" "' });
    expect(paramOf("name = Column | Bool, ...")).toMatchObject({
      kind: "defines",
      name: "name =",
      type: "Column | Bool",
    });
    expect(paramOf("...")).toMatchObject({ kind: "rest", name: "..." });
  });

  it("is among those a call writes between its brackets unless it is the value before the dot", () => {
    const written = (one: Usage, dotted: boolean) =>
      paramsOf(one, dotted).map((param) => param.name);
    expect(written(REG, true)).toEqual(["formula", "fe", "se", "cluster", "level"]);
    // The same function called without a dot: the frame is the first value between the brackets.
    expect(written(REG, false)).toEqual(["data", "formula", "fe", "se", "cluster", "level"]);
    // A usage written without a dot, called with one: its first argument is before the dot.
    expect(written(ROUND, false)).toEqual(["x", "digits"]);
    expect(written(ROUND, true)).toEqual(["digits"]);
    // A dot that is part of the function's name has no value before it.
    expect(written(NORMAL, true)).toEqual(["mean", "sd"]);
    // `...` where the usage writes it, and each with the engine's number and its words.
    expect(written(PRINT, false)).toEqual(["x", "...", "sep"]);
    expect(paramsOf(PRINT, false).map((param) => param.part)).toEqual([0, 2, 1]);
    expect(paramsOf(REG, true)[0]).toMatchObject({ part: 1, says: "The model. More of it." });
  });

  it("is listed by the engine, or the usage is bare", () => {
    expect(listed(REG)).toBe(true);
    expect(listed(usage("now()", []))).toBe(true);
    expect(listed(usage("seed(n)", []))).toBe(false);
    expect(functionOf(REG.usage)).toBe("reg");
    expect(functionOf(NORMAL.usage)).toBe("normal");
    expect(functionOf(PRINT.usage)).toBe("print");
  });
});

describe("what a call writes", () => {
  it("is given by its name, exactly, or by its place in the usage's order", () => {
    expect(names(REG, "w.reg(¦wage ~ educ, age, se: robust)")).toEqual(["formula", "fe", "se"]);
    expect(names(REG, "w.reg(se: robust, ¦fe: age)")).toEqual(["se", "fe"]);
    expect(names(REG, "reg(w, ¦wage ~ educ)")).toEqual(["data", "formula"]);
    expect(names(ROUND, "x.round(¦2)")).toEqual(["digits"]);
    expect(names(NORMAL, "dist.normal(¦0, 2)")).toEqual(["mean", "sd"]);
  });

  it("has no argument for a name the usage has not, for one too many, or for a spread", () => {
    expect(names(REG, "w.reg(wage ~ educ, clustr: worker, Se: robust¦)")).toEqual([
      "formula",
      null,
      null,
    ]);
    expect(names(REG, "w.reg(a, b, c, d, e, f¦)")).toEqual([
      "formula",
      "fe",
      "se",
      "cluster",
      "level",
      null,
    ]);
    expect(names(REG, "w.reg(wage ~ educ, ..options¦)")).toEqual(["formula", null]);
  });

  it("gives definitions to the usage's definitions, and further values to `...`", () => {
    expect(names(UPDATE, "w.update(x = 1, y = x + 1, where: age > 3¦)")).toEqual([
      "name =",
      "name =",
      "where",
    ]);
    // A comparison is no definition.
    expect(names(UPDATE, "w.update(age == 3¦)")).toEqual(["where"]);
    expect(names(PRINT, 'print("a", b, c, sep: ""¦)')).toEqual(["x", "...", "...", "sep"]);
  });

  it("reads a call inside a call, and one over several lines, each by its own brackets", () => {
    const text =
      "w.reg(log(wage) ~ educ,\n    se: robust, // not this, one\n    level: round(0.9¦5, 2))";
    const found = at(text);
    expect(found.call.name).toBe("round");
    const outer = callsAround(found.text, found.at)[1] as Call;
    expect(outer.name).toBe("reg");
    const params = paramsOf(REG, outer.dotted);
    expect(fills(params, outer).map((to) => params[to ?? -1]?.name)).toEqual([
      "formula",
      "se",
      "level",
    ]);
    expect(outer.args.map((arg) => arg.value)).toEqual([
      "log(wage) ~ educ",
      "robust",
      "round(0.95, 2)",
    ]);
    expect(argAt(outer, found.at)?.name).toBe("level");
  });
});

describe("the argument being written", () => {
  it("is the one the cursor's argument is given to", () => {
    expect(now(REG, "w.reg(wage ~ ed¦)")).toBe("formula");
    expect(now(REG, "w.reg(wage ~ educ, se: rob¦)")).toBe("se");
    expect(now(REG, "w.reg(wage ~ educ, s¦)")).toBe("fe");
    expect(now(REG, "w.reg(wage ~ educ, se¦: robust)")).toBe("se");
    expect(now(REG, "w.reg(wage ~ educ, clustr: ¦worker)")).toBeNull();
    expect(now(UPDATE, "w.update(x = ¦1)")).toBe("name =");
    expect(now(PRINT, 'print("a", b¦)')).toBe("...");
  });

  it("in an empty room is the one a value written there would be given to", () => {
    expect(now(REG, "w.reg(¦)")).toBe("formula");
    expect(now(REG, "w.reg(wage ~ educ, ¦)")).toBe("fe");
    expect(now(REG, "reg(¦)")).toBe("data");
    expect(now(UPDATE, "w.update(x = 1, ¦)")).toBe("where");
    expect(now(PRINT, 'print("a", ¦)')).toBe("...");
  });

  it("is none after an argument with its name, where a value needs its name, or past the last", () => {
    expect(now(REG, "w.reg(wage ~ educ, se: robust, ¦)")).toBeNull();
    expect(now(REG, "w.reg(a, b, c, d, e, ¦)")).toBeNull();
  });
});

describe("the card of a call", () => {
  it("has every argument of the usage in its order, each marked by what the call does with it", () => {
    const one = card(REG, "w.reg(wage ~ educ, se: rob¦)");
    expect(one.name).toBe("reg");
    expect(one.does).toBe("What it does");
    expect(shown(one.rows)).toEqual([
      "written formula: wage ~ educ",
      "left fe: Terms",
      "now se: rob",
      "left cluster: Var",
      `left level: 0.95${CARD_WORDS.standing}`,
    ]);
    expect(one.rows[2]?.says).toEqual(["The kind of standard error."]);
    expect([one.written, one.wrong]).toEqual([2, 0]);
    expect(CARD_WORDS.count(one.written, 5, one.wrong)).toBe("2 of 5 written");
    expect(ticksOf(one)).toEqual({ 1: "written" });
  });

  it("says of the one being written, with nothing written yet, that it is being written", () => {
    const one = card(REG, "w.reg(¦)");
    expect(shown(one.rows)[0]).toBe(`now formula: ${CARD_WORDS.now}`);
    // The first sentence of what the engine says of it.
    expect(one.rows[0]?.says).toEqual(["The model."]);
    expect(one.written).toBe(0);
  });

  it("marks as needed what the engine's check says the call needs", () => {
    const text = "w.reg(se: robust¦)";
    const needs = error(text, "reg", { code: "Z0406", label: "`formula` is missing" });
    const one = card(REG, text, [needs]);
    expect(shown(one.rows).slice(0, 2)).toEqual([
      `needed formula: ${CARD_WORDS.needed}`,
      "left fe: Terms",
    ]);
    // The same finding on another call's name says nothing of this one.
    const other = card(REG, "w.reg(se: robust¦)", [{ ...needs, from: 0, to: 1 }]);
    expect(shown(other.rows)[0]).toBe("left formula: ");
  });

  it("marks as wrong an argument an error stands in, with the engine's words and the word it says was meant", () => {
    const text = "w.reg(wage ~ educ, se: robus, level: 0.9¦)";
    const one = card(REG, text, [
      error(text, "robus", {
        code: "Z0402",
        message: "`robus` is not one of the allowed words",
        label: "expected one of classical, robust",
        help: ["did you mean `robust`?", "usage: `data.reg(formula)`"],
      }),
    ]);
    const row = one.rows[2] as Row;
    expect(shown([row])).toEqual(["wrong se: robus"]);
    expect(row.says).toEqual([
      "`robus` is not one of the allowed words: expected one of classical, robust",
    ]);
    expect(row.fix).toMatchObject({
      replacement: "robust",
      was: "robus",
      line: 1,
      from: 23,
      to: 28,
    });
    expect([one.written, one.wrong]).toEqual([3, 1]);
    expect(CARD_WORDS.count(one.written, 5, one.wrong)).toBe("3 of 5 written, 1 wrong");
    expect(ticksOf(one)).toEqual({ 1: "written", 3: "wrong" });
  });

  it("does not call wrong the argument the cursor is in", () => {
    const text = "w.reg(wage ~ educ, se: robus¦)";
    const one = card(REG, text, [error(text, "robus", { help: ["did you mean `robust`?"] })]);
    expect(shown(one.rows)[2]).toBe("now se: robus");
    expect(one.wrong).toBe(0);
  });

  it("has a row of its own for what the usage has no argument for", () => {
    const text = "w.reg(wage ~ educ, clustr: worker, level: 0.9¦)";
    const one = card(REG, text, [
      error(text, "clustr", {
        message: "`reg` has no argument called `clustr`",
        help: ["did you mean `cluster:`?"],
      }),
    ]);
    expect(shown(one.rows)).toEqual([
      "written formula: wage ~ educ",
      "left fe: Terms",
      "left se: classical | robust | hc2 | hc3",
      "left cluster: Var",
      "now level: 0.9",
      "wrong clustr: worker",
    ]);
    const extra = one.rows[5] as Row;
    expect(extra.part).toBeNull();
    // The engine writes the name with its colon: the name alone is written.
    expect(extra.fix).toMatchObject({ replacement: "cluster", was: "clustr" });
    expect(extra.says).toEqual(["`reg` has no argument called `clustr`"]);
    // Of the usage's five, two are written: the one too many is not counted among them.
    expect([one.written, one.wrong]).toEqual([2, 1]);
  });

  it("shows the last of an argument given twice, and definitions and further values together", () => {
    expect(shown(card(REG, "w.reg(a ~ b, se: hc2, se: hc3, level: 0.9¦)").rows)[2]).toBe(
      "written se: hc3",
    );
    expect(shown(card(UPDATE, "w.update(x = 1, y = 2, where: a > ¦1)").rows)).toEqual([
      "now where: a > 1",
      "written name =: x = 1, y = 2",
    ]);
    expect(shown(card(PRINT, 'print("a", b, c, sep: ¦"")').rows)).toEqual([
      'written x: "a"',
      "written ...: b, c",
      'now sep: ""',
    ]);
  });
});

describe("the word the engine says was meant", () => {
  const text = "w.reg(wage ~ eduk, clustr: worker)";
  it("is read from its help, a name's colon left out, and only for a name on one line", () => {
    const meant = (word: string, more: Partial<LineError>) =>
      meantOf(error(text, word, more), text);
    expect(
      meant("eduk", { help: ["did you mean `educ`? If you meant a level, write it in quotes"] }),
    ).toMatchObject({ replacement: "educ", was: "eduk" });
    expect(meant("clustr", { help: ["did you mean `cluster:`?"] })?.replacement).toBe("cluster");
    expect(meant("eduk", { help: ["name a variable of the frame"] })).toBeNull();
    expect(meant("eduk", { help: ["did you mean `eduk`?"] })).toBeNull();
    expect(meant("wage ~ eduk", { help: ["did you mean `educ`?"] })).toBeNull();
    expect(meant("eduk", { endLine: 2, help: ["did you mean `educ`?"] })).toBeNull();
  });

  it("is the engine's own replacement where its record has one", () => {
    const fix = { replacement: "helpers::mean", line: 1, from: 0, endLine: 1, to: 1, was: "w" };
    expect(meantOf(error(text, "eduk", { fix, help: ["did you mean `educ`?"] }), text)).toBe(fix);
  });
});

describe("the first sentence of what the engine says of an argument", () => {
  it("ends at the first full stop that ends a sentence", () => {
    expect(firstSentence("The level. From 0 to 1.")).toBe("The level.");
    expect(firstSentence("A value such as 0.95 or 0.9, not both")).toBe(
      "A value such as 0.95 or 0.9, not both",
    );
    expect(firstSentence("Use `a.b`. Then `c`.")).toBe("Use `a.b`.");
    expect(firstSentence("")).toBe("");
  });
});
