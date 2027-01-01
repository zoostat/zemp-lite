// Indenting as one types (release 0.4, step 11; open decision #376, rule 10): each case of the
// rule, a statement of several lines, and a comment line. From release 0.5, step 37, a new line
// after a statement that has ended starts where the statements of its block do (point J), as
// the engine has it; `formatted.node.test.ts` holds the two to one another on every script.
import { EditorState, type TransactionSpec } from "@codemirror/state";
import { describe, expect, it } from "vitest";
import { anotherFollows, asksIndent, indentChange, indentFor, indentOf } from "./indent";

/** The indentation Return gives after the lines given, with nothing carried down. */
const after = (...lines: string[]) => indentFor(lines.join("\n"), "");

describe("indenting as one types (#376, rule 10)", () => {
  it("measures a line's indentation, a tab to the next level", () => {
    expect(indentOf("let a = 1")).toBe(0);
    expect(indentOf("    .add(x = 1)")).toBe(4);
    expect(indentOf("\t  x")).toBe(6);
    expect(indentOf("  \tx")).toBe(4);
    expect(indentOf("      ")).toBe(6);
  });

  it("goes one level deeper after an opening bracket, of each of the three kinds", () => {
    expect(after("let m = reg(")).toBe(4);
    expect(after("let xs = [")).toBe(4);
    expect(after("fn f(x) {")).toBe(4);
    // The line of the bracket, not the statement's first line, when it is itself indented.
    expect(after("let m = reg(", "    y ~ x,", "    se: robust(")).toBe(8);
    // Two brackets opened on one line: one level, not two.
    expect(after("let t = table(count(")).toBe(4);
  });

  it("goes one level deeper after a comma, the members of a call standing together", () => {
    expect(after("let m = reg(y ~ x,")).toBe(4);
    expect(after("let m = reg(", "    y ~ x,")).toBe(4);
    expect(after("let m = reg(", "    y ~ x,", "    data: d,")).toBe(4);
    expect(after("let m = reg(", "    y ~ x,", "    se: robust(", "        cluster: firm,")).toBe(
      8,
    );
  });

  it("goes one level deeper than its statement after an operator or `=`", () => {
    expect(after("let y =")).toBe(4);
    expect(after("let y = a +")).toBe(4);
    expect(after("let total = wage *")).toBe(4);
    expect(after("let fit = y ~")).toBe(4);
    expect(after("let ok = a &&")).toBe(4);
    // Deeper than the statement, not than the line above: the third line stands with the second.
    expect(after("let y =", "    a + b +")).toBe(4);
    expect(after("    let y = a +")).toBe(8);
  });

  it("indents a line that begins with a dot one level deeper than its statement", () => {
    const tz = 'let tz = import("data/tazaa_survey.csv")';
    expect(indentFor(tz, ".add(x = 1)")).toBe(4);
    expect(indentFor(`${tz}\n    .add(x = 1)`, ".where(x > 0)")).toBe(4);
    expect(indentFor(`fn f(d) {\n    let e = d`, ".select([a])")).toBe(8);
    // Return after a step of the chain begins a statement; the dot typed then goes on with the
    // chain, under the steps above.
    expect(after(tz, "    .add(x = 1)")).toBe(0);
    expect(after(tz)).toBe(0);
  });

  it("puts a closing bracket back at the indentation of the line that opened it", () => {
    expect(indentFor("let m = reg(\n    y ~ x,\n    data: d", ")")).toBe(0);
    expect(indentFor("let xs = [\n    1,\n    2,", "]")).toBe(0);
    expect(indentFor("fn f(x) {\n    x + 1", "}")).toBe(0);
    expect(indentFor('let t = import("a.csv")\n    .add(\n        y = x,', ")")).toBe(4);
    // Brackets within the members are closed already, and are not the one that matches.
    expect(indentFor("let m = reg(\n    y ~ log(x),\n    se: robust(cluster: firm)", ")")).toBe(0);
    // No bracket open: the line keeps the indentation of the one above.
    expect(indentFor("    x", ")")).toBe(4);
  });

  it("otherwise starts where the statement or the member it goes on with starts (point J)", () => {
    expect(after("let a = 1")).toBe(0);
    // A statement that has ended: the next starts where its block's statements do.
    expect(after("    print(a)")).toBe(0);
    expect(after("fn f(x) {", "    let y = x +", "        1")).toBe(4);
    expect(after("fn f(x) {", "    x", "}")).toBe(0);
    expect(after("let m = reg(", "    y ~ x,", "    data: d")).toBe(4);
    expect(after("let m = reg(", "    y ~ x", ")")).toBe(0);
    expect(after("let y =", "    a + b")).toBe(0);
    // A line of spaces keeps them; a line of nothing at all is no line, and the one before it
    // is read (Return at the start of a line moves the line down as it stands).
    expect(after("let m = reg(", "    ")).toBe(4);
    expect(after("let m = reg(", "")).toBe(4);
    expect(after("let a = 1", "")).toBe(0);
  });

  it("writes a statement of several lines as the formatter of 0.11.0 lays it out", () => {
    const lines = [
      'let tz = import("data/tazaa_survey.csv")',
      "    .add(",
      "        lwage = log(wage),",
      "        exper2 = exper^2,",
      "    )",
      "    .where(year >= 2012)",
      "let m = reg(",
      "    lwage ~ educ + exper +",
      "        exper2 + female,",
      "    data: tz,",
      "    se: robust(",
      "        cluster: firm,",
      "    ),",
      ")",
      "print(m)",
    ];
    // Each line as Return gives it, and then as typing its first character gives it where that
    // is a closing bracket or a dot; the lines before as they are written.
    const given = lines.slice(1).map((line, at) => {
      const before = lines.slice(0, at + 1).join("\n");
      const words = line.trimStart();
      return /^[)\]}.]/.test(words) ? indentFor(before, words) : indentFor(before, "");
    });
    // Every line, the statement after the chain among them.
    expect(given).toEqual(lines.slice(1).map(indentOf));
  });

  it("reads a comment as no code: a comment line keeps its indentation, and an operator in a comment asks for nothing", () => {
    expect(after("let y = a + // and then")).toBe(4);
    expect(after("let y = a // costs -")).toBe(0);
    expect(after("// a note, ending with a comma,")).toBe(0);
    expect(after("let m = reg(", "    // the outcome first")).toBe(4);
    expect(after("let m = reg(", "    y ~ x, // the outcome")).toBe(4);
    // A comment between the lines of a statement does not end it.
    expect(after("let y =", "    // the sum", "    a +")).toBe(4);
    expect(indentFor("let tz = d\n    // then the years", ".where(year > 2010)")).toBe(4);
  });

  it("reads brackets, commas and operators inside a text or a backticked name as none", () => {
    expect(after('let s = "a (b,"')).toBe(0);
    expect(after('let s = "x +"')).toBe(0);
    expect(after("let v = d.`a,(`")).toBe(0);
    expect(after('let m = reg(y ~ x, label: "a)",')).toBe(4);
  });
});

describe("the brace of a block and of a record", () => {
  it("ends a statement at a line break in a block, and not in a record or a case", () => {
    expect(after("if a {", "    print(", "        1,", "    )")).toBe(4);
    expect(after("let r = {", "    a: 1")).toBe(4);
    expect(after("let g = case {", "    x > 1 => 2,")).toBe(4);
    expect(after("let g = case {", "    x > 1 => {", "        let y = x +", "            1")).toBe(
      8,
    );
    expect(after("let g = case {", "    x > 1 => { a: 1,", "        b: 2")).toBe(8);
  });
});

describe("what the engine is asked about, and the change its answer makes", () => {
  const state = (doc: string, at = doc.length) =>
    EditorState.create({ doc, selection: { anchor: at } });
  /** What an edit asks: the text before it, where the cursor is, and the edit. */
  const asks = (doc: string, spec: TransactionSpec) => {
    const made = state(doc).update(spec);
    return asksIndent({ transactions: [made], state: made.state });
  };
  const put = (doc: string, insert: string, userEvent?: string) =>
    asks(doc, {
      changes: { from: doc.length, insert },
      selection: { anchor: doc.length + insert.length },
      ...(userEvent === undefined ? {} : { userEvent }),
    });

  it("asks after Return, and after a closing bracket or a dot typed first on its line", () => {
    expect(put("let y =", "\n    ", "input")).toBe("\n");
    expect(put("let y = f(\n    a\n    ", ")", "input.type")).toBe(")");
    expect(put("let y = d\n", ".", "input.type")).toBe(".");
  });

  it("leaves the next argument one level in, where the bracket after it was closed as it was typed", () => {
    expect(anotherFollows("w.reg(lwage ~ educ,", ")")).toBe(true);
    expect(anotherFollows("w.reg(lwage ~ educ +", " )")).toBe(true);
    // A bracket sent to its own line after an argument that has ended is the engine's to place.
    expect(anotherFollows("    se: robust", ")")).toBe(false);
    expect(anotherFollows("w.reg(lwage ~ educ,", "")).toBe(false);
    const doc = "w.reg(a,)";
    const at = doc.length - 1;
    const enter = { changes: { from: at, insert: "\n    " }, selection: { anchor: at + 5 } };
    expect(asks(doc, { ...enter, userEvent: "input" })).toBeNull();
  });

  it("asks nothing for anything else: a letter, a dot inside a line, a paste, a change from outside", () => {
    expect(put("let y = d\n", "a", "input.type")).toBeNull();
    expect(put("let y = d", ".", "input.type")).toBeNull();
    expect(put("let y = d", "\n.add(", "input.paste")).toBeNull();
    expect(put("let y = d\n", ".")).toBeNull();
    // A text put in at once, as a voice or another keyboard puts it, is no Return.
    expect(put("", "let y = d +\n", "input.type")).toBeNull();
    expect(put("let y = d\n", ".add(x = 1)", "input.type")).toBeNull();
    expect(put("let y = d", "\n", "input.complete")).toBeNull();
  });

  it("puts the engine's spaces at the line's beginning", () => {
    const asked = state("let y = d\n.");
    expect(indentChange(asked, asked, { line: 1, spaces: 0, text: "    " })).toEqual({
      from: 10,
      to: 10,
      insert: "    ",
    });
    // What was typed after the line's beginning meanwhile is left.
    expect(
      indentChange(state("let y = d\n.add("), asked, { line: 1, spaces: 0, text: "    " }),
    ).toEqual({ from: 10, to: 10, insert: "    " });
  });

  it("drops an answer that has nothing to change, or whose line was changed since", () => {
    const asked = state("let y = d\n    .");
    expect(indentChange(asked, asked, { line: 1, spaces: 4, text: "    " })).toBeNull();
    const answer = { line: 1, spaces: 4, text: "  " };
    expect(indentChange(state("let y = d\n  ."), asked, answer)).toBeNull();
    expect(indentChange(state("let z = d\n    ."), asked, answer)).toBeNull();
    expect(indentChange(state("let y = d"), asked, answer)).toBeNull();
  });
});
