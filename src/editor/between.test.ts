import { describe, expect, it } from "vitest";
import { between } from "./between";

/** A text with a change made in it. */
const made = (was: string, change: { from: number; to: number; insert: string }): string =>
  was.slice(0, change.from) + change.insert + was.slice(change.to);

describe("the one change that makes a text of another", () => {
  it("replaces only what lies between what the two share", () => {
    expect(between('import("data/x.csv")\nx', 'import("data/y.csv")\nx')).toEqual({
      from: 13,
      to: 14,
      insert: "y",
    });
    expect(between("abc", "abXc")).toEqual({ from: 2, to: 2, insert: "X" });
    expect(between("abXc", "abc")).toEqual({ from: 2, to: 3, insert: "" });
    expect(between("", "abc")).toEqual({ from: 0, to: 0, insert: "abc" });
    expect(between("abc", "")).toEqual({ from: 0, to: 3, insert: "" });
    expect(between("abc", "abc")).toEqual({ from: 3, to: 3, insert: "" });
  });

  it("takes two changes far apart as one, from the first to the last", () => {
    expect(between("a1b2c", "aXbYc")).toEqual({ from: 1, to: 4, insert: "XbY" });
  });

  it("gives the other text whatever the two are, where one repeats itself too", () => {
    const texts = [
      "",
      "a",
      "aa",
      "aaa",
      "ab",
      "ba",
      "aba",
      "abab",
      "a\nb",
      "a\n\nb",
      "xay",
      "x\uD83D\uDE00y",
    ];
    for (const was of texts) {
      for (const now of texts) {
        const change = between(was, now);
        expect(made(was, change), `${was} to ${now}`).toBe(now);
        expect(change.from).toBeLessThanOrEqual(change.to);
      }
    }
  });
});
