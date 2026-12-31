import { asked, missingOf } from "./properties";
import { describe, expect, it } from "vitest";
import {
  byShares,
  dictionaryAsked,
  examplesAsked,
  examplesOf,
  largestOf,
  panelOf,
  readersOf,
  sharesOf,
  hasLabels,
  sortOf,
  summaryRows,
} from "./dictionary";

// What the released engine 0.10.0 prints for these statements, run after the Scratch project's
// `main.zeff` (its `wages` of 15,571 rows): taken from its worker under Node.
const FEMALE = `tabulate: wages, female

  female        N       %
  male      8,047    51.7
  female    7,524    48.3
  ───────────────────────
  Total    15,571   100.0
`;
/** `wages.add(d = female + 0)`: the same values, with no labels. */
const ZERO_ONE = `tabulate: z, d

  d            N       %
  0        8,047    51.7
  1        7,524    48.3
  ──────────────────────
  Total   15,571   100.0
`;
const INDUSTRY = `tabulate: wages, industry

  industry                     N       %
  Agriculture                433     2.8
  Mining                     170     1.1
  Utilities                  315     2.0
  Construction             1,250     8.0
  Manufacturing            2,165    13.9
  Retail                   2,447    15.7
  Transport                  879     5.6
  Finance                  1,321     8.5
  Services                 2,244    14.4
  Education                1,437     9.2
  Health                   1,715    11.0
  Public administration    1,195     7.7
  ──────────────────────────────────────
  Total                   15,571   100.0
`;
const WAGE_EXAMPLES = `frame: 6 rows × 1 variable

      wage
  1   18.08
  2   17.28
  3   20.93
  4   15.68
  5   26.39
  6   33.07
`;
const TWO_EXAMPLES = `frame: 2 rows × 1 variable

      d
  1   0
  2   1
`;
const SUMMARY = `summary: wages

  variable        N   missing     mean       sd     min       max
  wage       15,383       188   28.424   14.270   3.530   152.390
  educ       15,571         0   13.493    2.497   8.000    20.000
  hours      15,541        30   37.949    8.134   7.000    67.100
`;

const female = {
  name: "female",
  type: "Int",
  codes: [
    { code: 0, shown: "male" },
    { code: 1, shown: "female" },
  ],
  bars: { counts: [8047, 7524], levels: ["male", "female"] },
};
const zeroOne = {
  name: "d",
  type: "Int",
  codes: null,
  bars: { counts: [8047, 7524], levels: ["0", "1"] },
};

describe("the five examples of a variable (open decision #265)", () => {
  it("are the first five distinct values that are not missing, in the order they first appear, with … where there are more", () => {
    expect(examplesAsked("wages", "wage")).toBe(
      "wages.select([wage]).drop_missing([wage]).distinct([wage]).head(6)",
    );
    expect(examplesOf(WAGE_EXAMPLES)).toEqual({
      values: ["18.08", "17.28", "20.93", "15.68", "26.39"],
      more: true,
    });
    // Fewer where it has fewer, and nothing more.
    expect(examplesOf(TWO_EXAMPLES)).toEqual({ values: ["0", "1"], more: false });
    expect(examplesOf("error: no such variable")).toBeNull();
  });
});

describe("the shares of a variable of two values or with value labels (open decision #306)", () => {
  it("say each value's share by its label, in the order of the codes, then the missing count, every figure the engine's", () => {
    expect(byShares(female)).toBe(true);
    expect(sharesOf(FEMALE, female)?.line).toBe("male 51.7%, female 48.3%, no NA");
    // Listed in the order of the codes, whatever order the print has.
    const turned = { ...female, codes: [...female.codes].reverse() };
    expect(sharesOf(FEMALE, turned)?.line).toBe("female 48.3%, male 51.7%, no NA");
  });

  it("say an unlabelled 0/1's shares by its values", () => {
    expect(byShares(zeroOne)).toBe(true);
    expect(sharesOf(ZERO_ONE, zeroOne)?.line).toBe("0 51.7%, 1 48.3%, no NA");
  });

  it("count the missing values the engine counts, and say at most three values", () => {
    const missing = `tabulate: wages, rank

  rank       N       %
  low      100    40.0
  mid       80    32.0
  high      50    20.0
  top       15     6.0
  NA         5     2.0
  ─────────────────────
  Total    250   100.0
`;
    expect(sharesOf(missing, { codes: null })?.line).toBe(
      "low 40.0%, mid 32.0%, high 20.0%, and 1 more, 5 NA",
    );
    expect(sharesOf("not a table", female)).toBeNull();
  });

  it("are not a number's or a category's", () => {
    expect(byShares({ type: "Float", codes: null, bars: null })).toBe(false);
    expect(
      byShares({ type: "Category", codes: null, bars: { counts: [1, 2], levels: ["a", "b"] } }),
    ).toBe(false);
  });
});

describe("the summaries of the dictionary", () => {
  it("are a number's mean and sd from one summary of every number, a category's largest level, and the shares", () => {
    const asked = dictionaryAsked("wages", [
      { name: "wage", type: "Float", codes: null, bars: null },
      { name: "educ", type: "Int", codes: null, bars: null },
      female,
      { name: "industry", type: "Category", codes: null, bars: null },
      { name: "born", type: "Date", codes: null, bars: null },
      { name: "note", type: "Str", codes: null, bars: null },
    ]);
    expect(asked.numbers).toBe("wages.summary([wage, educ])");
    expect(asked.each.map((one) => [one.name, one.how, one.statements])).toEqual([
      ["female", "shares", ["wages.tabulate(female)"]],
      ["industry", "largest", ["wages.tabulate(industry)"]],
      ["born", "range", ["wages.min(born)", "wages.max(born)"]],
      ["note", "distinct", ['n_distinct(wages["note"])']],
    ]);
    expect(summaryRows(SUMMARY)["wage"]).toMatchObject({ mean: "28.424", sd: "14.270" });
    expect(summaryRows(SUMMARY)["hours"]).toMatchObject({ missing: "30", max: "67.100" });
    expect(largestOf(INDUSTRY)).toEqual({ value: "Retail", n: "2,447", share: "15.7" });
  });

  it("sort the variables for the chips, and read the panel from the frame's header", () => {
    expect(sortOf(female)).toBe("labelled");
    expect(sortOf(zeroOne)).toBe("number");
    expect(sortOf({ type: "Category", codes: null })).toBe("category");
    expect(sortOf({ type: "Str", codes: null })).toBe("other");
    expect(panelOf("wages: 15,571 rows × 13 variables, panel worker × year")).toEqual({
      unit: "worker",
      time: "year",
    });
    expect(panelOf("staff: 2,400 rows × 9 variables")).toBeNull();
  });
});

describe("the statements that read a variable", () => {
  it("are those after the frame was made that name it as a word, outside comments and strings", () => {
    const statements = [
      { line: 3, text: "let wages = dataset(wages)" },
      { line: 5, text: "wages.mean(wage)" },
      { line: 6, text: "wages.mean(lwage) // not wage" },
      { line: 7, text: 'print("wage")' },
      { line: 8, text: "wages.reg(log(wage) ~ educ)" },
    ];
    expect(readersOf(statements, "wage", 3).map((one) => one.line)).toEqual([5, 8]);
    expect(readersOf(statements, "wage", 5).map((one) => one.line)).toEqual([8]);
  });
});

describe("the value labels of a variable that is no whole number", () => {
  it("are its own, whatever its type (release 0.5, step 21)", () => {
    const labelled = { type: "Float", codes: null, labels: [["1", "low"]] as [string, string][] };
    expect(hasLabels(labelled)).toBe(true);
    expect(sortOf(labelled)).toBe("labelled");
    expect(hasLabels({ codes: null })).toBe(false);
  });
});

describe("a period and a list, which the engine does not count (release 0.5, step 21)", () => {
  const variables = ["Period(quarter)", "List(Int)", "Str"].map((type, at) => ({
    name: `v${at + 1}`,
    type,
    codes: null,
    bars: null,
  }));

  it("are asked for no summary, and for no figure of their cards", () => {
    expect(dictionaryAsked("d", variables)).toEqual({
      numbers: null,
      each: [{ name: "v3", how: "distinct", statements: ['n_distinct(d["v3"])'] }],
    });
    expect(asked("d", variables[0]!)).toEqual([]);
    expect(asked("d", variables[1]!)).toEqual([]);
    expect(asked("d", variables[2]!)).not.toEqual([]);
  });

  it("have their missing values from the count that comes with the grid", () => {
    expect(missingOf(1, 5)).toEqual({ present: "4", missing: "1", share: null, rows: "5" });
  });
});
