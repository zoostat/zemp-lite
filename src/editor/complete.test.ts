// The order of the list of completions, and what a typed word finds (release 0.3.2, step 6;
// open decision #262). The items are the engine's language server's, as Zeff 0.9.0 sends them
// for the places named.
import { describe, expect, it } from "vitest";
import type { CompletionItem } from "../app/workspace-state.svelte";
import {
  atValues,
  calledIn,
  footOf,
  found,
  graphItems,
  inCall,
  isNewName,
  kindOf,
  labelOf,
  opens,
  ordered,
  toldOf,
  wordOf,
  writtenBy,
  written,
  type About,
  type Uses,
} from "./complete";
import { graphAt } from "./zeff";

const NONE: Uses = { accepted: [], called: new Set() };
const item = (label: string, kind: number, more: Partial<CompletionItem> = {}): CompletionItem => ({
  label,
  kind,
  ...more,
});
const names = (rows: { name: string }[]) => rows.map((row) => row.name);

/** At the start of a statement: the bindings, then every function by the letters, then the templates. */
const START: CompletionItem[] = [
  item("recent", 6),
  item("wages", 6),
  item("PI", 3),
  item("dataset", 3),
  item("datasets", 3),
  item("fisher_test", 2),
  item("frame", 3),
  item("import", 3),
  item("recode", 2),
  item("reduce", 3),
  item("reg", 2),
  item("rename", 2),
  item("report", 3),
  item("t_test", 2),
  item("regression table", 15, { filterText: "regression" }),
];

/** After a frame's name and a dot: its methods, then the functions any value takes. */
const FRAME: CompletionItem[] = [
  item("describe", 2),
  item("sample", 2),
  item("save", 2),
  item("sd", 2),
  item("shapiro_test", 2),
  item("summary", 2),
  item("where", 2),
  item("print", 3),
  item("type_of", 3),
];

/** Inside `wages.reg(`: the variables in the frame's order, the arguments, the names, the functions. */
const CALL: CompletionItem[] = [
  item("worker", 5),
  item("year", 5),
  item("wage", 5),
  item("educ", 5),
  item("formula", 10),
  item("fe", 10),
  item("se", 10),
  item("wages", 6),
  item("exp", 3),
  item("where", 2),
];

describe("what a typed word finds", () => {
  it("finds a name that begins with it, and marks the letters", () => {
    expect(found("fisher_test", "fi")).toEqual({ how: 0, at: [0, 2] });
    expect(found("reg", "reg")).toEqual({ how: 0, at: [0, 3] });
  });

  it("finds a name whose words begin with its letters in turn", () => {
    expect(found("fisher_test", "ft")).toEqual({ how: 1, at: [0, 1, 7, 8] });
    expect(found("shapiro_test", "st")).toEqual({ how: 1, at: [0, 1, 8, 9] });
    // Each piece may be more than a letter: the most a word takes is marked.
    expect(found("fisher_test", "fite")).toEqual({ how: 1, at: [0, 2, 7, 9] });
    expect(found("n_rows", "nr")).toEqual({ how: 1, at: [0, 1, 2, 3] });
    // A name of a namespace has its words too.
    expect(found("dist.normal", "dn")).toEqual({ how: 1, at: [0, 1, 5, 6] });
  });

  it("does not find a name by letters from its middle, or by words out of turn", () => {
    expect(found("fisher_test", "test")).toBeNull();
    expect(found("fisher_test", "tf")).toBeNull();
    expect(found("summary", "sm")).toBeNull();
    expect(found("fisher_test", "ftx")).toBeNull();
  });

  it("tells capitals and small letters apart, as the engine does", () => {
    expect(found("PI", "pi")).toBeNull();
    expect(found("PI", "PI")).toEqual({ how: 0, at: [0, 2] });
  });

  it("finds every name by nothing", () => {
    expect(found("reg", "")).toEqual({ how: 0, at: [] });
  });
});

describe("the order at the start of a statement", () => {
  it("puts the script's own names first, then dataset, import and frame, then the rest by the letters", () => {
    expect(names(ordered(START, "", "start", NONE))).toEqual([
      "recent",
      "wages",
      "dataset",
      "import",
      "frame",
      "PI",
      "datasets",
      "fisher_test",
      "recode",
      "reduce",
      "reg",
      "rename",
      "report",
      "t_test",
      "regression table",
    ]);
  });

  it("offers after `re` the binding, then the functions that begin so, then the template found by its word", () => {
    const rows = ordered(START, "re", "start", NONE);
    expect(names(rows)).toEqual([
      "recent",
      "recode",
      "reduce",
      "reg",
      "rename",
      "report",
      "regression table",
    ]);
    expect(rows.map((row) => row.kind)).toEqual([
      "binding",
      "function",
      "function",
      "function",
      "function",
      "function",
      "template",
    ]);
    // The letters typed are marked in a name; a template is shown by its name, unmarked.
    expect(rows[0]?.match).toEqual([0, 2]);
    expect(rows[6]?.match).toEqual([]);
  });

  it("finds fisher_test by `ft`, after any name that begins so", () => {
    expect(names(ordered(START, "ft", "start", NONE))).toEqual(["fisher_test"]);
    const more = [...START, item("ftest", 3)];
    expect(names(ordered(more, "ft", "start", NONE))).toEqual(["ftest", "fisher_test"]);
  });

  it("puts names used recently before the others that are found the same way", () => {
    const uses: Uses = { accepted: ["report"], called: new Set(["reg", "dataset"]) };
    // Taken from the list in this visit, then called in the script, then the rest.
    expect(names(ordered(START, "re", "start", uses))).toEqual([
      "recent",
      "report",
      "reg",
      "recode",
      "reduce",
      "rename",
      "regression table",
    ]);
    // The latest taken first.
    const two: Uses = { accepted: ["rename", "report"], called: new Set() };
    expect(names(ordered(START, "re", "start", two)).slice(1, 3)).toEqual(["rename", "report"]);
    // A name that begins with what was typed still comes before one found by its words.
    const words: Uses = { accepted: ["t_test"], called: new Set() };
    const some = [item("tabulate", 2), item("t_test", 2), item("tail", 2), item("to_wide", 2)];
    expect(names(ordered(some, "tt", "start", words))).toEqual(["t_test"]);
    expect(names(ordered(some, "t", "start", words))).toEqual([
      "t_test",
      "tabulate",
      "tail",
      "to_wide",
    ]);
  });
});

describe("the order after a dot", () => {
  it("is every method by the letters, with nothing typed", () => {
    expect(names(ordered(FRAME, "", "dot", NONE))).toEqual([
      "describe",
      "print",
      "sample",
      "save",
      "sd",
      "shapiro_test",
      "summary",
      "type_of",
      "where",
    ]);
    expect(new Set(ordered(FRAME, "", "dot", NONE).map((row) => row.kind))).toEqual(
      new Set(["method"]),
    );
  });

  it("puts the methods the script already calls first", () => {
    const uses: Uses = { accepted: [], called: new Set(["where", "describe"]) };
    expect(names(ordered(FRAME, "", "dot", uses)).slice(0, 3)).toEqual([
      "describe",
      "where",
      "print",
    ]);
  });

  it("offers after `s` the methods that begin so and no other", () => {
    expect(names(ordered(FRAME, "s", "dot", NONE))).toEqual([
      "sample",
      "save",
      "sd",
      "shapiro_test",
      "summary",
    ]);
  });

  it("does not move dataset, import or frame up among the methods", () => {
    const some = [item("append", 3), item("frame", 3), item("first", 3)];
    expect(names(ordered(some, "", "dot", NONE))).toEqual(["append", "first", "frame"]);
  });

  it("puts the fields of a record before its methods, in the record's order", () => {
    const record = [item("slope", 5), item("intercept", 5), item("print", 3)];
    const rows = ordered(record, "", "dot", NONE);
    expect(names(rows)).toEqual(["slope", "intercept", "print"]);
    expect(rows[0]?.kind).toBe("field");
  });
});

describe("the order inside a call", () => {
  it("is the frame's variables in the frame's order, then the argument names, with nothing typed", () => {
    const rows = ordered(CALL, "", "call", NONE);
    expect(names(rows)).toEqual(["worker", "year", "wage", "educ", "formula", "fe", "se"]);
    expect(rows.map((row) => row.kind)).toEqual([
      "variable",
      "variable",
      "variable",
      "variable",
      "option",
      "option",
      "option",
    ]);
  });

  it("finds the variables first, then the arguments, the names and the functions, by what is typed", () => {
    expect(names(ordered(CALL, "w", "call", NONE))).toEqual(["worker", "wage", "wages", "where"]);
    expect(names(ordered(CALL, "e", "call", NONE))).toEqual(["educ", "exp"]);
  });

  it("is the values of a fixed list, in the order the engine names them", () => {
    const values = [item("classical", 20), item("robust", 20), item("hc2", 20), item("hc3", 20)];
    const rows = ordered(values, "", "call", NONE);
    expect(names(rows)).toEqual(["classical", "robust", "hc2", "hc3"]);
    expect(rows[0]?.kind).toBe("value");
    expect(names(ordered(values, "h", "call", NONE))).toEqual(["hc2", "hc3"]);
  });

  it("adds the script's own names where the place takes no variable", () => {
    const print = [item("x", 10), item("sep", 10), item("m1", 6), item("wages", 6), item("abs", 3)];
    expect(names(ordered(print, "", "call", NONE))).toEqual(["x", "sep", "m1", "wages"]);
    // A value first, where the place takes one of a list or something else.
    const bins = [item("sturges", 20), item("fd", 20), item("m1", 6), item("abs", 3)];
    expect(names(ordered(bins, "", "call", NONE))).toEqual(["sturges", "fd", "m1"]);
  });

  it("offers the shipped datasets inside dataset(", () => {
    const sets = [item("firms", 12), item("wages", 12)];
    expect(inCall(sets)).toBe(true);
    expect(ordered(sets, "", "call", NONE).map((row) => row.kind)).toEqual(["dataset", "dataset"]);
  });
});

describe("inside a causal graph's block", () => {
  const SCRIPT = [
    "let w = dataset(wages)",
    "let g = dag {",
    "    ability -> training -> productivity",
    "    [age, region] -> training",
    "    `ad spend` -> ",
    "    ",
    "}",
    "w.mean(wage)",
  ].join("\n");
  const at = (line: number, column: number) =>
    SCRIPT.split("\n")
      .slice(0, line)
      .reduce((sum, one) => sum + one.length + 1, column);

  it("knows the place is in the block, from its brace to its closing one", () => {
    expect(graphAt(SCRIPT, at(0, 10))).toBeNull();
    expect(graphAt(SCRIPT, at(1, 4))).toBeNull();
    expect(graphAt(SCRIPT, at(1, 13))).not.toBeNull();
    expect(graphAt(SCRIPT, at(5, 4))).not.toBeNull();
    expect(graphAt(SCRIPT, at(7, 2))).toBeNull();
    // In a block not yet closed, to the end of the script.
    const open = "let g = dag {\n    a -> b\n    la";
    expect(graphAt(open, open.length)?.nodes).toEqual(["a", "b"]);
  });

  it("offers the graph's nodes in the order first written, and the two words where a line begins", () => {
    const begins = graphAt(SCRIPT, at(5, 4));
    expect(begins).toEqual({
      lineStart: true,
      nodes: ["ability", "training", "productivity", "age", "region", "`ad spend`"],
    });
    const rows = ordered(graphItems(begins!), "", "start", NONE);
    expect(rows.map((row) => [row.name, row.kind])).toEqual([
      ["ability", "node"],
      ["training", "node"],
      ["productivity", "node"],
      ["age", "node"],
      ["region", "node"],
      ["`ad spend`", "node"],
      ["latent", "keyword"],
      ["selected", "keyword"],
    ]);
    expect(names(ordered(graphItems(begins!), "la", "start", NONE))).toEqual(["latent"]);
    // After an arrow, a node alone; the word being written is none of the nodes.
    const after = graphAt(SCRIPT, at(4, 18));
    expect(after?.lineStart).toBe(false);
    expect(names(ordered(graphItems(after!), "", "start", NONE))).not.toContain("latent");
    const typing = "let g = dag {\n    a -> b\n    b -> ca\n}";
    expect(graphAt(typing, typing.indexOf("ca") + 2)?.nodes).toEqual(["a", "b"]);
  });

  it("says what each row is, and writes it as it is named", () => {
    const rows = ordered(graphItems({ lineStart: true, nodes: ["ability"] }), "", "start", NONE);
    const about: About = { frame: null, boundOn: () => null, note: () => null };
    expect(rows.map((row) => wordOf(row))).toEqual(["node", "keyword", "keyword"]);
    expect(toldOf(rows[0]!, about).says).toBe(
      "A node of this graph, named on a line of its block.",
    );
    const latent = toldOf(rows[1]!, about);
    expect(latent.head).toBe("latent a, b");
    expect(latent.says).toContain("never proposed for adjustment");
    expect(toldOf(rows[2]!, about).head).toBe("selected a, b");
    expect(writtenBy(rows[1]!, "")).toEqual({ insert: "latent", cursor: 6, pair: false });
    expect(footOf(rows, "", "start", rows.length)).toBe("3 names");
  });
});

describe("where a place is, and when the list opens by itself", () => {
  it("knows a place inside a call by what the engine offers there", () => {
    expect(inCall(CALL)).toBe(true);
    expect(inCall(START)).toBe(false);
  });

  it("says of a name what it is, by the place", () => {
    expect(kindOf(item("reg", 2), "start")).toBe("function");
    expect(kindOf(item("reg", 2), "dot")).toBe("method");
    expect(kindOf(item("print", 3), "dot")).toBe("method");
    expect(kindOf(item("wage", 5), "call")).toBe("variable");
  });

  it("opens after one letter of a name, anywhere", () => {
    expect(opens("r", "start", false)).toBe(true);
    expect(opens("e", "call", false)).toBe(true);
    expect(opens("re", "start", false)).toBe(true);
  });

  it("opens with no letter after a dot and after an argument of fixed values, and nowhere else", () => {
    expect(opens("", "dot", false)).toBe(true);
    expect(opens("", "call", true)).toBe(true);
    // After `(`, a comma or a space, where ↵ is a new line.
    expect(opens("", "call", false)).toBe(false);
    expect(opens("", "start", false)).toBe(false);
  });

  it("opens by itself only after a dot, where the reader chose it only on ⌃Space", () => {
    expect(opens("", "dot", false, "key")).toBe(true);
    expect(opens("su", "dot", false, "key")).toBe(true);
    expect(opens("re", "start", false, "key")).toBe(false);
    expect(opens("", "call", true, "key")).toBe(false);
    expect(opens("ed", "call", false, "key")).toBe(false);
  });

  it("opens after three letters where the reader chose so, and with none as it does otherwise", () => {
    expect(opens("r", "start", false, "three")).toBe(false);
    expect(opens("re", "call", false, "three")).toBe(false);
    expect(opens("reg", "start", false, "three")).toBe(true);
    expect(opens("educ", "call", false, "three")).toBe(true);
    expect(opens("", "call", false, "three")).toBe(false);
    // After a dot, and after an option with a fixed list, at once.
    expect(opens("", "dot", false, "three")).toBe(true);
    expect(opens("r", "dot", false, "three")).toBe(true);
    expect(opens("", "call", true, "three")).toBe(true);
    expect(opens("r", "call", true, "three")).toBe(true);
  });

  it("knows an argument of fixed values by its colon and the engine's answer", () => {
    const values = [item("classical", 20), item("robust", 20)];
    expect(atValues("w.reg(wage ~ educ, se:", values)).toBe(true);
    expect(atValues("w.reg(wage ~ educ, se: ", values)).toBe(true);
    expect(atValues("w.reg(wage ~ educ, level:", [item("PI", 3)])).toBe(false);
    expect(atValues("w.reg(wage ~ educ, ", values)).toBe(false);
  });

  it("knows the name of something new, which is none of those there are", () => {
    for (const line of ["let ", "    let ", "for ", "fn ", "{ let "]) {
      expect(isNewName(line), line).toBe(true);
    }
    for (const line of ["", "outlet ", "let a = ", "for i in ", "print(", "my_let "]) {
      expect(isNewName(line), line).toBe(false);
    }
  });
});

describe("a name written whole", () => {
  const none = { accepted: [], called: new Set<string>() };
  const names = (items: CompletionItem[], typed: string, place: "start" | "call") =>
    ordered(items, typed, place, none).map((row) => row.name);

  it("comes first, before a variable that begins as it does, so that ↵ takes no other", () => {
    expect(names([item("x10", 5), item("x1", 5), item("x12", 5)], "x1", "call")).toEqual([
      "x1",
      "x10",
      "x12",
    ]);
    // A function written whole keeps its place: taking it writes its brackets.
    expect(names([item("total", 6), item("t", 3)], "t", "start")).toEqual(["total", "t"]);
  });

  it("is written already, where taking it would change nothing", () => {
    const row = (one: CompletionItem) => ordered([one], "", "start", none)[0]!;
    expect(written(row(item("a", 6)), "a")).toBe(true);
    expect(written(row(item("ab", 6)), "a")).toBe(false);
    expect(written(row(item("exp", 3)), "exp")).toBe(false);
  });
});

describe("the label of the only name there is", () => {
  const told = { head: "x", says: "", facts: [] as [string, string][], code: "" };
  it("is a variable's label, a name's size and line, a function's sentence, without the signs of code", () => {
    expect(labelOf({ ...told, says: "A variable of `w`.", facts: [["Label", "Years"]] })).toBe(
      "Years",
    );
    expect(
      labelOf({ ...told, says: "Made on line 2.", facts: [["Size", "9 rows × 2 variables"]] }),
    ).toBe("9 rows × 2 variables. Made on line 2.");
    expect(labelOf({ ...told, says: "The kind: `robust`" })).toBe("The kind: robust");
    expect(labelOf(told)).toBe("");
  });
});

describe("the names a script calls", () => {
  it("are those written before a bracket, and those after a dot apart", () => {
    const text = [
      "// wages.plot(x) is not called here",
      "let wages = dataset(wages)",
      "    .where(year >= 2012)",
      "wages.summary([wage])",
      "report([m1])",
    ].join("\n");
    const { all, methods } = calledIn(text);
    expect([...all].sort()).toEqual(["dataset", "report", "summary", "where"]);
    expect([...methods].sort()).toEqual(["summary", "where"]);
  });
});

// The list's look and what taking a name writes (release 0.3.2, step 7).
describe("a row, the foot of the list, and what taking a name writes", () => {
  const rowOf = (one: CompletionItem, place: "dot" | "call" | "start" = "start") => {
    const row = ordered([one], "", place, NONE)[0];
    if (row === undefined) throw new Error("no row");
    return row;
  };
  const nothing: About = { frame: null, boundOn: () => null, note: () => null };

  it("says one word for a row's kind, and a variable's type with it", () => {
    expect(wordOf(rowOf(item("reg", 2)))).toBe("function");
    expect(wordOf(rowOf(item("reg", 2), "dot"))).toBe("method");
    expect(wordOf(rowOf(item("wage", 5, { detail: "Float" }), "call"))).toBe("variable, Float");
    // A variable made by `add`, whose type the engine does not know before a run.
    expect(wordOf(rowOf(item("exper2", 5, { detail: "" }), "call"))).toBe("variable");
    expect(wordOf(rowOf(item("wages", 6, { detail: "Frame" })))).toBe("binding");
    expect(wordOf(rowOf(item("robust", 20, { detail: "se: classical | robust" }), "call"))).toBe(
      "value",
    );
    expect(wordOf(rowOf(item("se", 10, { detail: "classical | robust" }), "call"))).toBe("option");
  });

  it("counts at the foot what is found, by the place", () => {
    const all = ordered(FRAME, "", "dot", NONE);
    expect(footOf(all, "", "dot", all.length)).toBe("9 methods");
    expect(footOf(ordered(FRAME, "s", "dot", NONE), "s", "dot", all.length)).toBe(
      '5 match "s", 9 methods in all',
    );
    expect(footOf(ordered(FRAME, "sd", "dot", NONE), "sd", "dot", all.length)).toBe(
      '1 matches "sd", 9 methods in all',
    );
    expect(footOf(ordered(CALL, "", "call", NONE), "", "call", 7)).toBe(
      "4 variables, then 3 options",
    );
    const values = [item("classical", 20), item("robust", 20)];
    expect(footOf(ordered(values, "", "call", NONE), "", "call", 2)).toBe("2 values");
    const print = [item("x", 10), item("m1", 6), item("wages", 6)];
    expect(footOf(ordered(print, "", "call", NONE), "", "call", 3)).toBe("1 option, then 2 names");
    expect(footOf(ordered(START, "re", "start", NONE), "re", "start", 15)).toBe("7 names");
    expect(footOf(ordered(START, "ft", "start", NONE), "ft", "start", 15)).toBe("1 name");
    const record = [item("slope", 5), item("print", 3)];
    expect(footOf(ordered(record, "", "dot", NONE), "", "dot", 1)).toBe("1 field, then 1 method");
    // A record's fields first, then the methods the letters leave, of the methods in all.
    const fitted = [item("slope", 5), item("se", 5), item("print", 3), item("summary", 3)];
    expect(footOf(ordered(fitted, "s", "dot", NONE), "s", "dot", 2)).toBe(
      '2 fields, then 1 matches "s", 2 methods in all',
    );
  });

  it("writes a function with its brackets to be paired, the cursor to stand inside them", () => {
    const reg = rowOf(item("reg", 2, { detail: "data.reg(formula, fe: Terms)" }), "dot");
    expect(writtenBy(reg, "")).toEqual({ insert: "reg", cursor: 3, pair: true });
    // Before a bracket already written, the name alone, the cursor inside that bracket.
    expect(writtenBy(reg, "(wage ~ educ)")).toEqual({ insert: "reg", cursor: 4, pair: false });
    // A function that takes nothing: both brackets, the cursor after them.
    const rows = rowOf(item("n_rows", 2, { detail: "data.n_rows()" }), "dot");
    expect(writtenBy(rows, "")).toEqual({ insert: "n_rows()", cursor: 8, pair: false });
    expect(writtenBy(rowOf(item("PI", 3, { detail: "PI()" })), "")).toEqual({
      insert: "PI()",
      cursor: 4,
      pair: false,
    });
  });

  it("writes a variable, a value and a binding alone, and an argument as the engine gives it", () => {
    expect(writtenBy(rowOf(item("wage", 5), "call"), ")")).toEqual({
      insert: "wage",
      cursor: 4,
      pair: false,
    });
    expect(writtenBy(rowOf(item("robust", 20), "call"), ")")).toEqual({
      insert: "robust",
      cursor: 6,
      pair: false,
    });
    expect(writtenBy(rowOf(item("wages", 6)), "")).toEqual({
      insert: "wages",
      cursor: 5,
      pair: false,
    });
    const se = item("se", 10, {
      textEdit: {
        range: { start: { line: 0, character: 0 }, end: { line: 0, character: 0 } },
        newText: "se: ",
      },
    });
    expect(writtenBy(rowOf(se, "call"), ")")).toEqual({ insert: "se: ", cursor: 4, pair: false });
  });

  it("says of a function its usage and its line", () => {
    const reg = rowOf(
      item("reg", 2, { detail: "data.reg(formula)", documentation: "Linear regression" }),
    );
    expect(toldOf(reg, nothing)).toEqual({
      head: "data.reg(formula)",
      says: "Linear regression",
      facts: [],
      code: "",
    });
  });

  it("says of a binding the line that made it, its type, and a frame's size after a run", () => {
    const wages = rowOf(item("wages", 6, { detail: "Frame" }));
    const about: About = {
      frame: null,
      boundOn: (name) => (name === "wages" ? 5 : null),
      note: (name) => (name === "wages" ? "Frame 18,412 × 11" : null),
    };
    expect(toldOf(wages, about)).toEqual({
      head: "wages",
      says: "A binding of this script, made on line 5.",
      facts: [
        ["Type", "Frame"],
        ["Size", "18,412 rows × 11 variables"],
      ],
      code: "",
    });
    // Before a run there is no size to say; a name bound by a loop has no line of `let`.
    expect(toldOf(wages, nothing).facts).toEqual([["Type", "Frame"]]);
    expect(toldOf(rowOf(item("i", 6, { detail: "Int" })), nothing).says).toBe(
      "A name of this script.",
    );
  });

  it("says of a variable its frame, its label, its type, and what is present and missing", () => {
    const wage = rowOf(
      item("wage", 5, {
        detail: "Float",
        documentation: "Hourly wage, 211 missing, from last run",
      }),
      "call",
    );
    const about: About = {
      frame: "wages",
      boundOn: () => 1,
      note: () => "Frame 18,412 × 11",
    };
    expect(toldOf(wage, about)).toEqual({
      head: "wage",
      says: "A variable of `wages`, as the last run left it.",
      facts: [
        ["Label", "Hourly wage"],
        ["Type", "Float"],
        ["Present", "18,201"],
        ["Missing", "211"],
      ],
      code: "",
    });
    // Known without a run, in a shipped dataset: the count, and no number present to derive.
    const shipped = rowOf(
      item("wage", 5, { detail: "Float", documentation: "Hourly wage, 211 missing" }),
      "call",
    );
    expect(toldOf(shipped, about).facts).toEqual([
      ["Label", "Hourly wage"],
      ["Type", "Float"],
      ["Missing", "211"],
    ]);
    expect(toldOf(shipped, about).says).toBe("A variable of `wages`.");
    // A variable with no label, made by `add`, in a chain with no name before it.
    const made = rowOf(
      item("lwage", 5, { detail: "Float", documentation: "188 missing, from last run" }),
      "call",
    );
    expect(toldOf(made, nothing)).toEqual({
      head: "lwage",
      says: "A variable of the frame, as the last run left it.",
      facts: [
        ["Type", "Float"],
        ["Missing", "188"],
      ],
      code: "",
    });
  });

  it("says of a value its argument and the default, and of an argument its type", () => {
    const sampling = rowOf(
      item("sampling", 20, {
        detail: "weight_type: frequency | analytic | sampling = sampling",
        documentation: "Stata's fweight, aweight and pweight.",
      }),
      "call",
    );
    expect(toldOf(sampling, nothing)).toEqual({
      head: "weight_type: sampling",
      says: "Stata's fweight, aweight and pweight.",
      facts: [["Default", "sampling"]],
      code: "",
    });
    const robust = rowOf(
      item("robust", 20, { detail: "se: classical | robust | hc2 | hc3" }),
      "call",
    );
    expect(toldOf(robust, nothing).head).toBe("se: robust");
    expect(toldOf(robust, nothing).facts).toEqual([]);
    const by = rowOf(
      item("by", 10, { detail: "Vars", documentation: "Within each group." }),
      "call",
    );
    expect(toldOf(by, nothing)).toEqual({
      head: "by: Vars",
      says: "Within each group.",
      facts: [],
      code: "",
    });
  });

  it("says of a dataset its size, and of a template the statements it writes", () => {
    const set = rowOf(
      item("wages", 12, { detail: "18,412 rows, 11 variables", documentation: "Synthetic wages" }),
      "call",
    );
    expect(toldOf(set, nothing).facts).toEqual([["Size", "18,412 rows, 11 variables"]]);
    const table = rowOf(
      item("regression table", 15, {
        filterText: "regression",
        detail: "Two nested regressions",
        textEdit: {
          range: { start: { line: 0, character: 0 }, end: { line: 0, character: 0 } },
          newText: "let m1 = data.reg(y ~ x)\n",
        },
      }),
    );
    expect(toldOf(table, nothing)).toEqual({
      head: "regression table",
      says: "Two nested regressions",
      facts: [],
      code: "let m1 = data.reg(y ~ x)\n",
    });
  });
});
