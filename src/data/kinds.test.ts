import { describe, expect, it } from "vitest";
import {
  countOfSuggestions,
  keyOf,
  kindsAsked,
  kindsOf,
  namesSomething,
  noSuggestion,
  placeholders,
  statementOf,
  wordsOf,
} from "./kinds";

// What Zeff 0.11.0 prints for `w.suggest_kinds()`, the wages panel read from its CSV.
const NAMES = "worker year wage educ exper age hours union female industry firm".split(" ");
const WAGES = `suggested kinds: w, read from the values alone

  variable   type   seen                               kind         statement
  worker     Int    3,911 values                       panel unit   .panel(unit: worker, time: year)
  year       Int    12 values, 2010 to 2021            panel time   (with worker)
  union      Int    2 values, 0 and 1                  yes / no     .label(union, [0 => "no", 1 => "yes"])
  female     Int    2 values, 0 and 1                  yes / no     .label(female, [0 => "no", 1 => "yes"])
  industry   Str    12 values of text                  category     .add(industry = category(industry))
  firm       Int    397 values, 1 to 397 with no gap   a code       category(firm) in a model

Not suggested, read as measurements: wage, educ, exper, age, hours.
worker and year together pick out every row once, as a panel's unit and time do.
The words no and yes are placeholders: the data do not say what 1 means.
A code's mean has no meaning: a model takes it as category(firm).
Nothing is changed until a statement is run.
`;
const read = kindsOf(WAGES, NAMES);
const of = (name: string) => {
  const found = read.suggestions.find((one) => one.variable === name);
  if (found === undefined) throw new Error(`no suggestion for ${name}`);
  return found;
};
/** A table of one row, as the engine prints it. */
const table = (...cells: string[]) =>
  `suggested kinds: d\n\n  variable   type   seen   kind   statement\n  ${cells.join("   ")}\n\nNothing is changed until a statement is run.\n`;

describe("the engine's table of suggested kinds", () => {
  it("is asked for the frame, or for one variable of it alone", () => {
    expect(kindsAsked("w")).toBe("w.suggest_kinds()");
    expect(kindsAsked("my frame", "firm code")).toBe(
      "`my frame`.select([`firm code`]).suggest_kinds()",
    );
  });

  it("is read cell by cell, a panel counted as one", () => {
    expect(read.suggestions.map((one) => [one.variable, one.kind])).toEqual([
      ["worker", "panel unit"],
      ["year", "panel time"],
      ["union", "yes / no"],
      ["female", "yes / no"],
      ["industry", "category"],
      ["firm", "a code"],
    ]);
    expect(of("firm")).toEqual({
      variable: "firm",
      type: "Int",
      seen: "397 values, 1 to 397 with no gap",
      kind: "a code",
      statement: "category(firm) in a model",
    });
    expect(countOfSuggestions(read.suggestions)).toBe(5);
    expect(read.why).toEqual(
      Object.fromEntries(
        ["wage", "educ", "exper", "age", "hours"].map((name) => [name, "read as measurements"]),
      ),
    );
    expect(read.cut).toBe(false);
  });

  it("is read by the names there are, whatever they hold", () => {
    const names = ["wage", "wage, hourly", "firm code", "日本 語", "a"];
    const print =
      table("firm code", "Int", "60 values", "a code", "category(`firm code`) in a model") +
      "Not suggested, read as measurements: wage, hourly, a.\nNot suggested, with one value: 日本 語.\n";
    const found = kindsOf(print, names);
    expect(found.suggestions.map((one) => one.variable)).toEqual(["firm code"]);
    expect(found.why).toEqual({
      "wage, hourly": "read as measurements",
      a: "read as measurements",
      "日本 語": "with one value",
    });
  });

  it("says where a closing line gave a count in place of names", () => {
    const found = kindsOf("Not suggested, read as measurements: a, b, and 1,204 more.\n", [
      "a",
      "b",
      "c",
    ]);
    expect(found).toEqual({
      suggestions: [],
      why: { a: "read as measurements", b: "read as measurements" },
      cut: true,
    });
  });

  it("is empty where the engine printed no table", () => {
    const none = { suggestions: [], why: {}, cut: false };
    expect(kindsOf("", NAMES)).toEqual(none);
    expect(kindsOf("error[Z0401]: no\n", NAMES)).toEqual(none);
  });
});

describe("what a card says of a suggestion", () => {
  const said = (name: string) => {
    const { title, reason } = wordsOf(of(name), read.suggestions);
    return `${title} ${reason}`;
  };
  it("has what the engine saw", () => {
    expect(said("union")).toBe(
      "Looks like yes / no. Seen in it: 2 values, 0 and 1. Nothing says what 1 means: no and yes stand in, for you to change before the statement is written.",
    );
    expect(said("industry")).toBe(
      "Looks like a category. Seen in it: 12 values of text. As a category its levels are counted in tables, and a model takes it as indicators.",
    );
    expect(said("firm")).toBe(
      "Looks like a code. Seen in it: 397 values, 1 to 397 with no gap. It is a number that names something. Its mean has no meaning, and is not shown. Where a model needs it, write category(firm).",
    );
    expect(said("worker")).toBe(
      "Looks like a panel: worker and year. Seen in worker: 3,911 values. Seen in year: 12 values, 2010 to 2021. The two together pick out every row once. Declaring the panel lets lag, diff and fixed effects use them without naming them again.",
    );
    expect(said("year")).toBe(said("worker"));
  });

  it("has the engine's own words for a kind it does not know", () => {
    const print = table("g", "Int", "2 values, 1 and 2", "two groups", '.label(g, [1 => "first"])');
    const [one] = kindsOf(print, ["g"]).suggestions;
    if (one === undefined) throw new Error("no row was read");
    expect(wordsOf(one, [one])).toEqual({
      title: "Looks like two groups.",
      reason: "Seen in it: 2 values, 1 and 2.",
    });
    expect(placeholders(one)).toEqual([{ value: "1", word: "first" }]);
  });

  it("says why a variable is given none, and nothing of one that already has a kind", () => {
    expect(noSuggestion("educ", "read as measurements")).toBe(
      "It is read as a measurement, and is left as a number. If its values are codes, make it a category yourself, in the script: category(educ).",
    );
    expect(noSuggestion("name", "text of more than 50 values")).toBe(
      "It is text of more than 50 values, and is left as text.",
    );
    expect(noSuggestion("x", "with no values")).toBe(
      "It is a variable with no values: there is nothing to read a kind from.",
    );
    for (const words of ["already labelled", "already of a kind", "already the declared panel"]) {
      expect(noSuggestion("x", words)).toBe("");
    }
    expect(noSuggestion("x", undefined)).toBe("");
  });

  it("keeps the mean from a number that names something, and from no other", () => {
    expect(namesSomething(of("firm"))).toBe("397");
    expect(namesSomething(of("worker"))).toBe("3,911");
    for (const name of ["year", "union", "industry"]) expect(namesSomething(of(name))).toBeNull();
    expect(namesSomething({ ...of("worker"), type: "Str" })).toBeNull();
    expect(namesSomething(null)).toBeNull();
  });
});

describe("the statement of a suggestion", () => {
  const written = (name: string, words: string[] | null = null) =>
    statementOf("w", of(name), read.suggestions, words);
  it("is the engine's, binding the frame again; a code has none", () => {
    expect(written("union")).toBe('let w = w.label(union, [0 => "no", 1 => "yes"])');
    expect(written("industry")).toBe("let w = w.add(industry = category(industry))");
    expect(written("worker")).toBe("let w = w.panel(unit: worker, time: year)");
    expect(written("year")).toBe(written("worker"));
    expect(written("firm")).toBeNull();
    expect(statementOf("my frame", of("industry"), read.suggestions)).toBe(
      "let `my frame` = `my frame`.add(industry = category(industry))",
    );
  });

  it("has the reader's words in place of those that stand in", () => {
    expect(placeholders(of("union"))).toEqual([
      { value: "0", word: "no" },
      { value: "1", word: "yes" },
    ]);
    expect(placeholders(of("industry"))).toEqual([]);
    expect(written("union", [" not a member", 'a "member"'])).toBe(
      'let w = w.label(union, [0 => "not a member", 1 => "a \\"member\\""])',
    );
    const statement = '.add(x = to(x, Int)).label(x, [0 => "no", 1 => "yes"])';
    const float = { variable: "x", type: "Float", seen: "", kind: "yes / no", statement };
    expect(statementOf("d", float, [float], ["man", "woman"])).toBe(
      'let d = d.add(x = to(x, Int)).label(x, [0 => "man", 1 => "woman"])',
    );
  });
});

describe("the key a suggestion is put off by", () => {
  it("is what release 0.4 kept", () => {
    expect(keyOf(of("union"))).toBe("union:yes / no");
    expect(keyOf(of("worker"))).toBe("worker:panel unit");
    expect(keyOf({ variable: "day", kind: "a date" })).toBe("day:dates held as text");
  });
});
