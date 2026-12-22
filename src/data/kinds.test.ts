import { describe, expect, it } from "vitest";
import {
  carries,
  countOf,
  countOfSuggestions,
  isCategory,
  isCode,
  isDates,
  isYesNo,
  keyOf,
  kindsAsked,
  noSuggestion,
  pairsAsked,
  seenOf,
  statementOf,
  suggest,
  type KindAsked,
  type Seen,
} from "./kinds";

// The wages panel read from its CSV (`dataset(wages).save("output/wages_plain.csv")`, then
// `import`): 18,412 rows and 11 variables, none with a label, value labels or a category.
// Every count below is what the engine of Zeff 0.10.0 printed for the statements `kindsAsked`
// writes, on 13 December 2026.
const ROWS = 18_412;
const bare = (name: string, type: string) => ({ name, type, label: "", codes: null, measure: "" });
const WAGES = [
  bare("worker", "Int"),
  bare("year", "Int"),
  bare("wage", "Float"),
  bare("educ", "Int"),
  bare("exper", "Int"),
  bare("age", "Int"),
  bare("hours", "Float"),
  bare("union", "Int"),
  bare("female", "Int"),
  bare("industry", "Str"),
  bare("firm", "Int"),
];
/** The engine's prints, by variable: present, distinct, then least and greatest, or dates. */
const PRINTED: Record<string, string[]> = {
  worker: ["18412", "3911", "1", "3911"],
  year: ["18412", "12", "2010", "2021"],
  wage: ["18201", "5021", "3.53", "152.39"],
  educ: ["18412", "13", "8", "20"],
  exper: ["18390", "37", "0", "36"],
  age: ["18412", "34", "18", "51"],
  hours: ["18377", "513", "7", "69.2"],
  union: ["18412", "2", "0", "1"],
  female: ["18412", "2", "0", "1"],
  industry: ["18412", "12", "0"],
  firm: ["18412", "397", "1", "397"],
};
const asked = kindsAsked("w", WAGES);
const seen = asked.each.map((one) => seenOf(one, PRINTED[one.name] ?? []));
/** The engine's counts of the distinct rows of each pair `pairsAsked` writes. */
const PAIRS: Record<string, number> = { "worker×year": 18_412, "firm×year": 4_072 };
const pairs = pairsAsked("w", seen, ROWS, false).map((pair) => ({
  ...pair,
  count: PAIRS[`${pair.unit}×${pair.time}`] ?? null,
}));

/** What was seen of one variable, written out. */
function a(
  type: string,
  present: number,
  distinct: number,
  least?: number,
  greatest?: number,
): Seen {
  return {
    name: "x",
    type,
    present,
    distinct,
    least: least ?? null,
    greatest: greatest ?? null,
    leastSaid: least === undefined ? "" : String(least),
    greatestSaid: greatest === undefined ? "" : String(greatest),
    dates: type === "Str" ? 0 : null,
  };
}

describe("what is asked of the engine for a frame's kinds (open decision #305)", () => {
  it("asks the rows, and of each variable that carries nothing its values, distinct values and range", () => {
    expect(asked.rows).toBe("w.n_rows()");
    expect(asked.each.map((one) => one.name)).toEqual(WAGES.map((one) => one.name));
    expect(asked.each.find((one) => one.name === "female")?.statements).toEqual([
      "w.select([female]).drop_missing([female]).n_rows()",
      "w.select([female]).drop_missing([female]).distinct([female]).n_rows()",
      "w.min(female)",
      "w.max(female)",
    ]);
    // A text: how many of its values read as a date, in place of a range.
    expect(asked.each.find((one) => one.name === "industry")?.statements).toEqual([
      "w.select([industry]).drop_missing([industry]).n_rows()",
      "w.select([industry]).drop_missing([industry]).distinct([industry]).n_rows()",
      "w.select([industry]).drop_missing([industry]).add(industry = to(industry, Date)).drop_missing([industry]).n_rows()",
    ]);
  });

  it("asks nothing of a variable that carries a label, value labels, a category or a measure", () => {
    const labelled = { ...bare("female", "Int"), codes: [{ code: 0, shown: "male" }] };
    expect(carries(bare("female", "Int"))).toBe(false);
    expect(carries({ ...bare("wage", "Float"), label: "Hourly wage" })).toBe(true);
    expect(carries(labelled)).toBe(true);
    expect(carries(bare("industry", "Category"))).toBe(true);
    expect(carries({ ...bare("educ", "Int"), measure: "ordinal" })).toBe(true);
    // Codes that are the numbers themselves are no labels.
    expect(carries({ ...bare("union", "Int"), codes: [{ code: 0, shown: "0" }] })).toBe(false);
    expect(
      kindsAsked("w", [labelled, bare("industry", "Category"), bare("flag", "Bool")]).each,
    ).toEqual([]);
  });

  it("asks nothing of the unit and the time of a panel already declared", () => {
    // `worker` is a code by its values, but it carries its part in the panel.
    const declared = kindsAsked("w", WAGES, { unit: "worker", time: "year" });
    expect(declared.each.map((one) => one.name)).toEqual(
      WAGES.map((one) => one.name).filter((name) => name !== "worker" && name !== "year"),
    );
  });

  it("reads a count as the engine prints it", () => {
    expect(countOf("18412\n")).toBe(18_412);
    expect(countOf("3.53")).toBe(3.53);
    expect(countOf("18,412")).toBe(18_412);
    expect(countOf("")).toBeNull();
    expect(countOf("NA")).toBeNull();
    expect(countOf("error[Z0401]: no")).toBeNull();
  });

  it("asks the pairs of a unit and a time: a code or a text that repeats, with years or dates", () => {
    // `worker` and `firm` are codes; `industry` is a text; `year` alone is a time.
    expect(pairs.map((pair) => `${pair.unit}×${pair.time}`)).toEqual([
      "worker×year",
      "industry×year",
      "firm×year",
    ]);
    expect(pairs[0]?.statement).toBe("w.distinct([worker, year]).n_rows()");
    // None of a frame that is a panel already, or that is empty.
    expect(pairsAsked("w", seen, ROWS, true)).toEqual([]);
    expect(pairsAsked("w", seen, 0, false)).toEqual([]);
  });
});

describe("the kinds suggested, by the rules of #305, point 2", () => {
  const found = suggest(seen, pairs, ROWS);

  it("the wages panel read from its CSV: a panel, two yes or no, a category and a code", () => {
    expect(found.map((one) => [one.variable, one.kind])).toEqual([
      ["worker", "panel unit"],
      ["year", "panel time"],
      ["union", "yes / no"],
      ["female", "yes / no"],
      ["industry", "category"],
      ["firm", "a code"],
    ]);
    // Five suggestions: the panel is one, of its two variables.
    expect(countOfSuggestions(found)).toBe(5);
    // A measurement is given none.
    for (const name of ["wage", "educ", "exper", "age", "hours"]) {
      expect(found.some((one) => one.variable === name)).toBe(false);
    }
  });

  it("says what was seen", () => {
    const of = (name: string) => found.find((one) => one.variable === name);
    expect(of("worker")?.title).toBe("Looks like a panel: worker and year.");
    expect(of("worker")?.reason).toBe(
      "Each worker is in several rows (3,911 values of worker, 12 of year), and the two together pick out every row: 18,412 pairs, none repeated. Declaring the panel lets lag, diff and fixed effects use them without naming them again.",
    );
    expect(of("year")?.reason).toBe(of("worker")?.reason);
    expect(of("female")?.reason).toBe(
      "Its values are 0 and 1 and nothing else. Nothing says what 1 means: no and yes stand in, for you to change before the statement is written.",
    );
    expect(of("industry")?.reason).toBe(
      "A text of 12 different values in 18,412 rows. As a category its levels are counted in tables, and a model takes it as indicators.",
    );
    expect(of("firm")?.reason).toBe(
      "397 whole numbers, every one from 1 to 397 with no gap: a number that names something. Its mean has no meaning, and is not shown. Where a model needs it, write category(firm).",
    );
  });

  it("writes the statement that makes each so, and none for a code", () => {
    const of = (name: string) => found.find((one) => one.variable === name)!;
    expect(statementOf("w", of("female"))).toBe('let w = w.label(female, [0 => "no", 1 => "yes"])');
    expect(statementOf("w", of("female"), [" man ", "woman"])).toBe(
      'let w = w.label(female, [0 => "man", 1 => "woman"])',
    );
    expect(statementOf("w", of("industry"))).toBe("let w = w.add(industry = category(industry))");
    expect(statementOf("w", of("worker"))).toBe("let w = w.panel(unit: worker, time: year)");
    expect(statementOf("w", of("year"))).toBe("let w = w.panel(unit: worker, time: year)");
    expect(statementOf("w", of("firm"))).toBeNull();
    expect(keyOf(of("female"))).toBe("female:yes / no");
  });

  it("says why a measurement is given none", () => {
    const of = (name: string) => noSuggestion(seen.find((one) => one.name === name)!);
    expect(of("educ")).toBe(
      "13 whole numbers from 8 to 20: it reads as a measurement, and is left as a number. If its values are codes, make it a category yourself, in the script: category(educ).",
    );
    expect(of("wage")).toMatch(/^5,021 values from 3\.53 to 152\.39: it reads as a measurement/);
  });

  it("yes or no: a number whose values are exactly 0 and 1, missing values apart", () => {
    expect(isYesNo(a("Int", 90, 2, 0, 1))).toBe(true);
    // A 0/1 column stored as Float: the labels name the codes of an Int, so it is made one.
    expect(isYesNo(a("Float", 90, 2, 0, 1))).toBe(true);
    const float = suggest([a("Float", 90, 2, 0, 1)], [], 100);
    expect(float[0]?.reason).toMatch(
      /^Its values are 0 and 1 and nothing else but 10 missing values\./,
    );
    expect(statementOf("d", float[0]!)).toBe(
      'let d = d.add(x = to(x, Int)).label(x, [0 => "no", 1 => "yes"])',
    );
    // Two values that are not 0 and 1, three values, and one value alone are not.
    expect(isYesNo(a("Int", 90, 2, 1, 2))).toBe(false);
    expect(isYesNo(a("Int", 90, 3, 0, 2))).toBe(false);
    expect(isYesNo(a("Int", 90, 1, 1, 1))).toBe(false);
    expect(isYesNo(a("Int", 90, 1, 0, 0))).toBe(false);
    // 0 and 1 among other values of a Float are a measurement.
    expect(isYesNo(a("Float", 90, 40, 0, 1))).toBe(false);
    expect(isYesNo(a("Str", 90, 2))).toBe(false);
  });

  it("a code: more than 50 whole numbers, from 1 or 0 up to their count with no gap", () => {
    expect(isCode(a("Int", 900, 397, 1, 397))).toBe(true);
    expect(isCode(a("Int", 900, 397, 0, 396))).toBe(true);
    // A gap, a start elsewhere, 50 values or fewer, and a Float are not.
    expect(isCode(a("Int", 900, 397, 1, 398))).toBe(false);
    expect(isCode(a("Int", 900, 397, 2, 398))).toBe(false);
    expect(isCode(a("Int", 900, 50, 1, 50))).toBe(false);
    expect(isCode(a("Int", 900, 51, 1, 51))).toBe(true);
    expect(isCode(a("Float", 900, 397, 1, 397))).toBe(false);
  });

  it("a category: a text of at most 50 distinct values; dates held as text before it", () => {
    expect(isCategory(a("Str", 900, 12))).toBe(true);
    expect(isCategory(a("Str", 900, 50))).toBe(true);
    expect(isCategory(a("Str", 900, 51))).toBe(false);
    expect(isCategory(a("Int", 900, 12, 1, 12))).toBe(false);
    const days = { ...a("Str", 900, 12), dates: 900 };
    expect(isDates(days)).toBe(true);
    expect(isDates({ ...days, dates: 899 })).toBe(false);
    const found = suggest([days], [], 900);
    expect(found.map((one) => one.kind)).toEqual(["dates written as text"]);
    expect(found[0]?.reason).toMatch(/^Every one of its 900 values reads as a date/);
    expect(statementOf("d", found[0]!)).toBe("let d = d.add(x = to(x, Date))");
    // More texts than a category is suggested for: the card says why none is.
    expect(noSuggestion(a("Str", 900, 700))).toBe(
      "700 different texts, more than the 50 a category is suggested for: it is left as text.",
    );
  });

  it("a panel: two columns that pick out every row once, the first repeating", () => {
    const unit = { ...a("Str", 60, 20), name: "country" };
    const time = { ...a("Int", 60, 3, 2019, 2021), name: "year" };
    const asked = pairsAsked("d", [unit, time], 60, false);
    expect(asked).toEqual([
      { unit: "country", time: "year", statement: "d.distinct([country, year]).n_rows()" },
    ]);
    // Every row once: a panel, before the text is a category.
    expect(suggest([unit, time], [{ ...asked[0]!, count: 60 }], 60).map((one) => one.kind)).toEqual(
      ["panel unit", "panel time"],
    );
    // A pair repeated: no panel, and the text is a category.
    expect(suggest([unit, time], [{ ...asked[0]!, count: 59 }], 60).map((one) => one.kind)).toEqual(
      ["category"],
    );
    // A unit that does not repeat, a time with a missing value, and whole numbers that are no
    // years are not asked.
    expect(pairsAsked("d", [{ ...unit, distinct: 60 }, time], 60, false)).toEqual([]);
    expect(pairsAsked("d", [unit, { ...time, present: 59 }], 60, false)).toEqual([]);
    expect(pairsAsked("d", [unit, { ...time, least: 1, greatest: 3 }], 60, false)).toEqual([]);
    // A Date is a time.
    const day = { ...a("Date", 60, 3), name: "day" };
    expect(pairsAsked("d", [unit, day], 60, false).map((pair) => pair.time)).toEqual(["day"]);
  });

  it("the edges: an empty frame, a column all missing, and a column of one value", () => {
    // An empty frame: the engine prints no least or greatest value, and nothing is suggested.
    const none: KindAsked = { name: "x", type: "Int", sort: "number", statements: [] };
    const empty = seenOf(none, ["0", "0", "", ""]);
    expect(empty.least).toBeNull();
    expect(suggest([empty], [], 0)).toEqual([]);
    expect(suggest([{ ...a("Str", 0, 0), dates: 0 }], [], 0)).toEqual([]);
    // A column all missing, of numbers and of text.
    expect(suggest([a("Int", 0, 0), a("Float", 0, 0), a("Str", 0, 0)], [], 100)).toEqual([]);
    expect(noSuggestion(a("Int", 0, 0))).toBe(
      "Every value is missing: there is nothing to read a kind from.",
    );
    // A number of one value is nothing; a text of one value is a category, of one level.
    expect(suggest([a("Int", 100, 1, 1, 1)], [], 100)).toEqual([]);
    expect(noSuggestion(a("Int", 100, 1, 1, 1))).toBe(
      "It holds one value alone, 1: there is nothing to read a kind from.",
    );
    expect(suggest([a("Str", 100, 1)], [], 100).map((one) => one.kind)).toEqual(["category"]);
  });
});
