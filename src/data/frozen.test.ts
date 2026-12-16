import { describe, expect, it } from "vitest";
import { frozenOf, frozenWith, laidOut, refusedSaid, usualFrozen } from "./frozen";

const names = ["worker", "year", "wage", "educ", "female"];
const panel = { unit: "worker", time: "year" };
const columns = (widths: Record<string, number>) =>
  names.map((name) => ({ name, width: widths[name] ?? 100 }));

describe("frozen columns in the Data grid (#390)", () => {
  it("freezes the first column until the reader chooses, and a panel's unit and time", () => {
    expect(usualFrozen(names, null)).toEqual(["worker"]);
    expect(usualFrozen(names, panel)).toEqual(["worker", "year"]);
    // A panel named by the header whose variables are not in the frame: the first column.
    expect(usualFrozen(["a", "b"], panel)).toEqual(["a"]);
    expect(usualFrozen([], null)).toEqual([]);
  });

  it("keeps the reader's choice in the frame's order, and an empty choice as none", () => {
    expect(frozenOf(undefined, names, panel)).toEqual(["worker", "year"]);
    expect(frozenOf(["female", "wage"], names, null)).toEqual(["wage", "female"]);
    expect(frozenOf([], names, panel)).toEqual([]);
    // A name the frame no longer has is passed over.
    expect(frozenOf(["gone", "educ"], names, null)).toEqual(["educ"]);
  });

  it("freezes and frees one column of what is kept", () => {
    expect(frozenWith(["worker"], "educ", true)).toEqual(["worker", "educ"]);
    expect(frozenWith(["worker", "educ"], "educ", true)).toEqual(["worker", "educ"]);
    expect(frozenWith(["worker", "educ"], "worker", false)).toEqual(["educ"]);
    expect(frozenWith(["worker"], "worker", false)).toEqual([]);
  });

  it("draws the frozen columns first, in the frame's order, each after those before it", () => {
    const laid = laidOut(columns({}), ["female", "year"], 48, 2_000);
    expect(laid.columns.map((one) => [one.column.name, one.frozen, one.left])).toEqual([
      ["year", true, 48],
      ["female", true, 148],
      ["worker", false, 0],
      ["wage", false, 0],
      ["educ", false, 0],
    ]);
    expect(laid.count).toBe(2);
    expect(laid.refused).toEqual([]);
  });

  it("freezes at most half the grid's width with the row numbers, and says which are not", () => {
    // Half of 700 is 350: the row numbers (50) and two columns of 100 take 250, a third 350,
    // and a fourth would pass it.
    const laid = laidOut(columns({}), ["worker", "year", "wage", "educ"], 50, 700);
    expect(laid.count).toBe(3);
    expect(laid.refused).toEqual(["educ"]);
    // A column not frozen stays among the rest, in the frame's order.
    expect(laid.columns.map((one) => one.column.name)).toEqual(names);
    // A wide column is passed over and a narrower one after it may still be frozen.
    const wide = laidOut(columns({ year: 400 }), ["worker", "year", "wage"], 50, 700);
    expect(wide.columns.filter((one) => one.frozen).map((one) => one.column.name)).toEqual([
      "worker",
      "wage",
    ]);
    expect(wide.refused).toEqual(["year"]);
    // Before the grid has a width the limit is not applied.
    expect(laidOut(columns({}), names, 50, 0).count).toBe(5);
  });

  it("says in plain words why a column is not frozen", () => {
    expect(refusedSaid([])).toBe("");
    expect(refusedSaid(["educ"])).toBe(
      "educ is not frozen. Frozen columns take at most half the grid's width.",
    );
    expect(refusedSaid(["wage", "educ", "female"])).toBe(
      "wage, educ and female are not frozen. Frozen columns take at most half the grid's width.",
    );
  });
});
