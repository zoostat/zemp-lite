// The width of a column of the grid, and what stands under its name (release 0.4.1, step 3;
// open decision #425, point 6).
import { describe, expect, it } from "vitest";
import { WIDEST, columnWidth, headFacts, headLine, headTitle, isNumberWord } from "./widths";

describe("what stands under a column's name", () => {
  it("is not a number's type, which is said in the tooltip and in Variables", () => {
    expect(isNumberWord("whole number")).toBe(true);
    expect(isNumberWord("decimal")).toBe(true);
    expect(headFacts("whole number", 0)).toEqual({ kind: "", missing: "" });
    expect(headFacts("decimal", 188)).toEqual({ kind: "", missing: "188 NA" });
    expect(headLine("decimal", 188)).toBe("188 NA");
    expect(headLine("whole number", 0)).toBe("");
  });

  it("is every other kind, which a reader must know to read the cells", () => {
    for (const kind of ["labelled", "category", "text", "date", "true or false"]) {
      expect(isNumberWord(kind)).toBe(false);
      expect(headFacts(kind, 0)).toEqual({ kind, missing: "" });
    }
    expect(headLine("category", 12)).toBe("category · 12 NA");
    expect(headLine("labelled", 1234)).toBe("labelled · 1,234 NA");
  });

  it("says a number's type first in the head's tooltip, then its label or what a press does", () => {
    expect(headTitle("wage", "decimal", "Hourly wage")).toBe("decimal · Hourly wage");
    expect(headTitle("age", "whole number", "")).toBe("whole number · age: press for its card");
    expect(headTitle("industry", "category", "Industry")).toBe("Industry");
    expect(headTitle("firm", "text", "")).toBe("firm: press for its card");
  });
});

describe("the width of a column", () => {
  it("is its name's where the name is the widest thing in it", () => {
    // Two-figure numbers under a name of six letters: the name, the sort button and the padding.
    expect(columnWidth("female", "", ["0", "1", "1"])).toBe(6 * 8 + 52);
    expect(columnWidth("age", "", ["32", "33"])).toBe(3 * 8 + 52);
  });

  it("is its widest value's where a value is wider than the name", () => {
    expect(columnWidth("id", "", ["A-2019-000417", "A-2019-000418"])).toBe(13 * 8 + 24);
    // The widest of the values read, not the last nor the first.
    expect(columnWidth("x", "", ["1", "1234567890123", "12"])).toBe(13 * 8 + 24);
  });

  it("is the line under the name's where that is the widest: a kind and its missing values", () => {
    expect(columnWidth("u", "labelled · 1,234 NA", ["no", "yes"])).toBe(19 * 7 + 52);
  });

  it("no longer counts a number's type: a column of small numbers is as narrow as its name", () => {
    const withType = columnWidth("age", "whole number", ["32"]);
    const without = columnWidth("age", headLine("whole number", 0), ["32"]);
    expect(withType).toBe(12 * 7 + 52);
    expect(without).toBe(3 * 8 + 52);
    expect(without).toBeLessThan(withType);
  });

  it("is never more than the widest a column is drawn, and has room for a finger's two buttons", () => {
    expect(columnWidth("notes", "text", ["x".repeat(400)])).toBe(WIDEST);
    expect(columnWidth("age", "", ["32"], true)).toBe(3 * 8 + 88);
  });

  it("of a frame with no rows is its head's", () => {
    expect(columnWidth("wage", "", [])).toBe(4 * 8 + 52);
  });
});
