// A comment that wraps (release 0.3.2, step 12; open decision #232, P2): where its rows are
// continued, and which of its words are kept together.
import { describe, expect, it } from "vitest";
import { hangOf, lastTwo } from "./comments";

describe("where a wrapped comment is continued", () => {
  it("is under its own text: after the two strokes and their space", () => {
    expect(hangOf("// Returns to schooling")).toBe(3);
    expect(hangOf("//no space")).toBe(2);
  });

  it("counts the indent of a comment set in, a tab as the editor's width of one", () => {
    expect(hangOf("    // a comment set in")).toBe(7);
    expect(hangOf("\t// by a tab")).toBe(7);
    expect(hangOf("\t// by a tab", 2)).toBe(5);
  });

  it("is nowhere for a line that is not a comment alone", () => {
    expect(hangOf("let a = 1  // a comment after code")).toBeNull();
    expect(hangOf("let a = 1")).toBeNull();
    expect(hangOf("")).toBeNull();
    expect(hangOf('print("// not a comment")')).toBeNull();
  });
});

describe("the last two words of a comment", () => {
  it("are kept together, by where they stand in the line", () => {
    const line = "// Press Run: each result opens under it";
    const two = lastTwo(line);
    expect(two).not.toBeNull();
    expect(line.slice(two!.from, two!.to)).toBe("under it");
  });

  it("are found in a comment set in, and past spaces at its end", () => {
    const line = "    // the mean, then the spread   ";
    const two = lastTwo(line)!;
    expect(line.slice(two.from, two.to)).toBe("the spread");
  });

  it("are not kept where the comment has fewer than three words, or the line is no comment", () => {
    expect(lastTwo("// two words")).toBeNull();
    expect(lastTwo("// one")).toBeNull();
    expect(lastTwo("//")).toBeNull();
    expect(lastTwo("let a = 1 // a b c d")).toBeNull();
  });
});
