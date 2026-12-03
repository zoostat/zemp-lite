import { describe, expect, it } from "vitest";
import { PAIRS, typedIn, type Field } from "./pairs";

/** A field written with `|` where the cursor is, or two of them around a selection. */
function field(written: string): Field {
  const from = written.indexOf("|");
  const rest = written.slice(0, from) + written.slice(from + 1);
  const second = rest.indexOf("|");
  return second < 0
    ? { value: rest, from, to: from }
    : { value: rest.slice(0, second) + rest.slice(second + 1), from, to: second };
}
const shown = (now: Field | null): string | null =>
  now === null
    ? null
    : now.from === now.to
      ? `${now.value.slice(0, now.from)}|${now.value.slice(now.from)}`
      : `${now.value.slice(0, now.from)}|${now.value.slice(now.from, now.to)}|${now.value.slice(now.to)}`;
const typed = (written: string, key: string) => shown(typedIn(field(written), key));

describe("brackets and quotes closed as typed, in the console's field (open decision #254)", () => {
  it("puts the closing half in after the cursor, for each of the five", () => {
    expect(typed("|", "(")).toBe("(|)");
    expect(typed("xs|", "[")).toBe("xs[|]");
    expect(typed("for i in 1..3 |", "{")).toBe("for i in 1..3 {|}");
    expect(typed("print(|)", '"')).toBe('print("|")');
    expect(typed("|", "`")).toBe("`|`");
    expect(Object.keys(PAIRS)).toEqual(["(", "[", "{", '"', "`"]);
  });

  it("steps over the closing half where the same character stands after the cursor", () => {
    expect(typed("mean(x|)", ")")).toBe("mean(x)|");
    expect(typed("xs[1|]", "]")).toBe("xs[1]|");
    expect(typed("{ a |}", "}")).toBe("{ a }|");
    expect(typed('print("a|")', '"')).toBe('print("a"|)');
    expect(typed("`a b|`", "`")).toBe("`a b`|");
    // Where another character stands there, the key is the field's own: it is typed.
    expect(typed("mean(x|", ")")).toBeNull();
    expect(typed("mean(x|]", ")")).toBeNull();
  });

  it("deletes both halves of an empty pair at Backspace, and one character otherwise", () => {
    expect(typed("mean(|)", "Backspace")).toBe("mean|");
    expect(typed("xs[|]", "Backspace")).toBe("xs|");
    expect(typed('print("|")', "Backspace")).toBe("print(|)");
    expect(typed("mean(x|)", "Backspace")).toBeNull();
    expect(typed("mean(|x)", "Backspace")).toBeNull();
    expect(typed("(|]", "Backspace")).toBeNull();
    expect(typed("|", "Backspace")).toBeNull();
    // A selection is deleted as the field deletes it.
    expect(typed("mean|(|)", "Backspace")).toBeNull();
  });

  it("wraps a selection in the pair, and keeps it selected", () => {
    expect(typed("|wage|", '"')).toBe('"|wage|"');
    expect(typed("mean |wage|", "(")).toBe("mean (|wage|)");
    expect(typed("|a b|", "`")).toBe("`|a b|`");
    expect(typed("x |1, 2| y", "[")).toBe("x [|1, 2|] y");
  });

  it("types one quote or backtick straight after a letter or a digit, or before one", () => {
    expect(typed("don|", '"')).toBeNull();
    expect(typed("x2|", '"')).toBeNull();
    expect(typed("name|", "`")).toBeNull();
    expect(typed("|wage", '"')).toBeNull();
    // After a bracket, a space or a comma it is a pair.
    expect(typed("f(|)", '"')).toBe('f("|")');
    expect(typed("[1, |]", '"')).toBe('[1, "|"]');
  });

  it("closes a bracket only where its closing half would not run into what follows", () => {
    expect(typed("|wage", "(")).toBeNull();
    expect(typed("mean|x", "(")).toBeNull();
    expect(typed("mean| x", "(")).toBe("mean(|) x");
    expect(typed("f(g|)", "(")).toBe("f(g(|))");
    expect(typed("[xs|]", "[")).toBe("[xs[|]]");
    expect(typed("a|: 1", "(")).toBe("a(|): 1");
  });

  it("leaves every other key to the field", () => {
    for (const key of ["a", "1", " ", "Enter", "ArrowLeft", "Tab", "'", "<", "Delete"]) {
      expect(typed("mean(|)", key)).toBeNull();
    }
  });
});
