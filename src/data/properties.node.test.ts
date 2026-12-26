// One variable's properties (release 0.2.1, step 7b): the statements asked of the engine, and
// the cells read out of what it prints, held to tests/scripts/properties.json, which the
// released `zeff run` 0.10.0 printed and the worker's native tests run through the engine again.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  asked,
  kindOf,
  missingCells,
  printedValues,
  summaryCells,
  tabulated,
  type Key,
} from "./properties";

interface Case {
  base: string;
  name: string;
  type: string;
  few: boolean;
  key: Key;
  statement: string;
  printed: string;
}

const { cases } = JSON.parse(
  readFileSync(new URL("../../tests/scripts/properties.json", import.meta.url), "utf8"),
) as { cases: Case[] };

/** A variable as the viewer has it: of few values where the engine counted each in its header. */
const variable = (one: Case) => ({
  name: one.name,
  type: one.type,
  bars: one.few ? { counts: [1], levels: ["a"] } : { counts: [1], start: 0, width: 1 },
});
const printed = (base: string, name: string, key: Key) => {
  const found = cases.find((one) => one.base === base && one.name === name && one.key === key);
  if (found === undefined) throw new Error(`no case ${base} ${name} ${key}`);
  return found.printed;
};

describe("what is asked of the engine for a variable", () => {
  it("is, for each kind of variable, the statements the engine was seen to run, in order", () => {
    const groups = new Map<string, Case[]>();
    for (const one of cases) {
      const key = `${one.base} ${one.name}`;
      groups.set(key, [...(groups.get(key) ?? []), one]);
    }
    expect(groups.size).toBe(6);
    for (const group of groups.values()) {
      const first = group[0]!;
      expect(asked(first.base, variable(first))).toEqual(
        group.map((one) => ({ key: one.key, statement: one.statement })),
      );
    }
  });

  it("goes by the variable's type: a number, few values, a date or a time", () => {
    expect(kindOf({ type: "Float", bars: { counts: [1], start: 0, width: 1 } })).toEqual({
      number: true,
      few: false,
      moment: false,
      longText: false,
    });
    // A whole number of few values is a number and is counted value by value too.
    expect(kindOf({ type: "Int", bars: { counts: [1], levels: ["8"] } })).toEqual({
      number: true,
      few: true,
      moment: false,
      longText: false,
    });
    expect(kindOf({ type: "Category", bars: { counts: [1], levels: ["a"] } })).toEqual({
      number: false,
      few: true,
      moment: false,
      longText: false,
    });
    expect(kindOf({ type: "Date", bars: { counts: [1], start: 0, width: 1 } }).moment).toBe(true);
    // A text of many values is a long text (step 20; `text-properties.node.test.ts`); a text
    // of few values is counted value by value, as a category is.
    expect(kindOf({ type: "Str", bars: null })).toEqual({
      number: false,
      few: false,
      moment: false,
      longText: true,
    });
    expect(kindOf({ type: "Str", bars: { counts: [2], levels: ["IN"] } }).longText).toBe(false);
    expect(asked("t", { name: "note", type: "Str", bars: null }).map((one) => one.key)).toEqual([
      "lengthsFrame",
      "lengths",
      "lengthRange",
      "empty",
      "first",
      "repeats",
      "distinct",
      "missing",
    ]);
  });

  it("writes a name that is not an identifier as Zeff reads it", () => {
    const statements = asked("wages", { name: "gross wage", type: "Float", bars: null });
    expect(statements[0]?.statement).toBe("wages.summary([`gross wage`])");
    expect(statements[2]?.statement).toBe('n_distinct(wages["gross wage"])');
  });
});

describe("the cells read out of the engine's prints", () => {
  it("are those of a summary, by the heads of its columns", () => {
    expect(summaryCells(printed("wages", "wage", "summary"))).toEqual({
      N: "18,201",
      missing: "211",
      mean: "27.370",
      sd: "14.027",
      min: "3.530",
      max: "152.390",
    });
    // Kept to a condition, the engine's numbers are that view's.
    expect(summaryCells(printed("wages.where(year == 2015)", "wage", "summary"))?.["N"]).toBe(
      "2,152",
    );
    expect(summaryCells("error[Z0401]: `summary` needs a Bool, Int or Float\n")).toBeNull();
    expect(summaryCells("")).toBeNull();
  });

  it("are the quartiles, the distinct values and a date's ends, each as the engine wrote it", () => {
    expect(printedValues(printed("wages", "wage", "quartiles"))).toEqual([
      "17.56",
      "24.35",
      "33.73",
    ]);
    expect(printedValues(printed("wages", "educ", "quartiles"))).toEqual(["12", "14", "15"]);
    expect(printedValues(printed("wages", "wage", "distinct"))).toEqual(["5022"]);
    expect(printedValues(printed("firms", "founded", "least"))).toEqual(["1950-01-15"]);
    expect(printedValues(printed("firms", "founded", "greatest"))).toEqual(["2009-11-26"]);
  });

  it("are read out of a list as the engine prints one, in brackets", () => {
    // Zeff 0.11.0 prints a list in brackets (release 0.5, step 3); each print below is one
    // its released command line wrote. On one line where it fits:
    expect(printed("wages", "wage", "quartiles")).toBe("[17.56, 24.35, 33.73]\n");
    expect(printedValues("[2.0625, 3.125, 250003]\n")).toEqual(["2.0625", "3.125", "250003"]);
    expect(printedValues("[1234568, 1.2345e-05, -3]\n")).toEqual(["1234568", "1.2345e-05", "-3"]);
    expect(printedValues("[3.125]\n")).toEqual(["3.125"]);
    expect(printedValues("[2026-01-02, 2026-03-04]\n")).toEqual(["2026-01-02", "2026-03-04"]);
    // And where it does not, a bracket to a line and a comma after the last item:
    const long =
      "[\n" +
      "    1.5225, 1.545, 1.5675, 1.59, 1.6125, 1.635, 1.6575, 1.68, 1.7025, 1.725, 1.7475, 1.77, 1.7925, 1.815, 1.8375,\n" +
      "    1.86, 1.8825, 1.905,\n" +
      "]\n";
    expect(printedValues(long)).toHaveLength(18);
    expect(printedValues(long).slice(0, 2)).toEqual(["1.5225", "1.545"]);
    expect(printedValues(long).slice(-3)).toEqual(["1.86", "1.8825", "1.905"]);
    // A comma inside a text divides nothing.
    expect(printedValues('["a, b", "c"]\n')).toEqual(['"a, b"', '"c"']);
    // One value alone is still one value, and nothing printed is no value.
    expect(printedValues("3.125\n")).toEqual(["3.125"]);
    expect(printedValues("")).toEqual([]);
    expect(printedValues("[]\n")).toEqual([]);
  });

  it("are each value's count and share, and the total under the rule", () => {
    const industry = tabulated(printed("wages", "industry", "values"));
    expect(industry?.rows).toHaveLength(12);
    expect(industry?.rows[0]).toEqual({ value: "Agriculture", n: "535", share: "2.9" });
    expect(industry?.rows.at(-1)).toEqual({
      value: "Public administration",
      n: "1,421",
      share: "7.7",
    });
    expect(industry?.total).toEqual({ value: "Total", n: "18,412", share: "100.0" });
    // A whole number with labelled codes: the values as the engine prints them, by their labels.
    expect(tabulated(printed("wages", "union", "values"))?.rows).toEqual([
      { value: "no", n: "12,556", share: "68.2" },
      { value: "yes", n: "5,856", share: "31.8" },
    ]);
    expect(tabulated("17.56\n24.35\n")).toBeNull();
  });

  it("are the rows with a value and without, with the share the engine gives", () => {
    expect(missingCells(printed("wages", "wage", "missing"))).toEqual({
      present: "18,201",
      missing: "211",
      share: "1.1",
      rows: "18,412",
    });
    // No row without a value: none missing, and no share to say.
    expect(missingCells(printed("wages", "educ", "missing"))).toEqual({
      present: "18,412",
      missing: "0",
      share: null,
      rows: "18,412",
    });
    expect(missingCells(printed("wages.where(year == 2015)", "wage", "missing"))).toEqual({
      present: "2,152",
      missing: "27",
      share: "1.2",
      rows: "2,179",
    });
    expect(missingCells("")).toBeNull();
  });
});
