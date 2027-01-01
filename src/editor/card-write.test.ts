// What a press on the call's card writes (release 0.5, step 40; open decision #404, point 5).
// That every such writing is a call the engine reads is held in `card-write.node.test.ts`.
import { describe, expect, it } from "vitest";
import { callsAround, type Call } from "../help/call";
import { cardOf, firstRows, paramsOf, SHOWN, type Row } from "./card";
import { aboutValue, valuesOf, writeRow, writeValue, type Writing } from "./card-write";
import type { Usage } from "./usage";

/** A usage with its arguments, as the engine gives one. */
function usage(label: string, names: string[]): Usage {
  const parts = names.map((name): [number, number] => {
    const from = label.indexOf(name);
    return [from, from + name.length];
  });
  return { usage: label, parts, active: null, summary: "", docs: names.map(() => "") };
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
);
const PRINT = usage('print(x, ..., sep: Str = " ")', ["x", 'sep: Str = " "', "..."]);
const UPDATE = usage("data.update(where: Column<Bool>, name = Column | Bool, ...)", [
  "data",
  "where: Column<Bool>",
  "name = Column | Bool, ...",
]);

/** The script after a press, with what is then chosen between ‹ and ›, or the cursor as ¦. */
function shown(text: string, made: Writing | null): string | null {
  if (made === null) return null;
  const now = text.slice(0, made.from) + made.insert + text.slice(made.to);
  const [from, to] = [made.anchor, made.head];
  return from === to
    ? `${now.slice(0, from)}¦${now.slice(from)}`
    : `${now.slice(0, from)}‹${now.slice(from, to)}›${now.slice(to)}`;
}

/** The press on the row of an argument, or on one of its values, the cursor at ¦. */
function press(of: Usage, marked: string, name: string, value?: string): string | null {
  const at = marked.indexOf("¦");
  const text = marked.replace("¦", "");
  const call = callsAround(text, at)[0] as Call;
  const row = cardOf(of, call, at, [], text).rows.find((one) => one.name === name) as Row;
  const params = paramsOf(of, call.dotted);
  return shown(
    text,
    value === undefined
      ? writeRow(row, params, call, at, text)
      : writeValue(row, params, call, at, text, value),
  );
}

describe("a press on a row that is not written", () => {
  it("writes its name at the cursor, in an empty place", () => {
    expect(press(REG, "w.reg(¦)", "formula")).toBe("w.reg(formula: ¦)");
    expect(press(REG, "w.reg(wage ~ educ, ¦)", "se")).toBe("w.reg(wage ~ educ, se: ¦)");
    // One blank after a comma, where the cursor stands at it.
    expect(press(REG, "w.reg(wage ~ educ,¦)", "se")).toBe("w.reg(wage ~ educ, se: ¦)");
    expect(press(REG, "w.reg(\n    wage ~ educ,\n    ¦\n)", "level")).toBe(
      "w.reg(\n    wage ~ educ,\n    level: ¦\n)",
    );
    // A call with no closing bracket yet.
    expect(press(REG, "w.reg(wage ~ educ, ¦", "fe")).toBe("w.reg(wage ~ educ, fe: ¦");
  });

  it("writes it after the argument the cursor is in", () => {
    expect(press(REG, "w.reg(wage ~ educ¦)", "se")).toBe("w.reg(wage ~ educ, se: ¦)");
    expect(press(REG, "w.reg(wa¦ge ~ educ, level: 0.9)", "se")).toBe(
      "w.reg(wage ~ educ, se: ¦, level: 0.9)",
    );
    expect(press(REG, "w.reg(wage ~ educ, se: rob¦ust)", "fe")).toBe(
      "w.reg(wage ~ educ, se: robust, fe: ¦)",
    );
  });

  it("writes none before an argument with no name, which the language refuses", () => {
    expect(press(REG, "w.reg(¦wage ~ educ)", "se")).toBe("w.reg(wage ~ educ, se: ¦)");
    expect(press(REG, "w.reg( ¦ wage ~ educ, level: 0.9)", "se")).toBe(
      "w.reg(  wage ~ educ, se: ¦, level: 0.9)",
    );
    expect(press(PRINT, 'print("a¦", b, c)', "sep")).toBe('print("a", b, c, sep: ¦)');
  });

  it("writes a comma before an argument that follows in the same place", () => {
    expect(press(REG, "w.reg(wage ~ educ,¦ se: robust)", "fe")).toBe(
      "w.reg(wage ~ educ, fe: ¦, se: robust)",
    );
    expect(press(REG, "w.reg(wage ~ educ,\n    ¦  se: robust)", "fe")).toBe(
      "w.reg(wage ~ educ,\n    fe: ¦,  se: robust)",
    );
  });

  it("takes the place of a name with nothing written for it, and of the beginning of its own", () => {
    expect(press(REG, "w.reg(wage ~ educ, se: ¦)", "cluster")).toBe(
      "w.reg(wage ~ educ, cluster: ¦)",
    );
    expect(press(REG, "w.reg(wage ~ educ, clu¦)", "cluster")).toBe(
      "w.reg(wage ~ educ, cluster: ¦)",
    );
    // A word that may be a value stays: a formula's, and a further value's.
    expect(press(REG, "w.reg(f¦)", "fe")).toBe("w.reg(f, fe: ¦)");
    expect(press(PRINT, "print(a, s¦)", "sep")).toBe("print(a, s, sep: ¦)");
  });

  it("writes nothing into a comment: before it, or after the argument it stands by", () => {
    expect(press(REG, "w.reg(\n    wage ~ educ, // the mo¦del\n)", "se")).toBe(
      "w.reg(\n    wage ~ educ, se: ¦ // the model\n)",
    );
    expect(press(REG, "w.reg(\n    wage ~ educ // the mo¦del\n)", "se")).toBe(
      "w.reg(\n    wage ~ educ, se: ¦ // the model\n)",
    );
    // Two strokes inside a string are no comment.
    expect(press(PRINT, 'print("http://a", ¦)', "sep")).toBe('print("http://a", sep: ¦)');
  });

  it("writes nothing for further values and for definitions, which have no name of their own", () => {
    expect(press(PRINT, 'print("a", ¦)', "...")).toBeNull();
    expect(press(UPDATE, "w.update(¦)", "name =")).toBeNull();
    expect(press(UPDATE, "w.update(x = 1, ¦)", "where")).toBe("w.update(x = 1, where: ¦)");
  });
});

describe("a press on a row that is written", () => {
  it("chooses what is written for it, and writes nothing", () => {
    expect(press(REG, "w.reg(wage ~ educ, se: robust, ¦)", "se")).toBe(
      "w.reg(wage ~ educ, se: ‹robust›, )",
    );
    expect(press(REG, "w.reg(wage ~ educ, ¦)", "formula")).toBe("w.reg(‹wage ~ educ›, )");
    expect(press(PRINT, 'print("a", b, c¦)', "...")).toBe('print("a", b, ‹c›)');
  });

  it("puts the cursor after the colon where nothing is written after it", () => {
    expect(press(REG, "w.reg(wage ~ educ, se: , level: 0.9¦)", "se")).toBe(
      "w.reg(wage ~ educ, se: ¦, level: 0.9)",
    );
    expect(press(REG, "w.reg(wage ~ educ, se:¦)", "se")).toBe("w.reg(wage ~ educ, se: ¦)");
  });
});

describe("the values of an argument with a fixed list", () => {
  it("are the bare words of its type, and of a Bool true and false", () => {
    const of = (type: string) => valuesOf({ type });
    expect(of("classical | robust | hc2 | hc3")).toEqual(["classical", "robust", "hc2", "hc3"]);
    expect(of("Int | sturges | scott | fd")).toEqual(["sturges", "scott", "fd"]);
    expect(of("one_column | two_column | slide | List<Float>")).toEqual([
      "one_column",
      "two_column",
      "slide",
    ]);
    expect(of("Bool")).toEqual(["true", "false"]);
    for (const none of ["", "Var", "Var | Expr", "Float", "Column | Bool | Int"]) {
      expect(of(none), none).toEqual([]);
    }
    // A list of the words is not one of the words.
    expect(of("List<n | missing | mean>")).toEqual([]);
  });

  it("are each written by a press, as typing one is", () => {
    expect(press(REG, "w.reg(wage ~ educ, se: ¦)", "se", "robust")).toBe(
      "w.reg(wage ~ educ, se: robust¦)",
    );
    expect(press(REG, "w.reg(wage ~ educ, se:¦)", "se", "robust")).toBe(
      "w.reg(wage ~ educ, se: robust¦)",
    );
    // Over the value there is, or what is typed of one.
    expect(press(REG, "w.reg(wage ~ educ, se: rob¦, level: 0.9)", "se", "hc3")).toBe(
      "w.reg(wage ~ educ, se: hc3¦, level: 0.9)",
    );
    // With its name, where that is not written.
    expect(press(REG, "w.reg(wage ~ educ, ¦)", "se", "hc2")).toBe("w.reg(wage ~ educ, se: hc2¦)");
  });

  it("are spoken of by the sentence that names the one marked", () => {
    const says = "The kind: `classical` or `robust` (HC1). With one effect `hc2` is counted.";
    expect(aboutValue(says, "robust")).toBe("The kind: `classical` or `robust` (HC1).");
    expect(aboutValue(says, "hc2")).toBe("With one effect `hc2` is counted.");
    expect(aboutValue(says, "hc9")).toBe("The kind: `classical` or `robust` (HC1).");
    expect(aboutValue(says, null)).toBe("The kind: `classical` or `robust` (HC1).");
    expect(aboutValue("", "robust")).toBe("");
  });
});

describe("the rows of a long card shown at first", () => {
  const rows = (states: string) =>
    [...states].map(
      (one, at) =>
        ({
          name: String(at),
          state: { w: "written", n: "now", x: "wrong", u: "wrong", d: "needed", o: "left" }[one],
          // (`u`: a name the usage has not.)
          param: one === "u" ? null : {},
        }) as Row,
    );
  const first = (states: string) => firstRows(rows(states)).map((row) => Number(row.name));

  it("are all of them, up to seven", () => {
    expect(SHOWN).toBe(7);
    expect(first("noooooo")).toHaveLength(7);
  });

  it("are seven of a longer one, those written and the one being written among them, in order", () => {
    expect(first("noooooooooo")).toEqual([0, 1, 2, 3, 4, 5, 6]);
    expect(first("wooooooowon")).toEqual([0, 1, 2, 3, 4, 8, 10]);
    expect(first("doooooooxon")).toEqual([0, 1, 2, 3, 4, 8, 10]);
  });

  it("count the usage's arguments alone: a name it has not is shown beside them", () => {
    expect(first("wowooonu")).toHaveLength(8);
    expect(first("wowooooonu")).toEqual([0, 1, 2, 3, 4, 5, 8, 9]);
  });

  it("are more than seven where more than seven are written", () => {
    expect(first("wwwwwwwwnoo")).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8]);
  });
});
