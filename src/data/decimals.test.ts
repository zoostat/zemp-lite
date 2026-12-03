// The decimals of a column of numbers in the Data place's grid (release 0.3.2, step 12; open
// decision #232, P3).
import { describe, expect, it } from "vitest";
import { decimalsIn, mostDecimals, withDecimals } from "./decimals";

const drawn = (cells: string[]) => {
  const count = mostDecimals(cells);
  return cells.map((cell) => withDecimals(cell, count));
};

describe("a column of numbers, drawn with one count of decimals", () => {
  it("fills the shorter values with zeros, as the ruling's own column", () => {
    expect(drawn(["1", "4.3", "44", "61.9"])).toEqual(["1.0", "4.3", "44.0", "61.9"]);
  });

  it("leaves a column of whole numbers as it is", () => {
    expect(drawn(["1", "2015", "18,412", "-3"])).toEqual(["1", "2015", "18,412", "-3"]);
  });

  it("takes the most decimals any value has", () => {
    expect(drawn(["18.08", "22.2", "31", "0.125"])).toEqual([
      "18.080",
      "22.200",
      "31.000",
      "0.125",
    ]);
    expect(drawn(["-0.5", "12", "1,234.25"])).toEqual(["-0.50", "12.00", "1,234.25"]);
  });

  it("leaves a missing value as the engine writes it, among numbers that are filled", () => {
    expect(drawn(["18.08", "NA", "31"])).toEqual(["18.08", "NA", "31.00"]);
    // A column of missing values alone has nothing to fill.
    expect(drawn(["NA", "NA"])).toEqual(["NA", "NA"]);
  });

  it("leaves a very large or a very small number, written with an exponent, as it is", () => {
    expect(drawn(["1.5e+12", "2e-9", "3.25", "7"])).toEqual(["1.5e+12", "2e-9", "3.25", "7.00"]);
    expect(decimalsIn("1.5e+12")).toBeNull();
    expect(drawn(["inf", "-inf", "1.5"])).toEqual(["inf", "-inf", "1.5"]);
  });

  it("leaves what is no number as it is", () => {
    expect(drawn(["male", "female", "12 items", "2019-03-01", "09:30"])).toEqual([
      "male",
      "female",
      "12 items",
      "2019-03-01",
      "09:30",
    ]);
    expect(decimalsIn("")).toBeNull();
    expect(decimalsIn("1.")).toBeNull();
    expect(decimalsIn(".5")).toBeNull();
  });

  it("changes no value: a filled number is the same number", () => {
    for (const cells of [
      ["1", "4.3", "44", "61.9"],
      ["-0.5", "12", "1,234.25"],
      ["0", "0.000001"],
    ]) {
      const filled = drawn(cells);
      expect(filled.map((cell) => Number(cell.replace(/,/g, "")))).toEqual(
        cells.map((cell) => Number(cell.replace(/,/g, ""))),
      );
      // Every value of the column now has the same count of decimals.
      expect(new Set(filled.map((cell) => decimalsIn(cell))).size).toBe(1);
    }
  });

  it("counts the decimals of a cell", () => {
    expect(decimalsIn("44")).toBe(0);
    expect(decimalsIn("61.9")).toBe(1);
    expect(decimalsIn("-1,234.250")).toBe(3);
    expect(decimalsIn("NA")).toBeNull();
  });
});
