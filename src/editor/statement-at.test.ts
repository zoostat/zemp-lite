import { describe, expect, it } from "vitest";
import { named, nextStatement, runs, statementAt } from "./statement-at";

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

describe("where the cursor goes after a statement has been run", () => {
  const text = [
    "let f = frame(x = [2,5,7])",
    "",
    "// the mean",
    "f.mean(x)",
    "let wages = dataset(wages)",
    "    .where(year >= 2012)",
    "",
    "wages.n_rows()",
    "// the end",
    "",
  ];
  const ranges = [
    { line: 1, end: 1 },
    { line: 4, end: 4 },
    { line: 5, end: 6 },
    { line: 8, end: 8 },
  ];

  it("is the line the next statement begins on, past blank lines and comments", () => {
    expect(nextStatement(ranges, text, 1)).toBe(4);
    expect(nextStatement(ranges, text, 4)).toBe(5);
    // From any line of a statement of several: past its last line.
    expect(nextStatement(ranges, text, 5)).toBe(8);
    expect(nextStatement(ranges, text, 6)).toBe(8);
  });

  it("is nowhere on the last statement: the cursor stays", () => {
    expect(nextStatement(ranges, text, 8)).toBeNull();
    expect(nextStatement(ranges, text, 9)).toBeNull();
    expect(nextStatement([], text, 1)).toBeNull();
  });

  it("is, from a blank line or a comment, the first statement after it", () => {
    expect(nextStatement(ranges, text, 2)).toBe(4);
    expect(nextStatement(ranges, text, 3)).toBe(4);
    expect(nextStatement(ranges, text, 7)).toBe(8);
  });

  it("is, until the engine has read the script, the next line that is not blank and not a comment", () => {
    expect(nextStatement(null, text, 1)).toBe(4);
    expect(nextStatement(null, text, 4)).toBe(5);
    expect(nextStatement(null, text, 8)).toBeNull();
  });
});
