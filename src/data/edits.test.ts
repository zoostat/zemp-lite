import { describe, expect, it } from "vitest";
import {
  convertsTo,
  notCarried,
  placeFor,
  quoted,
  refusal,
  statementFor,
  type Now,
  type Placed,
} from "./edits";

describe("the statement an edit writes (open decision #266, the row Edits in Variables)", () => {
  it("a name: rename, the new name on the left", () => {
    expect(statementFor("wages", "wage", { kind: "name", to: " gross_wage " })).toBe(
      "let wages = wages.rename(gross_wage = wage)",
    );
  });

  it("a label: label, with its text as a Zeff string", () => {
    expect(statementFor("wages", "wage", { kind: "label", text: "Hourly wage, US dollars" })).toBe(
      'let wages = wages.label(wage, "Hourly wage, US dollars")',
    );
    // The escapes the language has (Language Reference, section 3.2).
    expect(quoted('the "real" wage \\ hour')).toBe('"the \\"real\\" wage \\\\ hour"');
    expect(quoted("two\nlines\tand a tab")).toBe('"two\\nlines\\tand a tab"');
    expect(quoted("bell\u0007")).toBe('"bell\\u{7}"');
    expect(quoted("£ per hour, naïve")).toBe('"£ per hour, naïve"');
  });

  it("value labels: label, with a mapping of every code", () => {
    expect(
      statementFor("wages", "female", {
        kind: "labels",
        labels: [
          { code: 0, text: "man" },
          { code: 1, text: " woman " },
        ],
      }),
    ).toBe('let wages = wages.label(female, [0 => "man", 1 => "woman"])');
  });

  it("a type: add, with to", () => {
    expect(statementFor("wages", "educ", { kind: "type", to: "Float" })).toBe(
      "let wages = wages.add(educ = educ.to(Float))",
    );
  });

  it("a category's levels: category, with levels: in their new order, ordered where it is", () => {
    expect(
      statementFor("staff", "grade", {
        kind: "levels",
        levels: ["junior", "senior", "lead"],
        ordered: false,
      }),
    ).toBe('let staff = staff.add(grade = category(grade, levels: ["junior", "senior", "lead"]))');
    expect(
      statementFor("staff", "grade", { kind: "levels", levels: ["low", "high"], ordered: true }),
    ).toBe(
      'let staff = staff.add(grade = category(grade, levels: ["low", "high"], ordered: true))',
    );
  });

  it("a name that is no identifier is written in backticks, as Zeff reads it", () => {
    expect(statementFor("wages", "hourly wage", { kind: "label", text: "Wage" })).toBe(
      'let wages = wages.label(`hourly wage`, "Wage")',
    );
  });

  it("a type or a set of levels keeps the variable's label, which add does not carry", () => {
    expect(statementFor("wages", "educ", { kind: "type", to: "Float" }, "Years of schooling")).toBe(
      'let wages = wages.add(educ = educ.to(Float)).label(educ, "Years of schooling")',
    );
    expect(
      statementFor(
        "wages",
        "industry",
        { kind: "levels", levels: ["Retail", "Mining"], ordered: false },
        "Industry",
      ),
    ).toBe(
      'let wages = wages.add(industry = category(industry, levels: ["Retail", "Mining"])).label(industry, "Industry")',
    );
    // A name, a label and value labels change nothing else: the label is not written again.
    expect(statementFor("wages", "wage", { kind: "name", to: "gross" }, "Hourly wage")).toBe(
      "let wages = wages.rename(gross = wage)",
    );
    // What add does not carry is said under the statement.
    expect(notCarried({ kind: "type", to: "Str" }, "USD per hour", false)).toBe(
      "add makes the variable anew: its unit (USD per hour) is not carried.",
    );
    expect(notCarried({ kind: "type", to: "Float" }, "years", true)).toBe(
      "add makes the variable anew: its unit (years) and its value labels are not carried.",
    );
    expect(notCarried({ kind: "type", to: "Float" }, "", false)).toBe("");
    expect(notCarried({ kind: "label", text: "x" }, "years", true)).toBe("");
  });

  it("offers the types the language converts to, and no other (section 3.7)", () => {
    expect(convertsTo("Int")).toEqual(["Float", "Bool", "Str"]);
    expect(convertsTo("Float")).toEqual(["Int", "Str"]);
    expect(convertsTo("Str")).toEqual(["Int", "Float", "Bool", "Category", "Date"]);
    expect(convertsTo("Category")).toEqual(["Str", "Int"]);
    expect(convertsTo("Bool")).toEqual(["Int", "Float", "Str"]);
    expect(convertsTo("Date")).toEqual(["Str"]);
    expect(convertsTo("Fit")).toEqual([]);
  });

  it("says why an edit cannot be written, and writes nothing for no change", () => {
    const others = ["wage", "educ"];
    const now: Now = {
      label: "Sex",
      labels: [
        { code: 0, text: "male" },
        { code: 1, text: "female" },
      ],
      levels: ["low", "high"],
      ordered: false,
    };
    expect(refusal("wage", { kind: "name", to: "" }, others, now)).toBe("Type the new name.");
    expect(refusal("wage", { kind: "name", to: "2nd" }, others, now)).toMatch(/^A name is letters/);
    expect(refusal("wage", { kind: "name", to: "wage" }, others, now)).toBe(
      "That is its name now.",
    );
    expect(refusal("wage", { kind: "name", to: "educ" }, others, now)).toBe(
      "The frame already has a variable named educ.",
    );
    expect(refusal("wage", { kind: "name", to: "gross" }, others, now)).toBeNull();
    expect(refusal("female", { kind: "label", text: " Sex " }, others, now)).toBe(
      "That is its label now.",
    );
    // A label may be emptied: that is an edit too.
    expect(refusal("female", { kind: "label", text: "" }, others, now)).toBeNull();
    const labels = (first: string, second: string) => ({
      kind: "labels" as const,
      labels: [
        { code: 0, text: first },
        { code: 1, text: second },
      ],
    });
    expect(refusal("female", labels("man", " "), others, now)).toBe("Give every value its label.");
    expect(refusal("female", labels("male", "female"), others, now)).toBe(
      "Those are its labels now.",
    );
    expect(refusal("female", labels("man", "woman"), others, now)).toBeNull();
    const levels = (order: string[], ordered: boolean) => ({
      kind: "levels" as const,
      levels: order,
      ordered,
    });
    expect(refusal("grade", levels(["low", "high"], false), others, now)).toBe(
      "That is their order now.",
    );
    expect(refusal("grade", levels(["high", "low"], false), others, now)).toBeNull();
    expect(refusal("grade", levels(["low", "high"], true), others, now)).toBeNull();
    expect(refusal("educ", { kind: "type", to: "Float" }, others, now)).toBeNull();
  });
});

/** The statements of a script, as the engine gives their lines: one to a paragraph here. */
function statements(text: string): Placed[] {
  const lines = text.split("\n");
  const found: Placed[] = [];
  let from: number | null = null;
  lines.forEach((line, at) => {
    const blank = line.trim() === "";
    if (!blank && from === null) from = at;
    if (from !== null && (blank || at === lines.length - 1)) {
      const end = blank ? at - 1 : at;
      found.push({ line: from + 1, end: end + 1, text: lines.slice(from, end + 1).join("\n") });
      from = null;
    }
  });
  return found;
}

describe("where an edit's statement goes (the plan's finding 9.9)", () => {
  it("with one statement that makes the frame: after it, before every statement that reads it", () => {
    const script = statements(
      [
        "let wages = dataset(wages)",
        "",
        "wages.summary([wage])",
        "",
        "let m = wages.reg(wage ~ educ)",
      ].join("\n"),
    );
    expect(placeFor(script, "wages")).toEqual({ after: 1, made: 1, before: 0 });
  });

  it("with a chain: after the chain's last line", () => {
    const script = statements(
      [
        "// The panel.",
        "let wages = dataset(wages)",
        "    .add(lwage = log(wage))",
        '    .label(female, [0 => "male", 1 => "female"])',
        "",
        "wages.reg(lwage ~ educ)",
      ].join("\n"),
    );
    expect(placeFor(script, "wages")).toEqual({ after: 4, made: 1, before: 0 });
  });

  it("with a frame made again later: after the last statement that makes or replaces it", () => {
    const script = statements(
      [
        "let wages = dataset(wages)",
        "",
        "let wages = wages.add(lwage = log(wage))",
        "",
        "let recent = wages.where(year >= 2015)",
        "",
        "recent.reg(lwage ~ educ)",
      ].join("\n"),
    );
    expect(placeFor(script, "wages")).toEqual({ after: 3, made: 3, before: 0 });
    // The frame made from it has its own place: after the statement that makes it.
    expect(placeFor(script, "recent")).toEqual({ after: 5, made: 5, before: 0 });
  });

  it("with a frame read before its change: that statement is left as it was, and is counted", () => {
    const script = statements(
      [
        "let wages = dataset(wages)",
        "",
        "wages.summary([wage])",
        "",
        "let n = wages.count()",
        "",
        "let wages = wages.where(year >= 2015)",
        "",
        "wages.reg(lwage ~ educ)",
      ].join("\n"),
    );
    expect(placeFor(script, "wages")).toEqual({ after: 7, made: 7, before: 2 });
  });

  it("reads names whole, outside comments and strings, and `let` alone as a making", () => {
    const script = statements(
      [
        "let wages2 = dataset(wages)",
        "",
        'print("let wages = nothing") // let wages = nothing',
        "",
        "let all_wages = wages2",
        "",
        "wages2.where(wages == 1)",
      ].join("\n"),
    );
    // No statement makes `wages`: one made by the console line, say. Nothing is added.
    expect(placeFor(script, "wages")).toBeNull();
    expect(placeFor(script, "wages2")).toEqual({ after: 1, made: 1, before: 0 });
    // `==` is a comparison, not a making.
    expect(placeFor(statements("let a = 1\n\nlet b = a\n\nlet a == b"), "a")?.after).toBe(1);
  });
});
