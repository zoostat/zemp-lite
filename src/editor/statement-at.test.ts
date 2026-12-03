import { describe, expect, it } from "vitest";
import { named, runs, statementAt } from "./statement-at";

const TEXT = [
  "// Returns to schooling",
  "",
  "let wages = dataset(wages)",
  "    .where(year >= 2012)",
  "    .add(lwage = log(wage))",
  "",
  "wages.summary([lwage])  // a table",
  "    // a comment set in",
];
const RANGES = [
  { line: 3, end: 5 },
  { line: 7, end: 7 },
];

describe("the statement a line of the script belongs to", () => {
  it("is the statement the engine reads the line in, by its first and last lines", () => {
    expect(statementAt(RANGES, TEXT, 3)).toEqual({ line: 3, end: 5 });
    expect(statementAt(RANGES, TEXT, 4)).toEqual({ line: 3, end: 5 });
    expect(statementAt(RANGES, TEXT, 5)).toEqual({ line: 3, end: 5 });
    expect(statementAt(RANGES, TEXT, 7)).toEqual({ line: 7, end: 7 });
  });

  it("is none on a blank line, on a comment, and past the script's end", () => {
    expect(statementAt(RANGES, TEXT, 1)).toBeNull();
    expect(statementAt(RANGES, TEXT, 2)).toBeNull();
    expect(statementAt(RANGES, TEXT, 6)).toBeNull();
    expect(statementAt(RANGES, TEXT, 8)).toBeNull();
    expect(statementAt(RANGES, TEXT, 9)).toBeNull();
    expect(statementAt(RANGES, TEXT, 0)).toBeNull();
  });

  it("is none on a line of code the engine reads in no statement", () => {
    expect(statementAt([{ line: 7, end: 7 }], TEXT, 4)).toBeNull();
  });

  it("is the line itself until the engine has read the script as it stands", () => {
    expect(statementAt(null, TEXT, 3)).toEqual({ line: 3, end: 3 });
    expect(statementAt(null, TEXT, 4)).toEqual({ line: 4, end: 4 });
    // Still none on a blank line and a comment.
    expect(statementAt(null, TEXT, 1)).toBeNull();
    expect(statementAt(null, TEXT, 2)).toBeNull();
    expect(statementAt(null, TEXT, 8)).toBeNull();
  });
});

describe("what the run key says it runs", () => {
  it("names the statement's line, or its lines", () => {
    expect(runs({ line: 4, end: 4 }, null)).toBe("Runs line 4.");
    expect(runs({ line: 4, end: 4 }, [])).toBe("Runs line 4.");
    expect(runs({ line: 3, end: 5 }, null)).toBe("Runs lines 3 to 5.");
  });

  it("names first the statements it reads, by their lines", () => {
    expect(runs({ line: 4, end: 4 }, [1])).toBe(
      "Runs line 4; first, the statement it reads (line 1).",
    );
    expect(runs({ line: 14, end: 15 }, [5, 9])).toBe(
      "Runs lines 14 to 15; first, the statements it reads (lines 5 and 9).",
    );
    expect(named([1, 2, 5])).toBe("lines 1, 2 and 5");
  });
});
